import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { DISPLAY_MODES } from './TextView.jsx';

/** Display-mode and text-size controls; persisted as user settings. */
export default function ReaderToolbar({ children }) {
  const { settings, updateSettings } = useAuth();
  const toast = useToast();
  const save = patch => updateSettings(patch).catch(e => toast.error(e.message));
  const scale = settings.fontScale;

  return (
    <div className="reader-toolbar">
      <div className="segmented" role="radiogroup" aria-label="Display mode">
        {DISPLAY_MODES.map(m => (
          <button key={m.id} role="radio" aria-checked={settings.displayMode === m.id} title={m.title}
            className={settings.displayMode === m.id ? 'active' : ''} onClick={() => save({ displayMode: m.id })}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="segmented" aria-label="Text size">
        <button onClick={() => save({ fontScale: Math.max(0.75, +(scale - 0.125).toFixed(3)) })} disabled={scale <= 0.75} aria-label="Smaller text">A−</button>
        <button onClick={() => save({ fontScale: Math.min(1.75, +(scale + 0.125).toFixed(3)) })} disabled={scale >= 1.75} aria-label="Larger text">A+</button>
      </div>
      {children}
    </div>
  );
}
