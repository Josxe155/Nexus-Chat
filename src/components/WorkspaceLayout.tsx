import {useTabletLayout} from '../features/tabletLayout';
import {MobileFullscreenExit} from '../features/MobileFullscreenSetting';

import VoicePlaybackBar from '../features/VoicePlaybackControls';
import {pauseVoice} from '../features/voicePlayback';
import {auth} from '../firebase';import {ApplicationLockGate,readApplicationLock} from '../features/ApplicationLock';
import {useInterfacePalette} from '../features/InterfacePalette';
import {applyExperience} from '../features/DeviceExperience';
import {applyMobileBranding,mobileSettingsQuery} from '../features/mobileSettingsModel';
import React, {useEffect, useState} from 'react';
import {visibleViewport} from '../features/viewportFit';
interface Props {theme: 'light' | 'dark'; showChat: boolean; sidebar: React.ReactNode; children: React.ReactNode;}
export default function WorkspaceLayout({theme,showChat,sidebar,children}: Props) {
  const [locked,setLocked]=useState(()=>!!readApplicationLock(auth.currentUser?.uid||''));const palette=useInterfacePalette();const tablet=useTabletLayout();
  useEffect(()=>{if(locked)pauseVoice();},[locked]);
  useEffect(()=>{const element=document.documentElement;element.dataset.nexusSurface='workspace';element.dataset.nexusMode=theme;element.dataset.nexusPalette=palette;return()=>{delete element.dataset.nexusSurface;delete element.dataset.nexusMode;delete element.dataset.nexusPalette;};},[theme,palette]);
  const [viewportHeight, setViewportHeight] = useState<number>();
  useEffect(()=>{const device=matchMedia(mobileSettingsQuery);applyMobileBranding();device.addEventListener('change',applyMobileBranding);window.addEventListener('storage',applyMobileBranding);return()=>{device.removeEventListener('change',applyMobileBranding);window.removeEventListener('storage',applyMobileBranding);};},[]);
  useEffect(()=>{applyExperience();window.addEventListener('nexus:experience',applyExperience);window.addEventListener('storage',applyExperience);return()=>{window.removeEventListener('nexus:experience',applyExperience);window.removeEventListener('storage',applyExperience);};},[]);
  useEffect(() => {
    const viewport = window.visualViewport, root=document.documentElement;
    const variables=['--nexus-visible-width','--nexus-visible-height','--nexus-visible-top','--nexus-visible-left','--nexus-visible-bottom','--nexus-visible-right'];
    const update = () => {
      const v=visibleViewport(viewport,window.innerWidth,window.innerHeight);
      setViewportHeight(v.height);
      const values=[v.width,v.height,v.top,v.left,Math.max(0,innerHeight-v.height-v.top),Math.max(0,innerWidth-v.width-v.left)];
      variables.forEach((name,index)=>root.style.setProperty(name,values[index]+'px'));
      const focused=document.activeElement;
      const editing=focused instanceof HTMLElement&&(focused.matches('textarea,input:not([type=button]):not([type=checkbox]):not([type=radio]):not([type=file]),[contenteditable=true]'));
      root.toggleAttribute('data-nexus-keyboard',!!editing&&innerHeight-v.height>100);
    };
    update();
    viewport?.addEventListener('resize',update);viewport?.addEventListener('scroll',update);
    window.addEventListener('resize',update);document.addEventListener('focusin',update);document.addEventListener('focusout',update);
    return () => {viewport?.removeEventListener('resize',update);viewport?.removeEventListener('scroll',update);window.removeEventListener('resize',update);document.removeEventListener('focusin',update);document.removeEventListener('focusout',update);variables.forEach(name=>root.style.removeProperty(name));root.removeAttribute('data-nexus-keyboard');};
  }, []);
  return <div style={{height: viewportHeight ? `min(100dvh, ${viewportHeight}px)` : undefined}} className="nexus-workspace" data-tablet-split={tablet.split?'true':undefined} data-theme={theme}><MobileFullscreenExit/><ApplicationLockGate key={auth.currentUser?.uid} uid={auth.currentUser?.uid||''} onLock={setLocked}/>{!locked&&<VoicePlaybackBar uid={auth.currentUser?.uid}/ >}{!locked&&<div className="workspace-frame"><aside className={`workspace-sidebar ${showChat ? 'mobile-hidden' : ''}`} aria-label="Conversaciones y perfil">{sidebar}</aside><main className={`workspace-chat ${showChat ? '' : 'mobile-hidden'}`} aria-label="Conversación">{children}<div id="workspace-detail-host"/></main></div>}</div>;
}
