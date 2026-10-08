/** One active request per screen lifetime; late completions cannot update a closed screen. */
export class NotificationRequests {
  private active = true;
  private pending = false;
  private again = false;

  constructor(private fetchRows: () => Promise<unknown>, private success: (rows: unknown) => void, private failure: () => void) {}

  async refresh(): Promise<void> {
    if (!this.active) return;
    if (this.pending) { this.again = true; return; }
    this.pending = true;
    try {
      do {
        this.again = false;
        try {
          const rows = await this.fetchRows();
          if (this.active) this.success(rows);
        } catch { if (this.active) this.failure(); }
      } while (this.active && this.again);
    } finally { this.pending = false; }
  }

  stop() { this.active = false; this.again = false; }
}

export class NotificationNavigationGate {
  private opening = false;
  reset() { this.opening = false; }
  open(navigate: () => void) {
    if (this.opening) return;
    this.opening = true;
    try { navigate(); } catch (error) { this.reset(); throw error; }
  }
}
