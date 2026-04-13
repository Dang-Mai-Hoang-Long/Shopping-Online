const STORAGE_KEY = "launcher_funnel_events";

const safeRead = () => {
  if (typeof window === "undefined") return [];

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const safeWrite = (events) => {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch {
    // Ignore storage quota/runtime errors.
  }
};

export const trackEvent = (name, payload = {}) => {
  if (!name) return;

  const event = {
    name,
    payload,
    timestamp: new Date().toISOString()
  };

  const nextEvents = [...safeRead().slice(-199), event];
  safeWrite(nextEvents);

  if (import.meta.env.DEV) {
    console.info("[analytics]", event);
  }
};

export const trackFunnelStep = (step, payload = {}) => {
  trackEvent(`funnel_${step}`, payload);
};

export const getTrackedEvents = () => safeRead();
