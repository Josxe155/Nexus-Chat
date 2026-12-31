import {useLayoutEffect, useRef} from 'react';

// Only shorten previews beside the floating actions. Keep the rest of the list full width.
export function useInboxClearance(enabled: boolean) {
  const list = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const rows = list.current;
    const stack = controls.current;
    if (!enabled || !rows || !stack || !window.IntersectionObserver) return;
    let observer: IntersectionObserver;
    function observeRows() {
      observer.disconnect();
      rows.querySelectorAll('.mobile-chat-open').forEach(item => observer.observe(item));
    }
    function resize() {
      observer?.disconnect();
      const top = Math.max(0, Math.floor(stack.getBoundingClientRect().top) - 3);
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) entry.target.toggleAttribute('data-near-actions', entry.isIntersecting);
      }, {rootMargin:'-' + top + 'px 0px 0px 0px'});
      observeRows();
    }
    resize();
    const changes = new MutationObserver(observeRows);
    changes.observe(rows, {childList:true});
    const sizes = new ResizeObserver(resize);
    sizes.observe(stack);
    window.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      changes.disconnect();
      sizes.disconnect();
      window.removeEventListener('resize', resize);
      rows.querySelectorAll('[data-near-actions]').forEach(item => item.removeAttribute('data-near-actions'));
    };
  }, [enabled]);
  return {list, controls};
}
