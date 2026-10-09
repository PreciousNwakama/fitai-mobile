import { chatT } from "./chatLocalization";
export function postPublicationErrorMessage(error: unknown) {
  const code=(error as {code?:string}|null)?.code;
  if(code==="MEDIA_CANCELLED")return chatT("postPreparationCancelled");
  if(code==="MEDIA_TOO_LARGE")return chatT("postMediaTooLarge");
  if(code==="MEDIA_UPDATE_REQUIRED")return chatT("postMediaUpdateRequired");
  if(code==="MEDIA_PREPARATION_FAILED")return chatT("postPreparationFailed");
  return chatT(code==="POST_LOCATION_INVALID"?"postInvalidLocation":"postPublishRetry");
}
