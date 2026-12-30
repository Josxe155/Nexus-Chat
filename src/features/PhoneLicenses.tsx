import {ExternalLink} from 'lucide-react';
import {PhoneReferencePage} from './PhoneReference';
import {dependencies} from '../../package.json';

const licenses:Record<string,string>={
 firebase:'Apache-2.0','libphonenumber-js':'MIT','lucide-react':'ISC',
 qrcode:'MIT',react:'MIT','react-dom':'MIT','tesseract.js':'Apache-2.0'
};
export default function PhoneLicenses({back}:{back:()=>void}){
 return <PhoneReferencePage title="Licencias" onBack={back} className="nx-licenses">
  <p>Bibliotecas principales de Nexus Chat. Abre cada proyecto para consultar sus avisos y condiciones.</p>
  {Object.keys(dependencies).sort().map(name=><a key={name} target="_blank" rel="noopener noreferrer" href={'https://www.npmjs.com/package/'+name}>
   <span>{name}<small>{licenses[name]||'Consultar proyecto'}</small></span><ExternalLink size={18}/>
  </a>)}
 </PhoneReferencePage>
}
