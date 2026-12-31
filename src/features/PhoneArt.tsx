import type {LucideIcon} from 'lucide-react';

export function PhoneArt({kind,icon:Icon}:{kind:string;icon:LucideIcon}){
 return <svg className="nt-art" viewBox="0 0 184 108" fill="none" stroke="#113d2c" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
  <path d="M22 34h10m-5-5v10m118 40h14m-7-7v14M62 92h8m-4-4v8" stroke="#24c96b"/>
  {kind==='devices'?<>
   <path d="M100 18l52 12v39l-52-12z" fill="#26d475"/><path d="M100 57L74 73l53 17 25-21z" fill="#a6ffd0"/>
   <path d="M97 65l31 9m-38-4 31 9m-12-13-9 6m21-3-9 6m21-3-9 6"/>
   <rect x="35" y="19" width="36" height="65" rx="8" fill="#ecffdb"/><path d="M49 24h9m-9 54h9"/>
   <rect x="58" y="33" width="66" height="32" rx="12" fill="white"/>
   <path d="M90 55c-19-10-6-20 0-12 8-8 18 3 0 12Z" fill="#20cc79"/>
  </>:kind==='twoStep'||kind==='strict'||kind==='backupKey'?<>
   <path d="M55 51V28a17 17 0 0 1 34 0v23" stroke="#1ecf71" strokeWidth="7"/>
   <rect x="44" y="38" width="57" height="48" rx="9" fill="#28d479"/><path d="M71 59v8" strokeWidth="5"/>
   <path d="M114 28l25 11v19q0 18-25 29-24-11-24-29V39Z" fill={kind==='strict'?'#ffdc87':'#e1ffc8'}/>
   <path d="M104 56l7 7 14-15" strokeWidth="4"/>
  </>:<>
   <g transform="rotate(-10 76 52)"><rect x="42" y="16" width="76" height="63" rx="13" fill="#dfffce"/>
    <path d="M53 31h42M53 41h27M53 54h15" stroke="#289260"/></g>
   <circle cx="111" cy="56" r="33" fill="#37dc83"/><Icon x={92} y={37} width={38} height={38} color="#103424" strokeWidth={1.65}/>
  </>}
 </svg>
}
