import React, { useEffect, useRef } from 'react';

export function Spinner({ label = 'Loading', size = 'md', className = '' }) {
  return <progress className={`loading-spinner loading-spinner-${size} ${className}`.trim()} aria-label={label}/>;
}

export function useLiveStatus(active, message) {
  const ref = useRef(null);
  const last = useRef('');

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (!active) {
      node.textContent = '';
      return;
    }
    const timer = setTimeout(() => {
      if (!ref.current) return;
      let next = message;
      if (next === last.current) next += '\u00A0';
      last.current = next;
      ref.current.textContent = next;
    }, 100);
    return () => clearTimeout(timer);
  }, [active, message]);

  return ref;
}

export function useLightDismiss(dialogRef, enabled = true) {
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !enabled) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    function onClick(event) {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside = (
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width
      );
      if (!inside) dialog.close();
    }

    dialog.addEventListener('click', onClick);
    return () => dialog.removeEventListener('click', onClick);
  }, [dialogRef, enabled]);
}

export function useAutoRefresh(callback, enabled, intervalMs = 5000) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let timer = null;
    let inFlight = false;
    let controller = null;

    function schedule() {
      if (!active) return;
      clearTimeout(timer);
      timer = setTimeout(run, intervalMs);
    }

    async function run() {
      if (!active || inFlight || document.visibilityState !== 'visible') {
        schedule();
        return;
      }
      inFlight = true;
      controller = new AbortController();
      try {
        await callbackRef.current(controller.signal);
      } catch {
        // Keep the last displayed stats on background refresh failures.
      } finally {
        inFlight = false;
        controller = null;
        schedule();
      }
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        clearTimeout(timer);
        run();
      }
    }

    schedule();
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      clearTimeout(timer);
      if (controller) controller.abort();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled, intervalMs]);
}

export function useScrollSentinel(onIntersect, enabled) {
  const ref = useRef(null);
  const callbackRef = useRef(onIntersect);
  callbackRef.current = onIntersect;

  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) callbackRef.current();
    }, { rootMargin: '320px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  return ref;
}

export function SkeletonCardGrid({ count = 8, variant = 'review', withAction = false, className = '' }) {
  const items = Array.from({ length: count }, (_, index) => index);
  const gridClass = variant === 'guest' ? 'guest-grid' : 'review-groups';
  return <div className={`${gridClass} skeleton ${className}`.trim()} aria-busy="true" aria-hidden="true" inert={true}>
    {items.map((index) => variant === 'guest'
      ? <article className="guest-tile skeleton-tile" key={index}>
          <div className="image-slot skeleton-block"/>
        </article>
      : <article className="review-card skeleton-card" key={index}>
          <div className="image-slot skeleton-block"/>
          <span className="skeleton-line skeleton-line-title"/>
          <span className="skeleton-line skeleton-line-meta"/>
          {withAction && <span className="skeleton-button"/>}
        </article>)}
  </div>;
}

export function Notice({ tone = 'info', role = 'status', className = '', children }) {
  if (!children) return null;
  return <p className={`notice ${className}`.trim()} data-tone={tone} role={role}>{children}</p>;
}

export function CheckIcon() {
  return <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>;
}

export function ChevronLeftIcon() {
  return <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>;
}

export function ChevronRightIcon() {
  return <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>;
}

export function ImageOffIcon() {
  return <svg className="ui-icon ui-icon-lg" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m3 3 18 18"/><path d="M10.5 5H19a2 2 0 0 1 2 2v8.5"/>
    <path d="M19 19H5a2 2 0 0 1-2-2V7a2 2 0 0 1 1.2-1.8"/>
    <path d="m4 17 4.2-3.4a1 1 0 0 1 1.3.1l2.8 2.8"/>
  </svg>;
}

export function ClockIcon() {
  return <svg className="ui-icon ui-icon-lg" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>
  </svg>;
}

export function AlertIcon() {
  return <svg className="ui-icon ui-icon-lg" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 4 3 19h18Z"/><path d="M12 10v4m0 2.5v.5"/>
  </svg>;
}

export function EyeIcon() {
  return <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>
  </svg>;
}

export function EyeOffIcon() {
  return <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m3 3 18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a16.6 16.6 0 0 1-3.2 4.1"/>
    <path d="M6.4 6.5C3.6 8.6 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.2-1"/>
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>
  </svg>;
}

export function DownloadIcon() {
  return <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/>
  </svg>;
}

export function SparkleIcon() {
  return <svg className="ui-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/>
  </svg>;
}

export function dialogLightDismissProps(enabled = true) {
  return enabled ? { closedby: 'any' } : {};
}
