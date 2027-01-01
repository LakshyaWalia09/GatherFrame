import React, { useCallback, useEffect, useRef, useState } from 'react';
import { body, json } from './api.js';
import FilePicker, { photoFileTypes } from './FilePicker.jsx';
import GuestGallery from './GuestGallery.jsx';
import ReferenceCrop from './ReferenceCrop.jsx';
import { hashFile } from './reference-crop.js';
import { CheckIcon, Notice, SkeletonCardGrid, Spinner, useLiveStatus, useScrollSentinel } from './ui.jsx';

const minReferences = 3;
const referenceLimit = 20;
const fileKey = file => JSON.stringify([file.name,file.size,file.lastModified]);

function eventBrowser(invite) {
  const key = 'gatherframe:event:'+invite;
  try {
    const existing = localStorage.getItem(key);
    if (/^[a-f0-9]{32}$/.test(existing || '')) return existing;
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    const token = Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
    localStorage.setItem(key,token);
    return token;
  } catch {
    return '';
  }
}

function CameraIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3Z"/>
    <circle cx="12" cy="13" r="3.5"/></svg>;
}

function ReferencePhoto({ photo, index, busy, edit, remove }) {
  const [source,setSource] = useState('');
  const [unavailable,setUnavailable] = useState(false);
  const preview = photo.crop || photo.file;
  const cropped = Boolean(photo.crop);
  useEffect(()=>{
    const url = URL.createObjectURL(preview);
    setUnavailable(false);
    setSource(url);
    return ()=>URL.revokeObjectURL(url);
  },[preview]);

  return <li>
    <button type="button" className="reference-thumb" title={cropped ? `${photo.file.name} (cropped)` : `${photo.file.name} (needs cropping)`}
      data-pending={!cropped ? '' : undefined}
      aria-label={`Crop photo ${index+1}: ${photo.file.name}${cropped ? ', cropped' : ', needs cropping'}`} disabled={busy} onClick={edit}>
      {source && !unavailable ? <img src={source} alt="" decoding="async" onError={()=>setUnavailable(true)}/> : <CameraIcon/>}
    </button>
    <span className="reference-status-badge" data-pending={!cropped ? '' : undefined} aria-hidden="true">
      {cropped ? <CheckIcon/> : '!'}
    </span>
    <button type="button" className="reference-remove" aria-label={`Remove photo ${index+1}: ${photo.file.name}`}
      disabled={busy} onClick={remove}>×</button>
  </li>;
}

function GuestLoadingSkeleton() {
  return <div className="guest-flow skeleton" aria-busy="true" aria-hidden="true" inert={true}>
    <div className="guest-card skeleton-guest-card">
      <span className="skeleton-line skeleton-line-heading"/>
      <span className="skeleton-line skeleton-line-long" style={{ maxWidth: '24rem' }}/>
      <div className="album-upload-options">
        <span className="skeleton-input"/>
        <span className="skeleton-input"/>
      </div>
      <div className="skeleton-guest-actions">
        <span className="skeleton-line" style={{ width: 'min(100%, 18rem)', height: '1.25rem' }}/>
        <span className="skeleton-button skeleton-button-inline"/>
      </div>
    </div>
    <div className="guest-card" style={{ paddingBlock: '1rem' }}>
      <span className="skeleton-line" style={{ width: 'min(70%, 17rem)', height: '1.1rem' }}/>
    </div>
  </div>;
}

function OtherPhotos({ invite }) {
  const [tickets,setTickets] = useState([]);
  const [next,setNext] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [opened,setOpened] = useState(false);
  const statusRef = useLiveStatus(busy, 'Loading photos without detected faces');

  const load = useCallback(async () => {
    if (busy || next === null) return;
    setBusy(true);
    setError('');
    try {
      const page = await json('album/no-faces?after='+next,{invite});
      setNext(page.next);
      setTickets(previous => [...previous,...page.tickets]);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }, [busy, next, invite]);

  const sentinelRef = useScrollSentinel(load, opened && !busy && !error && Boolean(next));

  return <details className="guest-card guest-other" onToggle={event=>{
    const isOpen = event.currentTarget.open;
    setOpened(isOpen);
    if (isOpen && next === '' && !error && !busy) load();
  }}>
    <summary className="guest-other-summary">
      <span>Photos without detected faces</span>
      {tickets.length > 0 && <span className="status-pill" data-tone="wine">{tickets.length}{next ? '+' : ''}</span>}
    </summary>
    <div className="guest-other-content screen-enter">
      <p>Browse details and moments from the event that may not appear in a selfie search.</p>
      <p ref={statusRef} className="visually-hidden" role="status"/>
      {tickets.length > 0 && <GuestGallery tickets={tickets}/>}
      {busy && <SkeletonCardGrid count={tickets.length ? 4 : 6} variant="guest"/>}
      {!busy && !error && next === null && tickets.length === 0 && <p className="empty-panel">No photos in this section yet.</p>}
      <Notice tone="error" role="alert">{error}</Notice>
      {next !== null && !busy && (next || error) && <div ref={sentinelRef} className="scroll-sentinel">
        <button type="button" className="outline" onClick={load}>
          {next ? 'Load more photos' : 'Retry'}
        </button>
      </div>}
    </div>
  </details>;
}

export default function Guest({ invite, onGetStarted, onEventTheme }) {
  const [album,setAlbum] = useState(null);
  const [loadError,setLoadError] = useState('');
  const [attempt,setAttempt] = useState(0);
  const [pinInput,setPinInput] = useState('');
  const [pinBusy,setPinBusy] = useState(false);
  const [pinError,setPinError] = useState('');
  const [files,setFiles] = useState([]);
  const [cropQueue,setCropQueue] = useState(null);
  const needsCrop = files.filter(photo=>!photo.crop);
  const [consent,setConsent] = useState(false);
  const [results,setResults] = useState(null);
  const [editing,setEditing] = useState(true);
  const [notice,setNotice] = useState('');
  const [noticeTone,setNoticeTone] = useState('info');
  const [busy,setBusy] = useState(false);
  const [resultVersion,setResultVersion] = useState(0);
  const resultHeading = useRef(null);
  const searchHeading = useRef(null);
  const filesRef = useRef(files);
  filesRef.current = files;
  const inviteStatusRef = useLiveStatus(!album && !loadError, 'Opening your event invitation');
  const searchStatusRef = useLiveStatus(busy, 'Finding your photos in this album');

  useEffect(() => {
    const controller = new AbortController();
    setLoadError('');
    json('album',{invite,signal:controller.signal,headers:{'X-Event-Browser':eventBrowser(invite)}}).then(data=>{
      setAlbum(data);
      if (data?.theme) onEventTheme?.(data.theme);
    }).catch(error=>{
      if (!controller.signal.aborted) setLoadError(error.message);
    });
    return () => controller.abort();
  },[invite,attempt,onEventTheme]);

  useEffect(()=>{
    if (!resultVersion) return;
    const heading = resultHeading.current;
    if (!heading) return;
    heading.focus({preventScroll:true});
    heading.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  },[resultVersion]);

  async function add(picked) {
    const hashed = [];
    for (const file of picked) {
      const id = fileKey(file);
      const hash = await hashFile(file);
      hashed.push({ id, file, hash });
    }
    const current = filesRef.current;
    const unique = new Map(current.map(photo=>[photo.id,photo]));
    const seenHashes = new Set(current.map(photo=>photo.hash).filter(Boolean));
    let duplicates = 0;
    for (const item of hashed) {
      if (unique.has(item.id) || seenHashes.has(item.hash)) {
        duplicates++;
        continue;
      }
      seenHashes.add(item.hash);
      unique.set(item.id,item);
    }
    const selected = Array.from(unique.values()).slice(0,referenceLimit);
    filesRef.current = selected;
    setFiles(selected);
    if (unique.size > referenceLimit) {
      setNoticeTone('info');
      setNotice('You can use up to 20 photos. Remove one to make room.');
    } else if (duplicates) {
      setNoticeTone('info');
      setNotice(`${duplicates === 1 ? '1 duplicate photo was' : `${duplicates} duplicate photos were`} skipped. Choose ${minReferences} different photos.`);
    } else {
      setNotice('');
    }
    const uncropped = selected.filter(photo=>!photo.crop).map(photo=>photo.id);
    if (uncropped.length) setCropQueue(uncropped);
  }

  function remove(id) {
    setFiles(previous=>previous.filter(photo=>photo.id!==id));
    setNotice('');
  }

  function saveCrop(id,crop,selection) {
    setFiles(previous=>previous.map(photo=>photo.id===id ? {...photo,crop,selection} : photo));
  }

  async function search(event) {
    event.preventDefault();
    if (busy || files.length < minReferences || needsCrop.length || !consent) return;
    setBusy(true);
    setNotice('');
    try {
      const inputs = files.map(photo=>photo.crop);
      const upload = new Blob(inputs);
      const response = await json('album/match',{invite,method:'POST',body:upload,
        headers:{ 'Content-Type':'application/octet-stream','X-Consent':'yes',
          'X-Photo-Sizes':inputs.map(input=>input.size).join(',') }});
      setResults(response);
      setEditing(!response.tickets.length);
      setResultVersion(value=>value+1);
    } catch (error) {
      setNoticeTone('error');
      setNotice(error.message);
    }
    finally { setBusy(false); }
  }

  function editSearch() {
    setEditing(true);
    requestAnimationFrame(()=>searchHeading.current?.focus());
  }

  async function unlockPin(event) {
    event.preventDefault();
    if (pinBusy || !pinInput.trim()) return;
    setPinBusy(true);
    setPinError('');
    try {
      await json('album/unlock',{invite,...body({pin:pinInput.trim()})});
      setPinInput('');
      setAlbum(previous => previous ? {...previous, unlocked: true} : previous);
    } catch (error) {
      setPinError(error.message);
    } finally {
      setPinBusy(false);
    }
  }

  const readyCount = files.length - needsCrop.length;
  const remainingNeeded = Math.max(0, minReferences - readyCount);
  const isLocked = Boolean(album?.pinRequired && !album?.unlocked);

  return <section id="panel" className="guest-page">
    <div className="guest-masthead">
      <div className="guest-event">
        {album ? <span className="label">Event photos</span>
          : !loadError && <span className="skeleton-pill skeleton-pill-sm" aria-hidden="true"/>}
        <h1>{album?.title || (loadError ? 'Event invitation' : <span className="skeleton skeleton-line skeleton-line-heading" aria-busy="true" aria-hidden="true" style={{ display:'inline-block', width:'min(72vw, 22rem)', height:'clamp(2.2rem, 5vw, 3.4rem)', marginTop:'0.35rem' }}/>)}</h1>
      </div>
      {album?.published && !isLocked && <button className="outline get-started" onClick={onGetStarted}>Get started</button>}
    </div>
    <p ref={inviteStatusRef} className="visually-hidden" role="status"/>
    <p ref={searchStatusRef} className="visually-hidden" role="status"/>
    {!album && !loadError && <GuestLoadingSkeleton/>}
    {!album && loadError && <div className="guest-card guest-state screen-enter">
      <Notice tone="error" role="alert">{loadError}</Notice>
      <div className="gallery-actions">
        <a className="outline" href="#">Use another invitation</a>
        <button type="button" className="primary" onClick={()=>setAttempt(value=>value+1)}>Try again</button>
      </div>
    </div>}
    {album && isLocked && <section className="guest-card guest-state screen-enter">
      <h2>Event PIN required</h2>
      <p>Your host protected this album with a PIN. Enter it below to find your photos.</p>
      <form className="pin-unlock-form" onSubmit={unlockPin}>
        <label>Event PIN
          <input type="password" inputMode="text" autoComplete="off" maxLength={12}
            value={pinInput} onChange={event=>setPinInput(event.target.value)} required placeholder="Enter PIN"/>
        </label>
        <button className="primary" disabled={pinBusy || !pinInput.trim()}>
          {pinBusy && <Spinner size="sm" label="Unlocking"/>}
          {pinBusy ? 'Unlocking…' : 'Unlock album'}
        </button>
      </form>
      <Notice tone="error" role="alert">{pinError}</Notice>
    </section>}
    {album && !isLocked && !album.published && <section className="guest-card guest-state screen-enter">
      <h2>Photos are on their way</h2>
      <p>Your host hasn't opened this album yet. Come back with the same invitation to check for photos.</p>
      <button type="button" className="outline" onClick={()=>setAttempt(value=>value+1)}>Check again</button>
      <Notice tone="error" role="alert">{loadError}</Notice>
    </section>}
    {album?.published && !isLocked && <div className="guest-flow screen-enter">
      <form className="guest-card guest-search" onSubmit={search} hidden={!editing}>
        <h2 ref={searchHeading} tabIndex={-1}>Find your photos</h2>
        <p className="guest-intro">Upload at least {minReferences} different, well-lit photos of yourself from different angles.</p>
        <div className="album-upload-options guest-pickers">
          <FilePicker label="Take a selfie" description="Use your camera" accept="image/*" capture="user"
            variant="primary" busy={busy || files.length >= referenceLimit} onSelect={add}>
            <CameraIcon/>
          </FilePicker>
          <FilePicker label="Choose photos" description={`Add ${minReferences}-20 well-lit photos`} guide="reference" accept={photoFileTypes}
            multiple busy={busy || files.length >= referenceLimit} onSelect={add}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/>
              <circle cx="9" cy="9" r="1.25"/><path d="m4 17 5-4 3 2 4-5 5 6"/></svg>
          </FilePicker>
        </div>
        <div className="ref-requirement-card" data-ready={readyCount >= minReferences ? '' : undefined} role="status">
          <div className="ref-requirement-head">
            <strong>
              {readyCount >= minReferences
                ? <><CheckIcon/> {readyCount} well-lit {readyCount === 1 ? 'photo' : 'photos'} ready</>
                : `${readyCount} of ${minReferences} required photos ready`}
            </strong>
            <span>{remainingNeeded ? `${remainingNeeded} more needed` : 'Requirement met'}</span>
          </div>
          <progress className="ref-requirement-bar" max={minReferences} value={Math.min(readyCount, minReferences)} aria-label="Reference photo requirement"/>
        </div>
        <div className="reference-selection">
          {!!files.length && <>
            {needsCrop.length > 0 && <p className="tip">Tap a dashed photo to crop and check lighting.</p>}
            <ul className="reference-list" aria-label="Selected reference photos">
              {files.map((photo,index)=><ReferencePhoto key={photo.id} photo={photo} index={index} busy={busy}
                edit={()=>setCropQueue([photo.id])} remove={()=>remove(photo.id)}/>)}
            </ul>
            {!!needsCrop.length && <button type="button" className="outline continue-crop" disabled={busy}
              onClick={()=>setCropQueue(needsCrop.map(photo=>photo.id))}>Continue cropping ({needsCrop.length})</button>}
          </>}
        </div>
        <div className="guest-search-actions">
          <label className="consent guest-consent"><input type="checkbox" data-guide="consent" checked={consent} disabled={busy}
            onChange={event=>setConsent(event.target.checked)}/> I agree to face matching for this search.</label>
          <button className="primary" data-guide="search" disabled={readyCount < minReferences || !!needsCrop.length || !consent || busy}>
            {busy && <Spinner size="sm" label="Searching"/>}
            {busy ? 'Finding matches…' : 'Find my photos'}
          </button>
        </div>
        <Notice tone={noticeTone} role={noticeTone === 'error' ? 'alert' : 'status'} className="guest-status">{notice}</Notice>
      </form>
      {busy && <section className="guest-card guest-results screen-enter" aria-label="Searching for matching photos">
        <div className="guest-searching-banner">
          <Spinner size="md" label="Searching album"/>
          <div>
            <strong>Looking for your photos…</strong>
            <span>Comparing your reference {files.length === 1 ? 'photo' : 'photos'} against the album.</span>
          </div>
        </div>
        <SkeletonCardGrid count={6} variant="guest"/>
      </section>}
      {!busy && results && <section className="guest-card guest-results screen-enter" key={resultVersion}>
        <div className="guest-results-heading">
          <div>
            <h2 ref={resultHeading} tabIndex={-1}>{results.tickets.length ? 'Your event photos' : 'No close matches yet'}</h2>
            <p>{results.tickets.length ? `${results.tickets.length} ${results.tickets.length === 1 ? 'match' : 'matches'}`
              : 'Try a closer photo or check back after the host adds more.'}</p>
          </div>
          <button className="guest-edit-search" onClick={editSearch}>
            {results.tickets.length ? 'Edit search' : 'Try different photos'}
          </button>
        </div>
        <Notice tone="info">{results.message}</Notice>
        {results.tickets.length > 0 && <GuestGallery tickets={results.tickets} invite={invite}/>}
      </section>}
      <OtherPhotos invite={invite}/>
      {cropQueue && <ReferenceCrop entries={files} ids={cropQueue} invite={invite}
        save={saveCrop} remove={remove} dismiss={()=>setCropQueue(null)}/>}
    </div>}
  </section>;
}
