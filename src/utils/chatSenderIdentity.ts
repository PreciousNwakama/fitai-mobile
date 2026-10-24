type Identity={id?:string;name?:string;handle?:string;alias?:string;avatarUrl?:string};
export function chatSenderIdentity(mine:boolean,senderId:string|undefined,owner:string|undefined,roster:Record<string,Identity>,profile:{id?:string;fullName?:string;avatarUrl?:string},fallback:string){
 const id=mine?owner:senderId;
 const sender=id?roster[id]:undefined;
 const own=mine&&owner&&profile.id===owner?profile:undefined;
 const name=own?.fullName||sender?.name||sender?.handle||fallback;
 return {id,name:sender?.alias?.trim()||name,avatarName:name,avatarUrl:own?own.avatarUrl:sender?.avatarUrl};
}
