import {useState} from "react";
import {Image,View,type StyleProp,type ViewStyle} from "react-native";
import {BookOpen} from "lucide-react-native";
export function ChannelAvatar({uri,size=54,style}:{uri?:string;size?:number;style?:StyleProp<ViewStyle>}){
 const [failed,setFailed]=useState<string>();
 return <View style={[{width:size,height:size,borderRadius:16,overflow:"hidden",alignItems:"center",justifyContent:"center",backgroundColor:"#EEE7FF"},style]}>{uri&&failed!==uri?<Image source={{uri}} onError={()=>setFailed(uri)} style={{width:"100%",height:"100%"}}/>:<BookOpen color="#6B38D4" size={size*.45}/>}</View>;
}
