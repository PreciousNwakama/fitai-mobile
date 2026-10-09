export type BulkMessage = {id:string;senderId?:string;createdAt?:string;recalled?:boolean;delivery?:string};
export function canRecallMessage(message: BulkMessage, user: string, now = Date.now()) {
  const sent = Date.parse(message.createdAt ?? "");
  return message.senderId === user && !message.delivery && !message.recalled && Number.isFinite(sent) && sent <= now && now - sent < 120000;
}
export async function applyBulkMessageAction(action: "delete" | "recall", messages: BulkMessage[], user: string, deps: {
  remove(id:string):Promise<void>; recall(id:string):Promise<boolean>; confirmed(id:string,action:"delete"|"recall"):void; active():boolean;
}) {
  const result = {succeeded:[] as string[],failed:[] as string[],ineligible:[] as string[]};
  for (const message of messages) {
    if (!deps.active()) break;
    if (message.delivery || action === "recall" && !canRecallMessage(message,user)) {result.ineligible.push(message.id);continue;}
    try {
      if (action === "delete") await deps.remove(message.id);
      else if (!await deps.recall(message.id)) {result.ineligible.push(message.id);continue;}
      result.succeeded.push(message.id);deps.confirmed(message.id,action);
    } catch { result.failed.push(message.id); }
  }
  return result;
}
