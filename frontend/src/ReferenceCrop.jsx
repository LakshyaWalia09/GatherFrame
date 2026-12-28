import React, { useEffect, useRef, useState } from 'react';
import { request } from './api.js';
import { assessLighting, clampSelection, cropBounds, cropStageSize, encodeCrop, photoLayout } from './reference-crop.js';
import { CheckIcon, Notice, Spinner, dialogLightDismissProps, useLightDismiss } from './ui.jsx';

function CropEditor({ entry, invite, first, last, previous, save, remove, setSaving }) {
  const canvas = useRef(null);
  const dragging = useRef(null);
  const [preview,setPreview] = useState(null);
  const [issue,setIssue] = useState('');
  const [saving,setLocalSaving] = useState(false);
  const [selection,setSelection] = useState(entry.selection || {x:360,y:360,size:86});
  const [lighting,setLighting] = useState(null);

  useEffect(()=>{
    const controller = new AbortController();
    let url;
    async function decode(blob) {
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob);
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    }
    async function openImage() {
      let image;
      try {
        image = await decode(entry.file);
      } catch {
        if (controller.signal.aborted) return;
        const response = await request('album/crop-preview',{
          invite,method:'POST',body:entry.file,signal:controller.signal,
          headers:{'Content-Type':'application/octet-stream'},
        });
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        image = await decode(blob);
      }
      if (controller.signal.aborted) return;
      const layout = photoLayout(image.naturalWidth,image.naturalHeight);
      const min = Math.min(100,Math.max(12,Math.ceil(10000/Math.min(image.naturalWidth,image.naturalHeight))));
      setSelection(value=>clampSelection(layout,{...value,size:Math.max(value.size,min)}));
      setPreview({image,layout,min});
    }
    openImage().catch(()=>{
      if (!controller.signal.aborted) setIssue('Couldn’t open this photo. Remove it or try a JPEG or PNG.');
    });
    return ()=>{
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  },[entry.file,invite]);

  useEffect(()=>{
    if (!preview) return;
    const { image,layout } = preview;
    const ctx = canvas.current.getContext('2d');
    const {x,y,size} = cropBounds(layout,selection);
    ctx.fillStyle = '#291820';
    ctx.fillRect(0,0,cropStageSize,cropStageSize);
    ctx.drawImage(image,layout.left,layout.top,layout.width,layout.height);
    ctx.beginPath();
    ctx.rect(0,0,cropStageSize,cropStageSize);
    ctx.rect(x,y,size,size);
    ctx.fillStyle = 'rgba(41, 24, 32, .65)';
    ctx.fill('evenodd');
    ctx.strokeStyle = '#fffdf9';
    ctx.lineWidth = 4;
    ctx.strokeRect(x,y,size,size);
    ctx.beginPath();
    ctx.ellipse(x+size/2,y+size/2,size*.30,size*.39,0,0,2*Math.PI);
    ctx.setLineDash([7,9]);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    setLighting(assessLighting(image,layout,selection));
  },[preview,selection]);

  function point(event) {
    const bounds = canvas.current.getBoundingClientRect();
    return {
      x:(event.clientX-bounds.left)*cropStageSize/bounds.width,
      y:(event.clientY-bounds.top)*cropStageSize/bounds.height,
    };
  }

  function move(x,y) {
    setSelection(value=>clampSelection(preview.layout,{...value,x,y}));
  }

  function startDrag(event) {
    if (!preview || saving || !event.isPrimary || event.button !== 0) return;
    const {x,y} = point(event);
    const box = cropBounds(preview.layout,selection);
    const inside = x>=box.x && x<=box.x+box.size && y>=box.y && y<=box.y+box.size;
    dragging.current = {id:event.pointerId,dx:inside ? selection.x-x : 0,dy:inside ? selection.y-y : 0};
    event.currentTarget.setPointerCapture(event.pointerId);
    move(x+dragging.current.dx,y+dragging.current.dy);
  }

  function drag(event) {
    if (dragging.current?.id !== event.pointerId) return;
    const {x,y} = point(event);
    move(x+dragging.current.dx,y+dragging.current.dy);
  }

  function keyMove(event) {
    const offsets = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const offset = offsets[event.key];
    if (!preview || saving || !offset) return;
    event.preventDefault();
    const step = event.shiftKey ? 40 : 12;
    move(selection.x+offset[0]*step,selection.y+offset[1]*step);
  }

  async function confirm() {
    if (saving || !preview) return;
    const check = assessLighting(preview.image,preview.layout,selection);
    setLighting(check);
    if (!check.ok) {
      setIssue(check.reason);
      return;
    }
    setLocalSaving(true);
    setSaving(true);
    setIssue('');
    try {
      const blob = await encodeCrop(preview.image,preview.layout,selection);
      save(blob,selection);
    } catch (error) {
      setIssue(error.message);
    } finally {
      setLocalSaving(false);
      setSaving(false);
    }
  }

  return <>
    <div className="crop-stage" data-loading={!preview && !issue ? '' : undefined}>
      <canvas ref={canvas} width={cropStageSize} height={cropStageSize} hidden={!preview} tabIndex={0}
        aria-label="Crop frame" aria-describedby="crop-instructions crop-keyboard"
        onPointerDown={startDrag} onPointerMove={drag}
        onLostPointerCapture={()=>{dragging.current=null;}} onKeyDown={keyMove}/>
      {!preview && (issue ? <p role="alert">{issue}</p> : <Spinner size="lg" label="Opening photo"/>)}
    </div>
    {preview && <label className="crop-size">
      <span>Crop size</span>
      <span className="crop-size-controls">
        <button type="button" className="crop-zoom-btn" aria-label="Smaller crop"
          disabled={saving || selection.size <= preview.min}
          onClick={()=>setSelection(clampSelection(preview.layout,{...selection,size:Math.max(preview.min,selection.size-8)}))}>−</button>
        <input type="range" min={preview.min} max="100" value={selection.size} disabled={saving || preview.min===100}
          onChange={event=>setSelection(clampSelection(preview.layout,{...selection,size:Number(event.target.value)}))}/>
        <button type="button" className="crop-zoom-btn" aria-label="Larger crop"
          disabled={saving || selection.size >= 100}
          onClick={()=>setSelection(clampSelection(preview.layout,{...selection,size:Math.min(100,selection.size+8)}))}>+</button>
      </span>
    </label>}
    {preview && lighting && <div className="crop-lighting-row">
      <span className="status-pill" data-tone={lighting.ok ? 'success' : 'error'}>
        {lighting.ok && <CheckIcon/>}
        {lighting.ok ? 'Good lighting' : 'Lighting needs improvement'}
      </span>
      {!lighting.ok && <small>{lighting.reason}</small>}
    </div>}
    {preview && <Notice tone="error" role="alert">{issue}</Notice>}
    <div className="crop-actions">
      <div className="crop-secondary">
        {!first && <button className="outline" disabled={saving} onClick={previous}>Back</button>}
        <button className="crop-remove" disabled={saving} onClick={remove}>Remove photo</button>
      </div>
      <button className="primary" disabled={!preview || saving || (lighting && !lighting.ok)} onClick={confirm}>
        {saving && <Spinner size="sm" label="Saving"/>}
        {saving ? 'Saving crop…' : last ? 'Save crop' : 'Save & next'}
      </button>
    </div>
  </>;
}

export default function ReferenceCrop({ entries, ids, invite, save, remove, dismiss }) {
  const dialog = useRef(null);
  const heading = useRef(null);
  const [queue,setQueue] = useState(ids);
  const [index,setIndex] = useState(0);
  const [saving,setSaving] = useState(false);
  useLightDismiss(dialog, !saving);
  const entry = entries.find(photo=>photo.id===queue[index]);
  const last = index===queue.length-1;

  useEffect(()=>{
    dialog.current.showModal();
  },[]);

  useEffect(()=>{
    heading.current?.focus({preventScroll:true});
    dialog.current.scrollTop = 0;
  },[entry?.id]);

  function saveCurrent(blob,selection) {
    save(entry.id,blob,selection);
    if (last) dialog.current.close();
    else setIndex(index+1);
  }

  function removeCurrent() {
    if (last) dialog.current.close();
    else setQueue(queue.filter(id=>id!==entry.id));
    remove(entry.id);
  }

  return <dialog ref={dialog} {...dialogLightDismissProps(!saving)} className="reference-crop" aria-labelledby="crop-title" onClose={dismiss}
    onCancel={event=>{if (saving) event.preventDefault();}}>
    <div className="crop-heading">
      <div>
        <p className="crop-count">Photo {index+1} of {queue.length}</p>
        <h2 id="crop-title" ref={heading} tabIndex={-1}>Frame your face</h2>
      </div>
      <button type="button" className="crop-close outline" aria-label="Close crop editor"
        disabled={saving} onClick={()=>dialog.current.close()}>×</button>
    </div>
    {queue.length > 1 && <progress className="crop-progress" aria-label="Crop progress" value={index+1} max={queue.length}/>}
    <p id="crop-instructions" className="tip">Move the square so it contains just your face.</p>
    <span id="crop-keyboard" className="visually-hidden">Use the arrow keys to move the crop frame.</span>
    {entry && <CropEditor key={entry.id} entry={entry} invite={invite} first={!index} last={last}
      previous={()=>setIndex(index-1)} save={saveCurrent} remove={removeCurrent} setSaving={setSaving}/>}
  </dialog>;
}
