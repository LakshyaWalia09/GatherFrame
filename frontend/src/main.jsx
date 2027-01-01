import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import Host from "./Host.jsx";
import Guest from "./Guest.jsx";
import Support from "./Support.jsx";
import ThemeStudio from "./ThemeStudio.jsx";
import { body, json } from "./api.js";
import {
  applyThemeToDocument,
  decodeThemeShareCode,
  getActiveThemeMeta,
  hydrateEventTheme,
  loadThemeState,
  saveThemeState,
  serializeEventTheme,
} from "./themes.js";
import { dialogLightDismissProps, useLightDismiss } from "./ui.jsx";

function EventInvitation({ openCredits }) {
  const dialog = useRef(null);
  const input = useRef(null);
  const [error, setError] = useState("");
  useLightDismiss(dialog);

  function open() {
    setError("");
    dialog.current.showModal();
    input.current.focus();
  }

  function submit(event) {
    event.preventDefault();
    const code = input.current.value.trim().split("#/").pop().replace(/\/$/, "");
    if (!/^[\w-]{24}$/.test(code)) {
      setError("Paste the full link or the code from your event invitation.");
      return;
    }
    location.hash = "/" + code;
  }

  return <>
    <button className="primary" id="join" onClick={open} data-guide="invitation">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3Z"/><circle cx="12" cy="13" r="4"/></svg>
      Open an event invite <span aria-hidden="true">→</span>
    </button>
    <dialog ref={dialog} {...dialogLightDismissProps()} aria-labelledby="invite-title">
      <button className="invite-close" aria-label="Close" onClick={() => dialog.current.close()}>×</button>
      <h2 id="invite-title">Open your invitation</h2>
      <form onSubmit={submit}>
        <label>Event link or code
          <input ref={input} required autoComplete="off" autoCapitalize="none" spellCheck={false}
            placeholder="Paste the link from your hosts"/>
        </label>
        <button className="primary">Open event</button>
      </form>
      <p className="tip">If you have the QR code, scan it with your phone camera.</p>
      {error && <p role="alert">{error}</p>}
      <button className="creator-mark" aria-label="Creator credits" title="Creator credits" onClick={()=>{
        dialog.current.close();
        openCredits();
      }}>LW</button>
    </dialog>
  </>;
}

function App() {
  const [route, setRoute] = useState(location.hash);
  const isHost = route === "#host" || route.startsWith("#host?");
  const [support,setSupport] = useState(null);
  const [defaultTheme, setDefaultTheme] = useState(() => loadThemeState());
  const [hostAlbum, setHostAlbum] = useState(null); // { id, title, themeId, custom, onSaved }
  const [guestTheme, setGuestTheme] = useState(null); // { themeId, custom }
  const [shareImportNotice, setShareImportNotice] = useState("");
  const [shareImportName, setShareImportName] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [saveError, setSaveError] = useState("");
  const [themeOpen, setThemeOpen] = useState(false);
  const saveTimer = useRef(null);
  const saveSeq = useRef(0);
  const getStarted = () => setSupport("guide");

  const renderedTheme = isHost && hostAlbum
    ? { themeId: hostAlbum.themeId, custom: hostAlbum.custom }
    : route.startsWith("#/") && guestTheme
      ? guestTheme
      : defaultTheme;
  const activeTheme = getActiveThemeMeta(renderedTheme.themeId, renderedTheme.custom);

  const isEventScopedTheme = Boolean((isHost && hostAlbum) || (route.startsWith("#/") && guestTheme));
  useEffect(() => {
    applyThemeToDocument(renderedTheme.themeId, renderedTheme.custom, { cachePaint: !isEventScopedTheme });
  }, [renderedTheme.themeId, renderedTheme.custom, isEventScopedTheme]);

  useEffect(() => {
    saveThemeState(defaultTheme);
  }, [defaultTheme]);

  useEffect(() => {
    function navigate() {
      const next = location.hash;
      setRoute(next);
      if (!next.startsWith("#host?theme=")) setThemeOpen(false);
    }
    addEventListener("hashchange", navigate);
    return () => removeEventListener("hashchange", navigate);
  }, []);

  // Auto-import portable theme share link (#host?theme=GFT1....)
  useEffect(() => {
    if (!route.startsWith("#host?theme=")) return;
    try {
      const decoded = decodeThemeShareCode(route);
      setDefaultTheme({ themeId: "custom", custom: decoded.custom });
      setShareImportName(decoded.name || "");
      setShareImportNotice(decoded.name
        ? `Loaded shared theme "${decoded.name}" from link.`
        : "Loaded shared custom theme from link.");
      setThemeOpen(true);
    } catch (error) {
      setShareImportName("");
      setShareImportNotice(error.message || "Could not import shared theme link.");
      setThemeOpen(true);
    }
    history.replaceState(null, "", "#host");
    setRoute("#host");
  }, [route]);

  const clearShareImportNotice = useCallback(() => {
    setShareImportNotice("");
    setShareImportName("");
  }, []);

  useEffect(() => {
    if (!isHost) {
      setHostAlbum(null);
      setSaveStatus("");
      setSaveError("");
    }
    if (!route.startsWith("#/")) {
      setGuestTheme(null);
    }
  }, [isHost, route]);

  useEffect(() => {
    function syncTheme(event) {
      if (event.key === "gatherframe:theme") setDefaultTheme(loadThemeState());
    }
    addEventListener("storage", syncTheme);
    return () => removeEventListener("storage", syncTheme);
  }, []);

  useEffect(() => () => clearTimeout(saveTimer.current), []);

  function queueAlbumThemeSave(albumId, themeId, custom, onSaved, immediate = false) {
    clearTimeout(saveTimer.current);
    const seq = ++saveSeq.current;
    setSaveStatus("saving");
    setSaveError("");
    const payload = serializeEventTheme(themeId, custom);
    const run = async () => {
      try {
        const result = await json("events/" + albumId, body({ theme: payload }, "PATCH"));
        if (seq !== saveSeq.current) return;
        setSaveStatus("saved");
        if (onSaved) onSaved(result.theme);
      } catch (error) {
        if (seq !== saveSeq.current) return;
        setSaveStatus("");
        setSaveError(error.message || "Could not save theme to album.");
      }
    };
    if (immediate) {
      run();
    } else {
      saveTimer.current = setTimeout(run, 250);
    }
  }

  const defaultCustomRef = useRef(defaultTheme.custom);
  defaultCustomRef.current = defaultTheme.custom;

  const handleHostAlbumChange = useCallback((album, onSaved) => {
    clearTimeout(saveTimer.current);
    saveSeq.current++;
    setSaveStatus("");
    setSaveError("");
    if (!album) {
      setHostAlbum(null);
      return;
    }
    const hydrated = hydrateEventTheme(album.theme, defaultCustomRef.current);
    setHostAlbum({
      id: album._id,
      title: album.title,
      themeId: hydrated.themeId,
      custom: hydrated.custom,
      onSaved,
    });
  }, []);

  const handleGuestTheme = useCallback((rawTheme) => {
    if (!rawTheme) {
      setGuestTheme(null);
      return;
    }
    setGuestTheme(hydrateEventTheme(rawTheme, defaultCustomRef.current));
  }, []);

  const openThemeStudio = useCallback(() => setThemeOpen(true), []);

  function selectTheme(nextId) {
    if (isHost && hostAlbum) {
      const next = { ...hostAlbum, themeId: nextId };
      setHostAlbum(next);
      queueAlbumThemeSave(next.id, next.themeId, next.custom, next.onSaved, true);
      return;
    }
    setDefaultTheme(prev => ({ ...prev, themeId: nextId }));
  }

  function updateCustomTheme(nextCustom) {
    if (isHost && hostAlbum) {
      const next = { ...hostAlbum, themeId: "custom", custom: nextCustom };
      setHostAlbum(next);
      queueAlbumThemeSave(next.id, "custom", nextCustom, next.onSaved);
      return;
    }
    setDefaultTheme(prev => ({ ...prev, themeId: "custom", custom: nextCustom }));
  }

  return <>
    <header>
      <a className="brand" href="#">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <g id="petal"><ellipse cx="24" cy="12" rx="5" ry="10"/><ellipse cx="24" cy="36" rx="5" ry="10"/></g>
          <use href="#petal" transform="rotate(45 24 24)"/><use href="#petal" transform="rotate(90 24 24)"/>
          <use href="#petal" transform="rotate(135 24 24)"/><circle cx="24" cy="24" r="4" fill="currentColor"/>
        </svg>
        Gather<i>Frame</i>
      </a>
      <nav>
        {isHost && (
          <button
            type="button"
            className="outline theme-trigger"
            aria-label={`Change event theme (current: ${activeTheme.name})`}
            onClick={() => setThemeOpen(true)}
          >
            <span className="theme-trigger-dots" aria-hidden="true">
              <i style={{ background: activeTheme.colors.paper }}/>
              <i style={{ background: activeTheme.colors.accent }}/>
              <i style={{ background: activeTheme.colors.secondary }}/>
            </span>
            <span className="theme-trigger-label">Theme</span>
          </button>
        )}
        <a href={isHost ? "#" : "#host"} className="outline">
          {isHost ? "Guest access" : "Host sign in"}
        </a>
      </nav>
    </header>
    <main key={route} className="screen-enter">
      {isHost ? (
        <Host
          onGetStarted={getStarted}
          defaultTheme={serializeEventTheme(defaultTheme.themeId, defaultTheme.custom)}
          onActiveAlbumChange={handleHostAlbumChange}
          onOpenTheme={openThemeStudio}
          activeThemeMeta={activeTheme}
        />
      ) : route.startsWith("#/")
        ? <Guest key={route} invite={route.slice(2)} onGetStarted={getStarted} onEventTheme={handleGuestTheme} /> : <section id="hero">
        <div id="copy">
          <div className="label">Event photo finder</div>
          <h1>Find yourself<br/><i>in the moment.</i></h1>
          <p>Open the invitation from your hosts, then use a selfie to find your photos.</p>
          <div className="start-actions">
            <EventInvitation openCredits={()=>setSupport("credits")} />
            <button className="outline get-started" onClick={getStarted}>Get started</button>
          </div>
          <p className="tip">Have a QR code? Scan it with your phone camera.</p>
        </div>
        <figure>
          <img id="cover" alt="People at an event" src="/gathering-stock.jpg" fetchpriority="high" decoding="async"/>
          <svg className="stars" viewBox="0 0 100 100" aria-hidden="true"><path d="M52 3Q55 42 82 44Q55 47 52 85Q49 47 22 44Q49 42 52 3Z M15 57Q16 75 30 77Q16 78 15 96Q13 78 1 77Q13 75 15 57Z M83 0Q85 14 96 16Q85 17 83 32Q82 17 71 16Q82 14 83 0Z"/></svg>
        </figure>
      </section>}
    </main>
    <footer>
      <div className="footer-credit">
        <span>© GatherFrame</span>
        <button className="creator-mark" aria-label="Creator credits" title="Creator credits"
          onClick={()=>setSupport("credits")}>LW</button>
      </div>
      <button className="outline help-button" onClick={()=>setSupport("help")}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.4 2.4 0 1 1 3.55 2.1A2.2 2.2 0 0 0 12 13v.5m0 2.6v.9"/></svg>
        Help
      </button>
    </footer>
    <Support mode={support} isHost={isHost} onClose={()=>setSupport(null)} onModeChange={setSupport} />
    <ThemeStudio
      open={themeOpen}
      themeId={renderedTheme.themeId}
      customConfig={renderedTheme.custom}
      scopeLabel={isHost && hostAlbum ? hostAlbum.title : ""}
      saveStatus={isHost && hostAlbum ? saveStatus : ""}
      saveError={isHost && hostAlbum ? saveError : ""}
      initialShareNotice={shareImportNotice}
      initialShareName={shareImportName}
      onSelectTheme={selectTheme}
      onChangeCustom={updateCustomTheme}
      onClearShareNotice={clearShareImportNotice}
      onClose={() => setThemeOpen(false)}
    />

  </>;
}

createRoot(document.getElementById("root")).render(<App />);
