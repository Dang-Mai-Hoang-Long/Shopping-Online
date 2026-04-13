import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

const ToastContext = createContext(null);

const createId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const TOAST_ICONS = {
  success: "✓",
  error: "!",
  info: "i"
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const audioContextRef = useRef(null);

  useEffect(() => {
    return () => {
      for (const timer of timersRef.current.values()) {
        clearTimeout(timer);
      }
      timersRef.current.clear();

      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => undefined);
      }
    };
  }, []);

  const removeToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }

    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const playToastSound = useCallback((type) => {
    if (typeof window === "undefined") {
      return;
    }

    if (type !== "success" && type !== "error") {
      return;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return;
    }

    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContextClass();
      }

      const ctx = audioContextRef.current;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => undefined);
      }

      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);

      const now = ctx.currentTime;
      if (type === "success") {
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(620, now);
        oscillator.frequency.linearRampToValueAtTime(880, now + 0.11);
      } else {
        oscillator.type = "triangle";
        oscillator.frequency.setValueAtTime(280, now);
        oscillator.frequency.linearRampToValueAtTime(180, now + 0.16);
      }

      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(0.08, now + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

      oscillator.start(now);
      oscillator.stop(now + 0.22);
    } catch {
      // Ignore audio errors because sound feedback is optional.
    }
  }, []);

  const pushToast = useCallback(
    ({ type = "info", title = "Thông báo", message = "", duration = 2800 }) => {
      const id = createId();
      playToastSound(type);
      setToasts((current) => [...current.slice(-3), { id, type, title, message }]);

      const timer = setTimeout(() => {
        removeToast(id);
      }, Math.max(1200, Number(duration) || 2800));

      timersRef.current.set(id, timer);
      return id;
    },
    [playToastSound, removeToast]
  );

  const value = useMemo(
    () => ({
      pushToast,
      removeToast,
      success: (message, title = "Thành công", duration) =>
        pushToast({ type: "success", title, message, duration }),
      error: (message, title = "Thất bại", duration) =>
        pushToast({ type: "error", title, message, duration }),
      info: (message, title = "Thông báo", duration) =>
        pushToast({ type: "info", title, message, duration })
    }),
    [pushToast, removeToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <article key={toast.id} className={`toast-card toast-${toast.type}`} role="status">
            <span className={`toast-icon toast-icon-${toast.type}`} aria-hidden="true">
              {TOAST_ICONS[toast.type] || TOAST_ICONS.info}
            </span>

            <div className="toast-content">
              <h4>{toast.title}</h4>
              <p>{toast.message}</p>
            </div>
            <button
              type="button"
              className="toast-close"
              onClick={() => removeToast(toast.id)}
              aria-label="Dong thong bao"
              title="Dong thong bao"
            >
              x
            </button>
          </article>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }

  return context;
};
