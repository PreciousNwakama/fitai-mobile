import type {CommentItem} from '../components/CommentsSheet';
import {channelClient} from './ChannelEngagementService';
import {createMessageId} from './MessagingService';
import {commentDeletionIds} from '../utils/commentDeletion';
type Cursor={time:string;id:string};
type Row={id:string;user_id:string;author_name:string;author_handle?:string;avatar_url?:string;text:string;created_at:string;parent_comment_id?:string;likes?:number;liked?:boolean;pinned?:boolean;pinned_at?:string};
const item=(row:Row):CommentItem=>({id:row.id,userId:row.user_id,authorName:row.author_name,authorHandle:row.author_handle,avatarUrl:row.avatar_url,text:row.text,createdAt:row.created_at,parentCommentId:row.parent_comment_id??undefined,likes:row.likes??0,liked:Boolean(row.liked),pinned:Boolean(row.pinned),pinnedAt:row.pinned_at??undefined});
export class ChannelCommentThread {
 private active=true;private revision=0;private pages=1;private cursor?:Cursor;private tombstones=new Set<string>();private extras=new Map<string,CommentItem>();
 private drafts=new Map<string,string>();private writes=new Map<string,Promise<void>>();private likes=new Map<string,number>();private deleteLocks=new Map<string,Promise<void>>();
 private listeners=new Set<()=>void>();
 state:{items:CommentItem[];loading:boolean;error:boolean;more:boolean}={items:[],loading:false,error:false,more:false};
 constructor(readonly owner:string,readonly post:string){}
 subscribe(fn:()=>void){this.listeners.add(fn);return()=>{this.listeners.delete(fn);};}
 stop(){this.active=false;this.revision++;this.listeners.clear();}
 private emit(){if(this.active)this.listeners.forEach(fn=>fn());}
 private check(){if(!this.active)throw Error('Comment session changed');}
 private update(items:CommentItem[]){this.state={...this.state,items:items.filter(c=>!this.tombstones.has(c.id)&&!this.tombstones.has(c.parentCommentId??'')).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id))};this.emit();}
 private async action(action:string,id:string,values:{body?:string;parent?:string;desired?:boolean}={}){
  this.check();const client=await channelClient(this.owner);this.check();const result=await client.rpc('channel_comment_action',{target:id,post:this.post,action,...values});
  if(result.error)throw result.error;await channelClient(this.owner);this.check();return result.data;
 }
 async load(more=false){
  if(this.state.loading||!this.active)return;this.state={...this.state,loading:true,error:false};this.emit();const revision=this.revision;
  try{const client=await channelClient(this.owner);this.check();const rows:CommentItem[]=[];let cursor=more?this.cursor:undefined;
   for(let i=0;i<(more?1:this.pages);i++){const result=await client.rpc('get_channel_comment_page',{target:this.post,after_time:cursor?.time??null,after_id:cursor?.id??null});if(result.error)throw result.error;rows.push(...result.data.items.map(item));cursor=result.data.next??undefined;if(!cursor)break;}
   await channelClient(this.owner);this.check();if(revision!==this.revision)return;this.cursor=cursor;if(more)this.pages++;for(const row of rows)this.extras.delete(row.id);
   this.state={...this.state,more:Boolean(cursor),error:false};const merged=new Map((more?this.state.items:[]).map(c=>[c.id,c]));for(const row of [...rows,...this.extras.values()])merged.set(row.id,row);this.update([...merged.values()]);
  }catch{if(this.active&&revision===this.revision){this.state={...this.state,error:true};this.emit();}}
  finally{if(this.active){this.state={...this.state,loading:false};this.emit();if(revision!==this.revision)void this.load();}}
 }
 async add(text:string,parent?:string){
  const signature=JSON.stringify([text.trim(),parent]),id=this.drafts.get(signature)??createMessageId();this.drafts.set(signature,id);this.revision++;
  const saved=item(await this.action('add',id,{body:text,parent}));this.drafts.delete(signature);this.extras.set(saved.id,saved);this.update([...this.state.items.filter(c=>c.id!==saved.id),saved]);return saved;
 }
 async edit(id:string,text:string){this.revision++;const saved=item(await this.action('edit',id,{body:text}));this.extras.set(id,saved);this.update(this.state.items.map(c=>c.id===id?saved:c));}
 async pin(id:string,desired:boolean){this.revision++;const saved=item(await this.action('pin',id,{desired}));this.extras.set(id,saved);this.update(this.state.items.map(c=>c.id===id?saved:c));}
 like(id:string,desired:boolean){
  const sequence=(this.likes.get(id)??0)+1;this.likes.set(id,sequence);this.revision++;
  const pending=(this.writes.get(id)??Promise.resolve()).catch(()=>undefined).then(async()=>{const saved=item(await this.action('like',id,{desired}));if(this.likes.get(id)===sequence){this.extras.set(id,saved);this.update(this.state.items.map(c=>c.id===id?saved:c));}});
  this.writes.set(id,pending);return pending.finally(()=>{if(this.writes.get(id)===pending)this.writes.delete(id);});
 }
 remove(id:string){
  const pending=this.deleteLocks.get(id);if(pending)return pending;
  const ids=commentDeletionIds(this.state.items,id),removed=this.state.items.filter(c=>ids.has(c.id));this.revision++;for(const key of ids)this.tombstones.add(key);this.update(this.state.items);
  const operation=this.action('delete',id).then(()=>{for(const key of ids)this.extras.delete(key);}).catch(error=>{if(this.active){for(const key of ids)this.tombstones.delete(key);const merged=new Map(this.state.items.map(c=>[c.id,c]));for(const row of removed)if(!merged.has(row.id))merged.set(row.id,row);this.update([...merged.values()]);}throw error;}).finally(()=>this.deleteLocks.delete(id));this.deleteLocks.set(id,operation);return operation;
 }
 async changed(id:string,deleted=false){
  if(deleted){this.revision++;for(const key of commentDeletionIds(this.state.items,id)){this.tombstones.add(key);this.extras.delete(key);}this.update(this.state.items);return;}
  if(this.writes.has(id))return;const revision=this.revision;
  try{const saved=item(await this.action('read',id));if(revision!==this.revision)return;this.extras.set(saved.id,saved);this.update([...this.state.items.filter(c=>c.id!==saved.id),saved]);}catch{/* A reconnect/page retry remains available; never expose raw server errors. */}
 }
}
