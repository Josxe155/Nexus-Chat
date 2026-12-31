import {useLayoutEffect, useRef} from 'react';
import {createPortal} from 'react-dom';
import ActionMenu from './ActionMenu';
import {readBrowserValue, writeBrowserValue} from './browserStorage';

type MenuEntry = {
  label: string;
  action: () => void;
  disabled?: boolean;
  notice?: boolean;
};

type Props = {
  anchor: HTMLButtonElement;
  uid: string;
  entries: MenuEntry[];
  close: () => void;
};

export function InboxOverflow({anchor, uid, entries, close}: Props) {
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
      const y = Math.max(4, Math.min(rect.bottom - top, height - 100));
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
  }, [anchor]);

  return createPortal(
    <div className="inbox-overflow" ref={layer}>
      <button type="button" className="inbox-dismiss" tabIndex={-1} aria-label="Cerrar menú principal" onClick={close}/>
      <ActionMenu className="inbox-options" label="Menú principal" onClose={close}>
        {entries.map(({label, action, disabled, notice}) =>
          <button key={label} type="button" role="menuitem" disabled={disabled}
            onClick={() => {
              if (notice) writeBrowserValue(noticeKey, '1');
              close();
              action();
            }}>
            {notice && showNotice && <span className="inbox-news-dot" aria-hidden="true"/>}
            {label}
          </button>
        )}
      </ActionMenu>
    </div>,
    document.body,
  );
}
