import {QrCode,ScanLine} from "lucide-react-native";
import {Pressable,Text,View} from "react-native";
import {useTranslation} from "react-i18next";
import {chatPalette as c} from "../theme/chatPalette";

export function ProfileQrActions({onScan,onShow}:{onScan:()=>void;onShow:()=>void}){
 const {t}=useTranslation();
 return <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
   {[{key:"scanQr",Icon:ScanLine,onPress:onScan},{key:"myQr",Icon:QrCode,onPress:onShow}].map(({key,Icon,onPress})=><Pressable key={key} accessibilityRole="button" accessibilityLabel={t(`peopleSearch.${key}`)} onPress={onPress} style={{minHeight:48,minWidth:48,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:8,flexGrow:1,flexBasis:140,padding:12,borderRadius:16,backgroundColor:c.primarySoft}}><Icon size={22} color={c.primary}/><Text style={{flexShrink:1,color:c.primary,fontWeight:"700",fontSize:15}}>{t(`peopleSearch.${key}`)}</Text></Pressable>)}
 </View>;
}
