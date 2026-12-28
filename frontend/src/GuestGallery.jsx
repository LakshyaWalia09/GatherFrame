import React, { useCallback, useEffect, useRef, useState } from 'react';
import { body, json } from './api.js';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  ImageOffIcon,
  Notice,
  Spinner,
  dialogLightDismissProps,
  useLightDismiss,
  useScrollSentinel,
} from './ui.jsx';

const initialBatch = 24;

function MatchFeedback({ ticket, invite }) {
  const [status,setStatus] = useState('');
  const [tone,setTone] = useState('info');
  const [busy,setBusy] = useState(false);
  const [saved,setSaved] = useState(false);

  async function send(answer) {
    setBusy(true);
    setStatus('');
    try {
      await json('album/feedback',{invite,...body({ticket,answer})});
      setSaved(true);
      setTone('success');
      setStatus('Thanks for helping!');
    } catch (error) {
      setTone('error');
      setStatus(error.message);
    }
    finally { setBusy(false); }
  }

  return <div className="match-feedback screen-enter">
    {!saved && <>
      <p>Are you in this photo?</p>
      <div className="feedback-actions">
        <button className="outline" disabled={busy} onClick={()=>send('yes')}>Yes</button>
        <button className="outline" disabled={busy} onClick={()=>send('no')}>No</button>
      </div>
    </>}
    {saved && <small className="album-meta-count" style={{ color:'var(--success-ink)' }} role="status">
      <CheckIcon/> {status}
    </small>}
    {!saved && status && <Notice tone={tone}>{status}</Notice>}
  </div>;
}

function PhotoTile({ ticket, index, open, showDownloads, showFeedback, invite }) {
  const [loaded,setLoaded] = useState(false);
  const [unavailable,setUnavailable] = useState(false);
  const source = '/api/download/'+ticket;
  return <article className="guest-tile">
    <button type="button" className="photo-preview" onClick={open} disabled={unavailable}
      aria-label={'Open photo '+(index+1)}>
      <span className="image-slot" data-loading={!loaded && !unavailable ? '' : undefined}
        data-missing={unavailable ? '' : undefined}>
        {unavailable ? <>
          <ImageOffIcon/>
          <span>Photo unavailable</span>
        </> : <img
          className={loaded ? 'photo-loaded-img' : 'photo-loading-img'}
          loading="lazy"
          decoding="async"
          src={source+'?thumb=1'}
          alt=""
          onLoad={()=>setLoaded(true)}
          onError={()=>setUnavailable(true)}
        />}
      </span>
    </button>
    {showDownloads && !unavailable && <a className="outline tile-download screen-enter" download
      href={source+'?save=1'} aria-label={'Download photo '+(index+1)}>
      <DownloadIcon/> Download
    </a>}
    {invite && !unavailable && <div hidden={!showFeedback}><MatchFeedback ticket={ticket} invite={invite}/></div>}
  </article>;
}

function PreviewImage({ source }) {
  const [loaded,setLoaded] = useState(false);
  const [unavailable,setUnavailable] = useState(false);
  if (unavailable) {
    return <Notice tone="error" role="alert">This photo is unavailable. Search again to refresh your gallery.</Notice>;
  }
  return <div className="guest-full-frame" data-loading={!loaded ? '' : undefined}>
    {!loaded && <div className="guest-full-loader" aria-hidden="true">
      <Spinner size="lg" label="Loading full photo"/>
    </div>}
    <img
      className={`guest-full-image ${loaded ? 'photo-loaded-img' : 'photo-loading-img'}`}
      src={source}
      alt="Full photo"
      decoding="async"
      onLoad={()=>setLoaded(true)}
      onError={()=>setUnavailable(true)}
    />
  </div>;
}

export default function GuestGallery({ tickets, invite }) {
  const [showDownloads,setShowDownloads] = useState(false);
  const [showFeedback,setShowFeedback] = useState(false);
  const [visibleCount,setVisibleCount] = useState(initialBatch);
  const [previewIndex,setPreviewIndex] = useState(null);
  const dialog = useRef(null);
  useLightDismiss(dialog);

  const hasMore = tickets.length > visibleCount;
  const loadMore = useCallback(() => {
    setVisibleCount(count => Math.min(tickets.length, count + initialBatch));
  }, [tickets.length]);
  const sentinelRef = useScrollSentinel(loadMore, hasMore);

  const previewUrl = previewIndex !== null ? '/api/download/'+tickets[previewIndex] : null;
  const canPrev = previewIndex !== null && previewIndex > 0;
  const canNext = previewIndex !== null && previewIndex < tickets.length - 1;

  function open(index) {
    setPreviewIndex(index);
    dialog.current.showModal();
  }

  useEffect(() => {
    if (previewIndex === null) return;
    function onKey(event) {
      if (event.key === 'ArrowLeft' && previewIndex > 0) {
        event.preventDefault();
        setPreviewIndex(previewIndex - 1);
      } else if (event.key === 'ArrowRight' && previewIndex < tickets.length - 1) {
        event.preventDefault();
        setPreviewIndex(previewIndex + 1);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewIndex, tickets.length]);

  const shownTickets = tickets.slice(0, visibleCount);

  return <>
    <div className="gallery-actions">
      <form method="post" action="/api/download.zip">
        <input type="hidden" name="tickets" value={tickets.join('\n')}/>
        <button className="primary" data-guide={invite ? 'download' : undefined}>
          <DownloadIcon/> Download all (ZIP)
        </button>
      </form>
      {tickets.length > 1 && <button type="button" className="outline" aria-pressed={showDownloads}
        onClick={()=>setShowDownloads(!showDownloads)}>
        Individual photos
      </button>}
    </div>
    {invite && <details className="guest-feedback" onToggle={event=>setShowFeedback(event.currentTarget.open)}>
      <summary className="guest-feedback-summary">Help check your matches</summary>
      <p className="tip screen-enter">Tell the host if a photo includes you.</p>
    </details>}
    <div className="guest-grid">{shownTickets.map((ticket,index)=><PhotoTile key={ticket} ticket={ticket}
      index={index} open={()=>open(index)} showDownloads={showDownloads || tickets.length === 1}
      showFeedback={showFeedback} invite={invite}/>)}</div>
    {hasMore && <div ref={sentinelRef} className="scroll-sentinel">
      <button type="button" className="outline" onClick={loadMore}>
        Show more ({tickets.length - visibleCount} remaining)
      </button>
    </div>}
    <dialog ref={dialog} {...dialogLightDismissProps()} className="photo-dialog guest-preview" aria-label="Photo preview" onClose={()=>setPreviewIndex(null)}>
      <div className="guest-preview-heading">
        <h2>{previewIndex !== null ? `Photo ${previewIndex+1} of ${tickets.length}` : 'Photo preview'}</h2>
        <button type="button" className="outline" onClick={()=>dialog.current.close()}>Close</button>
      </div>
      {previewUrl && <>
        <PreviewImage key={previewUrl} source={previewUrl}/>
        <div className="photo-dialog-footer">
          <a className="primary" download href={previewUrl+'?save=1'}>
            <DownloadIcon/> Download photo
          </a>
          {tickets.length > 1 && <div className="photo-dialog-nav">
            <button type="button" className="outline" disabled={!canPrev}
              aria-label="Previous photo" onClick={()=>setPreviewIndex(previewIndex-1)}>
              <ChevronLeftIcon/> Prev
            </button>
            <span className="photo-preview-counter">{previewIndex+1} / {tickets.length}</span>
            <button type="button" className="outline" disabled={!canNext}
              aria-label="Next photo" onClick={()=>setPreviewIndex(previewIndex+1)}>
              Next <ChevronRightIcon/>
            </button>
          </div>}
        </div>
      </>}
    </dialog>
  </>;
}
