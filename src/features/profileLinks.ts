/** Same constraints as the registered username index and account editor. */
export const canonicalUsername=(value:unknown):string|null=>{
 if(typeof value!=='string')return null;
 const handle=value.trim().replace(/^@/,'').toLowerCase();
 return /^[a-z0-9_.]{3,32}$/.test(handle)?handle:null;
};
export function usernameProfileURL(username:string,origin=location.origin):string|null{
 const handle=canonicalUsername(username);
 if(!handle)return null;
 // Dot segments, which the username index technically allows as part of a
 // valid handle, cannot themselves be a 3-character path segment except "...".
 const url=new URL('/u/'+encodeURIComponent(handle),origin);
 return url.href;
}
export function isUsernameProfilePath(path:string){return path==='/u'||path.startsWith('/u/');}
export function parseUsernameProfilePath(path:string):string|null{
 const match=/^\/u\/([^/]+)\/?$/.exec(path);if(!match)return null;
 try{
  const handle=decodeURIComponent(match[1]);
  // A URL is not an editable field: reject spaces, @ signs and encoded slashes.
  return /^[A-Za-z0-9_.]{3,32}$/.test(handle)?handle.toLowerCase():null;
 }catch{return null;}
}
