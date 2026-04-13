import { useEffect, useMemo, useState } from "react";
import { useSiteSettings } from "../contexts/SiteSettingsContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";

const SECTION_LABELS = {
  "hero-section": "Hero Banner",
  "featured-categories": "Danh mục nổi bật",
  "product-grid": "Danh sách sản phẩm",
  "promotional-banner": "Banner quảng cáo"
};

const createBannerSlide = (index = 1) => ({
  id: `promo-slide-${Date.now()}-${index}`,
  title: `Banner quảng cáo ${index}`,
  description: "Thêm banner quảng cáo của bạn tại đây",
  ctaText: "Tìm hiểu thêm",
  ctaLink: "/",
  imageUrl: "",
  imageSource: "url",
  backgroundColor: "#0e7490"
});

const DEFAULT_HEADER_LAYOUT = {
  badgeText: "Launcher",
  brandTitle: "Cửa hàng trực tuyến"
};

const DEFAULT_FOOTER_LAYOUT = {
  brandName: "Launcher Shop",
  description: "Nền tảng bán hàng React + MongoDB tối ưu cho tốc độ xử lý đơn.",
  hotline: "1900 8088",
  copyrightText: "Launcher."
};

const HomepageEditToolbar = () => {
  const { success, error: notifyError } = useToast();
  const {
    isAdmin,
    editMode,
    setEditMode,
    draftSettings,
    saving,
    uploading,
    hasUnsavedChanges,
    updateTheme,
    updateLayout,
    updateSectionConfig,
    setSectionVisibility,
    reorderSections,
    uploadImage,
    uploadResourceImage,
    saveSettings,
    discardChanges
  } = useSiteSettings();

  const [draggingIndex, setDraggingIndex] = useState(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [activeBannerSlideIndex, setActiveBannerSlideIndex] = useState(0);

  const orderedSections = useMemo(
    () => [...(draftSettings?.sections || [])].sort((a, b) => Number(a.order || 0) - Number(b.order || 0)),
    [draftSettings]
  );

  const heroSection = useMemo(
    () => orderedSections.find((section) => section.id === "hero-section") || null,
    [orderedSections]
  );

  const bannerSection = useMemo(
    () => orderedSections.find((section) => section.id === "promotional-banner") || null,
    [orderedSections]
  );

  const heroSlides = Array.isArray(heroSection?.config?.slides) ? heroSection.config.slides : [];
  const bannerSlides = Array.isArray(bannerSection?.config?.slides) ? bannerSection.config.slides : [];
  const activeSlide = heroSlides[activeSlideIndex] || null;
  const activeBannerSlide = bannerSlides[activeBannerSlideIndex] || null;
  const bannerImageSource = activeBannerSlide?.imageSource === "resource" ? "resource" : "url";
  const headerLayoutPreview = {
    ...DEFAULT_HEADER_LAYOUT,
    ...(draftSettings.layout?.header || {})
  };
  const footerLayoutPreview = {
    ...DEFAULT_FOOTER_LAYOUT,
    ...(draftSettings.layout?.footer || {})
  };

  useEffect(() => {
    if (activeSlideIndex <= heroSlides.length - 1) {
      return;
    }

    setActiveSlideIndex(Math.max(0, heroSlides.length - 1));
  }, [heroSlides.length, activeSlideIndex]);

  useEffect(() => {
    if (activeBannerSlideIndex <= bannerSlides.length - 1) {
      return;
    }

    setActiveBannerSlideIndex(Math.max(0, bannerSlides.length - 1));
  }, [bannerSlides.length, activeBannerSlideIndex]);

  if (!isAdmin) {
    return null;
  }

  const onSaveChanges = async () => {
    try {
      await saveSettings();
      success("Đã lưu cấu hình homepage", "Edit Mode");
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể lưu homepage");
    }
  };

  const updateHeroSlide = (field, value) => {
    updateSectionConfig("hero-section", (currentConfig) => {
      const existingSlides = Array.isArray(currentConfig?.slides) ? currentConfig.slides : [];
      const nextSlides = existingSlides.map((slide, index) =>
        index === activeSlideIndex
          ? {
              ...slide,
              [field]: value
            }
          : slide
      );

      return {
        ...(currentConfig || {}),
        slides: nextSlides
      };
    });
  };

  const uploadHeroImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const uploaded = await uploadImage(file);
      if (uploaded?.url) {
        updateHeroSlide("imageUrl", uploaded.url);
        success("Đã cập nhật ảnh slide", "Edit Mode");
      }
    } catch (err) {
      notifyError(err.response?.data?.message || "Upload ảnh thất bại");
    } finally {
      event.target.value = "";
    }
  };

  const uploadBannerImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const uploaded = await uploadResourceImage(file);
      if (uploaded?.url) {
        updateSectionConfig("promotional-banner", (currentConfig) => {
          const existingSlides = Array.isArray(currentConfig?.slides) ? currentConfig.slides : [];
          const nextSlides = existingSlides.map((slide, index) =>
            index === activeBannerSlideIndex
              ? {
                  ...slide,
                  imageUrl: uploaded.url,
                  imageSource: "resource"
                }
              : slide
          );

          return {
            ...(currentConfig || {}),
            slides: nextSlides
          };
        });
        success("Đã cập nhật ảnh banner", "Edit Mode");
      }
    } catch (err) {
      notifyError(err.response?.data?.message || "Upload ảnh thất bại");
    } finally {
      event.target.value = "";
    }
  };

  const patchActiveBannerSlide = (patch) => {
    updateSectionConfig("promotional-banner", (currentConfig) => {
      const existingSlides =
        Array.isArray(currentConfig?.slides) && currentConfig.slides.length
          ? currentConfig.slides
          : [createBannerSlide(1)];

      const nextSlides = existingSlides.map((slide, index) =>
        index === activeBannerSlideIndex
          ? {
              ...slide,
              ...(patch || {})
            }
          : slide
      );

      return {
        ...(currentConfig || {}),
        slides: nextSlides
      };
    });
  };

  const setBannerSourceMode = (mode) => {
    patchActiveBannerSlide({ imageSource: mode === "resource" ? "resource" : "url" });
  };

  const addBannerSlide = () => {
    updateSectionConfig("promotional-banner", (currentConfig) => {
      const existingSlides = Array.isArray(currentConfig?.slides) ? currentConfig.slides : [];
      const nextSlide = createBannerSlide(existingSlides.length + 1);

      return {
        ...(currentConfig || {}),
        slides: [...existingSlides, nextSlide]
      };
    });

    setActiveBannerSlideIndex(bannerSlides.length);
  };

  const removeCurrentBannerSlide = () => {
    if (bannerSlides.length <= 1) {
      return;
    }

    const targetIndex = activeBannerSlideIndex;
    updateSectionConfig("promotional-banner", (currentConfig) => {
      const existingSlides = Array.isArray(currentConfig?.slides) ? currentConfig.slides : [];
      const nextSlides = existingSlides.filter((_, index) => index !== targetIndex);

      return {
        ...(currentConfig || {}),
        slides: nextSlides
      };
    });

    setActiveBannerSlideIndex((current) => Math.max(0, current - 1));
  };

  if (!editMode) {
    return (
      <button type="button" className="edit-mode-toggle" onClick={() => setEditMode(true)}>
        Bật Edit Mode
      </button>
    );
  }

  return (
    <aside className="edit-mode-panel" aria-label="Homepage edit toolbar">
      <div className="section-head">
        <h3>Edit Mode</h3>
        <button type="button" className="ghost-btn" onClick={() => setEditMode(false)}>
          Tắt
        </button>
      </div>

      <section className="edit-mode-block">
        <h4>Thứ tự section (kéo thả)</h4>
        <ul className="edit-section-list">
          {orderedSections.map((section, index) => (
            <li
              key={section.id}
              draggable
              onDragStart={() => setDraggingIndex(index)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => {
                if (draggingIndex !== null) {
                  reorderSections(draggingIndex, index);
                }
                setDraggingIndex(null);
              }}
            >
              <span className="drag-handle">::</span>
              <span>{SECTION_LABELS[section.id] || section.id}</span>
              <label>
                <input
                  type="checkbox"
                  checked={section.visible !== false}
                  onChange={(event) => setSectionVisibility(section.id, event.target.checked)}
                />
                Hiện
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="edit-mode-block">
        <h4>Theme colors</h4>
        <div className="theme-color-grid">
          <label>
            Primary
            <input
              type="color"
              value={draftSettings.theme?.primaryColor || "#0e7490"}
              onChange={(event) => updateTheme({ primaryColor: event.target.value })}
            />
          </label>
          <label>
            Accent
            <input
              type="color"
              value={draftSettings.theme?.accentColor || "#d97706"}
              onChange={(event) => updateTheme({ accentColor: event.target.value })}
            />
          </label>
          <label>
            Danger
            <input
              type="color"
              value={draftSettings.theme?.dangerColor || "#be123c"}
              onChange={(event) => updateTheme({ dangerColor: event.target.value })}
            />
          </label>
          <label>
            Success
            <input
              type="color"
              value={draftSettings.theme?.successColor || "#047857"}
              onChange={(event) => updateTheme({ successColor: event.target.value })}
            />
          </label>
        </div>
      </section>

      <section className="edit-mode-block">
        <h4>Header & Footer</h4>

        <label>
          Header badge text
          <input
            value={draftSettings.layout?.header?.badgeText || "Launcher"}
            onChange={(event) => updateLayout("header", { badgeText: event.target.value })}
          />
        </label>

        <label>
          Header tiêu đề
          <input
            value={draftSettings.layout?.header?.brandTitle || "Cửa hàng trực tuyến"}
            onChange={(event) => updateLayout("header", { brandTitle: event.target.value })}
          />
        </label>

        <label>
          Footer tên thương hiệu
          <input
            value={draftSettings.layout?.footer?.brandName || "Launcher Shop"}
            onChange={(event) => updateLayout("footer", { brandName: event.target.value })}
          />
        </label>

        <label>
          Footer mô tả
          <textarea
            rows="3"
            value={draftSettings.layout?.footer?.description || ""}
            onChange={(event) => updateLayout("footer", { description: event.target.value })}
          />
        </label>

        <label>
          Footer hotline
          <input
            value={draftSettings.layout?.footer?.hotline || "1900 8088"}
            onChange={(event) => updateLayout("footer", { hotline: event.target.value })}
          />
        </label>

        <label>
          Footer copyright
          <input
            value={draftSettings.layout?.footer?.copyrightText || "Launcher."}
            onChange={(event) => updateLayout("footer", { copyrightText: event.target.value })}
          />
        </label>

        <div className="toolbar-live-preview" aria-live="polite">
          <p className="toolbar-live-preview-label">Realtime preview</p>

          <article className="toolbar-header-preview">
            <span className="toolbar-header-badge">{headerLayoutPreview.badgeText || DEFAULT_HEADER_LAYOUT.badgeText}</span>
            <strong>{headerLayoutPreview.brandTitle || DEFAULT_HEADER_LAYOUT.brandTitle}</strong>
          </article>

          <article className="toolbar-footer-preview">
            <strong>{footerLayoutPreview.brandName || DEFAULT_FOOTER_LAYOUT.brandName}</strong>
            <p>{footerLayoutPreview.description || DEFAULT_FOOTER_LAYOUT.description}</p>
            <span>Hotline: {footerLayoutPreview.hotline || DEFAULT_FOOTER_LAYOUT.hotline}</span>
            <small>
              © {new Date().getFullYear()} {footerLayoutPreview.copyrightText || DEFAULT_FOOTER_LAYOUT.copyrightText}
            </small>
          </article>
        </div>
      </section>

      {heroSection && activeSlide ? (
        <section className="edit-mode-block">
          <h4>Hero editor</h4>

          <label>
            Slide
            <select value={activeSlideIndex} onChange={(event) => setActiveSlideIndex(Number(event.target.value || 0))}>
              {heroSlides.map((slide, index) => (
                <option key={slide.id || index} value={index}>
                  Slide {index + 1}
                </option>
              ))}
            </select>
          </label>

          <label>
            Eyebrow
            <input value={activeSlide.eyebrow || ""} onChange={(event) => updateHeroSlide("eyebrow", event.target.value)} />
          </label>

          <label>
            Tiêu đề
            <input value={activeSlide.title || ""} onChange={(event) => updateHeroSlide("title", event.target.value)} />
          </label>

          <label>
            Mô tả
            <textarea
              rows="3"
              value={activeSlide.description || ""}
              onChange={(event) => updateHeroSlide("description", event.target.value)}
            />
          </label>

          <label>
            CTA text
            <input value={activeSlide.ctaText || ""} onChange={(event) => updateHeroSlide("ctaText", event.target.value)} />
          </label>

          <label>
            Upload ảnh slide
            <input type="file" accept="image/*" onChange={uploadHeroImage} disabled={uploading} />
          </label>
        </section>
      ) : null}

      {bannerSection ? (
        <section className="edit-mode-block">
          <h4>Banner editor</h4>

          <div className="inline-form banner-slide-toolbar">
            <button type="button" className="ghost-btn" onClick={addBannerSlide}>
              Thêm banner
            </button>
            <button
              type="button"
              className="ghost-btn danger"
              onClick={removeCurrentBannerSlide}
              disabled={bannerSlides.length <= 1}
            >
              Xóa banner hiện tại
            </button>
          </div>

          {activeBannerSlide ? (
            <>
              <label>
                Banner
                <select
                  value={activeBannerSlideIndex}
                  onChange={(event) => setActiveBannerSlideIndex(Number(event.target.value || 0))}
                >
                  {bannerSlides.map((slide, index) => (
                    <option key={slide.id || index} value={index}>
                      Banner {index + 1}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Tiêu đề banner
                <input
                  value={activeBannerSlide.title || ""}
                  onChange={(event) => patchActiveBannerSlide({ title: event.target.value })}
                />
              </label>

              <label>
                Mô tả banner
                <textarea
                  rows="3"
                  value={activeBannerSlide.description || ""}
                  onChange={(event) => patchActiveBannerSlide({ description: event.target.value })}
                />
              </label>

              <label>
                CTA text
                <input
                  value={activeBannerSlide.ctaText || ""}
                  onChange={(event) => patchActiveBannerSlide({ ctaText: event.target.value })}
                />
              </label>

              <label>
                CTA link
                <input
                  placeholder="/ hoặc https://..."
                  value={activeBannerSlide.ctaLink || ""}
                  onChange={(event) => patchActiveBannerSlide({ ctaLink: event.target.value })}
                />
              </label>

              <label>
                Nguồn ảnh banner
                <select value={bannerImageSource} onChange={(event) => setBannerSourceMode(event.target.value)}>
                  <option value="url">Dùng URL</option>
                  <option value="resource">Upload local (resource)</option>
                </select>
              </label>

              {bannerImageSource === "url" ? (
                <label>
                  URL ảnh banner
                  <input
                    placeholder="https://..."
                    value={activeBannerSlide.imageUrl || ""}
                    onChange={(event) =>
                      patchActiveBannerSlide({
                        imageUrl: event.target.value,
                        imageSource: "url"
                      })
                    }
                  />
                </label>
              ) : null}

              <label>
                Banner color
                <input
                  type="color"
                  value={activeBannerSlide.backgroundColor || "#0e7490"}
                  onChange={(event) => patchActiveBannerSlide({ backgroundColor: event.target.value })}
                />
              </label>

              {bannerImageSource === "resource" ? (
                <label>
                  Upload ảnh banner vào thư mục resource
                  <input type="file" accept="image/*" onChange={uploadBannerImage} disabled={uploading} />
                </label>
              ) : null}
            </>
          ) : (
            <button type="button" className="solid-btn" onClick={addBannerSlide}>
              Tạo banner đầu tiên
            </button>
          )}

          <label className="inline-check">
            <input
              type="checkbox"
              checked={bannerSection.config?.autoplay !== false}
              onChange={(event) =>
                updateSectionConfig("promotional-banner", { autoplay: event.target.checked })
              }
            />
            Tự động chạy qua lại
          </label>

          <label>
            Thời gian chuyển banner (ms)
            <input
              type="number"
              min="1500"
              step="100"
              value={Number(bannerSection.config?.interval || 4300)}
              onChange={(event) =>
                updateSectionConfig("promotional-banner", {
                  interval: Number(event.target.value || 4300)
                })
              }
            />
          </label>
        </section>
      ) : null}

      <div className="edit-mode-actions">
        <button type="button" className="solid-btn" onClick={onSaveChanges} disabled={saving || !hasUnsavedChanges}>
          {saving ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
        <button type="button" className="ghost-btn" onClick={discardChanges} disabled={!hasUnsavedChanges || saving}>
          Hoàn tác
        </button>
      </div>
    </aside>
  );
};

export default HomepageEditToolbar;
