import React, { useEffect, useRef, useState } from 'react';
import { dialogLightDismissProps, useLightDismiss } from './ui.jsx';

const actions = {
  invitation: ['Open your invitation', 'Paste the event link your host sent you.'],
  'host-key': ['Sign in to your host account', 'Sign in with your email and password to manage your event albums.'],
  'new-album': ['Create an album', 'Name your event so guests can recognize it.'],
  upload: ['Add photos', 'Select one or more images from your device.'],
  'upload-zip': ['Upload a ZIP', 'Choose a single archive containing your event photos.'],
  review: ['Review face groups', 'Compare suggested pairs and combine groups that belong to the same person.'],
  approve: ['Approve processed photos', 'Choose which photos guests can find.'],
  publish: ['Publish your album', 'Make approved photos available to guests.'],
  share: ['Share the invitation', 'Copy the invitation link or show the QR code.'],
  reference: ['Choose photos of yourself', 'Upload at least 3 different, well-lit photos and crop each around your face. Different angles help the search.'],
  consent: ['Confirm consent', 'Check the box to allow face matching for this search.'],
  search: ['Find your photos', 'Start the search after choosing a photo and confirming consent.'],
  download: ['Download your matches', 'Save the photos in one ZIP or download them separately.'],
};

function Questions({ isHost }) {
  const items = isHost ? [
    ['Why are photos still processing?', 'Large albums take time to index. Use Refresh photos to see which photos are ready.'],
    ['When can guests see photos?', 'Guests can search once you publish the album. They can find approved photos as you add them.'],
    ['Where do guest reports go?', 'Open Guest feedback in your album to see confirmations and reported mismatches.'],
  ] : [
    ['Where do I get an invitation?', 'Ask your event host for the invitation link or scan their QR code with your phone camera.'],
    ['Why are some photos missing?', 'The host may still be adding photos. Check back later, or search again with a clear photo from another angle.'],
    ['Can I see photos without faces?', 'Open Photos without detected faces on the event page to browse those separately.'],
  ];
  return items.map(([question,answer])=><details key={question}>
    <summary>{question}</summary><p>{answer}</p>
  </details>);
}

export default function Support({ mode, isHost, onClose, onModeChange }) {
  const dialog = useRef(null);
  const timer = useRef(null);
  const highlighted = useRef(null);
  const [steps,setSteps] = useState([]);
  useLightDismiss(dialog);

  useEffect(() => {
    const panel = dialog.current;
    if (mode) {
      const controls = [...document.querySelectorAll('main [data-guide]')];
      setSteps([...new Map(controls
        .filter(control=>control.getClientRects().length && actions[control.dataset.guide])
        .map(control=>[control.dataset.guide,control])).entries()]);
      if (!panel.open) panel.showModal();
    }
  },[mode]);

  useEffect(()=>()=>clearTimeout(timer.current),[]);

  function highlight(control) {
    dialog.current.close();
    if (!control.isConnected) return;
    highlighted.current?.removeAttribute('data-guide-highlight');
    clearTimeout(timer.current);
    highlighted.current = control;
    control.setAttribute('data-guide-highlight','');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    control.scrollIntoView({ block:'center',behavior:reduceMotion ? 'instant' : 'smooth' });
    control.focus({ preventScroll:true });
    timer.current = setTimeout(()=>control.removeAttribute('data-guide-highlight'),4500);
  }

  return <dialog ref={dialog} {...dialogLightDismissProps()} className="support-dialog" aria-labelledby="support-title" onClose={onClose}>
    <button className="invite-close" aria-label="Close" onClick={()=>dialog.current.close()}>×</button>
    {mode === 'credits' ? <div className="creator-credit screen-enter">
      <span className="creator-monogram" aria-hidden="true">LW</span>
      <h2 id="support-title">Created by Lakshya Walia</h2>
      <div className="row">
        <a className="outline" href="https://www.linkedin.com/in/lakshyawalia/" target="_blank" rel="noreferrer">LinkedIn</a>
        <a className="outline" href="https://github.com/LakshyaWalia09" target="_blank" rel="noreferrer">GitHub</a>
      </div>
    </div> : <>
      <h2 id="support-title">{mode === 'guide' ? 'Get started' : 'Help'}</h2>
      <div className="album-nav" role="group" aria-label="Help view">
        <button aria-pressed={mode==='guide'} onClick={()=>onModeChange('guide')}>Get started</button>
        <button aria-pressed={mode==='help'} onClick={()=>onModeChange('help')}>Common questions</button>
      </div>
      <div className="screen-enter" key={mode}>
        {mode === 'guide' ? steps.length ? <ol className="guide-steps">
          {steps.map(([id,control])=>{
            const [title,tip] = actions[id];
            return <li key={id}>
              <strong>{title}</strong><p>{tip}</p>
              {!control.disabled && <button className="outline" aria-label={'Show where to '+title.toLowerCase()}
                onClick={()=>highlight(control)}>Show me <span aria-hidden="true">↗</span></button>}
            </li>;
          })}
        </ol> : <p>Your guide will show the next actions as they become available on this page.</p>
        : <div className="support-questions"><Questions isHost={isHost}/></div>}
      </div>
    </>}
  </dialog>;
}
