const tokenPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isGroupInviteToken(value: unknown): value is string { return typeof value === "string" && tokenPattern.test(value); }
export function buildGroupInviteLink(token: string) { if (!isGroupInviteToken(token))
    throw Error("Invalid invitation"); return `peefit://group-invite/${token.toLowerCase()}`; }
export function parseGroupInviteLink(value: string) {
    try {
        const url = new URL(value.trim());
        if (url.username || url.password || url.port || url.search || url.hash)
            return null;
        const parts = url.pathname.split("/").filter(Boolean);
        let token: string | undefined;
        if (url.protocol === "peefit:" && url.hostname === "group-invite" && parts.length === 1)
            token = decodeURIComponent(parts[0]);
        if (url.protocol === "https:" && ["peefit.com", "www.peefit.com"].includes(url.hostname) && parts.length === 2 && parts[0] === "group-invite")
            token = decodeURIComponent(parts[1]);
        return isGroupInviteToken(token) ? token.toLowerCase() : null;
    }
    catch {
        return null;
    }
}
