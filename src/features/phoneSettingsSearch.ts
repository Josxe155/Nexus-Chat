import {searchKey} from './phoneInboxModel';

export function matchesSetting(query:string,...labels:string[]){
 const text=searchKey(labels.join(' '));
 return searchKey(query).split(/\s+/).every(term=>text.includes(term));
}

// Only link to pages that work without prior selection or a pending action.
export const settingsLinks=[
 ['profile','Perfil','Nombre, foto del perfil y número de Nexus','editar usuario alias'],
 ['info','Info.','Perfil','biografía descripción'],
 ['contactQr','Código QR','Perfil','compartir contacto'],
 ['privacyReview','Revisión de privacidad','Privacidad','seguridad'],
 ['blocked','Contactos bloqueados','Privacidad','bloquear desbloquear'],
 ['callPrivacy','Silenciar llamadas de desconocidos','Privacidad',''],
 ['lockPrivacy','Bloqueo de aplicación','Privacidad','bloquear'],
 ['advanced','Proteger la dirección IP','Privacidad · Llamadas','avanzada'],
 ['voiceTranscripts','Transcripciones de mensajes de voz','Chats','audio'],
 ['chatHistory','Historial de chats','Chats','exportar'],
 ['appearance','Estilo predeterminado del chat','Apariencia','tema dibujos'],
 ['background','Fondo del chat','Apariencia','fondos pantalla fotos'],
 ['bubble','Burbuja de chat','Apariencia','color burbujas'],
 ['appStyle','Estilo de la aplicación','Apariencia','color tema'],
 ['appIcon','Icono de la aplicación','Apariencia',''],
 ['animation','Animación','Accesibilidad','movimiento'],
 ['storageManage','Administrar almacenamiento','Almacenamiento y datos','espacio archivos'],
] as const;

export const settingsAliases:Record<string,string>={
 privacy:'confirmaciones de lectura última vez en línea foto del perfil estado',
 chats:'tamaño de fuente letra enter enviar archivados',
};
