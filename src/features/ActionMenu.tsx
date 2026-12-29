import {useLayoutEffect, useRef, type ReactNode} from 'react';

type Props = {className: string; label: string; onClose: () => void; children: ReactNode};

function items(menu: HTMLElement) {
  return Array.from(menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
}

export default function ActionMenu({className, label, onClose, children}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = ref.current!;
    const opener = document.activeElement;
    (items(menu)[0] ?? menu).focus({preventScroll:true});
    return () => {
      if (opener instanceof HTMLElement && menu.contains(document.activeElement)) {
        opener.focus({preventScroll:true});
      }
    };
  }, []);

  return <div ref={ref} className={className} role="menu" aria-label={label} tabIndex={-1}
    onKeyDown={event => {
      if (event.key === 'Tab' || event.key === 'Escape') {
        if (event.key === 'Escape') event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (!['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
      event.preventDefault();
      const buttons = items(event.currentTarget);
      if (!buttons.length) return;
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
        : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next].focus();
    }}>{children}</div>;
}
