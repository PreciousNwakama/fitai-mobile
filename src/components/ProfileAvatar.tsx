import {useEffect,useState} from "react";
import {Image,Text,View,type StyleProp,type ViewStyle} from "react-native";
import {getFruitEmoji} from "../utils/avatar";

// The same verified profile name seeds every fallback; group aliases are labels.
export function ProfileAvatar({uri,name,size=48,style}:{uri?:string|null;name?:string|null;size?:number;style?:StyleProp<ViewStyle>}){
  const [failed,setFailed]=useState<string>();
  useEffect(()=>setFailed(undefined),[uri]);
  return <View style={[{width:size,height:size,borderRadius:size/2,overflow:"hidden",alignItems:"center",justifyContent:"center",backgroundColor:"#EEE7FF"},style]}>
    {uri&&failed!==uri?<Image source={{uri}} onError={()=>setFailed(uri)} style={{width:"100%",height:"100%"}}/>:<Text style={{fontSize:size*.58}}>{getFruitEmoji(name)}</Text>}
  </View>;
}
