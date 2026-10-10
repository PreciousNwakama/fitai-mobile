import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "../lib/supabase";
import { createMessageId, isUuid, searchChatDirectory, type ChatContact } from "./MessagingService";
import { listenGroupRevocation, revokeLocalGroup } from "./GroupManagementService";
import { isGroupInviteToken } from "../utils/groupInviteLink";
export type GroupInvitation = {
    title: string;
    total: number;
    approvalRequired: boolean;
    role: "owner" | "admin" | "member";
    token: string;
    expiresAt: string;
};
export type GroupInvitePreview = {
    threadId: string;
    title: string;
    total: number;
    approvalRequired: boolean;
    expiresAt: string;
    isMember: boolean;
    requestStatus: "pending" | "rejected" | null;
};
export type GroupJoinResult = {
    status: "joined" | "pending" | "rejected" | "approved";
    threadId: string;
    requestId?: string;
};
async function authenticated(userId: string) { if (!supabase)
    throw Error("Messaging unavailable"); const { data, error } = await supabase.auth.getUser(); if (error || data.user?.id !== userId)
    throw { code: "PGRST301" }; return supabase; }
export async function loadGroupInvitation(threadId: string): Promise<GroupInvitation> { if (!supabase)
    throw Error("Messaging unavailable"); const { data, error } = await supabase.rpc("get_group_invitation", { target: threadId }); if (error)
    throw error; return data; }
export async function previewGroupInvitation(token: string): Promise<GroupInvitePreview> { if (!isGroupInviteToken(token))
    throw { code: "22023" }; if (!supabase)
    throw Error("Messaging unavailable"); const { data, error } = await supabase.rpc("preview_group_invitation", { invitation: token }); if (error)
    throw error; return data; }
const idWrites = new Map<string, Promise<string>>();
async function stableJoinId(user: string, token: string, newRequest: boolean) { const key = `peefit:group-join-id:v1:${user}:${token}`; const task = (idWrites.get(key) ?? Promise.resolve("")).catch(() => "").then(async () => { const saved = await AsyncStorage.getItem(key); if (!newRequest && isUuid(saved ?? ""))
    return saved!; const id = createMessageId(); await AsyncStorage.setItem(key, id); return id; }); idWrites.set(key, task); try {
    return await task;
}
finally {
    if (idWrites.get(key) === task)
        idWrites.delete(key);
} }
export async function joinGroupInvitation(token: string, userId: string, newRequest = false): Promise<GroupJoinResult> {
    const client = await authenticated(userId);
    const preview = await previewGroupInvitation(token);
    if (!preview.isMember) {
        const { data, error } = await client.from("group_access_events").select("revoked_at").eq("user_id", userId).eq("thread_id", preview.threadId).maybeSingle();
        if (error)
            throw error;
        if (data) {
            const key = `peefit:group-revoked:v1:${userId}:${preview.threadId}`;
            if (await AsyncStorage.getItem(key) !== data.revoked_at) {
                await revokeLocalGroup(userId, preview.threadId);
                await AsyncStorage.setItem(key, data.revoked_at);
            }
        }
    }
    const requestId = await stableJoinId(userId, token, newRequest);
    // Session can change while durable cleanup is running.
    await authenticated(userId);
    const { data, error } = await client.rpc("join_group_invitation", { invitation: token, request_id: requestId });
    if (error)
        throw error;
    if (data.status === "renew") {
        const freshId = await stableJoinId(userId, token, true);
        await authenticated(userId);
        const renewed = await client.rpc("join_group_invitation", { invitation: token, request_id: freshId });
        if (renewed.error)
            throw renewed.error;
        return renewed.data;
    }
    return data;
}
export type GroupInviteDelivery = {
    recipient: ChatContact;
    id: string;
    status: "pending" | "sent" | "member" | "failed";
    failure?: string;
};
export type GroupInviteBatch = {
    userId: string;
    threadId: string;
    jobs: GroupInviteDelivery[];
};
const batchKey = (user: string, thread: string) => `peefit:group-invite-batch:v1:${user}:${thread}`;
export async function loadGroupInviteBatch(userId: string, threadId: string): Promise<GroupInviteBatch | undefined> { const raw = await AsyncStorage.getItem(batchKey(userId, threadId)); if (!raw)
    return; const batch = JSON.parse(raw) as GroupInviteBatch; if (batch.userId !== userId || batch.threadId !== threadId || !Array.isArray(batch.jobs) || batch.jobs.some(job => !isUuid(job.id) || !isUuid(job.recipient?.id) || !["pending", "sent", "member", "failed"].includes(job.status)))
    throw Error("Invalid invitation batch"); return batch; }
export function createGroupInviteBatch(userId: string, threadId: string, contacts: ChatContact[]): GroupInviteBatch { return { userId, threadId, jobs: [...new Map(contacts.map(contact => [contact.id, contact])).values()].map(recipient => ({ recipient, id: createMessageId(), status: "pending" })) }; }
export async function discardGroupInviteBatch(userId: string, threadId: string) { await AsyncStorage.removeItem(batchKey(userId, threadId)); }
export async function runGroupInviteBatch(batch: GroupInviteBatch, onChange: (batch: GroupInviteBatch) => void) {
    await authenticated(batch.userId);
    const next = { ...batch, jobs: batch.jobs.map(job => ({ ...job })) };
    const key = batchKey(batch.userId, batch.threadId);
    let cancelled = false, writing: Promise<unknown> = Promise.resolve();
    const unlisten = listenGroupRevocation(batch.userId, batch.threadId, async () => { cancelled = true; await writing.catch(() => undefined); await AsyncStorage.removeItem(key); });
    const save = async () => { if (cancelled)
        throw Error("Conversation closed"); const encoded = JSON.stringify(next); writing = writing.catch(() => undefined).then(() => { if (!cancelled)
        return AsyncStorage.setItem(key, encoded); }); await writing; if (!cancelled)
        onChange({ ...next, jobs: next.jobs.map(job => ({ ...job })) }); };
    try {
        await save();
        for (const job of next.jobs) {
            if (cancelled)
                throw Error("Conversation closed");
            if (job.status === "sent" || job.status === "member")
                continue;
            const client = await authenticated(batch.userId);
            try {
                const { data, error } = await client.rpc("send_group_contact_invitation", { target: batch.threadId, recipient: job.recipient.id, request_id: job.id });
                if (error)
                    throw error;
                job.status = data.status === "member" ? "member" : "sent";
                job.failure = undefined;
            }
            catch (error) {
                if ((error as {
                    code?: string;
                }).code === "PGRST301")
                    throw error;
                job.status = "failed";
                job.failure = String((error as {
                    code?: string;
                }).code ?? "unknown");
            }
            await save();
        }
        return next;
    }
    finally {
        unlisten();
    }
}
export const findGroupInviteContacts = (term: string) => searchChatDirectory(term, 100);
const pendingKey = "peefit:pending-group-invitation:v1";
let pendingWrites: Promise<unknown> = Promise.resolve();
export async function savePendingGroupInvitation(token: string) { if (!isGroupInviteToken(token))
    throw Error("Invalid invitation"); const record = { token: token.toLowerCase(), id: createMessageId() }; pendingWrites = pendingWrites.catch(() => undefined).then(() => AsyncStorage.setItem(pendingKey, JSON.stringify(record))); await pendingWrites; return record; }
export async function readPendingGroupInvitation(): Promise<{
    token: string;
    id: string;
} | null> { await pendingWrites.catch(() => undefined); try {
    const record = JSON.parse(await AsyncStorage.getItem(pendingKey) ?? "null");
    return isGroupInviteToken(record?.token) && isUuid(record?.id) ? record : null;
}
catch {
    return null;
} }
export async function clearPendingGroupInvitation(id?: string, token?: string) { pendingWrites = pendingWrites.catch(() => undefined).then(async () => { const saved = JSON.parse(await AsyncStorage.getItem(pendingKey) ?? "null"); if ((!id || saved?.id === id) && (!token || saved?.token === token))
    await AsyncStorage.removeItem(pendingKey); }); await pendingWrites; }
export async function groupInvitationFromNotification(notificationId: string, userId: string) { const client = await authenticated(userId); if (!isUuid(notificationId))
    return null; const { data, error } = await client.from("notifications").select("type,metadata").eq("id", notificationId).eq("user_id", userId).maybeSingle(); if (error)
    throw error; return data?.type === "group_invite" && isGroupInviteToken(data.metadata?.groupToken) ? data.metadata.groupToken : null; }
