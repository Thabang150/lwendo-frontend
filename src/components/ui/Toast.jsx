import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';

const ToastContext = createContext(() => {});

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const notify = useCallback((message, tone = 'success') => {
    const id = Date.now();
    setToast({ message, tone, id });
    window.setTimeout(() => {
      setToast((current) => current?.id === id ? null : current);
    }, 4200);
  }, []);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      {toast && (
        <div className={`toast toast--${toast.tone}`} role="status">
          <CheckCircle2 size={19} />
          <span>{toast.message}</span>
          <button aria-label="Dismiss notification" onClick={() => setToast(null)} type="button">
            <X size={17} />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
