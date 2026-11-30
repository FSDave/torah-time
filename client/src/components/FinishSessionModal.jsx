import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Modal, Field } from './ui.jsx';
import { formatDuration, plural } from '../utils/format.js';

/**
 * Logs a study session. After saving, compares stats before/after so we can
 * celebrate a met goal, streak and newly unlocked achievements.
 */
export default function FinishSessionModal({ open, onClose, onSaved, session, previousStats }) {
  const { user } = useAuth();
  const toast = useToast();
  const [reflection, setReflection] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const { stats } = await api.post('/sessions', {
        ...session,
        durationSeconds: Math.max(1, session.durationSeconds),
        reflection: reflection.trim() || undefined,
      });
      toast.success(`Session saved — ${formatDuration(session.durationSeconds)} of learning`);
      if (stats.goal.met && !previousStats?.goal.met) toast.show(`Daily goal reached! 🎯`, { type: 'success' });
      if (stats.streak.current > (previousStats?.streak.current ?? 0)) {
        toast.show(`🔥 ${plural(stats.streak.current, 'day')} streak`, { type: 'success' });
      }
      const before = new Set(previousStats?.achievements.filter(a => a.earned).map(a => a.id));
      for (const a of stats.achievements) {
        if (a.earned && !before.has(a.id)) toast.show(`${a.icon} Achievement unlocked: ${a.name}`, { type: 'success', duration: 6000 });
      }
      setReflection('');
      onSaved(stats);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <Modal open={open} onClose={onClose} title="Nice learning!">
        <p>You studied for <strong>{formatDuration(session.durationSeconds)}</strong>.</p>
        <p className="muted">Create a free account to save sessions, build a streak and track your daily goal.</p>
        <div className="row gap">
          <Link className="btn btn-gold" to="/register">Create account</Link>
          <Link className="btn btn-ghost" to="/login">Log in</Link>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Finish session"
      footer={<>
        <button className="btn btn-ghost" onClick={onClose}>Keep learning</button>
        <button className="btn btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save session'}</button>
      </>}>
      <div className="finish-summary">
        <div><span className="muted">Studied</span><strong>{session.title}</strong></div>
        <div><span className="muted">Time</span><strong>{formatDuration(session.durationSeconds)}</strong></div>
      </div>
      <Field label="Reflection (optional)" hint="What idea will you take with you today?" htmlFor="reflection">
        <textarea id="reflection" rows={4} maxLength={2000} value={reflection} onChange={e => setReflection(e.target.value)} />
      </Field>
    </Modal>
  );
}
