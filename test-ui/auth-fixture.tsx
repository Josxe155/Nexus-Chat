import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import {auth,db,rtdb} from '../src/firebase';
import {connectAuthEmulator} from 'firebase/auth';
import {connectFirestoreEmulator} from 'firebase/firestore';
import {connectDatabaseEmulator} from 'firebase/database';
import AuthScreen from '../src/components/AuthScreen';
import '../src/workspaceStyles';
connectAuthEmulator(auth,'http://127.0.0.1:9098',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8085);connectDatabaseEmulator(rtdb,'127.0.0.1',9015);
function Fixture(){const [theme,setTheme]=useState<'light'|'dark'>('dark');return <AuthScreen theme={theme} onToggleTheme={()=>setTheme(theme==='dark'?'light':'dark')} onAuthSuccess={()=>{}}/>}
createRoot(document.getElementById('root')!).render(<Fixture/>);
