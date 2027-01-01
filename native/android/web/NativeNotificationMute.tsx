import React,{useEffect,useState} from 'react';
import type {Chat} from '../types';
import {ConversationTool} from './ConversationTools';
import {isChatRestricted} from './chatRestrictions';
const KEY='nexus-native-mute-target';
/** A real existing mute dialog, without opening/marking the chat as read. */
export function NativeNotificationMute({uid,chats}:{uid:string;chats:Chat[]}){
 const [target,setTarget]=useState<{uid:string;chatId:string}|null>(null);
 useEffect(()=>{
  const open=()=>{try{
   const value=JSON.parse(sessionStorage.getItem(KEY)||'null');
   if(!value)return;
   if(value.uid!==uid||Date.now()-value.at>60000){sessionStorage.removeItem(KEY);return;}
   if(!chats.some(chat=>chat.id===value.chat)||isChatRestricted(uid,value.chat)||document.querySelector('.app-lock-backdrop'))return;
   sessionStorage.removeItem(KEY);setTarget({uid,chatId:value.chat});
  }catch{sessionStorage.removeItem(KEY);}};
  open();window.addEventListener('nexus:native-mute',open);window.addEventListener('nexus:app-unlocked',open);
  return()=>{window.removeEventListener('nexus:native-mute',open);window.removeEventListener('nexus:app-unlocked',open);};
 },[uid,chats]);
 const chat=target?.uid===uid?chats.find(chat=>chat.id===target.chatId):undefined;
 return chat&&!isChatRestricted(uid,chat.id)?<ConversationTool uid={uid} chat={chat} kind="mute" onClose={()=>setTarget(null)}/>:null;
}
