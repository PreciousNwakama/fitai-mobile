import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
export type PostAttempt = { id:string; signature:string; uris:string[] };
const key=(owner:string)=>`peefit:post-attempt:v1:${owner}`;
export async function retainPostAttempt(owner:string, signature:string, uris:string[]):Promise<PostAttempt>{
 const stored=await AsyncStorage.getItem(key(owner));
 if(stored){const previous=JSON.parse(stored) as PostAttempt;if(previous.signature===signature)return previous;}
 const id='xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return(c==='x'?n:(n&3)|8).toString(16);});
 if(!FileSystem.documentDirectory)throw Object.assign(new Error('Draft storage unavailable'),{code:'POST_RETAIN_FAILED'});
 const directory=`${FileSystem.documentDirectory}post-attempts/${owner}/${id}/`;
 await FileSystem.makeDirectoryAsync(directory,{intermediates:true});
 const retained:string[]=[];
 for(const [index,uri] of uris.entries()){
  if(/^https?:\/\//.test(uri)){retained.push(uri);continue;}
  const extension=/\.([a-z0-9]{2,5})(?:\?|$)/i.exec(uri)?.[1]??'bin';
  const target=`${directory}${index}.${extension}`;
  await FileSystem.copyAsync({from:uri,to:target});retained.push(target);
 }
 const draft={id,signature,uris:retained};await AsyncStorage.setItem(key(owner),JSON.stringify(draft));return draft;
}
export async function finishPostAttempt(owner:string,id:string){
 const stored=await AsyncStorage.getItem(key(owner));
 if(stored && (JSON.parse(stored) as PostAttempt).id===id)await AsyncStorage.removeItem(key(owner));
 if(FileSystem.documentDirectory && /^[a-f0-9-]{36}$/.test(id))await FileSystem.deleteAsync(`${FileSystem.documentDirectory}post-attempts/${owner}/${id}/`,{idempotent:true}).catch(()=>undefined);
}
