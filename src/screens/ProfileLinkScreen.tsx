import { useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import { LogIn, ShieldCheck, UsersRound } from "lucide-react-native";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../data/auth";
import type { RootStackParamList } from "../navigation";
import { isValidProfileId, savePendingProfileId } from "../services/ProfileLinkService";

export function ProfileLinkScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ProfileLink">>();
  const { user } = useAuth();
  const userId = route.params?.userId;
  useEffect(() => {
    if (!isValidProfileId(userId)) return;
    if (user) navigation.replace("UserProfile", { userId });
    else void savePendingProfileId(userId);
  }, [navigation, user, userId]);
  const signIn = () => {
    if (isValidProfileId(userId)) void savePendingProfileId(userId);
    if (user && isValidProfileId(userId)) navigation.replace("UserProfile", { userId });
    else navigation.navigate("Auth", { screen: "SignIn" });
  };
  return <LinearGradient colors={["#F5F0EB", "#EEE7FF", "#DDF5ED"]} style={styles.root}><SafeAreaView style={styles.safe}><View style={styles.card}>{isValidProfileId(userId) ? <UsersRound color="#6B38D4" size={42} /> : <ShieldCheck color="#6B38D4" size={42} />}<Text style={styles.title}>{isValidProfileId(userId) ? "Open a Peefit profile" : "Invalid profile link"}</Text><Text style={styles.text}>{isValidProfileId(userId) ? "Sign in to connect safely. Peefit will open this profile automatically after authentication." : "This link is not a valid Peefit member profile."}</Text>{isValidProfileId(userId) ? <Pressable onPress={signIn} style={styles.button}><LogIn color="#fff" size={19} /><Text style={styles.buttonText}>Sign in to continue</Text></Pressable> : <Pressable onPress={() => user ? navigation.navigate("Main", { screen: "Today" }) : navigation.navigate("Auth", { screen: "Welcome" })} style={styles.button}><Text style={styles.buttonText}>Go to Peefit</Text></Pressable>}</View></SafeAreaView></LinearGradient>;
}
const styles=StyleSheet.create({root:{flex:1},safe:{flex:1,justifyContent:"center",padding:22},card:{backgroundColor:"rgba(255,255,255,.94)",borderRadius:30,padding:28,alignItems:"center",shadowColor:"#311075",shadowOpacity:.12,shadowRadius:24,elevation:6},title:{color:"#19142B",fontSize:24,fontWeight:"900",textAlign:"center",marginTop:16},text:{color:"#665F70",fontSize:14,lineHeight:21,textAlign:"center",marginTop:9},button:{marginTop:24,height:52,borderRadius:26,paddingHorizontal:24,backgroundColor:"#6B38D4",flexDirection:"row",alignItems:"center",gap:9},buttonText:{color:"#fff",fontWeight:"900"}});
