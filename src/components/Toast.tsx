import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

type ToastType = 'success' | 'error';
interface ToastItem {
  id: number;
  msg: string;
  type: ToastType;
}

const ToastContext = createContext<(msg: string, type?: ToastType) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback((msg: string, type: ToastType = 'success') => {
    const id = Date.now();
    setItems((prev) => [...prev, { id, msg, type }].slice(-3));
    setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), 3000);
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-container">
        {items.slice(-3).map((i) => (
          <div key={i.id} className={`toast ${i.type} show`}>
            {i.msg}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
