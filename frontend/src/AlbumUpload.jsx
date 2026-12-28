import React from 'react';
import FilePicker, { photoFileTypes } from './FilePicker.jsx';

export default function AlbumUpload({ busy, onSelect }) {
  return <section className="album-upload" aria-labelledby="album-upload-title">
    <div className="album-upload-heading">
      <h2 id="album-upload-title">Upload to album</h2>
      <p className="tip">Photos are processed in the background after upload.</p>
    </div>
    <div className="album-upload-options">
      <FilePicker label="Add photos" description="Select one or more images" guide="upload"
        accept={photoFileTypes} variant="primary" multiple busy={busy} onSelect={onSelect}>
        <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/>
          <circle cx="9" cy="9" r="1.25"/><path d="m4 17 5-4 3 2 4-5 5 6"/></svg>
      </FilePicker>
      <FilePicker label="Upload ZIP" description="Choose one ZIP archive" guide="upload-zip"
        accept=".zip,application/zip" busy={busy} onSelect={onSelect}>
        <svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/>
          <path d="M12 5v2m0 2v2m0 2v2h2v2h-4v-2h2"/></svg>
      </FilePicker>
    </div>
  </section>;
}
