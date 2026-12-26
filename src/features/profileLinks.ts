/** Same constraints as the registered username index and account editor. */
export const canonicalUsername=(value:unknown):string|null=>{
 if(typeof value!=='string')return null;
 const handle=value.trim().replace(/^@/,'').toLowerCase();
 return /^[a-z0-9_.]{3,32}$/.test(handle)?handle:null;
};
export function usernameProfilePath(username:string):string|null{
 const handle=canonicalUsername(username);
 return handle?'/@'+encodeURIComponent(handle):null;
}
export function usernameProfileURL(username:string,origin=location.origin):string|null{
 const path=usernameProfilePath(username);
 return path?new URL(path,origin).href:null;
}
/** The old /u/ route remains usable for links already distributed. */
export function isUsernameProfilePath(path:string){
 return path.startsWith('/@')||/^\/%40/i.test(path)||path==='/u'||path.startsWith('/u/');
}
export function parseUsernameProfilePath(path:string):string|null{
 const match=/^\/(?:@|%40|u\/)([^/]+)\/?$/i.exec(path);
 // The legacy route historically recognized only lowercase /u/.
 if(!match||!isUsernameProfilePath(path))return null;
 try{
  const handle=decodeURIComponent(match[1]);
  return /^[A-Za-z0-9_.]{3,32}$/.test(handle)?handle.toLowerCase():null;
 }catch{return null;}
}
