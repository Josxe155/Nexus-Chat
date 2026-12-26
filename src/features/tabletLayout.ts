import {useEffect,useState} from 'react';
import {readBrowserValue,writeBrowserValue} from './browserStorage';
export const tabletLayoutQuery='(min-width: 900px) and (min-height: 600px) and (orientation: landscape) and (pointer: coarse)';
const key='nexus-tablet-split';
export function tabletLayout(eligible:boolean,stored:string|null){return {eligible,split:eligible&&stored!=='off'};}
function read(){return tabletLayout(window.matchMedia(tabletLayoutQuery).matches,readBrowserValue(key));}
export function useTabletLayout(){const [layout,setLayout]=useState(read);useEffect(()=>{const media=window.matchMedia(tabletLayoutQuery);const update=()=>setLayout(read());media.addEventListener('change',update);window.addEventListener('storage',update);window.addEventListener('nexus:tablet-layout',update);return()=>{media.removeEventListener('change',update);window.removeEventListener('storage',update);window.removeEventListener('nexus:tablet-layout',update);};},[]);const toggle=()=>{writeBrowserValue(key,layout.split?'off':'on');window.dispatchEvent(new Event('nexus:tablet-layout'));};return {...layout,toggle};}
