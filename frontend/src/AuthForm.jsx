import React, { useEffect, useState } from 'react';
import { body, json } from './api.js';
import { EyeIcon, EyeOffIcon, Notice, Spinner } from './ui.jsx';

export default function AuthForm({ needsSetup, allowRegistration = true, onAuthenticated }) {
  const [mode, setMode] = useState(needsSetup ? 'setup' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(needsSetup ? 'setup' : 'login');
  }, [needsSetup]);

  async function submit(evt) {
    evt.preventDefault();
    setBusy(true);
    setError('');
    try {
      const endpoint = mode === 'setup' ? 'auth/setup' : mode === 'register' ? 'auth/register' : 'auth/login';
      const payload = mode === 'login' ? { email, password } : { name, email, password };
      const { user } = await json(endpoint, body(payload));
      onAuthenticated(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="host-form host-auth-card" onSubmit={submit}>
    {!needsSetup && allowRegistration && <div className="album-nav" role="group" aria-label="Account action">
      <button type="button" aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setError(''); }}>Sign in</button>
      <button type="button" aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setError(''); }}>Create account</button>
    </div>}
    {needsSetup && <p className="tip" style={{ marginTop: 0 }}>Create the first admin account to manage GatherFrame. Any existing albums will be assigned to it.</p>}
    {mode !== 'login' && <label>Name
      <input type="text" autoComplete="name" required maxLength={70}
        value={name} onChange={evt => setName(evt.target.value)} placeholder="Your name"/>
    </label>}
    <label>Email address
      <input type="email" data-guide="host-key" autoComplete="email" required
        value={email} onChange={evt => setEmail(evt.target.value)} placeholder="you@example.com"/>
    </label>
    <label>Password {mode !== 'login' && <small style={{ display: 'inline', margin: 0 }}>(10+ characters)</small>}
      <span className="host-key-input-wrap">
        <input type={showPassword ? 'text' : 'password'}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          minLength={mode === 'login' ? undefined : 10}
          value={password} onChange={evt => setPassword(evt.target.value)} required/>
        <button type="button" className="host-key-toggle"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-pressed={showPassword}
          onClick={() => setShowPassword(v => !v)}>
          {showPassword ? <EyeOffIcon/> : <EyeIcon/>}
        </button>
      </span>
    </label>
    <button className="primary" disabled={busy}>
      {busy && <Spinner size="sm" label="Submitting"/>}
      {busy ? (mode === 'login' ? 'Signing in…' : 'Creating account…')
        : mode === 'setup' ? 'Create admin account'
        : mode === 'register' ? 'Create host account'
        : 'Sign in'}
    </button>
    <Notice tone="error" role="alert">{error}</Notice>
  </form>;
}
