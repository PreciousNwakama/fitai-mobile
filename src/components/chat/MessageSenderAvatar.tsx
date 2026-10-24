import {Pressable} from "react-native";
import {ProfileAvatar} from "../ProfileAvatar";
import {chatT} from "../../utils/chatLocalization";

/** Compact visual identity with a full touch target and accessible menu alternative. */
export function MessageSenderAvatar({name,avatarName,uri,onProfile,onOptions}:{name:string;avatarName?:string;uri?:string;onProfile?:()=>void;onOptions?:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={chatT("viewProfileOf",{name})}
   accessibilityHint={onOptions?chatT("messageOptionsHint"):undefined}
   accessibilityActions={onOptions?[{name:"activate",label:chatT("viewProfileOf",{name})},{name:"longpress",label:chatT("messageOptions")}]:undefined}
   onAccessibilityAction={event=>{if(event.nativeEvent.actionName==="longpress")onOptions?.();else if(event.nativeEvent.actionName==="activate")onProfile?.();}}
   onPress={onProfile} onLongPress={onOptions} delayLongPress={350}
   style={{width:48,minHeight:48,alignSelf:"flex-start",alignItems:"center",justifyContent:"flex-start",paddingTop:2,flexShrink:0}}>
   <ProfileAvatar uri={uri} name={avatarName||name} size={32}/>
 </Pressable>;
}
