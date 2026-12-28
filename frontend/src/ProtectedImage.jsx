import React, { useEffect, useRef, useState } from 'react';
import { request } from './api.js';
import { ImageOffIcon } from './ui.jsx';

export default function ProtectedImage({ path, alt, bounds, eager = false, onReady }) {
  const slot = useRef(null);
  const canvas = useRef(null);
  const [visible,setVisible] = useState(eager);
  const [image,setImage] = useState(null);
  const [failed,setFailed] = useState(false);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useEffect(() => {
    if (visible) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setVisible(true);
    }, { rootMargin:'280px' });
    observer.observe(slot.current);
    return () => observer.disconnect();
  },[visible]);

  useEffect(() => {
    if (!visible) return;
    let url;
    const controller = new AbortController();
    setImage(null);
    setFailed(false);
    async function load() {
      const response = await request(path,{ signal:controller.signal });
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      if (bounds) {
        const source = new Image();
        source.src = url;
        await source.decode();
        if (controller.signal.aborted || !canvas.current) return;
        const [x,y,w,h] = bounds;
        const width = source.naturalWidth;
        const height = source.naturalHeight;
        const side = Math.min(width,height,Math.max(w*width,h*height)*1.65);
        const left = Math.max(0,Math.min(width-side,(x+w/2)*width-side/2));
        const top = Math.max(0,Math.min(height-side,(y+h/2)*height-side/2));
        canvas.current.getContext('2d').drawImage(source,left,top,side,side,0,0,240,240);
      }
      setImage(url);
      onReadyRef.current?.();
    }
    load().catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  },[path,bounds,visible]);

  return <div ref={slot} className="image-slot" data-loading={!image && !failed ? '' : undefined}
    data-missing={failed ? '' : undefined}>
    {failed ? <>
      <ImageOffIcon/>
      <span>Photo unavailable</span>
    </> : bounds
      ? <canvas ref={canvas} role="img" aria-label={alt} width="240" height="240" hidden={!image}/>
      : image && <img className="screen-enter" src={image} alt={alt} decoding="async"/>}
  </div>;
}
