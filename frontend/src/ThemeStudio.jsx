import React, { useEffect, useRef, useState } from 'react';
import {
  BUTTON_SHAPES,
  DEFAULT_CUSTOM_CONFIG,
  FONT_STYLES,
  HERO_FRAMES,
  PRESET_THEMES,
  SURFACE_STYLES,
  buildThemeShareUrl,
  configFromPreset,
  contrastRatio,
  decodeThemeShareCode,
  encodeThemeShareCode,
  readableInkOn,
} from './themes.js';
import { Notice, dialogLightDismissProps, useLightDismiss } from './ui.jsx';

const COLOR_FIELDS = [
  ['paper', 'Background'],
  ['surface', 'Card surface'],
  ['ink', 'Main text'],
  ['accent', 'Accent & buttons'],
  ['tint', 'Soft highlight'],
  ['secondary', 'Secondary accent'],
];

function SegmentedRow({ label, options, value, onChange }) {
  return <div className="theme-editor-group">
    <span className="theme-editor-label">{label}</span>
    <div className="theme-option-row" role="group" aria-label={label}>
      {options.map(option => (
        <button
          key={option.id}
          type="button"
          className="theme-chip"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  </div>;
}

export default function ThemeStudio({
  open,
  themeId,
  customConfig,
  scopeLabel = '',
  saveStatus = '',
  saveError = '',
  initialShareNotice = '',
  initialShareName = '',
  onSelectTheme,
  onChangeCustom,
  onClearShareNotice,
  onClose,
}) {
  const dialog = useRef(null);
  const shareOutputRef = useRef(null);
  const [importInput, setImportInput] = useState('');
  const [shareName, setShareName] = useState('');
  const [shareNotice, setShareNotice] = useState('');
  const [shareTone, setShareTone] = useState('info');
  const [shareFallbackText, setShareFallbackText] = useState('');
  useLightDismiss(dialog);

  useEffect(() => {
    if (initialShareNotice) {
      setShareTone('success');
      setShareNotice(initialShareNotice);
      if (initialShareName) setShareName(initialShareName);
      onClearShareNotice?.();
    }
  }, [initialShareNotice, initialShareName, onClearShareNotice]);

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);

  function updateColor(key, value) {
    onChangeCustom({
      ...customConfig,
      colors: {
        ...customConfig.colors,
        [key]: value,
      },
    });
  }

  function updateField(key, value) {
    onChangeCustom({
      ...customConfig,
      [key]: value,
    });
  }

  function loadFromPreset(presetId) {
    if (!presetId) return;
    onChangeCustom(configFromPreset(presetId));
  }

  function resetCustom() {
    onChangeCustom({
      ...DEFAULT_CUSTOM_CONFIG,
      colors: { ...DEFAULT_CUSTOM_CONFIG.colors },
    });
    setShareFallbackText('');
  }

  async function copyText(text, okMessage) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setShareFallbackText('');
        setShareTone('success');
        setShareNotice(okMessage);
        return;
      }
    } catch {
      // Fallback to a selectable read-only field when clipboard permission is unavailable.
    }
    setShareFallbackText(text);
    setShareTone('info');
    setShareNotice('Copy the theme code or link below.');
    requestAnimationFrame(() => {
      shareOutputRef.current?.focus();
      shareOutputRef.current?.select();
    });
  }

  function handleCopyCode() {
    const code = encodeThemeShareCode(customConfig, shareName);
    copyText(code, 'Share code copied. Anyone can import it in Custom Theme.');
  }

  function handleCopyLink() {
    const link = buildThemeShareUrl(customConfig, shareName);
    copyText(link, 'Share link copied. Opening it loads this custom theme automatically.');
  }

  function handleImport(event) {
    event.preventDefault();
    try {
      const decoded = decodeThemeShareCode(importInput);
      onChangeCustom(decoded.custom);
      if (decoded.name) setShareName(decoded.name);
      setImportInput('');
      setShareFallbackText('');
      setShareTone('success');
      setShareNotice(decoded.name
        ? `Imported "${decoded.name}".`
        : 'Custom theme imported and applied.');
    } catch (error) {
      setShareTone('error');
      setShareNotice(error.message || 'Could not import this theme.');
    }
  }

  const inkPaperContrast = contrastRatio(customConfig.colors.ink, customConfig.colors.paper);
  const inkSurfaceContrast = contrastRatio(customConfig.colors.ink, customConfig.colors.surface);
  const buttonInk = readableInkOn(customConfig.colors.accent);
  const accentBtnContrast = contrastRatio(buttonInk, customConfig.colors.accent);
  const lowContrastWarnings = [];
  if (inkPaperContrast < 4.5) lowContrastWarnings.push(`Main text on background (${inkPaperContrast.toFixed(1)}:1)`);
  if (inkSurfaceContrast < 4.5) lowContrastWarnings.push(`Main text on cards (${inkSurfaceContrast.toFixed(1)}:1)`);
  if (accentBtnContrast < 4.5) lowContrastWarnings.push(`Button text (${accentBtnContrast.toFixed(1)}:1)`);

  return <dialog
    ref={dialog}
    {...dialogLightDismissProps()}
    className="theme-studio-dialog"
    aria-labelledby="theme-studio-title"
    onClose={onClose}
  >
    <button type="button" className="invite-close" aria-label="Close theme studio" onClick={() => dialog.current?.close()}>×</button>
    <div className="theme-studio-head">
      <h2 id="theme-studio-title">{scopeLabel ? 'Album theme' : 'Event theme'}</h2>
      <p>{scopeLabel
        ? <>Applying to <strong>{scopeLabel}</strong>. Guests opening this album on any device will see this theme automatically.</>
        : 'Pick your default style for new albums and the host dashboard. You can also customize each album individually.'}</p>
    </div>

    <div className="theme-preset-grid" role="group" aria-label="Available themes">
      {PRESET_THEMES.map(preset => (
        <button
          key={preset.id}
          type="button"
          className="theme-card"
          aria-pressed={themeId === preset.id}
          onClick={() => onSelectTheme(preset.id)}
        >
          <span className="theme-card-swatches" aria-hidden="true">
            <span style={{ background: preset.colors.paper }}/>
            <span style={{ background: preset.colors.surface }}/>
            <span style={{ background: preset.colors.accent }}/>
            <span style={{ background: preset.colors.tint }}/>
          </span>
          <span className="theme-card-top">
            <span className="theme-card-title">{preset.name}</span>
            <span className="status-pill" data-tone={themeId === preset.id ? 'wine' : undefined}>{preset.badge}</span>
          </span>
          <span className="theme-card-desc">{preset.description}</span>
        </button>
      ))}

      <button
        type="button"
        className="theme-card"
        aria-pressed={themeId === 'custom'}
        onClick={() => onSelectTheme('custom')}
      >
        {themeId === 'custom' ? (
          <span className="theme-card-swatches" aria-hidden="true">
            <span style={{ background: customConfig.colors.paper }}/>
            <span style={{ background: customConfig.colors.surface }}/>
            <span style={{ background: customConfig.colors.accent }}/>
            <span style={{ background: customConfig.colors.tint }}/>
          </span>
        ) : (
          <span className="theme-card-custom-preview" aria-hidden="true">Edit visually · No config files</span>
        )}
        <span className="theme-card-top">
          <span className="theme-card-title">Custom Theme</span>
          <span className="status-pill" data-tone={themeId === 'custom' ? 'wine' : undefined}>Editable</span>
        </span>
        <span className="theme-card-desc">Customize colors, button edges, border style, fonts, and mood live.</span>
      </button>
    </div>

    {themeId === 'custom' && (
      <section className="theme-editor screen-enter" aria-label="Custom theme editor">
        <div className="theme-editor-bar">
          <h3>Customize your theme</h3>
          <div className="theme-editor-preset-load">
            <label htmlFor="theme-copy-preset">Start from:</label>
            <select
              id="theme-copy-preset"
              defaultValue=""
              onChange={event => {
                loadFromPreset(event.target.value);
                event.target.value = '';
              }}
            >
              <option value="">Choose a preset…</option>
              {PRESET_THEMES.map(preset => (
                <option key={preset.id} value={preset.id}>{preset.name}</option>
              ))}
            </select>
            <button type="button" className="outline" style={{ minHeight: '40px', padding: '4px 12px', fontSize: '0.875rem' }} onClick={resetCustom}>
              Reset
            </button>
          </div>
        </div>

        <SegmentedRow
          label="Color mood"
          options={[{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]}
          value={customConfig.mood}
          onChange={value => updateField('mood', value)}
        />

        <div className="theme-editor-group">
          <span className="theme-editor-label">Colors</span>
          <div className="theme-color-grid">
            {COLOR_FIELDS.map(([key, label]) => (
              <label key={key} className="theme-color-field">
                <input
                  type="color"
                  value={customConfig.colors[key]}
                  onChange={event => updateColor(key, event.target.value)}
                />
                <span className="theme-color-meta">
                  <strong>{label}</strong>
                  <code>{customConfig.colors[key]}</code>
                </span>
              </label>
            ))}
          </div>
          {lowContrastWarnings.length > 0 && (
            <Notice tone="error" className="theme-contrast-note">
              Low contrast detected for: {lowContrastWarnings.join(', ')}. Consider darkening or lightening those colors for readability.
            </Notice>
          )}
        </div>

        <SegmentedRow
          label="Button & corner edges"
          options={BUTTON_SHAPES}
          value={customConfig.shape}
          onChange={value => updateField('shape', value)}
        />

        <SegmentedRow
          label="Borders & shadows"
          options={SURFACE_STYLES}
          value={customConfig.surfaceStyle}
          onChange={value => updateField('surfaceStyle', value)}
        />

        <SegmentedRow
          label="Typography"
          options={FONT_STYLES}
          value={customConfig.fontStyle}
          onChange={value => updateField('fontStyle', value)}
        />

        <SegmentedRow
          label="Hero photo frame"
          options={HERO_FRAMES}
          value={customConfig.heroFrame}
          onChange={value => updateField('heroFrame', value)}
        />

        <div className="theme-editor-group">
          <span className="theme-editor-label">Live preview</span>
          <div className="theme-mini-preview" aria-hidden="true">
            <div className="theme-mini-preview-card">
              <div className="theme-card-top">
                <span className="status-pill" data-tone="wine">Event album</span>
                <span className="album-state" data-state="live">Published</span>
              </div>
              <h4>Sample Event Title</h4>
              <p>Buttons, cards, headings, and badges update instantly as you edit.</p>
              <div className="theme-mini-preview-actions">
                <span className="primary">Primary button</span>
                <span className="outline">Outline button</span>
              </div>
            </div>
          </div>
        </div>

        <div className="theme-share-box">
          <span className="theme-editor-label">Share &amp; import</span>
          <p className="tip" style={{ margin: 0 }}>
            Send this theme to anyone using GatherFrame with a share code or link—no config files needed.
          </p>
          <label className="theme-share-name">
            Theme name (optional, included when sharing)
            <input
              type="text"
              maxLength={50}
              placeholder="e.g. Mehendi Garden 2027"
              value={shareName}
              onChange={event => setShareName(event.target.value)}
            />
          </label>
          <div className="theme-share-actions">
            <button type="button" className="outline" onClick={handleCopyCode}>Copy share code</button>
            <button type="button" className="outline" onClick={handleCopyLink}>Copy share link</button>
          </div>
          {shareFallbackText && (
            <label className="theme-share-field">
              Copy this share code or link
              <input ref={shareOutputRef} type="text" readOnly value={shareFallbackText}/>
            </label>
          )}

          <form className="theme-import-form" onSubmit={handleImport}>
            <label>
              Import a shared code or link
              <input
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="Paste GFT1. code or share link"
                value={importInput}
                onChange={event => setImportInput(event.target.value)}
              />
            </label>
            <button type="submit" className="outline" disabled={!importInput.trim()}>Import</button>
          </form>

          {shareNotice && (
            <Notice tone={shareTone} role={shareTone === 'error' ? 'alert' : 'status'} className="theme-contrast-note">
              {shareNotice}
            </Notice>
          )}
        </div>
      </section>
    )}

    <div className="theme-studio-footer">
      <div>
        <p className="tip">
          {saveStatus === 'saving' ? 'Saving theme to album…'
            : saveStatus === 'saved' ? 'Saved to album. Guests on any device will see this theme.'
            : scopeLabel ? 'Changes save automatically to this album.'
            : 'Saved as your default theme in this browser.'}
        </p>
        {saveError && <Notice tone="error" role="alert" className="theme-contrast-note">{saveError}</Notice>}
      </div>
      <button type="button" className="primary" onClick={() => dialog.current?.close()}>Done</button>
    </div>
  </dialog>;
}
