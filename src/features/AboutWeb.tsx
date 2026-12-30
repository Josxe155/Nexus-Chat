import {useState} from 'react';
import PhoneLicenses from './PhoneLicenses';
import {usePhoneExpressions} from './PhoneExpressionSheet';
import {BookOpen, Shield,ScrollText} from 'lucide-react';
import ReleaseManager from './ReleaseManager';
import {version} from '../webVersion.json';

export default function AboutWeb({onPolicies}: {onPolicies: () => void}) {
  const phone=usePhoneExpressions(),[licenses,setLicenses]=useState(false);
  return (
    <div className="phone-settings-about">
      <div className="web-about-brand">
        <img src="/nexus-icon.svg?v=4" alt="" />
        <h3>Nexus Chat</h3>
        <p>Versión {version}</p>
        <p>Chats, llamadas y comunidades desde tu navegador.</p>
        <ReleaseManager/>
        <details className="about-details">
          <summary>Información de la aplicación</summary>
          <p>Nexus Chat es un proyecto independiente. No se conecta a las cuentas ni a la red de WhatsApp.</p>
          <p>Los archivos admiten hasta 20 MB, los grupos hasta 100 participantes y las llamadas en grupo hasta seis personas. Las notificaciones requieren permiso del navegador.</p>
        </details>
      </div>
      <div className="web-about-links">
        <a href="/guia.html" target="_blank" rel="noopener noreferrer">
          <BookOpen size={21} aria-hidden="true" /> Guía de Nexus
        </a>
        <button type="button" onClick={onPolicies}>
          <Shield size={21} aria-hidden="true" /> Condiciones y Política de privacidad
        </button>
        {phone&&<button type="button" onClick={()=>setLicenses(true)}><ScrollText size={21}/>Licencias</button>}
        {licenses&&<PhoneLicenses back={()=>setLicenses(false)}/>}
      </div>
    </div>
  );
}
