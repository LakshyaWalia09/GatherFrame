import React, { useCallback, useEffect, useRef, useState } from 'react';
import AlbumView from './AlbumView.jsx';
import { body, json } from './api.js';
import AuthForm from './AuthForm.jsx';
import { AlbumCard } from './EventStats.jsx';
import { Notice, SkeletonCardGrid, Spinner, dialogLightDismissProps, useAutoRefresh, useLightDismiss } from './ui.jsx';

export default function Host({ onGetStarted, defaultTheme, onActiveAlbumChange, onOpenTheme, activeThemeMeta }) {
  const [auth, setAuth] = useState(null); // { needsSetup, allowRegistration, user }
  const [events, setEvents] = useState(null);
  const [album, setAlbum] = useState(null);
  const [title, setTitle] = useState('');
  const [query, setQuery] = useState('');
  const [creationOpen, setCreationOpen] = useState(false);
  const [creationError, setCreationError] = useState('');
  const creation = useRef(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useLightDismiss(creation, !busy);

  const loadEvents = useCallback(async (signal) => {
    const list = await json('events', signal ? { signal } : undefined);
    setEvents(list);
  }, []);

  useAutoRefresh(loadEvents, Boolean(auth?.user && !album && events !== null));

  useEffect(() => {
    let active = true;
    json('auth/me')
      .then(async (state) => {
        if (!active) return;
        setAuth(state);
        if (state.user) await loadEvents();
      })
      .catch((error) => {
        if (active) setNotice(error.message);
      });
    return () => { active = false; };
  }, [loadEvents]);

  async function onAuthenticated(user) {
    setAuth(previous => ({ ...(previous || {}), needsSetup: false, user }));
    setNotice('');
    await loadEvents();
  }

  async function logout() {
    await json('auth/logout', { method: 'POST' }).catch(() => {});
    setAlbum(null);
    setEvents(null);
    onActiveAlbumChange?.(null);
    setAuth(previous => ({ ...(previous || {}), needsSetup: false, user: null }));
  }

  const handleAlbumThemeSaved = useCallback((eventId, savedTheme) => {
    setEvents(previous => previous
      ? previous.map(item => item._id === eventId ? { ...item, theme: savedTheme } : item)
      : previous);
    setAlbum(previous => previous && previous.event._id === eventId
      ? { ...previous, event: { ...previous.event, theme: savedTheme } }
      : previous);
  }, []);

  function openAlbum(event, view) {
    setAlbum({ event, view });
    onActiveAlbumChange?.(event, (savedTheme) => handleAlbumThemeSaved(event._id, savedTheme));
  }

  function returnToAlbums() {
    setAlbum(null);
    onActiveAlbumChange?.(null);
    setNotice('');
    loadEvents().catch(error => setNotice(error.message));
  }

  function openCreation() {
    setCreationError('');
    setCreationOpen(true);
    creation.current.showModal();
  }

  async function create(event) {
    event.preventDefault();
    setCreationError('');
    setBusy(true);
    try {
      const created = await json('events', body({ title, ...(defaultTheme ? { theme: defaultTheme } : {}) }));
      setEvents(previous => [created, ...(previous || [])]);
      setTitle('');
      setQuery('');
      setCreationOpen(false);
      creation.current.close();
      openAlbum(created, 'photos');
    } catch (error) {
      setCreationError(error.message);
    } finally {
      setBusy(false);
    }
  }

  if (album) {
    return <AlbumView
      event={album.event}
      initialView={album.view}
      onGetStarted={onGetStarted}
      back={returnToAlbums}
      onOpenTheme={onOpenTheme}
      activeThemeMeta={activeThemeMeta}
    />;
  }

  if (!auth) {
    return <section id="panel" className="host-page host-sign-in">
      <div className="screen-heading">
        <h1>Host account</h1>
      </div>
      <div className="guest-card skeleton skeleton-guest-card" aria-busy="true" aria-hidden="true" inert={true}>
        <span className="skeleton-line skeleton-line-meta" style={{ width: '40%' }}/>
        <span className="skeleton-input" style={{ height: '50px' }}/>
        <span className="skeleton-input" style={{ height: '50px' }}/>
        <span className="skeleton-button skeleton-button-inline"/>
      </div>
      <Notice tone="error" role="alert">{notice}</Notice>
    </section>;
  }

  if (!auth.user) {
    return <section id="panel" className="host-page screen-enter host-sign-in">
      <div className="screen-heading">
        <h1>{auth.needsSetup ? 'Set up admin account' : 'Host sign in'}</h1>
        <button className="outline get-started" onClick={onGetStarted}>Get started</button>
      </div>
      <AuthForm needsSetup={auth.needsSetup} allowRegistration={auth.allowRegistration !== false} onAuthenticated={onAuthenticated}/>
      <Notice tone="error" role="alert">{notice}</Notice>
    </section>;
  }

  const filtered = (events || []).filter(event => event.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <section id="panel" className="host-page screen-enter host-albums">
    <div className="host-account-bar">
      <div className="host-account-info">
        <strong>{auth.user.name}</strong>
        <span className="tip" style={{ margin: 0 }}>{auth.user.email}</span>
        <span className="status-pill" data-tone={auth.user.role === 'admin' ? 'wine' : undefined}>
          {auth.user.role === 'admin' ? 'Admin' : 'Host'}
        </span>
      </div>
      <button type="button" className="outline" style={{ minHeight: '40px', padding: '4px 14px', fontSize: '0.9375rem' }} onClick={logout}>
        Sign out
      </button>
    </div>
    <div className="screen-heading">
      <h1>Your event albums</h1>
      <button className="outline get-started" onClick={onGetStarted}>Get started</button>
    </div>
    <div className="album-search">
      <label>Search albums<input type="search" value={query} onChange={event => setQuery(event.target.value)}
        placeholder="Search by event name"/></label>
      <button className="primary" data-guide="new-album" onClick={openCreation}>New album</button>
    </div>
    {!events ? <SkeletonCardGrid count={3}/> : <>
      <div className="event-list">
        {filtered.map(event => <AlbumCard key={event._id} event={event} open={view => openAlbum(event, view)}/>)}
      </div>
      {!filtered.length && <p className="empty-panel" role="status">
        {query.trim() ? 'No albums match your search.' : 'No albums yet. Use New album to create one.'}
      </p>}
    </>}
    <dialog ref={creation} {...dialogLightDismissProps(!busy)} className="new-album-dialog" aria-labelledby="new-album-title"
      onClose={() => setCreationOpen(false)} onCancel={event => { if (busy) event.preventDefault(); }}>
      <button className="invite-close" aria-label="Close" disabled={busy} onClick={() => creation.current.close()}>×</button>
      <h2 id="new-album-title">New album</h2>
      {creationOpen && <form onSubmit={create}>
        <label>Event name<input autoFocus value={title} onChange={event => setTitle(event.target.value)} required maxLength={70}/></label>
        <button className="primary" disabled={busy || !title.trim()}>
          {busy && <Spinner size="sm" label="Creating"/>}
          {busy ? 'Creating…' : 'Create album'}
        </button>
        <Notice tone="error" role="alert">{creationError}</Notice>
      </form>}
    </dialog>
    <Notice tone="error" role="alert">{notice}</Notice>
  </section>;
}
