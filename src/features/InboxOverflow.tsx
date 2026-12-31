import {useLayoutEffect, useRef} from 'react';
import {ChevronRight} from 'lucide-react';
import {createPortal} from 'react-dom';
import ActionMenu from './ActionMenu';
import {readBrowserValue, writeBrowserValue} from './browserStorage';

type MenuEntry = {
  label: string;
  action: () => void;
  disabled?: boolean;
  notice?: boolean;
  next?: boolean;
};

type Props = {
  anchor: HTMLButtonElement;
  uid: string;
  label?:string;
  entries: MenuEntry[];
  close: () => void;
};

export function InboxOverflow({anchor, uid, entries, close, label="Menú principal"}: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const noticeKey = 'nexus:devices-intro-seen:' + uid;
  const showNotice = !readBrowserValue(noticeKey);

  useLayoutEffect(() => {
    const node = layer.current!;
    const viewport = window.visualViewport;
    function position() {
      const rect = anchor.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const left = viewport?.offsetLeft ?? 0;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const rows = entries.length;
      const room = height - rect.bottom + top - 8;
      const spacing = Math.max(44, Math.min(48, Math.floor((room - 20) / rows)));
      const y = Math.max(4, Math.min(rect.bottom - top, height - Math.min(28 + rows*spacing, height - 4)));
      node.style.setProperty('--row-height', spacing + 'px');
      const right = Math.max(4, Math.min(left + width - rect.right, width - 260));
      node.style.top = top + 'px';
      node.style.left = left + 'px';
      node.style.width = width + 'px';
      node.style.height = height + 'px';
      node.style.setProperty('--menu-top', y + 'px');
      node.style.setProperty('--menu-right', right + 'px');
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(anchor);
    window.addEventListener('resize', position);
    viewport?.addEventListener('resize', position);
    viewport?.addEventListener('scroll', position);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', position);
      viewport?.removeEventListener('resize', position);
      viewport?.removeEventListener('scroll', position);
    };
  }, [anchor,entries.length]);

  return createPortal(
    <div className="inbox-overflow" data-selection={label==="Acciones del chat"||undefined} ref={layer}>
      <button type="button" className="inbox-dismiss" tabIndex={-1} aria-label={`Cerrar ${label.toLowerCase()}`} onClick={close}/>
      <ActionMenu className="inbox-options" label={label} onClose={close}>
        {entries.map(({label, action, disabled, notice, next}) =>
          <button key={label} type="button" role="menuitem" aria-haspopup={next?"menu":undefined} disabled={disabled}
            onClick={() => {
              if (notice) writeBrowserValue(noticeKey, '1');
              close();
              action();
            }}>
            {notice && showNotice && <span className="inbox-news-dot" aria-hidden="true"/>}
            {label}{next&&<ChevronRight aria-hidden="true" size={19}/>}
          </button>
        )}
      </ActionMenu>
    </div>,
    document.body,
  );
}
