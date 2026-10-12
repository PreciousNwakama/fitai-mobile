import { supabase } from "../lib/supabase";
import { isUuid } from "./MessagingService";
import { isGroupInviteToken } from "../utils/groupInviteLink";
export type ChatNotificationTarget = {
    screen: "Notifications";
} | {
    screen: "GroupInvitation";
    token: string;
} | {
    screen: "ChatDetail";
    threadId: string;
    focusMessageId?: string;
} | {
    screen: "GroupInfo" | "GroupManagement";
    threadId: string;
};
export async function resolveChatNotification(notificationId: string, userId: string): Promise<ChatNotificationTarget | null> {
    if (!supabase || !isUuid(notificationId))
        return null;
    const auth = await supabase.auth.getUser();
    if (auth.error || auth.data.user?.id !== userId)
        throw { code: "PGRST301" };
    const { data, error } = await supabase.rpc("resolve_group_notification", { target: notificationId });
    if (error)
        throw error;
    if (data?.screen === "Notifications")
        return { screen: "Notifications" };
    if (data?.screen === "GroupInvitation" && isGroupInviteToken(data.token))
        return { screen: data.screen, token: data.token };
    if (["ChatDetail", "GroupInfo", "GroupManagement"].includes(data?.screen) && isUuid(data.threadId))
        return { screen: data.screen, threadId: data.threadId, ...(data.screen === "ChatDetail" && isUuid(data.focusMessageId ?? "") ? { focusMessageId: data.focusMessageId } : {}) };
    return null;
}
