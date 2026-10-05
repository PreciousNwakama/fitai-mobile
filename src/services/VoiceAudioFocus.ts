const players = new Set<() => void>();
let recording = false;
let generation = 0;
let recordingOwner: object | undefined;
export function registerVoicePlayer(pause: () => void) { players.add(pause); return () => { players.delete(pause); }; }
export function pauseVoicePlayers() { generation++; players.forEach(pause => { try { pause(); } catch { /* disposed */ } }); }
export function setVoiceRecording(active: boolean) { recording = active; if (active) pauseVoicePlayers(); }
export function canPlayVoice() { return !recording; }
export function claimVoicePlayback() { pauseVoicePlayers(); return generation; }
export function isVoicePlaybackCurrent(token: number) { return !recording && token === generation; }
export function claimVoiceRecording(owner: object) {
  if(recordingOwner && recordingOwner !== owner)throw new Error("Another recording is closing");
  recordingOwner=owner;setVoiceRecording(true);
}
export function ownsVoiceRecording(owner: object) { return recordingOwner === owner; }
export function releaseVoiceRecording(owner: object) { if(ownsVoiceRecording(owner)){recordingOwner=undefined;setVoiceRecording(false);} }
