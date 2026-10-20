export function chatSendFailure(error: unknown): "connection" | "session" | "unavailable" | "unknown" {
  const failure = error as { message?: string; code?: string; status?: number } | null;
  if (failure?.status === 401 || ["PGRST301", "PGRST302", "PGRST303"].includes(failure?.code ?? "") || /jwt expired|invalid refresh token/i.test(failure?.message ?? "")) return "session";
  if (failure?.status === 403 || ["42501", "PGRST116"].includes(failure?.code ?? "") || /conversation unavailable|blocked/i.test(failure?.message ?? "")) return "unavailable";
  if (/network request failed|failed to fetch|timeout|timed out|offline/i.test(failure?.message ?? "") || ["NETWORK","MEDIA_UPLOAD_TIMEOUT"].includes(failure?.code??"") || (failure?.status ?? 0) >= 500) return "connection";
  return "unknown";
}

// Persist only diagnostic codes, never server messages, URLs, tokens or coordinates.
export function chatFailureDiagnostic(error:unknown){
 const value=error as {code?:unknown;status?:unknown;statusCode?:unknown;stage?:unknown}|null;
 const code=typeof value?.code==="string"&&/^(?:[0-9A-Z]{5}|PGRST[0-9]{3}|MEDIA_[A-Z_]+|CHAT_[A-Z_]+)$/.test(value.code)?value.code:undefined;
 const status=Number(value?.status??value?.statusCode);
 return {code,status:Number.isInteger(status)&&status>=400&&status<=599?status:undefined,stage:["file_access","staging","persistence","preparation","upload","insertion"].includes(String(value?.stage))?String(value?.stage):undefined};
}

export function chatSendErrorKey(error: unknown) {
 const diagnostic=chatFailureDiagnostic(error);
 if(diagnostic.code==="CHAT_STORAGE_FAILED")return "queueStorageFailed" as const;
 if(diagnostic.stage==="staging"||diagnostic.stage==="file_access")return "mediaStagingFailed" as const;
 if(diagnostic.stage==="preparation")return "mediaPreparationFailed" as const;
 if(diagnostic.stage==="upload")return "mediaUploadFailed" as const;
 if(diagnostic.stage==="insertion")return "messageInsertionFailed" as const;
 return chatSendFailure(error)==="session"?"statusSession" as const:chatSendFailure(error)==="unavailable"?"chatUnavailable" as const:"sendFailedBody" as const;
}
