import {createRoot} from 'react-dom/client';
import StickerSettings115 from '../src/features/StickerSettings115';
import '../src/workspaceStyles';
const mode=new URLSearchParams(location.search).get('theme')==='light'?'light':'dark';
Object.assign(document.documentElement.dataset,{nexusWeb:'messenger',nexusMode:mode,nexusSurface:'workspace',nexusPalette:'blue'});
document.documentElement.classList.toggle('dark',mode==='dark');
createRoot(document.getElementById('root')!).render(<div style={{height:'100dvh'}}><StickerSettings115 uid="synthetic-user" onBack={()=>{}}/></div>);
