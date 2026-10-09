export const MAX_VOICE_SECONDS = 120;
export type VoiceClip = { uri: string; duration: number };
export type VoiceSnapshot = { phase: "idle" | "preparing" | "recording" | "stopping" | "preview" | "sending"; clip?: VoiceClip; error?: "permission" | "record" | "short" | "send" };
export type VoiceDependencies = {
  permission(): Promise<boolean>;
  mode(recording: boolean): Promise<void>;
  prepare(): Promise<void>;
  record(): void;
  stop(): Promise<VoiceClip>;
  valid(uri: string): Promise<boolean>;
  remove(uri: string): Promise<void>;
  enqueue(clip: VoiceClip): Promise<void>;
};

// Native operations finish before cancellation cleanup. Permission/prepare
// responses arriving after navigation can never start a microphone recording.
export class VoiceRecordingSession {
  private snapshot: VoiceSnapshot = { phase: "idle" };
  private listeners = new Set<() => void>();
  private generation = 0;
  private operation: Promise<void> = Promise.resolve();
  private prepared = false;
  private held = false;
  beginHold = () => {
    if (this.snapshot.phase !== "idle") return this.operation;
    this.held = true;
    return this.start();
  };
  endHold = () => {
    if (!this.held) return this.operation;
    this.held = false;
    if (this.snapshot.phase === "preparing") return this.cancel();
    return this.finishAndSend();
  };
  finishRecording = () => this.held ? this.endHold() : this.finish();
  private async finishAndSend() {
    const generation = this.generation;
    await this.finish();
    if (generation === this.generation && this.snapshot.phase === "preview" && !this.snapshot.error) await this.send();
  }
  getSnapshot = () => this.snapshot;
  listen = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener); };
  constructor(private deps: VoiceDependencies) {}
  private update(snapshot: VoiceSnapshot) { this.snapshot = snapshot; this.listeners.forEach(listener => listener()); }
  start = () => {
    if (this.snapshot.phase !== "idle") return this.operation;
    const generation = ++this.generation;
    this.update({phase:"preparing"});
    this.operation = this.operation.then(async () => {
      try {
        const granted = await this.deps.permission();
        if (generation !== this.generation) return;
        if (!granted) { this.update({phase:"idle",error:"permission"}); return; }
        await this.deps.mode(true);
        if (generation !== this.generation) return;
        await this.deps.prepare();
        this.prepared = true;
        if (generation !== this.generation) return;
        this.deps.record();
        if(generation === this.generation)this.update({phase:"recording"});
      } catch {
        await this.cleanup();
        if (generation === this.generation) this.update({phase:"idle",error:"record"});
      }
    });
    return this.operation;
  };
  finish = () => {
    if (this.snapshot.phase !== "recording") return this.operation;
    const generation = this.generation;
    this.update({phase:"stopping"});
    this.operation = this.operation.then(async () => {
      let clip: VoiceClip | undefined;
      try {
        clip = await this.deps.stop();
        this.prepared = false;
        await this.deps.mode(false);
        if (generation !== this.generation) { await this.deps.remove(clip.uri); return; }
        const valid = await this.deps.valid(clip.uri);
        if (generation !== this.generation) { await this.deps.remove(clip.uri); return; }
        if (!Number.isFinite(clip.duration) || clip.duration < 0.5 || clip.duration > MAX_VOICE_SECONDS + 2 || !valid) {
          await this.deps.remove(clip.uri);
          this.update({phase:"idle",error:"short"});
          return;
        }
        this.update({phase:"preview",clip});
      } catch {
        if (clip) await this.deps.remove(clip.uri).catch(()=>undefined);
        await this.cleanup();
        if (generation === this.generation) this.update({phase:"idle",error:"record"});
      }
    });
    return this.operation;
  };
  send = () => {
    const clip = this.snapshot.clip;
    if (this.snapshot.phase !== "preview" || !clip) return this.operation;
    const generation = this.generation;
    this.update({phase:"sending",clip});
    this.operation = this.operation.then(async () => {
      try {
        await this.deps.enqueue(clip);
        await this.deps.remove(clip.uri).catch(()=>undefined);
        if (generation === this.generation) this.update({phase:"idle"});
      } catch { if (generation === this.generation) this.update({phase:"preview",clip,error:"send"}); }
    });
    return this.operation;
  };
  private async cleanup() {
    if (this.prepared) {
      try { const clip = await this.deps.stop(); await this.deps.remove(clip.uri); } catch { /* already stopped/interrupted */ }
      this.prepared = false;
    }
    await this.deps.mode(false).catch(()=>undefined);
  }
  cancel = () => {
    this.held = false;
    const generation = ++this.generation;
    const clip = this.snapshot.clip;
    this.update({phase:"stopping"});
    this.operation = this.operation.catch(()=>undefined).then(async () => {
      await this.cleanup();
      if (clip) await this.deps.remove(clip.uri).catch(()=>undefined);
      if(generation === this.generation)this.update({phase:"idle"});
    });
    return this.operation;
  };
  interrupt = async () => {
    await this.cancel();
    if(this.snapshot.phase === "idle")this.update({phase:"idle",error:"record"});
  };
}
