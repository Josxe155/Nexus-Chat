import {GoogleAuthProvider,signInWithCredential,reauthenticateWithCredential,type Auth,type User} from 'firebase/auth';
import {nativeRequest} from './nativeBridge';
export async function nativeGoogleCredential(){const token=await nativeRequest<string>('auth.google');return GoogleAuthProvider.credential(token);}
export async function nativeGoogleSignIn(auth:Auth){return signInWithCredential(auth,await nativeGoogleCredential());}
export async function nativeGoogleReauthenticate(user:User){return reauthenticateWithCredential(user,await nativeGoogleCredential());}
