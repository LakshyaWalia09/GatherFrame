import React, { useId, useRef } from 'react';

export const photoFileTypes = 'image/*,.heic,.heif,.hif,.avif,.jfif,.mpo,.jp2,.j2k';

export default function FilePicker({ label, description, guide, accept, multiple, capture, variant = 'outline', busy, onSelect, children }) {
  const input = useRef(null);
  const descriptionId = useId();

  function select(event) {
    const files = Array.from(event.currentTarget.files);
    event.currentTarget.value = '';
    if (files.length) onSelect(files);
  }

  return <>
    <input ref={input} type="file" accept={accept} multiple={multiple} capture={capture} disabled={busy}
      onChange={select} hidden/>
    <button type="button" className={`upload-picker ${variant}`}
      data-guide={guide} disabled={busy} aria-label={label} aria-describedby={descriptionId}
      onClick={()=>input.current.click()}>
      <span className="upload-picker-icon" aria-hidden="true">{children}</span>
      <span className="upload-picker-copy">
        <span className="upload-picker-label">{label}</span>
        <span className="upload-picker-description" id={descriptionId}>{description}</span>
      </span>
    </button>
  </>;
}
