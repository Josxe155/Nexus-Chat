import {StrictMode,useState} from 'react';
import {createRoot} from 'react-dom/client';
import DesktopDevelopmentNotice from '../src/features/DesktopDevelopmentNotice';
import '../src/workspaceStyles';
function Workspace(){
 const [count,setCount]=useState(0);
 return <main data-test="workspace"><button onClick={()=>setCount(n=>n+1)}>Contador {count}</button></main>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><DesktopDevelopmentNotice><Workspace/></DesktopDevelopmentNotice></StrictMode>);
