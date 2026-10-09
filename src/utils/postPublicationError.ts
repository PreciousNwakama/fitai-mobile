import { chatT } from "./chatLocalization";
export function postPublicationErrorMessage(error: unknown) {
  const code=(error as {code?:string}|null)?.code;
  return chatT(code==="POST_LOCATION_INVALID"?"postInvalidLocation":"postPublishRetry");
}
