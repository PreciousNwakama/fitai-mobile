import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { MessageReminderScheduler } from "../data/messageReminders";
import { chatT } from "../utils/chatLocalization";

const channelId="peefit-chat-reminders";
const scheduler=new MessageReminderScheduler({
  now:Date.now,storage:AsyncStorage,
  permission:async()=>{
    if(Platform.OS==="web")return false;
    if(Platform.OS==="android")await Notifications.setNotificationChannelAsync(channelId,{name:chatT("reminder"),importance:Notifications.AndroidImportance.HIGH,sound:"default"});
    const current=await Notifications.getPermissionsAsync();
    return current.granted||(await Notifications.requestPermissionsAsync()).granted;
  },
  schedule:input=>Notifications.scheduleNotificationAsync({content:{title:chatT("reminder"),body:chatT("savedMessage"),sound:"default",data:{type:"chat_reminder",userId:input.userId,threadId:input.threadId,messageId:input.messageId}},trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(input.remindAt),channelId:Platform.OS==="android"?channelId:undefined}}),
  cancel:identifier=>Notifications.cancelScheduledNotificationAsync(identifier)
});
export const scheduleChatReminder=scheduler.schedule;
