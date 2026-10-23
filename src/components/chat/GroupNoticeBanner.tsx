import AsyncStorage from "@react-native-async-storage/async-storage";
import {X} from "lucide-react-native";
import {useEffect, useRef, useState} from "react";
import {Alert, Pressable, Text, View} from "react-native";
import {chatPalette} from "../../theme/chatPalette";
import {chatT} from "../../utils/chatLocalization";

export const groupNoticeDismissalKey = (owner: string, group: string) =>
  `peefit:group-notice:v1:${encodeURIComponent(owner)}:${encodeURIComponent(group)}`;

/** Dismissal is private to this account/device and this exact notice content. */
export function GroupNoticeBanner({owner, group, notice, onOpen}: {
  owner: string; group: string; notice: string; onOpen: () => void;
}) {
  const scope = JSON.stringify([owner, group, notice]);
  const current = useRef(scope); current.current = scope;
  const busy = useRef(false);
  const revision = useRef(0);
  const mounted = useRef(false);
  const [state, setState] = useState({scope: "", hidden: false});
  useEffect(() => {
    let active = true;
    mounted.current = true;
    const request = ++revision.current;
    busy.current = false;
    void AsyncStorage.getItem(groupNoticeDismissalKey(owner, group)).then(saved => {
      if(active && request === revision.current) setState({scope, hidden: saved === notice});
    }).catch(() => {
      // Storage failure must never silently hide a notice.
      if(active && request === revision.current) setState({scope, hidden: false});
    });
    return () => {active = false; mounted.current = false;};
  }, [scope, owner, group, notice]);
  const dismiss = async () => {
    if(busy.current || current.current !== scope) return;
    busy.current = true;
    ++revision.current;
    setState({scope, hidden: true});
    try {await AsyncStorage.setItem(groupNoticeDismissalKey(owner, group), notice);}
    catch {
      if(mounted.current && current.current === scope) {
        setState({scope, hidden: false});
        Alert.alert(chatT("groupNotice"), chatT("groupManagementError"));
      }
    } finally {if(current.current === scope) busy.current = false;}
  };
  if(!notice || state.scope !== scope || state.hidden) return null;
  return <View style={{flexDirection:"row", alignItems:"center", backgroundColor:chatPalette.primarySoft}}>
    <Pressable accessibilityRole="button" accessibilityLabel={chatT("groupNotice")} onPress={onOpen} style={{flex:1, paddingHorizontal:16, paddingVertical:10, minHeight:48, justifyContent:"center"}}>
      <Text numberOfLines={2} style={{fontSize:12, lineHeight:18, color:chatPalette.text}}>{chatT("groupNotice")}: {notice}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={chatT("closeModal", {title:chatT("groupNotice")})} onPress={() => void dismiss()} style={{width:48, minHeight:48, alignItems:"center", justifyContent:"center"}}>
      <X size={20} color={chatPalette.text}/>
    </Pressable>
  </View>;
}
