import { chatT } from "./chatLocalization";
export function postPublicationErrorMessage(error: unknown) {
  const diagnostic=error as {stage?:string;code?:string}|null;
  const stage=["retain","prepare","validate","upload","publish"].includes(diagnostic?.stage??"")?diagnostic!.stage!:"unknown";
  const safeCode=/^[A-Z0-9_]{2,40}$/.test(diagnostic?.code??"")?diagnostic!.code:"UNKNOWN";
  console.warn("[post-publication]",{stage,code:safeCode});
  const code=(error as {code?:string}|null)?.code;
  if(code==="MEDIA_CANCELLED")return chatT("postPreparationCancelled");
  if(code==="MEDIA_TOO_LARGE")return chatT("postMediaTooLarge");
  if(code==="MEDIA_UPDATE_REQUIRED")return chatT("postMediaUpdateRequired");
  if(code==="MEDIA_PREPARATION_FAILED")return chatT("postPreparationFailed");
  if(stage!=="unknown")return `${chatT("postPublishRetry")} (${stage.toUpperCase()}/${safeCode})`;
  return chatT(code==="POST_LOCATION_INVALID"?"postInvalidLocation":"postPublishRetry");
}
