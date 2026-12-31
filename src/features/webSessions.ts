import {useEffect,useState} from 'react';
import {signOut,type User} from 'firebase/auth';
import {collection,doc,onSnapshot,query,serverTimestamp,setDoc,updateDoc,where} from 'firebase/firestore';
import {auth,db} from '../firebase';
import {uuid} from './uuid';
import {disablePush} from './push';
import {browserIdentity,openSessions,type SessionDevice} from './sessionModel';

const ref=(uid:string,id:string)=>doc(db,'users',uid,'private',id);
let instance='';
async function sessionId(user:User){
  const {authTime}=await user.getIdTokenResult();
  if(!instance)instance=uuid();
  let browser=instance;
  try{
    const key='nexus-browser-v1';
    const saved=localStorage.getItem(key);
    if(saved&&/^[a-f0-9-]{36}$/i.test(saved))browser=saved;
    else localStorage.setItem(key,browser);
  }catch{/* An isolated tab still gets a session. */}
  return 'web-session-'+browser+'-'+Date.parse(authTime);
}
let current:{uid:string;id:string}|undefined;
async function disconnect(uid:string,id:string){
  if(current?.uid!==uid||current.id!==id||auth.currentUser?.uid!==uid)return;
  await disablePush().catch(()=>{});
  if(current?.uid===uid&&current.id===id&&auth.currentUser?.uid===uid)await signOut(auth);
}
export async function logoutWebSession(){
  const session=current;
  if(session&&auth.currentUser?.uid===session.uid){
    const write=updateDoc(ref(session.uid,session.id),{closed:true}).catch(()=>{});
    await Promise.race([write,new Promise(resolve=>setTimeout(resolve,1500))]);
  }
  await signOut(auth);
}

// A closed marker survives reconnects. Heartbeats never rewrite that marker or the alias.
export function useWebSession(uid?:string){
  useEffect(()=>{
    const user=auth.currentUser;
    if(!uid||!user||uid!==user.uid)return;
    let stop=()=>{},disposed=false;
    const start=async()=>{
      const id=await sessionId(user);
      if(disposed||user!==auth.currentUser)return;
      current={uid,id};
      const target=ref(uid,id);
      const identity=browserIdentity(navigator.userAgent,navigator.maxTouchPoints);
      let ended=false,last=0;
      const heartbeat=()=>{
        if(ended||disposed||auth.currentUser?.uid!==uid||document.hidden||Date.now()-last<300000)return;
        last=Date.now();
        void setDoc(target,{...identity,kind:'web-session',lastActive:serverTimestamp()},{merge:true}).catch(()=>{last=0});
      };
      const unlisten=onSnapshot(target,snapshot=>{
        if(!disposed&&snapshot.data()?.closed===true){
          ended=true;
          void disconnect(uid,id).catch(()=>{ended=false});
        }
      },()=>{});
      heartbeat();
      const timer=setInterval(heartbeat,300000);
      document.addEventListener('visibilitychange',heartbeat);
      window.addEventListener('online',heartbeat);
      stop=()=>{
        clearInterval(timer);unlisten();
        window.removeEventListener('online',heartbeat);
        document.removeEventListener('visibilitychange',heartbeat);
        if(current?.id===id&&current.uid===uid)current=undefined;
      };
    };
    void start().catch(()=>{});
    return ()=>{disposed=true;stop()};
  },[uid]);
}

export function useDeviceList(uid:string){
  const [rows,setRows]=useState<SessionDevice[]>([]);
  const [local,setLocal]=useState('');
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [revision,retry]=useState(0);
  useEffect(()=>{
    let live=true;
    setRows([]);setLoading(true);setError('');setLocal('');
    const user=auth.currentUser;
    if(user?.uid===uid)void sessionId(user).then(id=>{if(live)setLocal(id)}).catch(()=>{if(live)setError('No se pudo identificar este navegador.')});
    const unsub=onSnapshot(query(collection(db,'users',uid,'private'),where('kind','==','web-session')),snapshot=>{
      setRows(snapshot.docs.filter(d=>d.id.startsWith('web-session-')).map(d=>{
        const data=d.data({serverTimestamps:'estimate'});
        return {id:d.id,platform:typeof data.platform==='string'?data.platform:'',browser:data.browser,
          name:typeof data.name==='string'?data.name:'',closed:data.closed===true,lastActive:typeof data.lastActive?.toMillis==='function'?data.lastActive.toMillis():0};
      }));
      setLoading(false);
    },()=>{setError('No se pudieron consultar las sesiones.');setLoading(false)});
    return ()=>{live=false;unsub()};
  },[uid,revision]);
  return {devices:openSessions(rows,local),local,loading,error,reload:()=>retry(v=>v+1)};
}
export async function editSession(uid:string,id:string,name?:string){
  if(uid!==auth.currentUser?.uid||!id.startsWith('web-session-'))throw Error();
  if(name===undefined){
    await updateDoc(ref(uid,id),{closed:true});
    await disconnect(uid,id);
  }else{
    if(!name.trim()||name.length>48)throw Error();
    await updateDoc(ref(uid,id),{name:name.trim()});
  }
}
