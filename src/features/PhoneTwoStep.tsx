import {useEffect, useRef, useState} from 'react';
import {
  EmailAuthProvider, GoogleAuthProvider, multiFactor, reauthenticateWithCredential,
  reauthenticateWithPopup, sendEmailVerification, TotpMultiFactorGenerator as Totp,
  type TotpSecret, type User,
} from 'firebase/auth';
import {ShieldCheck} from 'lucide-react';
import {auth} from '../firebase';
import {authErrorMessage} from './authErrors';
import {isGuestIdentity} from './guestIdentity';
import {PhoneArt} from './PhoneArt';
import {PhoneReferencePage} from './PhoneReference';
import {validCode, withSecondFactor} from './secondFactor';

function enrolled(user: User) {
  return multiFactor(user).enrolledFactors.filter(item => item.factorId === Totp.FACTOR_ID);
}

export default function PhoneTwoStep({uid, close}:{uid:string; close:()=>void}) {
  const user = auth.currentUser;
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState<{secret:TotpSecret; qr:string}>();
  const [removing, setRemoving] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  const running = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {mounted.current = false};
  }, []);

  const eligible = user?.uid === uid && !!user.email && !isGuestIdentity(user);
  const google = user?.providerData.some(item => item.providerId === 'google.com');
  const factors = eligible ? enrolled(user) : [];
  const enabled = factors.length > 0;

  function current() {
    if (!mounted.current || !user || user.uid !== uid || auth.currentUser !== user) {
      throw Error('La sesión cambió.');
    }
    return user;
  }

  async function run(task:()=>Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setNotice('');
    try {
      await task();
    } catch (error) {
      const reason = (error as {code?:string}).code;
      if (reason === 'auth/requires-recent-login' || reason === 'auth/session-expired') {
        setSetup(undefined);
        setNotice('La verificación caducó. Confirma tu identidad otra vez.');
      } else if (reason === 'auth/invalid-verification-code' || reason === 'auth/invalid-totp-code') {
        setNotice('Revisa el código de seis dígitos y la hora de tu dispositivo.');
      } else {
        setNotice(authErrorMessage(error, 'No se pudo completar la verificación. Inténtalo de nuevo.'));
      }
    } finally {
      running.current = false;
      setBusy(false);
      setPassword('');
      setCode('');
    }
  }

  async function confirmIdentity() {
    const account = current();
    const credential = await withSecondFactor(auth, google
      ? reauthenticateWithPopup(account, new GoogleAuthProvider())
      : reauthenticateWithCredential(account, EmailAuthProvider.credential(account.email!, password)));
    if (credential.user.uid !== current().uid) throw Error('Cuenta incorrecta.');
    const manager = multiFactor(account);
    if (removing) {
      if (!enrolled(account).some(item => item.uid === removing)) throw Error('Revisa tus factores.');
      await manager.unenroll(removing);
      setRemoving('');
      setNotice('Se eliminó el autenticador seleccionado.');
      return;
    }
    if (enrolled(account).length) return;
    const secret = await Totp.generateSecret(await manager.getSession());
    const QR = await import('qrcode');
    const qr = await (QR.default || QR).toDataURL(secret.generateQrCodeUrl(account.email!, 'Nexus Chat'), {
      width:256, margin:4,
    });
    current();
    setSetup({secret, qr});
  }

  async function activate() {
    if (!setup || !validCode(code)) return;
    const assertion = Totp.assertionForEnrollment(setup.secret, code.trim());
    await multiFactor(current()).enroll(assertion, 'Nexus Chat');
    setSetup(undefined);
    setNotice('Ya puedes usar tu autenticador al iniciar sesión.');
  }

  return <PhoneReferencePage title="Verificación en dos pasos" className="nx-tools"
    onBack={()=>{if (!busy) close()}}>
    <div className="nt-hero">
      <PhoneArt kind="twoStep" icon={ShieldCheck}/>
      <h3>{setup ? 'Vincula tu autenticador' : enabled ? 'Verificación activada' : 'Protege tu cuenta'}</h3>
      <p>{setup ? 'Escanea el QR o introduce la clave en tu aplicación autenticadora. Guarda la clave en un lugar seguro.'
        : enabled ? 'Nexus te pedirá un código de la aplicación al iniciar sesión.'
        : 'Añade un código de seis dígitos a tu inicio de sesión con Google o contraseña.'}</p>
    </div>
    {!eligible ? <p>Necesitas una cuenta de Nexus con correo electrónico.</p>
      : !user.emailVerified ? <>
        <p>Verifica tu correo para continuar.</p>
        <button className="nt-row" disabled={busy} onClick={()=>run(async()=>{
          await sendEmailVerification(current());
          setNotice('Abre el enlace enviado a tu correo y vuelve aquí.');
        })}>Enviar enlace de verificación</button>
        <button className="nt-row" disabled={busy} onClick={()=>run(async()=>{
          await current().reload();
          if (!current().emailVerified) setNotice('Tu correo sigue pendiente de verificación.');
        })}>Ya verifiqué mi correo</button>
      </> : setup ? <form onSubmit={event=>{event.preventDefault();void run(activate)}}>
        <img src={setup.qr} alt="Código QR para configurar el autenticador"
          style={{display:'block',width:220,maxWidth:'80%',margin:'0 auto',borderRadius:12}}/>
        <details style={{margin:'16px 22px'}}>
          <summary>Ver clave para configuración manual</summary>
          <code style={{overflowWrap:'anywhere',userSelect:'all'}}>{setup.secret.secretKey}</code>
        </details>
        <input aria-label="Código del autenticador" inputMode="numeric" autoComplete="one-time-code"
          placeholder="Código de seis dígitos" maxLength={6} value={code}
          onChange={e=>setCode(e.target.value.replace(/\D/g,''))}/>
        <button className="nt-primary" disabled={busy || !validCode(code)}>Activar verificación</button>
        <button type="button" className="nt-row" disabled={busy} onClick={()=>{
          setSetup(undefined);setCode('');setNotice('');
        }}>Cancelar configuración</button>
      </form> : enabled && !removing ? factors.map(item=>
        <button key={item.uid} className="nt-row" disabled={busy} onClick={()=>{
          setRemoving(item.uid);setNotice('');
        }}><ShieldCheck/><span>{item.displayName || 'Autenticador'}<small>Desactivar este autenticador</small></span></button>
      ) : <form onSubmit={event=>{event.preventDefault();void run(confirmIdentity)}}>
        <p>{removing ? 'Confirma tu identidad para eliminar este autenticador. Si es el último, tu cuenta quedará sin segundo factor.'
          : 'Confirma tu identidad antes de vincular la aplicación. Necesitarás acceso al autenticador para volver a entrar.'}</p>
        {!google && <input type="password" autoComplete="current-password" required aria-label="Contraseña actual"
          placeholder="Contraseña actual" value={password} onChange={e=>setPassword(e.target.value)}/>}
        <button className="nt-primary" disabled={busy || (!google && !password)}>
          {removing ? 'Verificar y desactivar' : google ? 'Continuar con Google' : 'Continuar'}
        </button>
        {removing && <button type="button" className="nt-row" disabled={busy} onClick={()=>{
          setRemoving('');setPassword('');setNotice('');
        }}>Cancelar</button>}
      </form>}
    <p aria-live="polite">{busy ? 'Verificando…' : notice}</p>
  </PhoneReferencePage>;
}
