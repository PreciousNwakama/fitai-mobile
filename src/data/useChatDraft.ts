import {listenGroupRevocation} from "../services/GroupManagementService";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

export function useChatDraft(key: string) {
  const [record, setRecord] = useState({ key, text: "", ready: false });
  const [failure, setFailure] = useState({ key, error: false });
  const editVersion = useRef(0);
  const revoked=useRef(false);
  const currentKey = useRef(key);
  const writing = useRef(Promise.resolve());
  currentKey.current = key;
  const value = record.key === key ? record.text : "";
  const setValue: Dispatch<SetStateAction<string>> = next => {
    if (currentKey.current !== key || revoked.current) return;
    editVersion.current++;
    setRecord(current => ({ key, ready: true, text: typeof next === "function" ? next(current.key === key ? current.text : "") : next }));
  };
  useEffect(()=>{revoked.current=false;const parts=key.match(/^peefit:chat-draft:([^:]+):([^:]+)$/);if(!parts)return;return listenGroupRevocation(parts[1],parts[2],async()=>{revoked.current=true;++editVersion.current;setRecord({key,text:"",ready:true});await writing.current.catch(()=>undefined);await AsyncStorage.removeItem(key);});},[key]);
  useEffect(() => {
    let active = true;
    const version = editVersion.current;
    void writing.current.then(() => AsyncStorage.getItem(key)).then(text => { if (active && editVersion.current === version) setRecord({ key, text: text ?? "", ready: true }); }).catch(() => { if (active) setFailure({key,error:true}); });
    return () => { active = false; };
  }, [key]);
  useEffect(() => {
    if (record.key !== key || !record.ready || revoked.current) return;
    let active = true;
    // Serialize writes immediately so navigating away cannot cancel the last edit.
    writing.current = writing.current.catch(() => undefined).then(() => AsyncStorage.setItem(key, record.text)).then(()=>{if(active)setFailure({key,error:false});}).catch(() => {if(active)setFailure({key,error:true});});
    return () => {active=false;};
  }, [key, record]);
  return [value, setValue, failure.key===key&&failure.error, record.key===key&&record.ready] as const;
}
