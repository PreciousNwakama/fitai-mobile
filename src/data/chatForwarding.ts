export type ForwardRecipient = {key:string;name:string;avatarUrl?:string;threadId?:string;userId?:string};
export function mergeForwardRecipients(userId:string,sourceThread:string,query:string,threads:Array<{id:string;otherUserId:string;threadType:"private"|"group";title?:string;handle?:string;avatarUrl?:string}>,contacts:Array<{id:string;name:string;avatarUrl?:string}>,fallback:string){
  const existing=threads.filter(item=>item.id!==sourceThread);
  const people=new Map(existing.filter(item=>item.threadType==="private").map(item=>[item.otherUserId,item]));
  const term=query.trim().toLocaleLowerCase();
  const rows:ForwardRecipient[]=existing.filter(item=>`${item.title??""} ${item.handle??""}`.toLocaleLowerCase().includes(term)).map(item=>({key:item.threadType==="private"?`user:${item.otherUserId}`:`thread:${item.id}`,threadId:item.id,avatarUrl:item.avatarUrl,userId:item.threadType==="private"?item.otherUserId:undefined,name:item.title||item.handle||fallback}));
  for(const person of contacts){if(person.id===userId||threads.some(item=>item.id===sourceThread&&item.otherUserId===person.id)||rows.some(item=>item.userId===person.id))continue;const thread=people.get(person.id);rows.push({key:`user:${person.id}`,userId:person.id,threadId:thread?.id,name:person.name,avatarUrl:person.avatarUrl});}
  return rows;
}
export type ForwardJob = {recipient:ForwardRecipient;threadId?:string;messageIds:string[];completed:number;status:"pending"|"sending"|"failed"|"done"};
export type ForwardBatch = {userId:string;sourceThreadId:string;sourceIds:string[];jobs:ForwardJob[]};
export class ForwardRunner {
  private running=false;
  constructor(private deps:{save(batch:ForwardBatch):Promise<void>;resolve(recipient:ForwardRecipient):Promise<string>;send(batch:ForwardBatch,job:ForwardJob,index:number):Promise<void>}){}
  async run(batch:ForwardBatch,changed:(batch:ForwardBatch)=>void){
    if(this.running)return;
    this.running=true;
    try{
      await this.deps.save(batch);
      for(const job of batch.jobs){
        if(job.status==="done")continue;
        job.status="sending";changed({...batch});
        try{
          job.threadId=job.threadId??await this.deps.resolve(job.recipient);
          await this.deps.save(batch);
          // Await each acknowledgement before starting the next source message.
          for(let index=job.completed;index<batch.sourceIds.length;index++){
            await this.deps.send(batch,job,index);
            job.completed=index+1;
            await this.deps.save(batch);
          }
          job.status="done";
        }catch{job.status="failed";}
        await this.deps.save(batch);changed({...batch});
      }
    }finally{this.running=false;}
  }
}
