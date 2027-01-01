import React, { useCallback, useEffect, useState } from 'react';
import { json } from './api.js';
import { getActiveThemeMeta, hydrateEventTheme } from './themes.js';
import { Notice, Spinner, useAutoRefresh, useLiveStatus } from './ui.jsx';

const number = new Intl.NumberFormat();

function Numbers({ items, className='' }) {
  return <dl className={`event-numbers ${className}`}>{items.map(([label,value])=><div key={label}>
    <dt>{label}</dt><dd>{number.format(value || 0)}</dd>
  </div>)}</dl>;
}

function Processing({ photos, label = true }) {
  const total = photos.total || 0;
  const ready = (photos.indexed || 0)+(photos.noFaces || 0);
  const pct = total ? Math.round((ready / total) * 100) : 0;
  return <div className="event-processing">
    <div>
      {label && <strong>Photo processing</strong>}
      <span>{number.format(ready)} of {number.format(total)} ready{total ? <span className="processing-pct"> · {pct}%</span> : ''}</span>
    </div>
    <progress max={total || 1} value={ready} aria-label="Photo processing"/>
  </div>;
}

function AlbumInfoSkeleton() {
  return <div className="album-info skeleton" aria-busy="true" aria-hidden="true" inert={true}>
    <article className="album-sharing skeleton-stat-card">
      <span className="skeleton-line skeleton-line-heading" style={{ width:'12rem', height:'1.6rem' }}/>
      <span className="skeleton-progress"/>
      <div className="skeleton-stat-grid">
        {Array.from({ length: 7 }, (_, i) => <div className="skeleton-stat-box" key={i}>
          <span className="skeleton-line skeleton-line-meta" style={{ width:'70%' }}/>
          <span className="skeleton-line skeleton-line-num"/>
        </div>)}
      </div>
    </article>
    <article className="album-sharing skeleton-stat-card">
      <span className="skeleton-line skeleton-line-heading" style={{ width:'10rem', height:'1.6rem' }}/>
      <div className="skeleton-stat-grid">
        {Array.from({ length: 6 }, (_, i) => <div className="skeleton-stat-box" key={i}>
          <span className="skeleton-line skeleton-line-meta" style={{ width:'75%' }}/>
          <span className="skeleton-line skeleton-line-num"/>
        </div>)}
      </div>
    </article>
    <article className="album-sharing skeleton-stat-card">
      <span className="skeleton-line skeleton-line-heading" style={{ width:'9rem', height:'1.6rem' }}/>
      <div style={{ display:'flex', gap:'2rem', flexWrap:'wrap' }}>
        <span className="skeleton-pill"/>
        <span className="skeleton-pill" style={{ width:'8rem' }}/>
      </div>
    </article>
  </div>;
}

export function AlbumCard({ event, open }) {
  const { photos={},feedback={},downloads={},visitors=0 } = event.stats || {};
  const themeHydrated = hydrateEventTheme(event.theme);
  const themeMeta = getActiveThemeMeta(themeHydrated.themeId, themeHydrated.custom);
  return <article className="album-card event-card">
    <div className="event-card-head">
      <h2>{event.title}</h2>
      <div className="event-card-badges">
        <span className="status-pill album-card-theme" title={`Theme: ${themeMeta.name}`}>
          <span className="theme-trigger-dots" aria-hidden="true">
            <i style={{ background: themeMeta.colors.paper }}/>
            <i style={{ background: themeMeta.colors.accent }}/>
            <i style={{ background: themeMeta.colors.secondary }}/>
          </span>
          {themeMeta.badge}
        </span>
        <span className="album-state" data-state={event.published ? 'live' : undefined}>
          {event.published ? 'Published' : 'Draft'}
        </span>
      </div>
    </div>
    <Numbers items={[
      ['Guest browsers',visitors],
      ['Flags',feedback.flags],
      ['Downloads',(downloads.files || 0)+(downloads.archives || 0)],
    ]}/>
    <Processing photos={photos}/>
    <div className="action-cluster">
      <button className="primary" onClick={()=>open('photos')}>Open album</button>
      <button className="outline" onClick={()=>open('info')}>Info</button>
    </div>
  </article>;
}

export function AlbumInfo({ path }) {
  const [info,setInfo] = useState(null);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const [refresh,setRefresh] = useState(0);
  const statusRef = useLiveStatus(loading && !info, 'Loading album information');

  useEffect(()=>{
    const controller = new AbortController();
    setLoading(true);
    setError('');
    json(path+'/info',{signal:controller.signal})
      .then(setInfo)
      .catch(err=>{if (!controller.signal.aborted) setError(err.message);})
      .finally(()=>{if (!controller.signal.aborted) setLoading(false);});
    return ()=>controller.abort();
  },[path,refresh]);

  const refreshSilently = useCallback(async (signal)=>{
    const next = await json(path+'/info',{signal});
    setInfo(next);
    setError('');
  },[path]);

  useAutoRefresh(refreshSilently, !loading);

  const { photos={},feedback={},downloads={},visitors=0 } = info?.stats || {};
  return <section className="album-info screen-enter">
    <div className="section-actions">
      <h2>Album info</h2>
      <button className="outline" disabled={loading} onClick={()=>setRefresh(value=>value+1)}>
        {loading && <Spinner size="sm" label="Refreshing"/>}
        {loading ? 'Refreshing…' : 'Refresh stats'}
      </button>
    </div>
    <p ref={statusRef} className="visually-hidden" role="status"/>
    <Notice tone="error" role="alert">{error}</Notice>
    {loading && !info && !error && <AlbumInfoSkeleton/>}
    {info && <>
      <article className="album-sharing">
        <h3>Photo processing</h3>
        <Processing photos={photos} label={false}/>
        <Numbers items={[
          ['Faces indexed',photos.indexed],['No faces detected',photos.noFaces],
          ['Queued',photos.queued],['Processing',photos.processing],['Failed',photos.failed],
          ['Approved',photos.approved],['Held back',photos.held],
        ]}/>
      </article>
      <article className="album-sharing">
        <h3>Guest activity</h3>
        <Numbers items={[
          ['Guest browsers',visitors],['Flag reports',feedback.flags],['Photos flagged',feedback.flaggedPhotos],
          ['Individual downloads',downloads.files],['ZIP downloads',downloads.archives],['Photos in ZIPs',downloads.zipPhotos],
        ]}/>
        <p className="tip">Each browser that opens this album is counted once. Visits and downloads are counted from when tracking was enabled.</p>
      </article>
      <article className="album-sharing">
        <h3>Availability</h3>
        <dl className="album-availability">
          <div><dt>Sharing</dt><dd>{info.published ? 'Published' : 'Draft'}</dd></div>
          {info.expires && <div><dt>Available until</dt><dd><time dateTime={info.expires}>
            {new Date(info.expires).toLocaleDateString(undefined,{dateStyle:'medium'})}
          </time></dd></div>}
        </dl>
      </article>
    </>}
  </section>;
}
