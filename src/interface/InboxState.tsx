import {Archive,ArchiveRestore,CheckCheck,Heart,Inbox,ListFilter,Search,UsersRound,Settings2,ArrowUpRight} from 'lucide-react';

type Props = {
  archived:boolean; filter:string; query:string; onReset:()=>void;
  onContacts:()=>void; onAsk?:()=>void;
};

export function InboxState({archived,filter,query,onReset,onContacts,onAsk}:Props) {
  const searching=!!query.trim();
  const filtered=filter!=='all';
  const [Icon,title,detail] = searching
    ? [Search,'Sin coincidencias','Prueba con otro nombre o revisa los filtros.'] as const
    : filter==='unread'
    ? [CheckCheck,'Estás al día','Aquí aparecerán los chats que tengas pendientes de leer.'] as const
    : filter==='favorites'
    ? [Heart,'Aún no tienes favoritos','Añade tus chats más importantes a Favoritos para verlos aquí.'] as const
    : filter==='groups'
    ? [UsersRound,'Sin grupos por ahora','Los grupos que crees o a los que te unas aparecerán aquí.'] as const
    : filtered
    ? [ListFilter,'Esta lista está vacía','Puedes añadir chats desde Ajustes → Listas.'] as const
    : archived
    ? [Archive,'Sin chats archivados','Los chats que archives aparecerán aquí.'] as const
    : [Inbox,'Empieza una conversación','Elige un contacto para enviar tu primer mensaje.'] as const;
  return <section className="inbox-state">
    <div className="inbox-art" aria-hidden="true"><Icon/></div>
    <div role="status"><h2>{title}</h2><p>{detail}</p></div>
    <button onClick={searching||filtered||archived?onReset:onContacts}>
      {searching?'Limpiar búsqueda':filtered?'Ver todos':archived?'Volver a Chats':'Nuevo chat'}
    </button>
    {searching&&onAsk&&<button className="ask-search" onClick={onAsk}>Preguntar a Nexus AI<ArrowUpRight/></button>}
  </section>;
}

export function ArchiveNotice({keep,onClick}:{keep:boolean;onClick:()=>void}) {
  const Icon=keep?Archive:ArchiveRestore;
  return <button className="phone-archive-note" onClick={onClick} aria-label="Ajustes de archivado">
    <Icon/><span><strong>{keep?'Mantener archivados':'Volver a Chats'}</strong>
    <small>{keep?'Los mensajes nuevos no sacarán estos chats del archivo.':'Los chats volverán a la lista al recibir un mensaje.'}</small></span>
    <Settings2/>
  </button>;
}
