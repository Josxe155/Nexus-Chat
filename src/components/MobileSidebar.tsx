import LinkedDevices from '../features/LinkedDevices';
import InboxEvents from '../features/InboxEvents';
import {logoutWebSession} from '../features/webSessions';
import {SettingsDialog} from '../features/MobileSettingsControls';
import {InboxOverflow} from '../features/InboxOverflow';
import {useInboxClearance} from '../features/useInboxClearance';
import {AssistantBloom, InboxStories} from '../features/InboxStories';
import PhoneBroadcast from '../features/PhoneBroadcast';
import {ArchiveRestore,PinOff} from 'lucide-react';
import {InboxState,ArchiveNotice} from '../interface/InboxState';
import {PhoneTabIcon,PhoneMenuIcon} from '../features/PhoneIcons';
import {badgeText, inboxTime} from '../features/phoneInboxModel';
import {MessageSquarePlus} from 'lucide-react';
import ActionMenu from '../features/ActionMenu';
import {liveMessages} from '../features/liveMessages';
import {archiveBadgeCount} from '../features/messengerReferenceModel';
import PhoneInboxSearch from '../features/PhoneInboxSearch';
import PhoneLockedChats from '../features/PhoneLockedChats';
import {isChatRestricted,restrictionSettings,useRestrictionRevision,useSecretMatch} from '../features/chatRestrictions';
import {Lock} from 'lucide-react';
import ChannelsPanel from '../features/ChannelsPanel';
import {PhoneReferencePage} from '../features/PhoneReference';
import {savePreferences,getPreferences} from '../features/preferences';
import {setContactBlocked} from '../features/contactBlocking';
import PhoneNewGroup from '../features/PhoneNewGroup';
import PhoneContactsPage from '../features/PhoneContactsPage';
import TemporaryBadge from '../features/TemporaryBadge';
import {usePhoneExpressions} from '../features/PhoneExpressionSheet';
import {usePreferences} from '../features/preferences';
import ProfileQuickView from '../features/ProfileQuickView';
import {PhoneSectionSearch,SectionQuery} from '../features/PhoneSectionSearch';
import {useMobileBack} from '../features/useMobileBack';
import {StatusProvider,StatusRing,useStatuses} from '../features/StatusExperience';
import {useChatPress} from '../features/useChatPress';
import PhoneInboxAction,{type InboxPrompt} from '../features/PhoneInboxAction';
import GroupSettings from '../features/GroupSettings';
import {Trash2,Info} from 'lucide-react';
import ChatsListMenu from '../features/ChatsListMenu';
import InboxChatMenu from '../features/InboxChatMenu';
import ContactsDirectory from '../features/ContactsDirectory';
import {useMediaURLs} from '../features/mediaTransfer';
import ContactEditor from '../features/ContactEditor';
import {ConversationTool} from '../features/ConversationTools';import {clearForMe} from '../features/PersonalState';import {normalizePrivacy,savePrivacy} from '../features/privacy';
import DesktopLanding from '../features/DesktopLanding';
import NexusAssistant from '../features/NexusAssistant';
import StarredMessages from '../features/StarredMessages';
import FloatingMenu from '../features/FloatingMenu';
import {usePersonal,changeConversation,readDraft,flagId} from '../features/PersonalState';
import {MessageTick} from '../features/Receipts';
import {acknowledgeMessages,canReadReceipt} from '../features/Receipts';
import {BellOff,CornerDownRight,Check} from 'lucide-react';
import {queueNotificationEvent} from '../features/push';
import SettingsCenter from '../features/SettingsCenter';
import {uuid} from '../features/uuid';
import CallsPanel from '../features/CallsPanel';
import CommunitiesPanel from '../features/CommunitiesPanel';
import StatusPanel from '../features/StatusPanel';
import AppearancePanel from '../features/Appearance';
import SoundSettings from '../features/Sounds';
import SupportPanel from '../features/SupportCenter';
import {createPortal} from 'react-dom';
import MediaLibrary from '../features/MediaLibrary';
import DeviceSettings from '../features/DeviceSettings';
import React,{useEffect,useState,useRef} from 'react';
import {collection,doc,getDocs,onSnapshot,orderBy,query,where,limit,setDoc,writeBatch,serverTimestamp,deleteDoc,startAfter,runTransaction,increment} from 'firebase/firestore';
import {sendPasswordResetEmail} from 'firebase/auth';
import {db,auth} from '../firebase';
import {Chat,UserProfile} from '../types';
import type {SidebarProps} from './Sidebar';
import WorkspaceHub,{Tab} from '../features/WorkspaceHub';
import {avatar} from '../features/avatar';
import {useRealtime} from '../features/RealtimeProvider';
import {MessageCircle,Radio,Users,Phone,Video,MoreVertical,Search,ArrowLeft,Plus,Archive,Pin,ChevronDown,Settings,Calendar,CheckCheck,Send,Star,Monitor,User,LogOut,X,Palette,Shield,Bell,HardDrive,Accessibility,KeyRound,Images,MessageSquare,HelpCircle,Camera} from 'lucide-react';
type Screen='locked'|'chats'|'contacts'|'archived'|'settings'|'saved'|'calls'|'profile'|'assistant'|'library';
export default function MobileSidebar(p:SidebarProps&{desktop?:boolean}){return <StatusProvider chats={p.chats} user={p.currentUser} users={p.users} mobile={!p.desktop}><MobileSidebarContent {...p}/></StatusProvider>;}
function MobileSidebarContent(p:SidebarProps&{desktop?:boolean}){
 const statuses=useStatuses();
 const [quickProfile,setQuickProfile]=useState<Chat|null>(null);

 const pendingProfileInfo=useRef<string|null>(null);

 useEffect(()=>{const url=new URL(location.href);if(url.searchParams.get('view')==='status'){openHub('status');setNav('status');if(url.searchParams.get('compose')==='text')statuses.create('text');url.searchParams.delete('view');url.searchParams.delete('compose');history.replaceState(null,'',url.pathname+url.search+url.hash);}},[]);
 const [leavingGroup,setLeavingGroup]=useState<Chat|null>(null);
 const press=useChatPress((id,x,y)=>{
  if(phoneInbox){
   // The toolbar reflows the list. Consume the release even if it lands on a different row.
   press.consume(id);
   const guard=new AbortController();
   const stop=()=>guard.abort();
   window.addEventListener('click',event=>{
    if(event.detail){event.preventDefault();event.stopImmediatePropagation()}
    stop();
   },{capture:true,signal:guard.signal});
   window.addEventListener('pointerdown',stop,{capture:true,signal:guard.signal});
   window.addEventListener('pointercancel',stop,{capture:true,signal:guard.signal});
   window.setTimeout(stop,1800);
   selectRow(id);return;
  }
  setChatMenuAt({x,y});setSelected(id);
 });
 const [tool,setTool]=useState<{chat:Chat;kind:'mute'|'lists'|'temporary'}|null>(null),[filterMenu,setFilterMenu]=useState<{x:number;y:number}|null>(null),[selectingChats,setSelectingChats]=useState(false),[selectedChats,setSelectedChats]=useState<string[]>([]);
 const personal=usePersonal();const [listMenu,setListMenu]=useState(false),[chatMenuAt,setChatMenuAt]=useState({x:0,y:0}),[draftRevision,setDraftRevision]=useState(0);useEffect(()=>{const update=()=>setDraftRevision(value=>value+1);window.addEventListener('nexus:draft',update);return()=>window.removeEventListener('nexus:draft',update);},[]);
 const [storiesOpen,setStoriesOpen]=useState(false);
 const [inboxSearch,setInboxSearch]=useState(false),[folderAuthorized,setFolderAuthorized]=useState(false);
 const [archiveSettings,setArchiveSettings]=useState(false);
 const [settingsSection,setSettingsSection]=useState('');
 const [broadcast,setBroadcast]=useState(false);
 const [screen,setScreen]=useState<Screen>('chats'),[nav,setNav]=useState('chats'),[menu,setMenu]=useState(false),[search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [hub,setHub]=useState<{tab:Tab;kind?:'group'|'community';create?:boolean}|null>(null),[selected,setSelected]=useState<string|null>(null),[saved,setSaved]=useState<any[]>([]),[privateDocs,setPrivateDocs]=useState<any[]>([]);
 const [name,setName]=useState(p.currentUser.nombre),[bio,setBio]=useState(p.currentUser.bio),[photo,setPhoto]=useState(p.currentUser.foto);
 const [statusCamera,setStatusCamera]=useState(false);
 const desktop=!!p.desktop;const [portal,setPortal]=useState<HTMLElement|null>(null);const widePanel=desktop&&(!!hub||!['chats','contacts','archived'].includes(screen));
 useEffect(()=>{setPortal(document.getElementById('workspace-detail-host'));},[]);
 useEffect(()=>{document.querySelector('.nexus-workspace')?.classList.toggle('has-desktop-panel',widePanel);return()=>document.querySelector('.nexus-workspace')?.classList.remove('has-desktop-panel');},[widePanel]);
 const [expiryClock,setExpiryClock]=useState(Date.now());useEffect(()=>{const next=Math.min(...p.chats.map(chat=>chat.lastMessage?.expiresAt||Infinity).filter(time=>time>Date.now()));if(Number.isFinite(next)){const timer=setTimeout(()=>setExpiryClock(Date.now()),Math.min(2147483647,Math.max(1,next-Date.now()+20)));return()=>clearTimeout(timer);}},[p.chats,expiryClock]);
 useEffect(()=>{const update=(event:Event)=>{const next=(event as CustomEvent).detail;if(next?.uid===p.currentUser.uid)p.onUserChange?.(next);};window.addEventListener('nexus:profile-update',update);return()=>window.removeEventListener('nexus:profile-update',update);},[p.currentUser.uid,p.onUserChange]);
 const rt=useRealtime();const uid=p.currentUser.uid;const groupPhotos=useMediaURLs(p.chats.filter(chat=>chat.photoURL).map(chat=>({id:chat.id,fileUrl:chat.photoURL,force:true,fileSize:1})),uid);
 const phone=usePhoneExpressions(),chatPreferences=usePreferences(uid).chat;
 const restrictionRevision=useRestrictionRevision(),secretMatch=useSecretMatch(uid,search),restrictionOptions=restrictionSettings(uid),restrictedIds=p.chats.filter(chat=>chat.kind!=='channel'&&isChatRestricted(uid,chat.id)).map(chat=>chat.id);
 const archivedMessages=useRef(new Map<string,number>()),archiveAccount=useRef(uid);
 useEffect(()=>{
  if(archiveAccount.current!==uid){archivedMessages.current.clear();archiveAccount.current=uid;}
  const previous=archivedMessages.current,next=new Map<string,number>();
  for(const chat of p.chats){
   const latest=chat.lastMessage,stamp=latest?.timestamp||0,seen=previous.get(chat.id);
   next.set(chat.id,Math.max(stamp,seen||0));
   if(phone&&!desktop&&chatPreferences.keepArchived===false&&chat.kind!=='channel'&&chat.archived?.[uid]&&seen!==undefined&&stamp>seen&&latest?.senderId!==uid&&(chat.unreadCount?.[uid]||0)>0){
    void setDoc(doc(db,'chats',chat.id),{archived:{[uid]:false}},{merge:true}).catch(()=>setError('No se pudo sacar el chat de Archivados.'));
   }
  }
  archivedMessages.current=next;
 },[uid,phone,desktop,p.chats,chatPreferences.keepArchived]);
 useEffect(()=>onSnapshot(collection(db,'users',uid,'private'),s=>setPrivateDocs(s.docs.map(d=>({id:d.id,...d.data()}))),()=>{}),[uid]);
 const perform=async(fn:()=>Promise<void>)=>{setError('');setBusy(true);try{await fn();}catch(e){setError(e instanceof Error?e.message:'No se pudo completar la acción.');}finally{setBusy(false);}};
 useMobileBack(!desktop&&(screen!=='chats'||!!hub),()=>{setScreen('chats');setHub(null);setNav('chats');},10);
 useMobileBack(!desktop&&(menu||!!selected||selectingChats||!!filterMenu),()=>{setMenu(false);setSelected(null);setSelectingChats(false);setFilterMenu(null);},80);
 const open=(s:Screen)=>{setInboxSearch(false);setScreen(s);if(s==='settings')setSettingsSection('');setHub(null);setMenu(false);setSearch('');setError('');};
 useEffect(()=>{const id=pendingProfileInfo.current;if(id&&p.activeChatId===id&&!quickProfile){pendingProfileInfo.current=null;const timer=setTimeout(()=>window.dispatchEvent(new CustomEvent('nexus:contact-info',{detail:id})),0);return()=>clearTimeout(timer);}},[p.activeChatId,quickProfile]);
 const chooseChat=(id:string)=>{if(personal.conversations[id]?.unread)changeConversation(uid,id,{unread:false}).catch(()=>{});open('chats');setNav('chats');p.onChatSelect(id);};
 useEffect(()=>{const listener=(e:Event)=>{const detail=(e as CustomEvent).detail;if(detail==='assistant'){open('assistant');setNav('assistant');}else if(detail==='contacts'){open('contacts');setNav('chats');}else if(detail==='status')openHub('status');else if(detail?.screen==='chats'&&typeof detail.chatId==='string'){open('chats');setNav('chats');p.onChatSelect(detail.chatId);}else if(detail?.screen==='settings'){open('settings');setNav('settings');setSettingsSection(detail.section||'');}};window.addEventListener('nexus:navigate',listener);return()=>window.removeEventListener('nexus:navigate',listener);},[]);
 const openHub=(tab:Tab,kind?:'group'|'community')=>{setStatusCamera(false);setHub({tab,kind});setMenu(false);setError('');};
 const phoneInbox=phone&&!desktop;
 const menuAnchor=useRef<HTMLButtonElement>(null);
 const inChats=phoneInbox&&screen==='chats'&&!hub;
 const clearance=useInboxClearance(inChats&&!selectingChats);
 useEffect(()=>{if(!inChats||selectingChats)setStoriesOpen(false)},[inChats,selectingChats]);
 const sectionLabel=phoneInbox?(hub?.tab==='status'?'Buscar estados y canales':hub?.kind==='community'?'Buscar comunidades':!hub&&screen==='calls'?'Buscar en llamadas':''):'';
 const [sectionText,setSectionText]=useState<string|null>(null);
 useEffect(()=>setSectionText(null),[sectionLabel]);
 const searchingSection=!!sectionLabel&&sectionText!==null;
 const [inboxNow,setInboxNow]=useState(Date.now);
 useEffect(()=>{
  if(!phoneInbox)return;
  const now=Date.now(),tomorrow=new Date(now);
  tomorrow.setHours(24,0,0,0);
  const deadlines=p.chats.flatMap(c=>Object.values(c.typing||{})).filter(t=>t>now);
  const next=deadlines.reduce((a,b)=>Math.min(a,b),tomorrow.getTime());
  const refresh=()=>setInboxNow(Date.now());
  const timer=setTimeout(refresh,next-now+50);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',refresh);};
 },[phoneInbox,p.chats,inboxNow]);
 const contact=(c:Chat)=>c.kind==='group'||c.kind==='channel'?{nombre:c.title||'Grupo',foto:groupPhotos[c.id]||'',username:''}:p.users.find(u=>c.participants.includes(u.uid)&&u.uid!==uid)||(c.participants.length===1?{...p.currentUser,nombre:p.currentUser.nombre+' (Tú)'}:{nombre:'Usuario no disponible',foto:'',username:''});
 const archived=p.chats.filter(c=>c.kind!=='channel'&&!restrictedIds.includes(c.id)&&c.archived?.[uid]);
 const customLists=privateDocs.find(item=>item.id==='chat-lists')?.lists||[];
 const visible=p.chats.filter(c=>c.kind!=='channel'&&!restrictedIds.includes(c.id)).filter(c=>(screen==='archived'?!!c.archived?.[uid]:!c.archived?.[uid])&&(filter!=='unread'||(c.unreadCount?.[uid]||0)>0||personal.conversations[c.id]?.unread)&&(filter!=='favorites'||personal.conversations[c.id]?.favorite)&&(filter!=='groups'||c.kind==='group')&&(!filter.startsWith('list:')||(customLists.find((list:any)=>'list:'+list.id===filter)?.chats||[]).includes(c.id))&&(contact(c).nombre+' '+(c.lastMessage?.content||'')).toLowerCase().includes(search.toLowerCase())).sort((a,b)=>Number(!!b.pinned?.[uid])-Number(!!a.pinned?.[uid])||(b.lastMessage?.timestamp||b.createdAt)-(a.lastMessage?.timestamp||a.createdAt));
 const [readProgress,setReadProgress]=useState('');
 useEffect(()=>{if(!readProgress||busy)return;const timer=setTimeout(()=>setReadProgress(''),2400);return()=>clearTimeout(timer)},[busy,readProgress]);
 const markAll=()=>perform(async()=>{
   setReadProgress('Marcando como leídos…');
   try{
   const before=Date.now();
   let count=0;
   for(const chat of p.chats){
    setReadProgress('Marcando como leídos · '+(++count)+' de '+p.chats.length);
    let cursor:any;
    for(;;){
      const constraints:any[]=[
        where('timestamp','>=',chat.historyStartsAt?.[uid]||0),
        where('timestamp','<=',before),orderBy('timestamp','desc'),limit(100)
      ];
      if(cursor)constraints.push(startAfter(cursor));
      const snapshot=await getDocs(liveMessages(collection(db,'chats',chat.id,'messages'),...constraints));
      const messages=snapshot.docs.map(document=>({...document.data(),id:document.id})as any);
      await acknowledgeMessages(chat,uid,messages,canReadReceipt(chat,p.currentUser,p.users));
      if(snapshot.docs.length<100)break;
      cursor=snapshot.docs.at(-1);
    }
    const unchanged=await runTransaction(db,async tx=>{
      const ref=doc(db,'chats',chat.id),snapshot=await tx.get(ref);
      if((snapshot.data()?.lastMessage?.timestamp||0)>Math.min(before,chat.lastMessage?.timestamp||0))return false;
      tx.update(ref,{['unreadCount.'+uid]:0});
      return true;
    });
    if(unchanged&&personal.conversations[chat.id]?.unread)await changeConversation(uid,chat.id,{unread:false});
   }
   setReadProgress('Lectura actualizada');setListMenu(false);
   }catch(error){setReadProgress('');throw error}
 });
 const openSaved=()=>{open('saved');setListMenu(false);};
 const title=hub?({spaces:hub.kind==='community'?'Comunidades':'Nuevo grupo',status:'Novedades',search:'Buscar'}[hub.tab]):({chats:'Nexus Chat',contacts:'Contactos',archived:'Archivados',settings:'Ajustes',saved:phoneInbox?'Destacado':'Mensajes destacados',calls:'Llamadas',profile:'Tu perfil',assistant:'Nexus AI',library:'Contenido multimedia'}[screen]);
 const calls=privateDocs.filter(d=>d.id.startsWith('call-')).sort((a,b)=>b.startedAt-a.startedAt);const unreadChats=p.chats.filter(c=>c.kind!=='channel'&&!c.archived?.[uid]&&(c.unreadCount?.[uid]||0)>0).length;const unreadArchived=archived.filter(c=>(c.unreadCount?.[uid]||0)>0).length;const archivedBadge=archiveBadgeCount(archived,uid,chatPreferences.keepArchived!==false,Object.entries(personal.conversations).filter(([,state])=>state.unread).map(([id])=>id));const missedCalls=calls.filter(c=>c.direction==='incoming'&&c.status==='missed'&&!c.seen).length;
 useEffect(()=>{if(screen==='calls')calls.filter(c=>c.direction==='incoming'&&c.status==='missed'&&!c.seen).forEach(c=>setDoc(doc(db,'users',uid,'private',c.id),{seen:true},{merge:true}).catch(()=>{}));},[screen,privateDocs]);
 const phoneUnread=phoneInbox?p.chats.filter(c=>c.kind!=='channel'&&!c.archived?.[uid]&&!restrictedIds.includes(c.id)&&
  ((c.unreadCount?.[uid]||0)>0||personal.conversations[c.id]?.unread)).length:0;
 const archiveRow=!desktop&&screen==='chats'&&archived.length>0&&<button className="archive-row" onClick={()=>{setFilter('all');open('archived');}}><Archive size={22}/><strong>Archivados</strong><span>{archivedBadge||''}</span></button>;
 const selection=visible.filter(chat=>selectedChats.includes(chat.id));
 const allPinned=selection.length>0&&selection.every(c=>c.pinned?.[uid]);
 const allMuted=selection.length>0&&selection.every(c=>(personal.conversations[c.id]?.mutedUntil||0)>Date.now());
 const [inboxPrompt,setInboxPrompt]=useState<InboxPrompt|null>(null);
 function cancelSelection(){setSelectionOpen(false);setSelectedChats([]);setSelectingChats(false)}
 function selectRow(id:string){
  if(busy)return;
  const next=!selectingChats?[id]:selectedChats.includes(id)?selectedChats.filter(key=>key!==id):[...selectedChats,id];
  setSelectedChats(next);setSelectingChats(next.length>0);
 }
 useEffect(()=>{setSelectedChats([]);setSelectingChats(false);setInboxPrompt(null)},[screen,hub?.tab,uid]);
 function applySelection(action:'pin'|'remove'|'mute'|'archive'){
  if(!selection.length||busy)return;
  if(phoneInbox&&(action==='remove'||(action==='mute'&&!allMuted))){
    setSelectionOpen(false);setInboxPrompt({kind:action,chats:selection});return;
  }
  if(action==='remove'&&!confirm('¿Eliminar los chats seleccionados solo para ti?'))return;
  if(action==='mute'&&!allMuted&&!confirm('¿Silenciar los chats seleccionados durante 8 horas?'))return;
  void perform(async()=>{
   for(const chat of selection){
    if(action==='pin'&&!!chat.pinned?.[uid]===allPinned)await p.onTogglePin(chat.id);
    if(action==='archive')await p.onToggleArchive(chat.id);
    if(action==='remove')await p.onDeleteChat(chat.id);
    if(action==='mute'&&(allMuted||(personal.conversations[chat.id]?.mutedUntil||0)<=Date.now()))
     await changeConversation(uid,chat.id,{mutedUntil:allMuted?0:Date.now()+8*3600000});
   }
   cancelSelection();
  });
 }
 const showInboxMenu=inChats||(phoneInbox&&!hub&&screen==='archived');
 const menuSettings=(section:string)=>{
   open('settings');
   setSettingsSection(section);
 };
 const [devicesOpen,setDevicesOpen]=useState(false);
 const [eventsOpen,setEventsOpen]=useState(false);
 const inboxEntries=screen==='archived'
   ? [{label:'Ajustes de archivado',action:()=>setArchiveSettings(true)}]
   : [
     {label:'Nuevo grupo',action:()=>openHub('spaces','group')},
     {label:'Nueva comunidad',action:()=>setHub({tab:'spaces',kind:'community',create:true})},
     {label:'Listas de difusión',action:()=>setBroadcast(true)},
     {label:'Dispositivos vinculados',notice:true,action:()=>setDevicesOpen(true)},
     {label:'Destacado',action:openSaved},
     {label:'Marcar todos como leídos',disabled:busy,action:markAll},
     {label:'Privacidad de estados',action:()=>menuSettings('statusPrivacy')},
     {label:'Eventos',action:()=>setEventsOpen(true)},
     {label:'Ajustes',action:()=>open('settings')},
   ];
 function runChatAction(c:Chat,action:string,value?:any){
 if(phoneInbox&&(action==='clear'||action==='new-list'||action==='leave'||action==='delete'||action==='block')){
  setSelected(null);setInboxPrompt({kind:action==='delete'?'remove':action,chats:[c]});return;
 }
 if(action==='leave'){setLeavingGroup(c);setSelected(null);return;}if(action==='restrict'){sessionStorage.setItem('nexus-restrict-chat',c.id);chooseChat(c.id);setTimeout(()=>window.dispatchEvent(new Event('nexus:restrict:'+c.id)),0);setSelected(null);return;}if(action==='close'){window.dispatchEvent(new Event('nexus:close-chat'));setSelected(null);return;}if(action==='new-list'){setTool({chat:c,kind:'lists'});setSelected(null);return;}perform(async()=>{if(action==='archive')await p.onToggleArchive(c.id);if(action==='pin')await p.onTogglePin(c.id);if(action==='favorite')await changeConversation(uid,c.id,{favorite:!personal.conversations[c.id]?.favorite});if(action==='mute'||action==='unmute')await changeConversation(uid,c.id,{mutedUntil:action==='unmute'?0:value?Date.now()+Number(value):0});if(action==='list')await setDoc(doc(db,'users',uid,'private','chat-lists'),{lists:customLists.map((list:any)=>list.id===value?{...list,chats:[...new Set([...list.chats,c.id])]}:list)});if(action==='unread'){const unread=!((c.unreadCount?.[uid]||0)>0||personal.conversations[c.id]?.unread);await changeConversation(uid,c.id,{unread});if(!unread)await setDoc(doc(db,'chats',c.id),{unreadCount:{[uid]:0}},{merge:true});}if(action==='clear'&&confirm('¿Vaciar este chat solo para ti?'))await clearForMe(uid,c);if(action==='delete'&&confirm('¿Eliminar este chat solo para ti?'))await p.onDeleteChat(c.id);if(action==='block'){const target=c.participants.find(id=>id!==uid);if(!target||c.kind==='group')throw Error('Puedes bloquear personas desde su información de contacto.');const blocked=p.currentUser.privacy?.blockedIds?.includes(target);if(!confirm(blocked?'¿Desbloquear a este contacto?':'¿Bloquear a este contacto?'))return;p.onUserChange?.(await setContactBlocked(p.currentUser,target,!blocked,c.id));}setSelected(null);});}
 const [shortcut,setShortcut]=useState('');
 const [copyFailed,setCopyFailed]=useState(false);
 const selectionAnchor=useRef<HTMLButtonElement>(null);
 const [selectionOpen,setSelectionOpen]=useState(false);
 useMobileBack(selectionOpen,()=>setSelectionOpen(false),105);
 useEffect(()=>{if(!selectingChats||!selection.length)setSelectionOpen(false)},[selectingChats,selection.length]);
 function selectionEntries(){
   const all={label:'Seleccionar todos',action:()=>setSelectedChats(visible.map(c=>c.id))};
   const c=selection[0];
   const unread=(chat:Chat)=>(chat.unreadCount?.[uid]||0)>0||!!personal.conversations[chat.id]?.unread;
   const markRead=selection.some(unread);
   const mark={label:markRead?'Marcar como leído':'Marcar como no leído',action:()=>perform(async()=>{
     for(const chat of selection){
       if(unread(chat)!==markRead)continue;
       await changeConversation(uid,chat.id,{unread:!markRead});
       if(markRead)await setDoc(doc(db,'chats',chat.id),{unreadCount:{[uid]:0}},{merge:true});
     }
     cancelSelection();
   })};
   if(selection.length>1)return [mark,all];
   const group=c.kind==='group';
   const other=c.participants.find(id=>id!==uid);
   const run=(action:string)=>()=>{if(phoneInbox&&['clear','new-list','leave','block'].includes(action))setSelectionOpen(false);else cancelSelection();runChatAction(c,action)};
   return [
     ...(group?[{label:'Salir del grupo',action:run('leave')}]:[]),
     {label:'Crear acceso directo',action:()=>{
       const link=location.origin+'/?chat='+encodeURIComponent(c.id);
       cancelSelection();setCopyFailed(false);setShortcut(link);
     }},
     {label:group?'Info. del grupo':'Ver contacto',action:()=>{
       cancelSelection();
       sessionStorage.setItem('nexus-open-contact',c.id);
       chooseChat(c.id);
       window.dispatchEvent(new Event('nexus:contact-info'));
     }},
     mark,all,
     {label:'Restringir chat',action:run('restrict')},
     {label:personal.conversations[c.id]?.favorite?'Quitar de Favoritos':'Añadir a Favoritos',action:run('favorite')},
     {label:'Añadir a lista',action:run('new-list')},
     {label:'Vaciar chat',action:run('clear')},
     ...(!group&&other?[{label:p.currentUser.privacy?.blockedIds?.includes(other)?'Desbloquear':'Bloquear',action:run('block')}]:[]),
   ];
 }
 const selectionBar=<div className="nx-selection" role="toolbar" aria-label="Acciones de chats">
  <button aria-label="Cancelar selección de chats" onClick={cancelSelection}><ArrowLeft/></button>
  <strong aria-live="polite">{selection.length}</strong>
  {screen!=='archived'&&<button disabled={busy} aria-label={allPinned?'Desfijar chats':'Fijar chats'} onClick={()=>applySelection('pin')}>{allPinned?<PinOff/>:<Pin/>}</button>}
  <button disabled={busy} aria-label="Eliminar chats seleccionados para mí" onClick={()=>applySelection('remove')}><Trash2/></button>
  {screen!=='archived'&&<button disabled={busy} aria-label={allMuted?'Activar avisos':'Silenciar chats'} onClick={()=>applySelection('mute')}>{allMuted?<BellOff/>:<Bell/>}</button>}
  <button disabled={busy} aria-label={screen==='archived'?'Desarchivar chats':'Archivar chats seleccionados'} onClick={()=>applySelection('archive')}>{screen==='archived'?<ArchiveRestore/>:<Archive/>}</button>
  {!!selection.length&&<button ref={selectionAnchor} aria-label="Más opciones del chat" aria-haspopup="menu"
    aria-expanded={selectionOpen} disabled={busy} onClick={()=>setSelectionOpen(true)}><MoreVertical/></button>}
  {selectionOpen&&selectionAnchor.current&&selection.length>0&&
    <InboxOverflow label="Acciones del chat" anchor={selectionAnchor.current} uid={uid}
      entries={selectionEntries()} close={()=>setSelectionOpen(false)}/>}
 </div>;
 const askFromInbox=(query:string)=>{
  const key='nexus-ai-draft:'+uid;
  try{
   const previous=localStorage.getItem(key);
   if(previous&&previous!==query&&!window.confirm('¿Reemplazar el borrador de Nexus AI con tu búsqueda?'))return;
   localStorage.setItem(key,query);
   open('assistant');
  }catch{window.alert('No se pudo guardar el borrador en este navegador.');}
 };
 const [aiFavorite,setAiFavorite]=useState(false),[aiLists,setAiLists]=useState<string[]>([]);
 useEffect(()=>{
  if(!phoneInbox)return;
  const sync=()=>{try{setAiFavorite(localStorage.getItem('nexus-ai-star:'+uid)==='1');const ids=JSON.parse(localStorage.getItem('nexus-ai-lists:'+uid)||'[]');setAiLists(Array.isArray(ids)?ids:[])}catch{setAiLists([]);setAiFavorite(false)}};
  sync();
  const url=new URL(location.href);
  if(url.searchParams.get('assistant')==='1'){url.searchParams.delete('assistant');history.replaceState(history.state,'',url);open('assistant')}
  window.addEventListener('nexus:assistant-favorite',sync);
  return()=>window.removeEventListener('nexus:assistant-favorite',sync);
 },[phoneInbox,uid]);
 const showAiFavorite=phoneInbox&&screen==='chats'&&((filter==='favorites'&&aiFavorite)||(filter.startsWith('list:')&&aiLists.includes(filter.slice(5))))&&(!search||'nexus ai'.includes(search.toLowerCase()));
 const inboxContent=(<>
 {phoneInbox&&screen==='chats'&&!hub&&!selectingChats&&<div className="inbox-overview">
  <InboxStories expanded={storiesOpen} toggle={()=>setStoriesOpen(open=>!open)}/>
  <button className="inbox-search" aria-label="Buscar chats" onClick={()=>setInboxSearch(true)}>
   <Search size={20}/>Preguntar a Nexus AI o buscar
  </button>
 </div>}
 {selectingChats&&!phoneInbox&&<div className="inbox-selection-toolbar"><button aria-label="Cancelar selección de chats" onClick={()=>{setSelectingChats(false);setSelectedChats([]);}}><X size={18}/></button><strong>{selectedChats.length} chats</strong><button aria-label="Archivar chats seleccionados" disabled={!selectedChats.length} onClick={()=>perform(async()=>{for(const id of selectedChats)if(!p.chats.find(chat=>chat.id===id)?.archived?.[uid])await p.onToggleArchive(id);setSelectingChats(false);setSelectedChats([]);})}><Archive size={18}/></button><button aria-label="Eliminar chats seleccionados para mí" disabled={!selectedChats.length} onClick={()=>{if(confirm('¿Eliminar estas conversaciones solo para ti?'))perform(async()=>{for(const id of selectedChats)await p.onDeleteChat(id);setSelectingChats(false);setSelectedChats([]);});}}><X size={18}/></button></div>}{(!phoneInbox||!selectingChats)&&(screen!=='archived'||desktop)&&<div className="mobile-filters">{[...([['all','Todos'],['unread','No leídos'],['favorites','Favoritos'],['groups','Grupos']]),...customLists.map((list:any)=>['list:'+list.id,list.name])].filter(([id])=>!desktop||['all','unread','favorites'].includes(id)).map(([id,label])=><button key={id} aria-pressed={filter===id} onContextMenu={event=>{if(!id.startsWith('list:'))return;event.preventDefault();event.stopPropagation();open('settings');setSettingsSection('lists');}} onClick={()=>setFilter(id)}>{label}</button>)}{desktop&&<button aria-label="Más filtros de chats" onClick={event=>{const rect=event.currentTarget.getBoundingClientRect();setFilterMenu({x:rect.left,y:rect.bottom+5});}}><ChevronDown size={17}/></button>}{filterMenu&&<FloatingMenu at={filterMenu} label="Filtros de chats" onClose={()=>setFilterMenu(null)}><button onClick={()=>{setFilter('groups');setFilterMenu(null);}}>Grupos</button>{customLists.map((list:any)=><button key={list.id} onClick={()=>{setFilter('list:'+list.id);setFilterMenu(null);}}>{list.name}</button>)}<button onClick={()=>{setFilterMenu(null);open('settings');setSettingsSection('lists');}}>Administrar listas</button></FloatingMenu>}{!desktop&&<button aria-label="Crear lista de chats" title="Crear lista de chats" onClick={()=>{open('settings');setSettingsSection('listCreate');}}><Plus size={16}/></button>}</div>}{screen==='chats'&&restrictedIds.length>0&&(!restrictionOptions.hidden||secretMatch)&&<button className="phone-restricted-row" onClick={()=>{setFolderAuthorized(secretMatch);setScreen('locked');}}><Lock size={18}/><strong>Chats restringidos</strong></button>}{chatPreferences.keepArchived!==false&&archiveRow}
 <div ref={clearance.list} className="mobile-chat-list">{showAiFavorite&&<button className="pa-inbox" disabled={selectingChats} onClick={()=>open('assistant')}><AssistantBloom/>Nexus AI</button>}{visible.map(c=>{
 const u=contact(c);
 const draft=readDraft(uid,c.id);
 const typing=phoneInbox&&!draft&&(!c.kind||c.kind==='direct')&&'uid' in u&&u.uid!==uid&&u.online&&(c.typing?.[u.uid]||0)>Math.max(inboxNow,Date.now());
 return <article data-unread={!!c.unreadCount?.[uid]||!!personal.conversations[c.id]?.unread} className={"mobile-chat-row"+(p.activeChatId===c.id?" is-active":"")} key={c.id} onPointerDown={event=>press.down(event,c.id)} onPointerMove={press.move} onPointerUp={press.cancel} onPointerCancel={press.cancel} onKeyDown={event=>{if(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10')){event.preventDefault();const rect=event.currentTarget.getBoundingClientRect();setChatMenuAt({x:rect.left+20,y:rect.top+20});setSelected(c.id);}}} onContextMenu={event=>{event.preventDefault();event.stopPropagation();if(phoneInbox&&typeof PointerEvent!=='undefined'&&event.nativeEvent instanceof PointerEvent&&event.nativeEvent.pointerType==="touch")return;setChatMenuAt({x:event.clientX,y:event.clientY});setSelected(c.id);}}><button className="mobile-chat-open" aria-pressed={phoneInbox&&selectingChats?selectedChats.includes(c.id):undefined} onClick={()=>{if(press.consume(c.id))return;if(phoneInbox&&selectingChats)selectRow(c.id);else if(selectingChats)setSelectedChats(previous=>previous.includes(c.id)?previous.filter(id=>id!==c.id):[...previous,c.id]);else chooseChat(c.id);}}>{selectingChats&&<span className={phoneInbox?"nx-check":"inbox-select-mark"} aria-label={selectedChats.includes(c.id)?'Chat seleccionado':'Chat sin seleccionar'}>{selectedChats.includes(c.id)?'✓':'○'}</span>}<span className="chat-list-avatar">{c.kind!=='group'&&c.kind!=='channel'&&statuses?.groups.find((g:any)=>g.owner===(c.participants.find(id=>id!==uid)||uid))?<StatusRing group={statuses.groups.find((g:any)=>g.owner===(c.participants.find(id=>id!==uid)||uid))} size={48}/>:<img src={avatar(u.foto)} alt="" referrerPolicy="no-referrer"/>}{!!c.disappearingMs&&<TemporaryBadge/>}</span><span><strong>{u.nombre}</strong>{typing?<small className="inbox-typing">escribiendo…</small>:<small>{!draft&&c.lastMessage?.senderId===uid&&p.latestMessages?.[c.id]&&<MessageTick message={p.latestMessages[c.id]} chat={c} readAllowed={canReadReceipt(c,p.currentUser,p.users)}/>}{draft?<><em className="draft-label">Borrador: </em>{draft}</>:personal.flags[flagId(c.id,c.lastMessage?.id||'')]?.hidden?'Mensaje eliminado':c.lastMessage?.expiresAt&&c.lastMessage.expiresAt<=Math.max(expiryClock,Date.now())?'Mensaje temporal caducado':c.lastMessage?.content||'Inicia una conversación'}</small>}</span><aside><time>{c.lastMessage?phoneInbox?inboxTime(c.lastMessage.timestamp,inboxNow):new Date(c.lastMessage.timestamp).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hour12:desktop?undefined:false}):''}</time><span className="chat-row-meta">{(personal.conversations[c.id]?.mutedUntil||0)>Date.now()&&<BellOff size={14}/ >}{c.pinned?.[uid]&&<Pin size={13}/ >}{!!c.unreadCount?.[uid]&&<b aria-label={c.unreadCount[uid]+' mensajes sin leer'}>{phoneInbox?badgeText(c.unreadCount[uid]):c.unreadCount[uid]}</b>}{!c.unreadCount?.[uid]&&personal.conversations[c.id]?.unread&&<b className="unread-dot" aria-label="Chat sin leer"/>}</span></aside></button>{!selectingChats&&<button className="chat-profile-hit" aria-label={'Ver perfil de '+u.nombre} onPointerDown={event=>event.stopPropagation()} onContextMenu={event=>{event.preventDefault();event.stopPropagation();}} onClick={event=>{event.stopPropagation();setQuickProfile(c);}}/>}{selected===c.id&&<FloatingMenu at={chatMenuAt} label="Acciones del chat" onClose={()=>setSelected(null)}><InboxChatMenu group={c.kind==='group'} archived={!!c.archived?.[uid]} pinned={!!c.pinned?.[uid]} unread={!!c.unreadCount?.[uid]||!!personal.conversations[c.id]?.unread} favorite={!!personal.conversations[c.id]?.favorite} muted={(personal.conversations[c.id]?.mutedUntil||0)>Date.now()} lists={customLists} onAction={(action,value)=>runChatAction(c,action,value)}/></FloatingMenu>}</article>;})}</div>{!visible.length&&!showAiFavorite&&<InboxState archived={screen==='archived'} query={search} filter={filter}
 onReset={()=>{if(!search.trim()&&filter==='all')open('chats');setSearch('');setFilter('all')}}
 onContacts={()=>open('contacts')} onAsk={desktop?undefined:()=>askFromInbox(search.trim())}/>}{chatPreferences.keepArchived===false&&archiveRow}</>);
 const [showContactEditor,setShowContactEditor]=useState(false);
 if(screen==='locked')return <PhoneLockedChats user={p.currentUser} users={p.users} chats={p.chats} authorized={folderAuthorized} onBack={()=>{open('chats');setFolderAuthorized(false);}} onSelect={id=>{setFolderAuthorized(false);chooseChat(id);}}/>;
 if(phoneInbox&&hub?.kind==='group')return <PhoneNewGroup user={p.currentUser} users={p.users} chats={p.chats} onBack={()=>open('chats')} onCreated={chooseChat}/>;
 if(phone&&!desktop&&screen==='contacts'&&!hub)return <PhoneContactsPage user={p.currentUser} users={p.users} chats={p.chats} onBack={()=>{open('chats');setNav('chats');}} onSelect={async id=>{await p.onCreateChat(id);open('chats');setNav('chats');}} onSelectChat={chooseChat} onStatus={()=>{openHub('status');setNav('status');statuses.create('text');}} onSetting={section=>{open('settings');setSettingsSection(section);}}/>;
 const body=(<div key={screen+':'+(hub?.tab||'')} className="mobile-body" data-call-home={phoneInbox&&!hub&&screen==='calls'||undefined} data-archived={screen==='archived'}>
 {inChats&&readProgress&&<div className="read-progress" role="status">{readProgress}</div>}{error&&<div role="alert" className="mobile-notice">{error}<button aria-label="Cerrar aviso" onClick={()=>setError('')}><X size={16}/></button></div>}
 {hub?.tab==='status'?<><StatusPanel key={String(statusCamera)} user={p.currentUser} users={p.users} camera={statusCamera}/><ChannelsPanel user={p.currentUser} chats={p.chats} onSelect={chooseChat}/></>:hub?.tab==='spaces'&&hub.kind==='community'?<CommunitiesPanel initialCreate={hub.create} onClose={hub.create?()=>open('chats'):undefined} user={p.currentUser} users={p.users} chats={p.chats} onSelect={chooseChat}/>:hub?<WorkspaceHub key={hub.tab+(hub.kind||'')} embedded initialSearch={search} initialTab={hub.tab} initialKind={hub.kind} user={p.currentUser} users={p.users} chats={p.chats} onSelect={chooseChat} onClose={()=>{setHub(null);setScreen('chats');}} onUserChange={p.onUserChange||(()=>{})}/>:
 <>{((screen==='chats'&&!phoneInbox)||screen==='contacts')&&<label className="mobile-search"><Search size={20}/><input id="mobile-search" aria-label={screen==='contacts'?'Buscar personas':'Buscar chats'} placeholder={screen==='contacts'?'Buscar nombre, usuario o teléfono':desktop?'Buscar una conversación':'Pregúntale a Nexus AI o busca'} onKeyDown={event=>{if(event.key==='Enter'&&screen==='chats'&&search.trim()){event.preventDefault();if(secretMatch){setFolderAuthorized(true);setScreen('locked');}else openHub('search');}}} value={search} onChange={e=>setSearch(e.target.value)}/>{screen==='chats'&&search.trim()&&<button type="button" aria-label="Buscar mensajes en todas las conversaciones" onClick={()=>openHub('search')}><Search size={18}/></button>}</label>}
 {screen==='archived'&&!desktop&&<ArchiveNotice keep={chatPreferences.keepArchived!==false} onClick={()=>setArchiveSettings(true)}/>}{screen==='archived'&&desktop&&<p className="archive-description">{chatPreferences.keepArchived===false?'Los chats volverán a la lista principal cuando reciban mensajes.':'Estos chats seguirán archivados al recibir mensajes.'} Puedes desarchivarlos desde su menú.</p>}{(screen==='chats'||screen==='archived')&&inboxContent}
 {screen==='contacts'&&<><h2 className="mobile-section-label">Opciones</h2><div className="contact-shortcuts"><button onClick={()=>setShowContactEditor(true)}>Añadir contacto</button><button onClick={()=>openHub('spaces','group')}><Users/>Nuevo grupo</button>{!desktop&&<><button onClick={()=>openHub('spaces','community')}><Users/>Nueva comunidad</button></>}</div><ContactsDirectory user={p.currentUser} users={p.users} search={search} phoneContacts={Object.values(privateDocs.find(item=>item.id==='phone-contacts')?.contacts||{})} onSelect={id=>perform(async()=>{await p.onCreateChat(id);open('chats');setNav('chats');})}/></>}
 {(screen==='settings'||screen==='profile')&&<SettingsCenter key={screen+settingsSection} user={p.currentUser} users={p.users} chats={p.chats} desktop={desktop} initialSection={screen==='profile'?'profile':settingsSection} onUserChange={p.onUserChange||(()=>{})} onLogout={p.onLogout} onContact={async id=>{await p.onCreateChat(id);open('chats');setNav('chats');}} onSelectChat={chooseChat} onExit={()=>{open('chats');setNav('chats');}}/>}
 {screen==='saved'&&<StarredMessages user={p.currentUser} chats={p.chats} users={p.users} onSelect={chooseChat}/>}
 {screen==='calls'&&<CallsPanel openSettings={page=>{open('settings');setSettingsSection(page)}} user={p.currentUser} users={p.users} chats={p.chats} calls={calls}/>}
 {screen==='library'&&<MediaLibrary onClose={()=>{open('chats');setNav('chats');}} user={p.currentUser} chats={p.chats} users={p.users} onSelect={chooseChat}/>}
 {screen==='assistant'&&<NexusAssistant lists={customLists} key={uid} uid={uid} name={p.currentUser.nombre} onBack={()=>{open('chats');setNav('chats')}}/>}
 </>}
 </div>);
 return <SectionQuery.Provider value={searchingSection?sectionText:null}>{desktop&&<nav className="desktop-rail" aria-label="Secciones de Nexus"><div>{[['chats','Chats',MessageCircle,unreadChats],['calls','Llamadas',Phone,missedCalls],['status','Estados',Radio,0],['spaces','Comunidades',Users,0]].map(([id,label,Icon,count]:any)=><button key={id} title={label} aria-label={count?`${label}: ${count} pendientes`:label} aria-current={nav===id?'page':undefined} onClick={()=>{setNav(id);if(id==='status'||id==='spaces')setScreen('chats');if(id==='status')openHub('status');else if(id==='spaces')openHub('spaces','community');else open(id);}}><PhoneTabIcon tab={id} active={nav===id}/>{count>0&&<b>{count>99?'99+':count}</b>}</button>)}</div><div className="rail-separated"><button title="Chats archivados" aria-label={`Archivados: ${unreadArchived} chats sin leer`} aria-current={screen==='archived'?'page':undefined} onClick={()=>{setFilter('all');open('archived');setNav('archived');}}><Archive size={21}/>{unreadArchived>0&&<b>{unreadArchived}</b>}</button><button className="nexus-ai-entry" title="Nexus AI" aria-label="Abrir Nexus AI" onClick={()=>{open('assistant');setNav('assistant');}}><SparkleMark/></button></div><div className="rail-bottom"><button title="Contenido multimedia" aria-label="Contenido multimedia" onClick={()=>{open('library');setNav('library');}}><Images size={21}/></button><button title="Ajustes" aria-label="Ajustes y perfil" aria-current={screen==='settings'?'page':undefined} onClick={()=>{open('settings');setNav('settings');}}><Settings size={23}/></button><button title="Perfil" aria-label="Mi perfil" aria-current={screen==='profile'?'page':undefined} onClick={()=>{open('profile');setNav('settings');}}><img src={avatar(p.currentUser.foto)} alt="Mi perfil"/></button></div></nav>}<section className={desktop?"mobile-shell desktop-shell":phoneInbox?"mobile-shell messenger-phone":"mobile-shell"} data-inbox={inChats?"chats":phoneInbox&&!hub&&screen==="archived"?"archive":undefined} aria-label={desktop?"Panel de escritorio":"Nexus móvil"}>{phoneInbox&&selectingChats&&selectionBar}<header className="mobile-header" hidden={phoneInbox&&!hub&&screen==='calls'||phoneInbox&&selectingChats||!desktop&&(screen==='settings'||screen==='profile')}>{searchingSection?<PhoneSectionSearch label={sectionLabel} value={sectionText} change={setSectionText} close={()=>setSectionText(null)}/>:<>{(screen!=='chats'||hub)&&!(!desktop&&hub?.tab==='status')&&!(phoneInbox&&(hub?.kind==='community'||(!hub&&screen==='calls')))&&<button aria-label="Volver a chats" onClick={()=>{open('chats');setNav('chats');}}><ArrowLeft/></button>}<div className={!desktop&&screen==='assistant'?'mobile-ai-heading':undefined}>{!desktop&&screen==='assistant'&&<SparkleMark/>}<h1>{screen==='chats'&&!hub?<button type="button" className={"nexus-rgb-trigger"+(!desktop?" nexus-mobile-wordmark":"")} data-nexus-rgb-trigger>{desktop?'Chats':<><span>Nexus</span>{' '}<span className="nexus-wordmark-chat">Chat</span></>}</button>:desktop&&widePanel?'Chats':title}</h1>{screen==='contacts'&&<small>{p.currentUser.privacy?.contactIds?.filter(id=>id!==uid).length||0} contactos</small>}</div>{!desktop&&<>{screen!=='assistant'&&<button type="button" ref={menuAnchor} className={showInboxMenu?"inbox-more":undefined} aria-label="Abrir menú principal" aria-haspopup="menu" aria-expanded={menu} onClick={()=>setMenu(!menu)}>{showInboxMenu?<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">
   <circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/>
 </svg>:<MoreVertical/>}</button>}{!(phoneInbox&&hub?.kind==='community')&&screen!=='assistant'&&screen!=='archived'&&!(screen==='chats'&&!hub)&&<button className={sectionLabel?"section-search-trigger":undefined} aria-label={sectionLabel||'Buscar conversaciones'} onClick={()=>{if(sectionLabel){setSectionText('');return;}if(screen==='calls')window.dispatchEvent(new Event('nexus:calls-search'));else if(hub?.tab==='status')window.dispatchEvent(new Event('nexus:status-search'));else if(hub?.kind==='community')window.dispatchEvent(new Event('nexus:community-search'));else document.getElementById('mobile-search')?.focus();}}><Search/></button>}</>}{desktop&&screen==='chats'&&!hub&&<><button aria-label="Opciones de la lista de chats" aria-expanded={listMenu} onClick={()=>setListMenu(!listMenu)}><MoreVertical/></button>{listMenu&&<><button className="inbox-menu-scrim" aria-label="Cerrar opciones de chats" onClick={()=>setListMenu(false)}/><ChatsListMenu busy={busy} onClose={()=>setListMenu(false)} actions={[{label:'Nuevo grupo',icon:'group',run:()=>{openHub('spaces','group');setListMenu(false);}},{label:'Mensajes destacados',icon:'star',run:openSaved},{label:'Seleccionar chats',icon:'select',run:()=>{setSelectingChats(true);setSelectedChats([]);setListMenu(false);}},{label:'Marcar todos como leídos',icon:'read',run:markAll},{label:'Bloqueo de aplicación',icon:'lock',run:()=>{setListMenu(false);open('settings');setSettingsSection('lockPrivacy');}},{label:'Cerrar sesión',icon:'logout',run:()=>{setListMenu(false);perform(async()=>{await logoutWebSession();p.onLogout();});}}]}/></>}<button aria-label="Nueva conversación" title="Nueva conversación" onClick={()=>open('contacts')}><MessageSquarePlus size={22}/></button></>}</>}</header>
 {showInboxMenu&&menu&&menuAnchor.current&&<InboxOverflow anchor={menuAnchor.current} uid={uid}
   close={()=>setMenu(false)} entries={inboxEntries}/>}
 {!desktop&&!showInboxMenu&&menu&&<><button className="mobile-menu-scrim" aria-label="Cerrar menú principal" onClick={()=>setMenu(false)}/><ActionMenu className={phoneInbox&&hub?.kind==='community'?'mobile-menu nc-community-menu':'mobile-menu'} label="Menú principal" onClose={()=>setMenu(false)}>{(screen==='assistant'?[['Ver información',()=>{setMenu(false);window.dispatchEvent(new Event('nexus:ai-info'));}],['Buscar',()=>{setMenu(false);window.dispatchEvent(new Event('nexus:ai-search'));}],['Vaciar chat',()=>{setMenu(false);window.dispatchEvent(new Event('nexus:ai-clear'));}]]:hub?.tab==='status'?[['Crear canal',()=>{setMenu(false);window.dispatchEvent(new Event('nexus:channel-create'));}],['Privacidad de estados',()=>{open('settings');setSettingsSection('statusPrivacy');}],['Mensajes destacados',openSaved],['Ajustes',()=>open('settings')]]:screen==='archived'?[['Ajustes de archivado',()=>{setMenu(false);setArchiveSettings(true);}]]:screen==='calls'?[['Borrar registro de llamadas',()=>{setMenu(false);window.dispatchEvent(new Event('nexus:calls-clear'));}],...(phoneInbox?[['Calendarios conectados',()=>{open('settings');setSettingsSection('calendar')}]]:[]),['Llamadas programadas',()=>{setMenu(false);window.dispatchEvent(new Event('nexus:calls-planned'));}],['Ajustes',()=>open('settings')]]:hub?.kind==='community'&&phoneInbox?[['Eventos',()=>{open('settings');setSettingsSection('events');}],['Ajustes',()=>open('settings')]]:hub?.kind==='community'?[['Nueva comunidad',()=>{setMenu(false);window.dispatchEvent(new Event('nexus:community-create'));}],['Ajustes',()=>open('settings')]]:[['Nuevo grupo',()=>openHub('spaces','group')],['Nueva comunidad',()=>setHub({tab:'spaces',kind:'community',create:phoneInbox})],['Destacado',openSaved],['Marcar todos como leídos',markAll],['Privacidad de estados',()=>{open('settings');setSettingsSection('statusPrivacy');}],['Eventos',()=>{open('settings');setSettingsSection('events');}],['Ajustes',()=>open('settings')]]).map(([label,action])=><button role="menuitem" key={label as string} data-divider={label==='Ajustes'||label==='Mensajes destacados'} disabled={busy} onClick={()=>{setMenu(false);(action as ()=>void)();}}><PhoneMenuIcon label={label as string}/><span>{label as string}</span></button>)}</ActionMenu></>}
 {archiveSettings&&<PhoneReferencePage className="archive-preferences" title="Ajustes de archivado" onBack={()=>setArchiveSettings(false)}><div className="archive-art"><Archive size={36}/></div><label className="phone-archive-setting"><span>Mantener los chats archivados<small>Si desactivas esta opción, los chats volverán a la lista principal cuando reciban mensajes.</small></span><input type="checkbox" role="switch" aria-label="Mantener los chats archivados" checked={chatPreferences.keepArchived!==false} disabled={busy} onChange={event=>void perform(async()=>{const preferences=getPreferences(uid);await savePreferences(uid,{chat:{...preferences.chat,keepArchived:event.target.checked}});})}/></label></PhoneReferencePage>}
 {phoneInbox&&devicesOpen&&<LinkedDevices key={uid} uid={uid} close={()=>setDevicesOpen(false)}/>}
 {phoneInbox&&eventsOpen&&<InboxEvents user={p.currentUser} users={p.users} calls={calls}
    scheduled={privateDocs.filter(d=>d.id.startsWith('scheduled-'))} chats={p.chats.filter(c=>!restrictedIds.includes(c.id))}
    close={()=>setEventsOpen(false)} library={()=>{setEventsOpen(false);menuSettings('events')}}
    create={id=>{setEventsOpen(false);sessionStorage.setItem('nexus-new-event',id);chooseChat(id)}}/>}
 {phoneInbox&&shortcut&&<SettingsDialog title="Crear acceso directo" onClose={()=>setShortcut('')} actions={<>
   <button onClick={()=>setShortcut('')}>Cancelar</button>
   <button onClick={async()=>{try{await navigator.clipboard.writeText(shortcut);setShortcut('')}catch{setCopyFailed(true)}}}>Copiar enlace</button>
 </>}>
   <p>Guarda este enlace en tus favoritos para abrir el chat en Nexus. Necesitarás iniciar sesión con tu cuenta.</p>
   <input readOnly aria-label="Enlace del chat" value={shortcut} onFocus={event=>event.currentTarget.select()}/>
   {copyFailed&&<p role="alert">Selecciona el enlace y cópialo manualmente.</p>}
 </SettingsDialog>}
 {phoneInbox&&broadcast&&<PhoneBroadcast key={uid} user={p.currentUser} users={p.users} chats={p.chats} close={()=>setBroadcast(false)}/>}
 {inboxSearch&&<PhoneInboxSearch onAsk={askFromInbox} user={p.currentUser} users={p.users} chats={p.chats} onBack={()=>setInboxSearch(false)} onSelect={id=>{setInboxSearch(false);chooseChat(id);}} onRestricted={()=>{setInboxSearch(false);setFolderAuthorized(true);setScreen('locked');}}/>}
 {!widePanel&&body}
 {!desktop&&!hub&&!selectingChats&&screen==='chats'&&<div ref={clearance.controls} className="mobile-fab-stack"><button className="assistant-fab nexus-ai-entry" aria-label="Abrir Nexus AI" onClick={()=>open('assistant')}>{phoneInbox?<AssistantBloom/>:<SparkleMark/>}</button><button className="new-chat-fab" aria-label="Nueva conversación" onClick={()=>open('contacts')}>{phoneInbox?<svg viewBox="0 0 24 24" width="25" height="25" aria-hidden="true">
 <path fill="currentColor" stroke="none" d="M5 3h14a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H7l-5 2V6a3 3 0 0 1 3-3Z"/>
 <path d="M8 11.5h8m-4-4v8" stroke="var(--ui-accent)" strokeWidth="2" strokeLinecap="round"/>
 </svg>:<Plus/>}</button></div>}
 {!desktop&&screen!=='settings'&&screen!=='profile'&&!(phoneInbox&&screen==='saved')&&<nav className="mobile-bottom-nav" aria-label="Navegación principal">{[['chats','Chats',ChatNavIcon],['status','Novedades',StatusNavIcon],['spaces','Comunidades',Users],['calls','Llamadas',Phone]].map(([id,label,Icon]:any)=><button key={id} aria-label={phoneInbox&&id==='chats'&&phoneUnread?label+', '+phoneUnread+' sin leer':phoneInbox&&id==='calls'&&missedCalls?label+', '+missedCalls+' perdidas':label} aria-current={nav===id?'page':undefined} onClick={()=>{setNav(id);if(phoneInbox&&(id==='status'||id==='spaces'))setScreen('chats');if(id==='status')openHub('status');else if(id==='spaces')openHub('spaces','community');else open(id);}}><span>{phoneInbox?<PhoneTabIcon tab={id} active={nav===id}/>:<Icon size={23}/>}{phoneInbox&&id==='chats'&&phoneUnread>0&&<b className="nav-count" aria-label={phoneUnread+' chats sin leer'}>{badgeText(phoneUnread)}</b>}{phoneInbox&&id==='calls'&&missedCalls>0&&<b className="nav-count" aria-label={missedCalls+' llamadas perdidas'}>{badgeText(missedCalls)}</b>}{id==='status' &&statuses?.others.some((g:any)=>g.unseen&&!g.hidden)&&<i className="status-unseen-dot" aria-label="Estados nuevos"/>}</span>{label}</button>)}</nav>}
 </section>{widePanel&&portal&&createPortal(<section className={"desktop-detail"+(screen==='calls'||screen==='assistant'||hub?.tab==='status'||hub?.kind==='community'?' desktop-section-detail':'')}><header hidden={screen==='settings'||screen==='profile'}><button aria-label="Cerrar panel" onClick={()=>{open('chats');setNav('chats');}}><ArrowLeft size={21}/></button>{screen==='calls'||!!hub?<span>Volver a chats</span>:<h2>{title}</h2>}</header>{(screen==='calls'||hub?.tab==='status'||hub?.kind==='community')?<div className="desktop-section-grid"><aside className="desktop-section-list">{body}</aside><main className="desktop-section-stage"><DesktopLanding kind={hub?.tab==='status'?'status':hub?.kind==='community'?'communities':'calls'}/></main></div>:screen==='assistant'?<div className="desktop-section-grid"><aside className="desktop-section-list ai-inbox"><header><h2>Chats</h2><button aria-label="Nueva conversación" onClick={()=>open('contacts')}><Plus/></button></header><label className="mobile-search"><Search size={18}/><input aria-label="Buscar chats" placeholder="Buscar un chat o iniciar uno nuevo" value={search} onChange={event=>setSearch(event.target.value)}/></label><button className="ai-inbox-row nexus-ai-entry" onClick={()=>open('assistant')}><SparkleMark/><span><strong>Nexus AI</strong><small>Tu espacio de ideas</small></span></button>{inboxContent}</aside><main className="desktop-section-stage">{body}</main></div>:body}</section>,portal)}{quickProfile&&<ProfileQuickView chat={quickProfile} user={p.currentUser} person={contact(quickProfile)} onClose={()=>setQuickProfile(null)} onMessage={()=>{chooseChat(quickProfile.id);setQuickProfile(null);}} onInfo={()=>{const id=quickProfile.id;pendingProfileInfo.current=id;chooseChat(id);setQuickProfile(null);}}/>}{showContactEditor&&<ContactEditor user={p.currentUser} users={p.users} onClose={()=>setShowContactEditor(false)}/>} {leavingGroup&&<GroupSettings user={p.currentUser} users={p.users} chat={leavingGroup} messages={[]} initialSection="leave" onClose={()=>setLeavingGroup(null)}/>} {phoneInbox&&inboxPrompt&&<PhoneInboxAction key={uid} request={inboxPrompt} onUserChange={p.onUserChange} user={p.currentUser} users={p.users} lists={customLists} onDelete={p.onDeleteChat} close={done=>{setInboxPrompt(null);if(done)cancelSelection()}}/>} {tool&&<ConversationTool uid={uid} chat={tool.chat} kind={tool.kind} onClose={()=>setTool(null)}/>}</SectionQuery.Provider>;
}

function SparkleMark(){return <span className="nexus-ai-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M16 3c1.8 7.2 5.8 11.2 13 13-7.2 1.8-11.2 5.8-13 13C14.2 21.8 10.2 17.8 3 16 10.2 14.2 14.2 10.2 16 3Z" fill="currentColor"/><path d="m26 3 .9 3.1L30 7l-3.1.9L26 11l-.9-3.1L22 7l3.1-.9L26 3Z" fill="#b7d2ff"/></svg></span>;}

function ChatNavIcon({size=23}:{size?:number}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 3.5h16v13H10l-5 4v-4H4z"/><path d="M8 8h8M8 12h5"/></svg>;}
function StatusNavIcon({size=23}:{size?:number}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="11" r="5.5"/><path d="M5.1 4.4a9.5 9.5 0 0 0-1 12.1L3 21l4.5-1.1A9.5 9.5 0 0 0 20 6.3M9 2a9.7 9.7 0 0 1 6 0"/></svg>;}
