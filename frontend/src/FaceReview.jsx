import React, { useCallback, useEffect, useState } from 'react';
import { body, json } from './api.js';
import ProtectedImage from './ProtectedImage.jsx';
import { Notice, SkeletonCardGrid, Spinner, useLiveStatus, useScrollSentinel } from './ui.jsx';

function Face({ group, path }) {
  const { photo, bounds } = group.sample;
  return <ProtectedImage path={path + '/photos/' + photo}
    bounds={bounds} alt={group.name || 'Face group preview'}/>;
}

function FaceReviewSkeleton() {
  return <div className="skeleton-face-review skeleton" aria-busy="true" aria-hidden="true" inert={true}>
    <div className="review-heading">
      <div style={{ display:'grid', gap:'0.5rem' }}>
        <span className="skeleton-line skeleton-line-heading"/>
        <span className="skeleton-line" style={{ width:'min(80vw, 21rem)' }}/>
      </div>
      <div className="row" style={{ margin:0 }}>
        <span className="skeleton-button skeleton-button-inline"/>
        <span className="skeleton-button skeleton-button-inline"/>
      </div>
    </div>
    <article className="compare-card skeleton-compare-card">
      <span className="skeleton-line" style={{ width:'10rem', height:'1.5rem' }}/>
      <span className="skeleton-line skeleton-line-long" style={{ maxWidth:'24rem' }}/>
      <div className="compare-photos">
        {[0,1].map(item=><div key={item} style={{ display:'grid', gap:'0.5rem' }}>
          <div className="image-slot skeleton-block"/>
          <span className="skeleton-line skeleton-line-title"/>
          <span className="skeleton-line skeleton-line-meta"/>
        </div>)}
      </div>
    </article>
    <SkeletonCardGrid count={6}/>
  </div>;
}

function GroupDetail({ group, path, back, save, busy, inspect }) {
  const [name,setName] = useState(group.name);
  const [members,setMembers] = useState(null);
  const [error,setError] = useState('');
  const statusRef = useLiveStatus(!members && !error, 'Loading group photos');
  useEffect(() => {
    const controller = new AbortController();
    json(path+'/face-review/groups/'+group.id,{signal:controller.signal})
      .then(setMembers).catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  },[path,group.id]);

  return <div className="face-group-detail screen-enter">
    <button className="back-button" onClick={back}>← Back to face review</button>
    <h2>{group.name || 'Unnamed group'}</h2>
    <form className="rename-group" onSubmit={event=>{ event.preventDefault(); save(name); }}>
      <label>Group name<input value={name} maxLength={70} onChange={event=>setName(event.target.value)}/></label>
      <button className="outline" disabled={busy || name.trim() === group.name}>
        {busy && <Spinner size="sm" label="Saving"/>}
        Save name
      </button>
    </form>
    <p className="tip">Group names are only visible to hosts.</p>
    <p ref={statusRef} className="visually-hidden" role="status"/>
    <Notice tone="error" role="alert">{error}</Notice>
    {!members && !error && <SkeletonCardGrid count={6}/>}
    <div className="review-groups">{members?.map(photo=><article className="review-card" key={photo._id}>
      <button className="photo-preview" onClick={()=>inspect(photo._id,photo.name)}>
        <ProtectedImage path={path+'/photos/'+photo._id} alt={'Open '+photo.name}/>
      </button>
      <strong className="album-filename" title={photo.name}>{photo.name}</strong>
      <small>{photo.shared ? 'Approved for sharing' : photo.shared === false ? 'Held back' : 'Awaiting approval'}</small>
    </article>)}</div>
  </div>;
}

export default function FaceReview({ path, view, inspect }) {
  const endpoint = path+'/face-review';
  const [data,setData] = useState(null);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [noticeTone,setNoticeTone] = useState('info');
  const [selected,setSelected] = useState(null);
  const [limit,setLimit] = useState(12);
  const [choosing,setChoosing] = useState(false);
  const [picked,setPicked] = useState([]);
  const statusRef = useLiveStatus(!data && !notice, 'Loading face review');

  const load = async options => setData(await json(endpoint, options));
  useEffect(() => {
    const controller = new AbortController();
    load({signal:controller.signal}).catch(error => {
      if (!controller.signal.aborted) {
        setNoticeTone('error');
        setNotice(error.message);
      }
    });
    return () => controller.abort();
  },[endpoint]);

  async function run(operation, message) {
    setBusy(true);
    setNotice('');
    try {
      await operation();
      await load();
      if (message) {
        setNoticeTone('success');
        setNotice(message);
      }
    } catch (error) {
      setNoticeTone('error');
      setNotice(error.message);
    } finally { setBusy(false); }
  }

  const groups = data?.groups || [];
  const group = groups.find(item=>item.id===selected);
  const pair = (choosing ? picked : data?.comparison || [])
    .map(id=>groups.find(item=>item.id===id)).filter(Boolean);
  const hasMoreGroups = groups.length > limit;
  const showMoreGroups = useCallback(() => {
    setLimit(current => current + 12);
  }, []);
  const groupsSentinelRef = useScrollSentinel(showMoreGroups, view !== 'feedback' && !group && hasMoreGroups);

  const reset = () => { setChoosing(false); setPicked([]); };
  const scan = () => run(()=>json(endpoint+'/scan',{method:'POST'}),'Face groups updated.');

  function answer(choice) {
    return run(async()=>{
      await json(endpoint+'/compare',body({
        version:data.version,first:pair[0].id,second:pair[1].id,answer:choice,
      }));
      reset();
    },{same:'Groups combined.',different:'Groups kept separate.',skip:'Comparison skipped.'}[choice]);
  }

  return <>
    <p ref={statusRef} className="visually-hidden" role="status"/>
    {busy && data && <div className="review-busy-pill" role="status" style={{ marginBottom:'0.75rem' }}>
      <Spinner size="sm" label="Updating"/> Updating face review…
    </div>}
    <Notice tone={noticeTone} role={noticeTone==='error'?'alert':'status'} className="review-notice">{notice}</Notice>
    {!data ? (notice
      ? <div className="review-state"><button className="outline" disabled={busy} onClick={()=>run(async()=>{},'')}>Retry</button></div>
      : view === 'feedback' ? <SkeletonCardGrid count={6}/> : <FaceReviewSkeleton/>)
    : view === 'feedback' ? <section className="screen-enter">
      <h2>Guest feedback</h2>
      <p className="tip">Guests can say whether they’re in a match. Open a photo to see what they were shown.</p>
      {data.feedback.length === 0 && <p className="empty-panel">No feedback yet. Replies will appear here.</p>}
      <div className="review-groups">{data.feedback.map(vote=><article className="review-card" key={vote._id}>
        <button className="photo-preview" onClick={()=>inspect(vote._id,'Guest match')}>
          <ProtectedImage path={path+'/photos/'+vote._id} alt="Open guest match"/>
        </button>
        <div className="photo-card-meta">
          <strong>{vote.flagged ? 'Mismatch reported' : 'Match confirmed'}</strong>
          <div className="photo-badge-row">
            <span className="status-pill" data-tone={vote.flagged ? 'error' : 'success'}>
              {vote.confirmed} yes · {vote.flagged} no
            </span>
          </div>
        </div>
      </article>)}</div>
    </section> : group ? <GroupDetail key={group.id} group={group} path={path} busy={busy}
      inspect={inspect} back={()=>setSelected(null)}
      save={name=>run(()=>json(endpoint+'/groups/'+group.id,
        body({version:data.version,name},'PATCH')),'Group name saved.')}/>
    : <section className="screen-enter">
      <div className="review-heading">
        <div><h2>Face review</h2><p className="tip">Check suggested pairs, or pick two groups to compare.</p></div>
        <div className="row">
          <button className="primary" disabled={busy} onClick={scan}>
            {busy && <Spinner size="sm" label="Working"/>}
            {busy ? 'Working…' : groups.length ? 'Update face groups' : 'Find face groups'}
          </button>
          {groups.length > 1 && <button className="outline" disabled={busy} onClick={()=>{
            if (choosing) reset(); else setChoosing(true);
          }}>{choosing ? 'Cancel selection' : 'Pick two groups'}</button>}
        </div>
      </div>
      {pair.length === 2 ? <article className="compare-card screen-enter" key={pair.map(item=>item.id).join(':')}>
        <h3>Same person?</h3>
        <p className="tip">{pair.some(item=>!item.sample.bounds)
          ? 'Some older photos show the whole frame. Open the photo for a closer look.'
          : 'Combine the groups if both faces belong to the same person.'}</p>
        <div className="compare-photos">{pair.map(item=><div key={item.id}>
          <Face group={item} path={path}/>
          <strong>{item.name || 'Unnamed group'}</strong>
          <small>{item.count} {item.count === 1 ? 'photo' : 'photos'}</small>
          <button onClick={()=>inspect(item.sample.photo,'Face group photo')}>View full photo</button>
        </div>)}</div>
        <div className="row compare-actions">
          <button className="primary" disabled={busy} onClick={()=>answer('same')}>Same person</button>
          <button className="outline" disabled={busy} onClick={()=>answer('different')}>Different people</button>
          <button disabled={busy} onClick={()=>answer('skip')}>Not sure</button>
        </div>
      </article> : <p className="review-state">{choosing
        ? (picked.length === 1 ? '1 of 2 selected — choose one more group below to compare.' : 'Select two groups below to compare.')
        : groups.length ? 'No suggested pairs right now.' : 'Once photos are processed, find their face groups here.'}</p>}
      {!!groups.length && <h3 className="group-list-title">People groups <span className="tip">{groups.length} groups</span></h3>}
      <div className="review-groups">{groups.slice(0,limit).map(item=><button className="review-card group-button" key={item.id}
        aria-pressed={choosing ? picked.includes(item.id) : undefined} disabled={busy}
        onClick={()=>choosing ? setPicked(previous=>previous.includes(item.id)
          ? previous.filter(id=>id!==item.id) : [...previous.slice(-1),item.id]) : setSelected(item.id)}>
        <Face group={item} path={path}/>
        <strong>{item.name || 'Unnamed group'}</strong>
        <small>{item.count} {item.count === 1 ? 'photo' : 'photos'}</small>
      </button>)}</div>
      {hasMoreGroups && <div ref={groupsSentinelRef} className="scroll-sentinel">
        <button className="outline" onClick={showMoreGroups}>
          Show more groups ({groups.length - limit} remaining)
        </button>
      </div>}
    </section>}
  </>;
}
