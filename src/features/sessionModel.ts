export type SessionDevice={id:string;browser:string;platform:string;name?:string;lastActive:number;closed?:boolean};

export function browserIdentity(ua:string,touches=0) {
  const platform=/Windows Phone/i.test(ua)?'Windows Phone':/Android/i.test(ua)?'Android':
    /iPad/i.test(ua)||(/Macintosh/.test(ua)&&touches>1)?'iPadOS':
    /iPhone|iPod/.test(ua)?'iOS':/Windows/i.test(ua)?'Windows':/CrOS/.test(ua)?'ChromeOS':
    /Macintosh|Mac OS/.test(ua)?'macOS':/Linux/i.test(ua)?'Linux':'';
  const browser=/Edg(?:e|A|iOS)?\//.test(ua)?'Microsoft Edge':/SamsungBrowser/.test(ua)?'Samsung Internet':
    /OPR\/|Opera/.test(ua)?'Opera':/Firefox|FxiOS/.test(ua)?'Firefox':
    /Chrome|CriOS/.test(ua)?'Google Chrome':/Safari/.test(ua)?'Safari':'Navegador';
  return {browser,platform};
}
export function deviceTitle(d:Pick<SessionDevice,'browser'|'platform'>){
  return d.platform?d.browser+' ('+d.platform+')':d.browser;
}
export function deviceActivity(time:number,now=Date.now()){
  if(!time)return 'Sin actividad registrada';
  const date=new Date(time),today=new Date(now);
  const hour=date.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit',hour12:false});
  const same=(day:Date)=>day.toDateString()===date.toDateString();
  if(same(today))return 'Última vez activo hoy a las '+hour;
  today.setDate(today.getDate()-1);
  if(same(today))return 'Última vez activo ayer a las '+hour;
  return 'Última vez activo '+date.toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'})+', '+hour;
}
export function openSessions(devices:SessionDevice[],id:string){
  return devices.filter(d=>!d.closed&&d.browser&&typeof d.browser==='string').sort((a,b)=>
    Number(b.id===id)-Number(a.id===id)||b.lastActive-a.lastActive);
}
