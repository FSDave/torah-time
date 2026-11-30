import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Field, PageHeader, GuestBanner } from '../components/ui.jsx';
import TextView, { DISPLAY_MODES } from '../components/TextView.jsx';
import { TIME_OPTIONS } from '../utils/format.js';

const PREVIEW = [{ n: 1, he: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ׃', en: 'In the beginning God created the heaven and the earth.' }];

const TIMEZONES = (() => {
  try { return Intl.supportedValuesOf('timeZone'); } catch { return ['UTC']; }
})();

export default function Settings() {
  const { user } = useAuth();
  return (
    <div className="page settings">
      <PageHeader title="Settings" subtitle={user ? 'Manage your profile, preferences and account.' : 'Reading preferences are saved in this browser.'} />
      {!user && <GuestBanner>Create an account to sync preferences across devices.</GuestBanner>}
      <Preferences />
      {user && <Profile />}
      {user && <Password />}
      {user && <DangerZone />}
    </div>
  );
}

function Preferences() {
  const { user, settings, updateSettings } = useAuth();
  const toast = useToast();
  const save = patch => updateSettings(patch).catch(e => toast.error(e.message));

  return (
    <section className="card settings-section">
      <h2>Reading &amp; goals</h2>
      <div className="settings-grid">
        <Field label="Theme">
          <div className="segmented">
            {[['system', 'System'], ['light', '☀ Light'], ['dark', '☾ Dark']].map(([id, label]) => (
              <button key={id} className={settings.theme === id ? 'active' : ''} onClick={() => save({ theme: id })}>{label}</button>
            ))}
          </div>
        </Field>
        <Field label="Text display">
          <div className="segmented">
            {DISPLAY_MODES.map(m => (
              <button key={m.id} className={settings.displayMode === m.id ? 'active' : ''} onClick={() => save({ displayMode: m.id })}>{m.label}</button>
            ))}
          </div>
        </Field>
        <Field label={`Text size — ${Math.round(settings.fontScale * 100)}%`} htmlFor="fontScale">
          <input id="fontScale" type="range" min="0.75" max="1.75" step="0.125" value={settings.fontScale}
            onChange={e => save({ fontScale: Number(e.target.value) })} />
        </Field>
        <Field label="Default study length" htmlFor="defaultTime">
          <select id="defaultTime" value={settings.defaultTime} onChange={e => save({ defaultTime: e.target.value })}>
            {TIME_OPTIONS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </Field>
        {user && (
          <Field label="Daily goal (minutes)" htmlFor="goal" hint="Used for your goal ring and streak celebrations">
            <input id="goal" type="number" min="1" max="600" defaultValue={settings.dailyGoalMinutes}
              onBlur={e => {
                const v = Math.round(Number(e.target.value));
                if (v >= 1 && v <= 600 && v !== settings.dailyGoalMinutes) save({ dailyGoalMinutes: v }).then(() => toast.success('Goal updated'));
              }} />
          </Field>
        )}
        <Field label="Timezone" htmlFor="tz" hint="Determines your calendar day for streaks and the daily learning">
          <div className="row gap">
            <select id="tz" value={settings.timezone} onChange={e => save({ timezone: e.target.value })}>
              {!TIMEZONES.includes(settings.timezone) && <option value={settings.timezone}>{settings.timezone}</option>}
              {TIMEZONES.map(tz => <option key={tz} value={tz}>{tz}</option>)}
            </select>
            <button className="btn btn-ghost btn-sm" type="button"
              onClick={() => save({ timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })}>Detect</button>
          </div>
        </Field>
      </div>
      <div className="preview">
        <span className="muted small">Preview</span>
        <TextView segments={PREVIEW} mode={settings.displayMode} showNumbers={false} />
      </div>
    </section>
  );
}

function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ displayName: user.displayName, email: user.email });
  const [errors, setErrors] = useState({});
  const dirty = form.displayName !== user.displayName || form.email !== user.email;

  const submit = async e => {
    e.preventDefault();
    try {
      const { user: updated } = await api.patch('/users/me', form);
      setUser(updated);
      setErrors({});
      toast.success('Profile updated');
    } catch (err) {
      setErrors({ ...err.fieldErrors, _: err.message });
    }
  };

  return (
    <form className="card settings-section" onSubmit={submit}>
      <h2>Profile</h2>
      {errors._ && <div className="alert alert-error">{errors._}</div>}
      <div className="settings-grid">
        <Field label="Name" htmlFor="pname" error={errors.displayName}>
          <input id="pname" maxLength={60} value={form.displayName} onChange={e => setForm({ ...form, displayName: e.target.value })} />
        </Field>
        <Field label="Email" htmlFor="pemail" error={errors.email}>
          <input id="pemail" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
        </Field>
      </div>
      <p className="muted small">Member since {new Date(user.createdAt).toLocaleDateString()} · Role: {user.role}</p>
      <button className="btn btn-primary" disabled={!dirty}>Save profile</button>
    </form>
  );
}

function Password() {
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [error, setError] = useState(null);
  const mismatch = form.confirm && form.confirm !== form.newPassword;

  const submit = async e => {
    e.preventDefault();
    if (mismatch) return;
    try {
      await api.patch('/users/me/password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      setError(null);
      toast.success('Password changed');
    } catch (err) { setError(err); }
  };

  return (
    <form className="card settings-section" onSubmit={submit}>
      <h2>Change password</h2>
      {error && <div className="alert alert-error">{error.message}</div>}
      <div className="settings-grid">
        <Field label="Current password" htmlFor="cur">
          <input id="cur" type="password" autoComplete="current-password" value={form.currentPassword} onChange={e => setForm({ ...form, currentPassword: e.target.value })} />
        </Field>
        <Field label="New password" htmlFor="newpw" hint="8+ characters with a letter and a number" error={error?.fieldErrors?.newPassword}>
          <input id="newpw" type="password" autoComplete="new-password" value={form.newPassword} onChange={e => setForm({ ...form, newPassword: e.target.value })} />
        </Field>
        <Field label="Confirm new password" htmlFor="confpw" error={mismatch ? 'Passwords do not match' : null}>
          <input id="confpw" type="password" autoComplete="new-password" value={form.confirm} onChange={e => setForm({ ...form, confirm: e.target.value })} />
        </Field>
      </div>
      <button className="btn btn-primary" disabled={!form.currentPassword || !form.newPassword || mismatch}>Update password</button>
    </form>
  );
}

function DangerZone() {
  const { logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [open, setOpen] = useState(false);

  const destroy = async () => {
    try {
      await api.del('/users/me', { password });
      await logout();
      toast.info('Your account has been deleted');
      navigate('/');
    } catch (e) { toast.error(e.message); }
  };

  return (
    <section className="card settings-section danger-zone">
      <h2>Danger zone</h2>
      <p className="muted">Deleting your account permanently removes your sessions, bookmarks and settings.</p>
      {!open ? (
        <button className="btn btn-danger" onClick={() => setOpen(true)}>Delete account…</button>
      ) : (
        <div className="row gap wrap">
          <input type="password" placeholder="Confirm with your password" value={password} onChange={e => setPassword(e.target.value)} aria-label="Password" />
          <button className="btn btn-danger" disabled={!password} onClick={destroy}>Permanently delete</button>
          <button className="btn btn-ghost" onClick={() => { setOpen(false); setPassword(''); }}>Cancel</button>
        </div>
      )}
    </section>
  );
}
