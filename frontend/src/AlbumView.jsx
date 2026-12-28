import React, { useCallback, useEffect, useRef, useState } from 'react';
import AlbumUpload from './AlbumUpload.jsx';
import { body, json } from './api.js';
import FaceReview from './FaceReview.jsx';
import { AlbumInfo } from './EventStats.jsx';
import ProtectedImage from './ProtectedImage.jsx';
import {
  AlertIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  Notice,
  SkeletonCardGrid,
  Spinner,
  dialogLightDismissProps,
  useLightDismiss,
  useLiveStatus,
  useScrollSentinel,
} from './ui.jsx';

function PhotoStateBadge({ photo }) {
  if (photo.state === 'failed') return <span className="status-pill" data-tone="error">Failed</span>;
  if (photo.state === 'working') return <span className="status-pill" data-tone="info">Processing</span>;
  if (photo.state === 'queued') return <span className="status-pill">Queued</span>;
  if (photo.shared === true) return <span className="status-pill" data-tone="success">Approved</span>;
  if (photo.shared === false) return <span className="status-pill" data-tone="error">Held back</span>;
  return <span className="status-pill" data-tone="wine">Awaiting</span>;
}

function PhotoPreview({ photo, path }) {
  const [tags, setTags] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setTags(null);
    setError('');
    json(path + '/face-review/photos/' + photo.id, { signal: controller.signal })
      .then(setTags).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [path, photo.id]);
  return <div className="screen-enter">
    <p>{photo.name}</p>
    <div className="host-preview-frame">
      <ProtectedImage path={path + '/photos/' + photo.id + '?full=1'} alt={photo.name} eager/>
    </div>
    {error ? <Notice tone="error" role="alert">{error}</Notice>
      : tags === null ? <div className="skeleton skeleton-chip-row" aria-busy="true" aria-label="Loading face groups">
          <span className="skeleton-pill skeleton-pill-sm"/>
          <span className="skeleton-pill"/>
          <span className="skeleton-pill skeleton-pill-sm"/>
        </div>
      : tags.length ? <div className="face-chip-list" aria-label="Face groups">
          <span className="tip" style={{ margin: 0 }}>Face groups</span>
          {tags.map(group => <span className="status-pill" data-tone="wine" key={group.id}>{group.name || 'Unnamed group'}</span>)}
        </div>
      : <p className="tip">No face groups assigned.</p>}
  </div>;
}

export default function AlbumView({ event, back, onGetStarted, initialView }) {
  const path = 'events/' + event._id;
  const [published, setPublished] = useState(event.published);
  const [hasPin, setHasPin] = useState(Boolean(event.hasPin));
  const [pinDraft, setPinDraft] = useState('');
  const [photos, setPhotos] = useState([]);
  const [count, setCount] = useState(null);
  const [next, setNext] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [notice, setNotice] = useState('');
  const [noticeTone, setNoticeTone] = useState('info');
  const [noticeArea, setNoticeArea] = useState('photos');
  const [view, setView] = useState(initialView);
  const [preview, setPreview] = useState(null);
  const dialog = useRef(null);
  useLightDismiss(dialog);

  const inspectable = photos.filter(photo => ['ready', 'empty'].includes(photo.state));
  const previewIdx = preview?.navigable ? inspectable.findIndex(photo => photo._id === preview.id) : -1;
  const canPrev = previewIdx > 0;
  const canNext = previewIdx >= 0 && previewIdx < inspectable.length - 1;

  function inspect(id, name, navigable = false) {
    setPreview({ id, name, navigable });
    dialog.current.showModal();
  }

  useEffect(() => {
    if (!preview?.navigable) return;
    function onKey(evt) {
      if (evt.key === 'ArrowLeft' && previewIdx > 0) {
        evt.preventDefault();
        const prev = inspectable[previewIdx - 1];
        setPreview({ id: prev._id, name: prev.name, navigable: true });
      } else if (evt.key === 'ArrowRight' && previewIdx >= 0 && previewIdx < inspectable.length - 1) {
        evt.preventDefault();
        const nxt = inspectable[previewIdx + 1];
        setPreview({ id: nxt._id, name: nxt.name, navigable: true });
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [preview, previewIdx, inspectable]);

  const [showQr, setShowQr] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [inviteNotice, setInviteNotice] = useState('');
  const [inviteTone, setInviteTone] = useState('success');
  const inviteInput = useRef(null);
  const inviteLink = new URL('/#/' + event.invite, location.origin).toString();
  const photosStatusRef = useLiveStatus(count === null && !notice, 'Loading album photos');

  const load = useCallback(async (after) => {
    const result = await json(path + '/photos' + (after ? '?after=' + after : ''));
    setPhotos(previous => after ? [...previous, ...result.photos] : result.photos);
    setCount(result.count);
    setNext(result.next);
  }, [path]);

  const loadMorePhotos = useCallback(async () => {
    if (!next || busy || loadingMore) return;
    setLoadingMore(true);
    setNoticeArea('photos');
    setNotice('');
    try {
      await load(next);
    } catch (error) {
      setNoticeTone('error');
      setNotice(error.message);
    } finally {
      setLoadingMore(false);
    }
  }, [next, busy, loadingMore, load]);

  const sentinelRef = useScrollSentinel(loadMorePhotos, view === 'photos' && Boolean(next) && !busy && !loadingMore && !notice);

  useEffect(() => {
    load().catch(error => {
      setNoticeTone('error');
      setNoticeArea('photos');
      setNotice(error.message);
    });
  }, [load]);

  async function run(operation, area = 'photos') {
    setBusy(true);
    setNoticeArea(area);
    setNotice('');
    try { await operation(); }
    catch (error) {
      setNoticeTone('error');
      setNotice(error.message);
    }
    finally { setBusy(false); }
  }

  async function add(files) {
    let added = 0;
    let skipped = 0;
    try {
      for (const [index, file] of files.entries()) {
        setUploadProgress({ current: index + 1, total: files.length, name: file.name });
        const data = new FormData();
        data.append('file', file);
        const result = await json(path + '/upload', { method: 'POST', body: data });
        added += result.added;
        skipped += result.skipped.length;
      }
      setNoticeTone('success');
      setNotice(`${added} ${added === 1 ? 'photo' : 'photos'} queued for processing.${skipped ? ` ${skipped} skipped.` : ''}`);
    } finally {
      setUploadProgress(null);
      await load();
    }
  }

  async function copyInvite() {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(inviteLink);
        setInviteTone('success');
        setInviteNotice('Invitation link copied.');
        return;
      }
    } catch {
      // The link can still be selected when the clipboard is unavailable.
    }
    inviteInput.current.focus();
    inviteInput.current.select();
    setInviteTone('info');
    setInviteNotice('Invitation link selected. Use your device’s Copy option.');
  }

  function savePin(evt) {
    evt.preventDefault();
    if (!pinDraft.trim()) return;
    run(async () => {
      const result = await json(path, body({ pin: pinDraft.trim() }, 'PATCH'));
      setHasPin(Boolean(result.hasPin));
      setPinDraft('');
      setInviteNotice('');
      setNoticeTone('success');
      setNotice('Event PIN updated. Guests will be asked for it before searching.');
    }, 'sharing');
  }

  function clearPin() {
    run(async () => {
      const result = await json(path, body({ pin: null }, 'PATCH'));
      setHasPin(Boolean(result.hasPin));
      setPinDraft('');
      setInviteNotice('');
      setNoticeTone('success');
      setNotice('Event PIN removed. Anyone with the invite link can now search.');
    }, 'sharing');
  }

  return <section id="panel" className="host-page screen-enter">
    <button className="back-button" onClick={back}>← Back to albums</button>
    <div className="screen-heading">
      <h1>{event.title}</h1>
      <button className="outline get-started" onClick={onGetStarted}>Get started</button>
    </div>
    <div className="album-meta">
      <span className="album-state" data-state={published ? 'live' : undefined}>{published ? 'Published' : 'Draft'}</span>
      {hasPin && <span className="status-pill" data-tone="wine">PIN protected</span>}
      {count === null ? <span className="skeleton skeleton-pill" aria-busy="true" aria-hidden="true"/>
        : <span>{`${count} ${count === 1 ? 'photo' : 'photos'}`}</span>}
    </div>
    <div className="album-nav" role="group" aria-label="Album view">
      {Object.entries({ photos: 'Photos', people: 'Face review', feedback: 'Guest feedback', info: 'Info' }).map(([id, label]) =>
        <button key={id} data-guide={id === 'people' ? 'review' : undefined} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
    </div>
    <dialog ref={dialog} {...dialogLightDismissProps()} className="photo-dialog" aria-label="Photo preview" onClose={() => setPreview(null)}>
      <div className="guest-preview-heading">
        <h2>{previewIdx >= 0 ? `Photo ${previewIdx + 1} of ${inspectable.length}` : 'Photo preview'}</h2>
        <button className="outline" onClick={() => dialog.current.close()}>Close</button>
      </div>
      {preview && <PhotoPreview key={preview.id} photo={preview} path={path}/>}
      {preview?.navigable && inspectable.length > 1 && <div className="photo-dialog-footer" style={{ marginTop: '0.75rem' }}>
        <div className="photo-dialog-nav">
          <button type="button" className="outline" disabled={!canPrev}
            onClick={() => {
              const prev = inspectable[previewIdx - 1];
              setPreview({ id: prev._id, name: prev.name, navigable: true });
            }}>
            <ChevronLeftIcon/> Prev
          </button>
          <span className="photo-preview-counter">{previewIdx + 1} / {inspectable.length}</span>
          <button type="button" className="outline" disabled={!canNext}
            onClick={() => {
              const nxt = inspectable[previewIdx + 1];
              setPreview({ id: nxt._id, name: nxt.name, navigable: true });
            }}>
            Next <ChevronRightIcon/>
          </button>
        </div>
      </div>}
    </dialog>
    {view === 'photos' ? <div className="host-flow screen-enter">
      <div>
        <AlbumUpload busy={busy} onSelect={files => run(() => add(files), 'upload')}/>
        {uploadProgress && <div className="upload-progress-card screen-enter" role="status" aria-live="polite">
          <div className="upload-progress-head">
            <Spinner size="sm" label="Uploading"/>
            <strong>
              {uploadProgress.total > 1
                ? `Uploading ${uploadProgress.current} of ${uploadProgress.total} · ${uploadProgress.name}`
                : `Uploading ${uploadProgress.name}…`}
            </strong>
          </div>
          {uploadProgress.total > 1 && <progress className="upload-progress-bar" max={uploadProgress.total} value={uploadProgress.current - 1}/>}
        </div>}
        {noticeArea === 'upload' && <Notice tone={noticeTone} role={noticeTone === 'error' ? 'alert' : 'status'} className="album-notice">{notice}</Notice>}
      </div>
      <section className="album-sharing" aria-labelledby="album-sharing-title">
        <div className="section-actions">
          <div>
            <h2 id="album-sharing-title">Album sharing</h2>
            <p className="tip">{published ? 'Guests can find approved photos using their invitation.'
              : 'Publish this album when you’re ready for guests to find approved photos.'}</p>
          </div>
          <div className="action-cluster">
            <button className={published ? 'outline' : 'primary'} data-guide={published ? undefined : 'publish'}
              disabled={busy} onClick={() => run(async () => {
                const result = await json(path, body({ published: !published }, 'PATCH'));
                setPublished(result.published);
                setInviteNotice('');
                setNoticeTone('success');
                setNotice(result.published ? 'Album published. Guests can now search approved photos.' : 'Album paused. Guests cannot search until published again.');
              }, 'sharing')}>{published ? 'Pause sharing' : 'Publish album'}</button>
            <button className="outline" data-guide="share" aria-expanded={showLink} aria-controls="album-invitation"
              onClick={() => { setShowLink(!showLink); setInviteNotice(''); }}>Share invite</button>
          </div>
        </div>
        <div id="album-invitation" className="album-invitation" hidden={!showLink}>
          {showLink && <div className="screen-enter">
            <label>Guest invitation link<input ref={inviteInput} readOnly value={inviteLink}/></label>
            <div className="action-cluster">
              <button className="outline" onClick={copyInvite}>Copy invite link</button>
              <button className="outline" aria-expanded={showQr} onClick={() => setShowQr(!showQr)}>
                {showQr ? 'Hide QR code' : 'Show QR code'}
              </button>
            </div>
            {showQr && <div className="invite-qr"><ProtectedImage path={path + '/qr'}
              alt="Guest invitation QR code" eager/></div>}
          </div>}
        </div>
        <div className="pin-setting-box">
          <div className="pin-setting-head">
            <strong>Optional event PIN</strong>
            <span className="status-pill" data-tone={hasPin ? 'wine' : undefined}>
              {hasPin ? 'PIN enabled' : 'No PIN'}
            </span>
          </div>
          <form className="pin-setting-form" onSubmit={savePin}>
            <label>{hasPin ? 'Change PIN (4–12 letters or digits)' : 'Set a PIN (4–12 letters or digits)'}
              <input type="text" autoComplete="off" maxLength={12} placeholder="e.g. 2026"
                value={pinDraft} onChange={evt => setPinDraft(evt.target.value)}/>
            </label>
            <button className="outline" disabled={busy || pinDraft.trim().length < 4}>
              {hasPin ? 'Update PIN' : 'Enable PIN'}
            </button>
            {hasPin && <button type="button" className="outline" disabled={busy} onClick={clearPin}>Remove PIN</button>}
          </form>
        </div>
        <Notice tone={inviteNotice ? inviteTone : noticeTone} role={!inviteNotice && noticeTone === 'error' ? 'alert' : 'status'} className="album-notice">
          {inviteNotice || (noticeArea === 'sharing' ? notice : '')}
        </Notice>
      </section>
      <section className="album-photos" aria-labelledby="album-photos-title">
        <div className="section-actions">
          <h2 id="album-photos-title">Album photos</h2>
          <div className="action-cluster">
            <button className="outline" disabled={busy || loadingMore} onClick={() => run(() => load())}>
              {busy && noticeArea === 'photos' && <Spinner size="sm" label="Refreshing"/>}
              Refresh photos
            </button>
            <button className="outline" data-guide="approve" disabled={busy || !count} onClick={() => run(async () => {
              const result = await json(path + '/review', { method: 'POST' });
              await load();
              setNoticeTone('success');
              setNotice(`${result.approved} processed ${result.approved === 1 ? 'photo' : 'photos'} approved.`);
            })}>Approve pending photos</button>
          </div>
        </div>
        <p ref={photosStatusRef} className="visually-hidden" role="status"/>
        {noticeArea === 'photos' && <Notice tone={noticeTone} role={noticeTone === 'error' ? 'alert' : 'status'} className="album-notice">{notice}</Notice>}
        {count === null && !notice && <SkeletonCardGrid count={8} withAction/>}
        {count === 0 && <p className="empty-panel">Your album is empty. Add photos or a ZIP to get started.</p>}
        {!!photos.length && <div className="review-groups">{photos.map((photo) => <article key={photo._id} className="review-card">
          {['ready', 'empty'].includes(photo.state) ?
            <button className="photo-preview" onClick={() => inspect(photo._id, photo.name, true)}>
              <ProtectedImage path={path + '/photos/' + photo._id} alt={'Open ' + photo.name}/>
            </button>
            : <div className="photo-state-slot" data-state={photo.state}>
              {photo.state === 'working' ? <Spinner size="md" label="Processing"/>
                : photo.state === 'failed' ? <AlertIcon/>
                : <ClockIcon/>}
              <span>{photo.state === 'working' ? 'Processing…' : photo.state === 'failed' ? 'Failed' : 'Queued'}</span>
            </div>}
          <div className="photo-card-meta">
            <strong className="album-filename" title={photo.name}>{photo.name}</strong>
            <div className="photo-badge-row">
              <PhotoStateBadge photo={photo}/>
              <small>{photo.error || ({ ready: 'Faces detected', empty: 'No faces detected',
                queued: 'Waiting', working: 'Indexing', failed: 'Check file' })[photo.state]}</small>
            </div>
          </div>
          {['ready', 'empty'].includes(photo.state) && <button className="outline" disabled={busy} onClick={() => run(async () => {
            const shared = !photo.shared;
            await json(path + '/photos/' + photo._id, body({ shared }, 'PATCH'));
            setPhotos(previous => previous.map(item => item._id === photo._id ? { ...item, shared } : item));
          })}>{photo.shared ? 'Hold back' : 'Approve'}</button>}
        </article>)}</div>}
        {loadingMore && <SkeletonCardGrid count={4} withAction/>}
        {next && !loadingMore && <div ref={sentinelRef} className="scroll-sentinel">
          <button className="outline" disabled={busy} onClick={loadMorePhotos}>Load more photos</button>
        </div>}
      </section>
    </div> : view === 'info' ? <AlbumInfo path={path}/> : <FaceReview key={view} path={path} view={view} inspect={inspect}/>}
  </section>;
}
