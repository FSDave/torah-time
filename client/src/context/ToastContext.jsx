import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const ToastContext = createContext(null);
let nextId = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback(id => setToasts(t => t.filter(x => x.id !== id)), []);

  const show = useCallback((message, { type = 'info', duration = 3500, icon } = {}) => {
    const id = nextId++;
    setToasts(t => [...t.slice(-3), { id, message, type, icon }]);
    if (duration) setTimeout(() => dismiss(id), duration);
    return id;
  }, [dismiss]);

  const toast = useMemo(() => ({
    show,
    success: (m, o) => show(m, { type: 'success', icon: '✓', ...o }),
    error: (m, o) => show(m, { type: 'error', icon: '!', duration: 5000, ...o }),
    info: (m, o) => show(m, { type: 'info', ...o }),
  }), [show]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`} onClick={() => dismiss(t.id)}>
            {t.icon && <span className="toast-icon" aria-hidden="true">{t.icon}</span>}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
