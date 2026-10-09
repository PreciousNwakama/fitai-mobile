export type MessageReminder = {userId:string;threadId:string;messageId:string;remindAt:string;identifier:string};
export class MessageReminderError extends Error {
  constructor(public reason:"past"|"permission"|"schedule"|"storage"){super(reason);}
}
export function reminderTarget(value: unknown): Pick<MessageReminder,"userId"|"threadId"|"messageId"> | undefined {
  const data=value as Record<string,unknown>|null;
  const uuid=(id:unknown)=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
  if(!data||data.type!=="chat_reminder"||!uuid(data.userId)||!uuid(data.threadId)||!uuid(data.messageId))return;
  return {userId:data.userId as string,threadId:data.threadId as string,messageId:data.messageId as string};
}
export function mergeReminderDate(mode:"date"|"time",current:Date,picked:Date){
  return mode==="date"?new Date(picked.getFullYear(),picked.getMonth(),picked.getDate(),current.getHours(),current.getMinutes()):new Date(current.getFullYear(),current.getMonth(),current.getDate(),picked.getHours(),picked.getMinutes());
}
export class MessageReminderScheduler {
  private writes=Promise.resolve();
  constructor(private deps:{now():number;permission():Promise<boolean>;schedule(input:Omit<MessageReminder,"identifier">):Promise<string>;cancel(id:string):Promise<void>;storage:{getItem(key:string):Promise<string|null>;setItem(key:string,value:string):Promise<void>}}){}
  schedule = (input:Omit<MessageReminder,"identifier">) => {
    const run=this.writes.catch(()=>undefined).then(async()=>{
      const future=()=>Number.isFinite(Date.parse(input.remindAt))&&Date.parse(input.remindAt)>this.deps.now();
      if(!future())throw new MessageReminderError("past");
      if(!await this.deps.permission())throw new MessageReminderError("permission");
      if(!future())throw new MessageReminderError("past");
      let identifier:string;
      try{identifier=await this.deps.schedule(input);}catch{throw new MessageReminderError("schedule");}
      try{
        const key=`peefit:message-reminders:v1:${input.userId}`;
        const saved=JSON.parse(await this.deps.storage.getItem(key)??"[]");
        if(!Array.isArray(saved))throw Error("Invalid reminder storage");
        await this.deps.storage.setItem(key,JSON.stringify([...saved,{...input,identifier}]));
      }catch{await this.deps.cancel(identifier).catch(()=>undefined);throw new MessageReminderError("storage");}
      return identifier;
    });
    this.writes=run.then(()=>undefined,()=>undefined);
    return run;
  };
}
