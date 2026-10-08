import { Component, type ReactNode } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { chatT } from "../../utils/chatLocalization";

type Props = { visible: boolean; onClose(): void; children: ReactNode };
export class ChatDrawerBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(previous: Props) {
    if (previous.visible && !this.props.visible && this.state.failed) this.setState({ failed: false });
  }
  render() {
    if (!this.props.visible) return null;
    if (!this.state.failed) return this.props.children;
    return <Modal transparent visible animationType="fade" onRequestClose={this.props.onClose}><View style={{flex:1,justifyContent:"flex-end",backgroundColor:"rgba(20,12,29,.35)"}}><View accessibilityViewIsModal style={{backgroundColor:"#FFFDF9",padding:24,paddingBottom:40,borderTopLeftRadius:24,borderTopRightRadius:24}}><Text accessibilityRole="header" style={{fontSize:18,fontWeight:"700"}}>{chatT("chatUnavailable")}</Text><Text style={{marginVertical:12}}>{chatT("tryAgain")}</Text><Pressable accessibilityRole="button" accessibilityLabel={chatT("retry")} onPress={()=>this.setState({failed:false})} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:"#6D35DB"}}>{chatT("retry")}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={chatT("close")} onPress={this.props.onClose} style={{minHeight:48,justifyContent:"center"}}><Text>{chatT("close")}</Text></Pressable></View></View></Modal>;
  }
}
