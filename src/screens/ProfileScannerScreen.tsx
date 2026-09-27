import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { ChevronLeft, QrCode, RefreshCw, ShieldCheck } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Alert, AppState, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { RootStackParamList } from "../navigation";
import { parseProfileLink } from "../services/ProfileLinkService";

export function ProfileScannerScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [permission, requestPermission] = useCameraPermissions();
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [locked, setLocked] = useState(false);
  const lockRef = useRef(false);
  useEffect(() => { const subscription = AppState.addEventListener("change", (state) => setForeground(state === "active")); return () => subscription.remove(); }, []);
  useEffect(() => { if (!permission) void requestPermission(); }, [permission, requestPermission]);
  const scan = ({ data }: BarcodeScanningResult) => {
    if (lockRef.current) return;
    lockRef.current = true;
    setLocked(true);
    const userId = parseProfileLink(data);
    if (!userId) {
      Alert.alert("Not a Peefit profile code", "Scan a QR code containing a valid peefit.com profile link.", [{ text: "Try again", onPress: reset }]);
      return;
    }
    navigation.replace("UserProfile", { userId });
  };
  const reset = () => { lockRef.current = false; setLocked(false); };
  const back = () => navigation.canGoBack() ? navigation.goBack() : navigation.navigate("Main", { screen: "Profile" });
  const openSettings = async () => { if (permission?.canAskAgain === false) await Linking.openSettings(); else await requestPermission(); };
  return <View style={styles.root}>
    {permission?.granted && foreground ? <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={locked ? undefined : scan} /> : <View style={styles.permission}><QrCode color="#6B38D4" size={44} /><Text style={styles.permissionTitle}>{foreground ? "Camera access needed" : "Scanner paused"}</Text><Text style={styles.permissionText}>{foreground ? "Allow Peefit to scan another member’s profile QR code." : "Return to Peefit to continue scanning."}</Text>{foreground ? <Pressable onPress={() => void openSettings()} style={styles.permissionButton}><Text style={styles.permissionButtonText}>{permission?.canAskAgain === false ? "Open settings" : "Allow camera"}</Text></Pressable> : null}</View>}
    <SafeAreaView style={styles.safe} pointerEvents="box-none"><View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel="Close profile scanner" onPress={back} style={styles.circle}><ChevronLeft color="#fff" size={25} /></Pressable><View><Text style={styles.title}>Scan profile</Text><Text style={styles.subtitle}>Peefit profile codes only</Text></View></View><View pointerEvents="none" style={styles.guide}><View style={styles.frame}><View style={[styles.corner, styles.topLeft]} /><View style={[styles.corner, styles.topRight]} /><View style={[styles.corner, styles.bottomLeft]} /><View style={[styles.corner, styles.bottomRight]} /><QrCode color="rgba(255,255,255,.28)" size={54} /></View><View style={styles.trust}><ShieldCheck color="#5EE3B5" size={17} /><Text style={styles.trustText}>Verification comes securely from Peefit, never from the QR code.</Text></View></View>{locked ? <Pressable onPress={reset} style={styles.retry}><RefreshCw color="#fff" size={18} /><Text style={styles.retryText}>Scan another code</Text></Pressable> : null}</SafeAreaView>
  </View>;
}

const styles = StyleSheet.create({ root:{flex:1,backgroundColor:"#111827"},safe:{flex:1,padding:18},header:{flexDirection:"row",alignItems:"center",gap:13},circle:{width:48,height:48,borderRadius:24,backgroundColor:"rgba(9,17,34,.72)",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"rgba(255,255,255,.25)"},title:{color:"#fff",fontSize:22,fontWeight:"900"},subtitle:{color:"rgba(255,255,255,.72)",fontSize:12,marginTop:2},guide:{flex:1,alignItems:"center",justifyContent:"center"},frame:{width:270,height:270,borderRadius:32,backgroundColor:"rgba(255,255,255,.08)",alignItems:"center",justifyContent:"center"},corner:{position:"absolute",width:48,height:48,borderColor:"#B99BFF"},topLeft:{left:0,top:0,borderLeftWidth:5,borderTopWidth:5,borderTopLeftRadius:26},topRight:{right:0,top:0,borderRightWidth:5,borderTopWidth:5,borderTopRightRadius:26},bottomLeft:{left:0,bottom:0,borderLeftWidth:5,borderBottomWidth:5,borderBottomLeftRadius:26},bottomRight:{right:0,bottom:0,borderRightWidth:5,borderBottomWidth:5,borderBottomRightRadius:26},trust:{marginTop:24,maxWidth:310,flexDirection:"row",alignItems:"center",gap:8,backgroundColor:"rgba(9,17,34,.72)",borderRadius:18,padding:13},trustText:{flex:1,color:"#fff",fontSize:12,lineHeight:17},retry:{alignSelf:"center",marginBottom:16,height:50,borderRadius:25,paddingHorizontal:22,backgroundColor:"#6B38D4",flexDirection:"row",alignItems:"center",gap:9},retryText:{color:"#fff",fontWeight:"800"},permission:{position:"absolute",top:0,right:0,bottom:0,left:0,alignItems:"center",justifyContent:"center",padding:30,backgroundColor:"#F5F0EB"},permissionTitle:{color:"#1A1A2E",fontSize:23,fontWeight:"900",marginTop:16},permissionText:{color:"#665F70",fontSize:14,lineHeight:21,textAlign:"center",marginTop:8},permissionButton:{marginTop:20,height:50,borderRadius:25,paddingHorizontal:24,backgroundColor:"#6B38D4",justifyContent:"center"},permissionButtonText:{color:"#fff",fontWeight:"800"} });
