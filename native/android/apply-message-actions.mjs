// Native-only overlay: notification mute opens the existing ConversationTool, never another service.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
if(process.env.VITE_NEXUS_NATIVE!=='1')throw Error('Acciones de notificaciones solo en Android.');
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');
function replace(file,from,to){const p=path.join(root,file),source=fs.readFileSync(p,'utf8');if(source.split(from).length!==2)throw Error('No coincide la integración '+file);fs.writeFileSync(p,source.replace(from,to));}
fs.copyFileSync(path.join(here,'web/NativeNotificationMute.tsx'),path.join(root,'src/features/NativeNotificationMute.tsx'));
replace('src/features/Notifications.tsx',"if(chat&&chats.some(item=>item.id===chat))onChat(chat);",`if(chat&&chats.some(item=>item.id===chat)){
 if(url.searchParams.get('section')==='mute'&&user?.uid){sessionStorage.setItem('nexus-native-mute-target',JSON.stringify({uid:user.uid,chat,at:Date.now()}));window.dispatchEvent(new Event('nexus:native-mute'));return;}
 onChat(chat);
}`);
replace('src/App.tsx',"import ChatWindow from './components/ChatWindow';","import ChatWindow from './components/ChatWindow';\nimport {NativeNotificationMute} from './features/NativeNotificationMute';");
replace('src/App.tsx','<NotificationToast/>','<NotificationToast/><NativeNotificationMute uid={currentUser.uid} chats={visibleChats}/>');
replace('src/features/ConversationTools.tsx',"<p>Silenciar notificaciones durante…</p>","<p>Los demás miembros no verán que silenciaste este chat.</p><p>Silenciar notificaciones durante…</p>");
console.log('Acciones de notificaciones Android conectadas al diálogo existente.');
