const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function load(file,deps){const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,exports:module.exports,require:name=>deps[name]??{},__DEV__:false,process:{env:{}}});return module.exports;}
let actor='owner',failUpload=true,failSave=false,uploads=0,saves=0,afterUpload;
const files=new Set(['cache://photo.jpg']),objects=new Set(),references=[];
const client={auth:{getUser:async()=>({data:{user:{id:actor}}})},storage:{from:bucket=>({exists:async path=>({data:objects.has(path),error:objects.has(path)?null:{status:400}}),createSignedUrl:async(path)=>({data:{signedUrl:'signed://'+path}})})},rpc:async(name,args)=>{saves++;if(failSave)throw Error('save failed');references.push(args.path);return {error:null};}};
const dependencies={
 'expo-file-system/legacy':{documentDirectory:'documents://',makeDirectoryAsync:async()=>{},copyAsync:async({from,to})=>{assert.ok(files.has(from));files.add(to);},getInfoAsync:async uri=>({exists:files.has(uri),size:files.has(uri)?2048:0})},
 '../lib/supabase':{supabase:client},'./ChannelEngagementService':{channelClient:async expected=>{if(expected!==actor)throw Error('account changed');return client;}},
 './CommunityUploadService':{uploadCommunityFile:async(uri,path,mime,progress,bucket)=>{assert.equal(bucket,'channel-photos');assert.equal(mime,'image/jpeg');assert.ok(files.has(uri));uploads++;objects.add(path);afterUpload?.();if(failUpload)throw Error('lost upload acknowledgement');}},
};
const photos=load('src/services/ChannelPhotoService.ts',dependencies);
(async()=>{
 const selected=await photos.retainChannelProfilePhoto('owner','cache://photo.jpg','image/jpeg');files.delete('cache://photo.jpg');
 await assert.rejects(photos.setChannelProfilePhoto('owner','channel',selected));assert.equal(saves,0);assert.ok(files.has(selected.uri));
 failUpload=false;failSave=true;await assert.rejects(photos.setChannelProfilePhoto('owner','channel',selected));assert.equal(uploads,1,'Retry reuses committed upload');assert.ok(files.has(selected.uri));
 failSave=false;await photos.setChannelProfilePhoto('owner','channel',selected);assert.equal(uploads,1);assert.ok(references[0].endsWith(selected.id+'.jpg'));
 await photos.setChannelProfilePhoto('owner','channel',null);assert.equal(references.at(-1),null);
 assert.equal(await photos.resolveChannelPhoto('https://legacy/photo.jpg'),'https://legacy/photo.jpg');assert.equal(await photos.resolveChannelPhoto('file:///private.jpg'),'');assert.ok((await photos.resolveChannelPhoto('storage://channel-photos/owner/channel/photo.jpg')).startsWith('signed://'));
 const before=saves;actor='other';await assert.rejects(photos.setChannelProfilePhoto('owner','channel',selected));assert.equal(saves,before);actor='owner';afterUpload=()=>actor='other';await assert.rejects(photos.setChannelProfilePhoto('owner','channel',{...selected,id:'new-photo'}));assert.equal(saves,before);afterUpload=undefined;actor='owner';
 let stored,insertCount=0,loseAck=true;
 const q=()=>{let table='';const query={select:()=>query,eq:()=>query,order:()=>query,maybeSingle:async()=>({data:stored?{id:stored.id,owner_id:stored.owner_id}:null}),then:resolve=>resolve({data:table==='channel_members'?[]:stored?[stored]:[]})};return {query,setTable:value=>table=value};};
 const channelClient={auth:client.auth,from:table=>{const state=q();state.setTable(table);state.query.insert=async row=>{stored=row;insertCount++;return {error:loseAck?Error('lost channel response'):null};};return state.query;}};
 const channels=load('src/data/channels.ts',{'../lib/supabase':{supabase:channelClient},'../services/ChannelPhotoService':photos,'../utils/requestError':{requestErrorMessage:()=> 'retry'}});
 const input={id:'stable-channel',ownerId:'owner',title:'Fixture',handle:'fixture',description:'Retained form',category:'Wellness',visibility:'private',requiresApproval:false,photo:selected};
 await assert.rejects(channels.createChannel(input));assert.ok(stored.avatar_image.startsWith('storage://channel-photos/'));assert.ok(files.has(selected.uri));loseAck=false;const result=await channels.createChannel(input);assert.equal(result.id,input.id);assert.equal(insertCount,1,'Lost creation response retries the same channel');assert.ok(result.avatarImage.startsWith('signed://'));
 console.log('PASS channel photos: durable selection, actual MIME/bucket, lost upload/save acknowledgement, stable creation retry, account guards, authorized signing, clearing and legacy preservation.');
})().catch(error=>{console.error(error);process.exitCode=1;});
