import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../api/client.js";
import { useAuth } from "./AuthContext.jsx";
import {
  DEFAULT_HOMEPAGE_SETTINGS,
  HOMEPAGE_SETTINGS_KEY,
  cloneHomepageSettings,
  normalizeHomepageSettings
} from "../utils/homepageDefaults.js";

const SiteSettingsContext = createContext(null);

const themeDefaults = DEFAULT_HOMEPAGE_SETTINGS.theme;

const applyThemeVars = (theme) => {
  if (typeof document === "undefined") {
    return;
  }

  const root = document.documentElement;
  const safeTheme = {
    ...themeDefaults,
    ...(theme || {})
  };

  root.style.setProperty("--brand", safeTheme.primaryColor);
  root.style.setProperty("--brand-strong", safeTheme.primaryColor);
  root.style.setProperty("--accent", safeTheme.accentColor);
  root.style.setProperty("--accent-strong", safeTheme.accentColor);
  root.style.setProperty("--danger", safeTheme.dangerColor);
  root.style.setProperty("--ok", safeTheme.successColor);
  root.style.setProperty("--button-radius", safeTheme.buttonRadius || "12px");
  root.style.setProperty("--font-heading", `"${safeTheme.fontHeading || themeDefaults.fontHeading}"`);
  root.style.setProperty("--font-body", `"${safeTheme.fontBody || themeDefaults.fontBody}"`);
};

export const SiteSettingsProvider = ({ children }) => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [settings, setSettings] = useState(() => cloneHomepageSettings());
  const [draftSettings, setDraftSettings] = useState(() => cloneHomepageSettings());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [editMode, setEditMode] = useState(false);

  const refreshSettings = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data } = await api.get(`/site-settings/${HOMEPAGE_SETTINGS_KEY}`);
      const normalized = normalizeHomepageSettings(data?.data || null);
      setSettings(normalized);
      setDraftSettings(normalized);
    } catch (err) {
      setError(err.response?.data?.message || "Không thể tải cấu hình homepage");
      const fallback = cloneHomepageSettings();
      setSettings(fallback);
      setDraftSettings(fallback);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    if (!isAdmin && editMode) {
      setEditMode(false);
      setDraftSettings(settings);
    }
  }, [isAdmin, editMode, settings]);

  const previewSettings = useMemo(
    () => (isAdmin && editMode ? draftSettings : settings),
    [isAdmin, editMode, draftSettings, settings]
  );

  const hasUnsavedChanges = useMemo(() => {
    const stableDraft = JSON.stringify({
      sections: draftSettings.sections,
      theme: draftSettings.theme,
      layout: draftSettings.layout
    });
    const stableSaved = JSON.stringify({
      sections: settings.sections,
      theme: settings.theme,
      layout: settings.layout
    });

    return stableDraft !== stableSaved;
  }, [draftSettings, settings]);

  useEffect(() => {
    applyThemeVars(previewSettings?.theme || themeDefaults);
  }, [previewSettings]);

  const toggleEditMode = useCallback(() => {
    if (!isAdmin) {
      return;
    }

    setEditMode((current) => {
      const next = !current;
      if (next) {
        setDraftSettings(settings);
      }
      return next;
    });
  }, [isAdmin, settings]);

  const discardChanges = useCallback(() => {
    setDraftSettings(settings);
  }, [settings]);

  const updateTheme = useCallback((patch) => {
    setDraftSettings((current) => ({
      ...current,
      theme: {
        ...current.theme,
        ...(patch || {})
      }
    }));
  }, []);

  const updateLayout = useCallback((target, patchOrUpdater) => {
    setDraftSettings((current) => {
      const currentLayout = current.layout || {};
      const currentTarget = currentLayout[target] || {};

      const nextTarget =
        typeof patchOrUpdater === "function"
          ? patchOrUpdater(currentTarget)
          : {
              ...currentTarget,
              ...(patchOrUpdater || {})
            };

      return {
        ...current,
        layout: {
          ...currentLayout,
          [target]: nextTarget
        }
      };
    });
  }, []);

  const updateSectionConfig = useCallback((sectionId, patchOrUpdater) => {
    setDraftSettings((current) => ({
      ...current,
      sections: current.sections.map((section) => {
        if (section.id !== sectionId) {
          return section;
        }

        const nextConfig =
          typeof patchOrUpdater === "function"
            ? patchOrUpdater(section.config || {})
            : {
                ...(section.config || {}),
                ...(patchOrUpdater || {})
              };

        return {
          ...section,
          config: nextConfig
        };
      })
    }));
  }, []);

  const setSectionVisibility = useCallback((sectionId, visible) => {
    setDraftSettings((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              visible: Boolean(visible)
            }
          : section
      )
    }));
  }, []);

  const reorderSections = useCallback((fromIndex, toIndex) => {
    if (fromIndex === toIndex) {
      return;
    }

    setDraftSettings((current) => {
      const ordered = [...current.sections].sort((a, b) => a.order - b.order);

      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= ordered.length ||
        toIndex >= ordered.length
      ) {
        return current;
      }

      const [moved] = ordered.splice(fromIndex, 1);
      ordered.splice(toIndex, 0, moved);

      return {
        ...current,
        sections: ordered.map((section, index) => ({
          ...section,
          order: index + 1
        }))
      };
    });
  }, []);

  const uploadImage = useCallback(async (file) => {
    if (!file) {
      return null;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("image", file);

      const { data } = await api.post("/site-settings/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data"
        }
      });

      return data?.data || null;
    } finally {
      setUploading(false);
    }
  }, []);

  const uploadResourceImage = useCallback(async (file) => {
    if (!file) {
      return null;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("image", file);

      const { data } = await api.post("/site-settings/upload-resource", formData, {
        headers: {
          "Content-Type": "multipart/form-data"
        }
      });

      return data?.data || null;
    } finally {
      setUploading(false);
    }
  }, []);

  const saveSettings = useCallback(async () => {
    if (!isAdmin) {
      return settings;
    }

    setSaving(true);
    setError("");

    try {
      const payload = {
        sections: draftSettings.sections,
        theme: draftSettings.theme,
        layout: draftSettings.layout
      };

      const { data } = await api.put(`/site-settings/${HOMEPAGE_SETTINGS_KEY}`, payload);
      const normalized = normalizeHomepageSettings(data?.data || payload);

      setSettings(normalized);
      setDraftSettings(normalized);
      return normalized;
    } catch (err) {
      setError(err.response?.data?.message || "Không thể lưu cấu hình homepage");
      throw err;
    } finally {
      setSaving(false);
    }
  }, [isAdmin, draftSettings, settings]);

  const value = useMemo(
    () => ({
      settings,
      draftSettings,
      previewSettings,
      loading,
      saving,
      uploading,
      error,
      isAdmin,
      editMode,
      hasUnsavedChanges,
      refreshSettings,
      toggleEditMode,
      setEditMode,
      discardChanges,
      updateTheme,
      updateLayout,
      updateSectionConfig,
      setSectionVisibility,
      reorderSections,
      uploadImage,
      uploadResourceImage,
      saveSettings
    }),
    [
      settings,
      draftSettings,
      previewSettings,
      loading,
      saving,
      uploading,
      error,
      isAdmin,
      editMode,
      hasUnsavedChanges,
      refreshSettings,
      toggleEditMode,
      discardChanges,
      updateTheme,
      updateLayout,
      updateSectionConfig,
      setSectionVisibility,
      reorderSections,
      uploadImage,
      uploadResourceImage,
      saveSettings
    ]
  );

  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
};

export const useSiteSettings = () => {
  const context = useContext(SiteSettingsContext);

  if (!context) {
    throw new Error("useSiteSettings must be used inside SiteSettingsProvider");
  }

  return context;
};
