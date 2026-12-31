import {ChevronDown} from 'lucide-react';
import {useRef} from 'react';
import {StatusRing, type StatusGroup, useStatuses} from './StatusExperience';
import {useMobileBack} from './useMobileBack';

export function InboxStories({expanded, toggle}:{expanded:boolean; toggle:()=>void}) {
  const statuses = useStatuses();
  const start = useRef<number | undefined>(undefined);
  const contacts: StatusGroup[] = statuses?.others.filter((group: StatusGroup) => !group.hidden) ?? [];
  useMobileBack(expanded && contacts.length > 0, toggle, 15);
  if (!contacts.length) return null;
  return <div className="inbox-stories">
    <button type="button" className="stories-handle" aria-expanded={expanded}
      aria-label={expanded ? 'Ocultar estados de contactos' : 'Mostrar estados de contactos'}
      onClick={toggle}>
      {contacts.slice(0,3).map(group => <StatusRing key={group.owner} group={group} size={28}/>)}
      <ChevronDown size={16}/>
    </button>
    <div className="stories-fold" aria-hidden={!expanded}
      onTouchStart={event=>{start.current=event.touches[0].clientY}}
      onTouchEnd={event=>{
        if (expanded && start.current !== undefined && start.current - event.changedTouches[0].clientY > 42) toggle();
        start.current=undefined;
      }}>
      <div className="stories-window">
        <div className="inbox-status-strip">
          {contacts.map(group => <button key={group.owner} tabIndex={expanded ? 0 : -1}
            aria-label={'Ver estado de '+group.name} onClick={()=>statuses?.openGroup(group)}>
            <StatusRing group={group} size={62}/><strong>{group.name}</strong>
          </button>)}
        </div>
      </div>
    </div>
  </div>;
}

export function AssistantBloom() {
  return <svg className="assistant-bloom" aria-hidden="true" viewBox="0 0 36 36">
    {['#ad69ff','#da55c9','#fc6cb1','#be63fc','#8d60ff','#5a88ff','#779bff','#9881ff'].map((fill,i)=>
      <ellipse key={fill} cx="18" cy="6.8" rx="3.1" ry="5.1" fill={fill} transform={'rotate('+i*45+' 18 18)'}/>)}
  </svg>;
}
