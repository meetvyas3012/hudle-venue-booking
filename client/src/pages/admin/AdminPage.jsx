import { useMemo, useState } from 'react';
import { adminApi } from '../../api/client';
import { loadAdminKey, saveAdminKey } from '../../lib/storage';
import { Alert } from '../../components/ui';
import VenuesAdmin from './VenuesAdmin';
import BookingsAdmin from './BookingsAdmin';

function AdminLogin({ onLogin }) {
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminApi(key).login();
      onLogin(key);
    } catch (err) {
      setError(err.status === 401 ? 'That admin key is not correct.' : err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card narrow login" onSubmit={submit}>
      <h1>Admin sign in</h1>
      <p className="muted">Enter the admin key configured on the server (default for local setup: <code>admin123</code>).</p>
      <Alert>{error}</Alert>
      <label htmlFor="admin-key">Admin key</label>
      <input id="admin-key" type="password" value={key} onChange={(e) => setKey(e.target.value)} required autoFocus />
      <button className="btn btn--primary btn--block" disabled={busy}>
        {busy ? 'Checking…' : 'Sign in'}
      </button>
    </form>
  );
}

export default function AdminPage() {
  const [key, setKey] = useState(loadAdminKey());
  const [tab, setTab] = useState('venues');
  const client = useMemo(() => adminApi(key), [key]);

  const login = (k) => {
    saveAdminKey(k);
    setKey(k);
  };
  const logout = () => login('');

  if (!key) return <AdminLogin onLogin={login} />;

  // If the key stops working (e.g. changed on the server) drop back to the login screen.
  const onAuthError = (err) => err?.status === 401 && logout();

  return (
    <div>
      <div className="admin-head">
        <h1>Admin</h1>
        <button className="btn btn--ghost btn--sm" onClick={logout}>
          Sign out
        </button>
      </div>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'venues'} className={tab === 'venues' ? 'is-active' : ''} onClick={() => setTab('venues')}>
          Venues & slots
        </button>
        <button role="tab" aria-selected={tab === 'bookings'} className={tab === 'bookings' ? 'is-active' : ''} onClick={() => setTab('bookings')}>
          Bookings
        </button>
      </div>
      {tab === 'venues' ? (
        <VenuesAdmin api={client} onAuthError={onAuthError} />
      ) : (
        <BookingsAdmin api={client} onAuthError={onAuthError} />
      )}
    </div>
  );
}
