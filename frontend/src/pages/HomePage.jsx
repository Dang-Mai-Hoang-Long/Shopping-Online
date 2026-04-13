import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client.js";
import HomepageEditToolbar from "../components/HomepageEditToolbar.jsx";
import ProductCard from "../components/ProductCard.jsx";
import QuickViewModal from "../components/QuickViewModal.jsx";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCart } from "../contexts/CartContext.jsx";
import { useSiteSettings } from "../contexts/SiteSettingsContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import useMediaQuery from "../hooks/useMediaQuery.js";
import { DEFAULT_HOMEPAGE_SETTINGS } from "../utils/homepageDefaults.js";
import { trackFunnelStep } from "../utils/analytics.js";

const FALLBACK_HERO_SLIDES =
  DEFAULT_HOMEPAGE_SETTINGS.sections.find((section) => section.id === "hero-section")?.config?.slides || [];

const FALLBACK_BANNER_SLIDES =
  DEFAULT_HOMEPAGE_SETTINGS.sections.find((section) => section.id === "promotional-banner")?.config?.slides || [];

const DEFAULT_FILTERS = {
  search: "",
  category: "all",
  minPrice: "",
  maxPrice: "",
  sort: "newest"
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const HomePage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { success, error: notifyError, info } = useToast();
  const { previewSettings, loading: loadingSettings, error: settingsError } = useSiteSettings();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState("");

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [activeSlide, setActiveSlide] = useState(0);
  const [activeBannerSlide, setActiveBannerSlide] = useState(0);
  const [addedProductId, setAddedProductId] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [isAutoPlay, setIsAutoPlay] = useState(true);
  const [isBannerAutoPlay, setIsBannerAutoPlay] = useState(true);
  const [bannerDirection, setBannerDirection] = useState(1);
  const [isHeroInteracting, setIsHeroInteracting] = useState(false);
  const [isBannerInteracting, setIsBannerInteracting] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);

  const isMobile = useMediaQuery("(max-width: 760px)");
  const prefersReducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  const orderedSections = useMemo(
    () =>
      [...(previewSettings?.sections || [])]
        .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
        .filter((section) => section.visible !== false),
    [previewSettings]
  );

  const heroSection = useMemo(
    () => (previewSettings?.sections || []).find((section) => section.id === "hero-section") || null,
    [previewSettings]
  );

  const productGridSection = useMemo(
    () => (previewSettings?.sections || []).find((section) => section.id === "product-grid") || null,
    [previewSettings]
  );

  const categorySection = useMemo(
    () => (previewSettings?.sections || []).find((section) => section.id === "featured-categories") || null,
    [previewSettings]
  );

  const bannerSection = useMemo(
    () => (previewSettings?.sections || []).find((section) => section.id === "promotional-banner") || null,
    [previewSettings]
  );

  const heroSlides = useMemo(() => {
    const fromSettings = Array.isArray(heroSection?.config?.slides) ? heroSection.config.slides : [];
    return fromSettings.length ? fromSettings : FALLBACK_HERO_SLIDES;
  }, [heroSection]);

  const heroConfig = heroSection?.config || {};
  const productGridConfig = productGridSection?.config || {};
  const categoryConfig = categorySection?.config || {};
  const bannerConfig = bannerSection?.config || {};

  const bannerSlides = useMemo(() => {
    const fromSettings = Array.isArray(bannerConfig?.slides) ? bannerConfig.slides : [];
    if (fromSettings.length) {
      return fromSettings;
    }

    if (bannerConfig?.title || bannerConfig?.description || bannerConfig?.imageUrl) {
      return [
        {
          id: "legacy-banner-slide",
          title: bannerConfig.title || "Banner quảng cáo",
          description: bannerConfig.description || "Thêm banner quảng cáo tại đây",
          ctaText: bannerConfig.ctaText || "Tìm hiểu thêm",
          ctaLink: bannerConfig.ctaLink || "/",
          imageUrl: bannerConfig.imageUrl || "",
          imageSource: bannerConfig.imageSource === "resource" ? "resource" : "url",
          backgroundColor: bannerConfig.backgroundColor || "#0e7490"
        }
      ];
    }

    return FALLBACK_BANNER_SLIDES;
  }, [bannerConfig]);

  const itemsPerPage = clamp(Number(productGridConfig.itemsPerPage || 12), 4, 60);
  const showFilters = productGridConfig.showFilters !== false;

  const debouncedSearch = useDebouncedValue(filters.search, 320);

  const queryFilters = useMemo(
    () => ({
      search: debouncedSearch,
      category: filters.category,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      sort: filters.sort
    }),
    [debouncedSearch, filters.category, filters.minPrice, filters.maxPrice, filters.sort]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.category !== "all") count += 1;
    if (String(filters.minPrice || "").trim()) count += 1;
    if (String(filters.maxPrice || "").trim()) count += 1;
    if (filters.sort !== "newest") count += 1;
    return count;
  }, [filters.category, filters.minPrice, filters.maxPrice, filters.sort]);

  useEffect(() => {
    trackFunnelStep("home_view");
  }, []);

  useEffect(() => {
    if (activeSlide <= heroSlides.length - 1) {
      return;
    }
    setActiveSlide(0);
  }, [heroSlides.length, activeSlide]);

  useEffect(() => {
    if (activeBannerSlide <= bannerSlides.length - 1) {
      return;
    }
    setActiveBannerSlide(0);
  }, [bannerSlides.length, activeBannerSlide]);

  useEffect(() => {
    if (prefersReducedMotion || heroConfig.autoplay === false) {
      setIsAutoPlay(false);
    }
  }, [prefersReducedMotion, heroConfig.autoplay]);

  useEffect(() => {
    if (prefersReducedMotion || bannerConfig.autoplay === false) {
      setIsBannerAutoPlay(false);
    }
  }, [prefersReducedMotion, bannerConfig.autoplay]);

  useEffect(() => {
    if (!isMobile) return undefined;

    document.body.style.overflow = filterOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [filterOpen, isMobile]);

  useEffect(() => {
    if (
      prefersReducedMotion ||
      !isAutoPlay ||
      isHeroInteracting ||
      heroSlides.length <= 1 ||
      heroConfig.autoplay === false
    ) {
      return undefined;
    }

    const interval = clamp(Number(heroConfig.interval || 4600), 2400, 15000);
    const rotate = setInterval(() => {
      setActiveSlide((current) => (current + 1) % heroSlides.length);
    }, interval);

    return () => clearInterval(rotate);
  }, [prefersReducedMotion, isAutoPlay, isHeroInteracting, heroSlides.length, heroConfig.autoplay, heroConfig.interval]);

  useEffect(() => {
    if (
      prefersReducedMotion ||
      !isBannerAutoPlay ||
      isBannerInteracting ||
      bannerSlides.length <= 1 ||
      bannerConfig.autoplay === false
    ) {
      return undefined;
    }

    const interval = clamp(Number(bannerConfig.interval || 4300), 2200, 15000);
    const rotate = setInterval(() => {
      setActiveBannerSlide((current) => {
        const lastIndex = bannerSlides.length - 1;

        if (lastIndex <= 0) {
          return 0;
        }

        if (bannerDirection > 0 && current >= lastIndex) {
          setBannerDirection(-1);
          return Math.max(0, lastIndex - 1);
        }

        if (bannerDirection < 0 && current <= 0) {
          setBannerDirection(1);
          return Math.min(lastIndex, 1);
        }

        return current + bannerDirection;
      });
    }, interval);

    return () => clearInterval(rotate);
  }, [
    prefersReducedMotion,
    isBannerAutoPlay,
    isBannerInteracting,
    bannerSlides.length,
    bannerConfig.autoplay,
    bannerConfig.interval,
    bannerDirection
  ]);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const { data } = await api.get("/products/categories");
        setCategories(data.categories || []);
      } catch {
        setCategories([]);
      }
    };

    loadCategories();
  }, []);

  useEffect(() => {
    if (!productGridConfig.defaultSort) {
      return;
    }

    setFilters((current) => ({
      ...current,
      sort: String(productGridConfig.defaultSort)
    }));
  }, [productGridConfig.defaultSort]);

  useEffect(() => {
    setPagination((current) => ({ ...current, page: 1 }));
  }, [queryFilters, itemsPerPage]);

  useEffect(() => {
    if (!productGridSection) {
      setProducts([]);
      setLoadingProducts(false);
      return;
    }

    const loadProducts = async () => {
      setLoadingProducts(true);
      setProductsError("");

      try {
        const { data } = await api.get("/products", {
          params: {
            ...queryFilters,
            page: pagination.page,
            limit: itemsPerPage
          }
        });

        setProducts(data.products || []);
        setPagination((current) => ({
          ...current,
          totalPages: data.pagination?.totalPages || 1,
          total: data.pagination?.total || 0
        }));
      } catch (err) {
        const message = err.response?.data?.message || "Không thể tải danh sách sản phẩm";
        setProductsError(message);
        notifyError(message, "Lỗi tải dữ liệu");
      } finally {
        setLoadingProducts(false);
      }
    };

    loadProducts();
  }, [productGridSection, queryFilters, pagination.page, itemsPerPage, notifyError]);

  const emitCartFlyAnimation = (productId, sourceElement, explicitImageUrl) => {
    if (prefersReducedMotion) {
      return;
    }

    const sourceProduct =
      products.find((item) => item._id === productId) ||
      (quickViewProduct?._id === productId ? quickViewProduct : null);

    const imageUrl = explicitImageUrl || sourceProduct?.imageUrl || "";
    if (!imageUrl) {
      return;
    }

    let sourceRect = null;

    if (sourceElement?.closest) {
      const cardImage = sourceElement.closest(".product-card")?.querySelector(".product-image");
      sourceRect = cardImage?.getBoundingClientRect?.() || null;
    }

    if (!sourceRect && sourceElement?.getBoundingClientRect) {
      sourceRect = sourceElement.getBoundingClientRect();
    }

    if (!sourceRect) {
      return;
    }

    window.dispatchEvent(
      new CustomEvent("launcher:cart-fly", {
        detail: {
          imageUrl,
          startRect: {
            left: sourceRect.left,
            top: sourceRect.top,
            width: sourceRect.width,
            height: sourceRect.height
          }
        }
      })
    );
  };

  const onAddToCart = async (productId, sourceElement = null, explicitImageUrl = "") => {
    try {
      await addToCart(productId, 1);
      trackFunnelStep("home_to_cart", { productId });
      setAddedProductId(productId);
      emitCartFlyAnimation(productId, sourceElement, explicitImageUrl);
      success("Sản phẩm đã được thêm vào giỏ hàng", "Thêm vào giỏ thành công", 2200);
      setTimeout(() => setAddedProductId(""), 900);
    } catch (err) {
      const message = String(err.response?.data?.message || err.message || "").toLowerCase();

      if (err.response?.status === 401 || message.includes("đăng nhập") || message.includes("dang nhap")) {
        info("Vui lòng đăng nhập để thêm sản phẩm vào giỏ", "Cần đăng nhập");
        navigate("/login");
        return;
      }

      notifyError(err.response?.data?.message || "Không thể thêm vào giỏ hàng");
    }
  };

  const clearAdvancedFilters = () => {
    setFilters((current) => ({
      ...current,
      category: DEFAULT_FILTERS.category,
      minPrice: DEFAULT_FILTERS.minPrice,
      maxPrice: DEFAULT_FILTERS.maxPrice,
      sort: productGridConfig.defaultSort || DEFAULT_FILTERS.sort
    }));
  };

  const stepBannerSlide = (directionStep) => {
    if (bannerSlides.length <= 1) {
      return;
    }

    setActiveBannerSlide((current) => {
      const lastIndex = bannerSlides.length - 1;
      return clamp(current + directionStep, 0, lastIndex);
    });

    setBannerDirection(directionStep >= 0 ? 1 : -1);
  };

  const onBannerCtaClick = (ctaLink) => {
    const target = String(ctaLink || "/").trim();
    if (!target) {
      return;
    }

    if (/^https?:\/\//i.test(target)) {
      window.location.href = target;
      return;
    }

    navigate(target);
  };

  const slide = heroSlides[activeSlide] || heroSlides[0] || null;

  const renderSection = (section) => {
    if (section.type === "hero" && slide) {
      const heroStyle = slide.imageUrl
        ? {
            backgroundImage: `linear-gradient(145deg, rgba(0, 0, 0, 0.42), rgba(0, 0, 0, 0.26)), url(${slide.imageUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center"
          }
        : undefined;

      return (
        <div
          key={section.id}
          className={`hero-banner hero-dynamic hero-tone-${activeSlide % 3}`}
          style={heroStyle}
          onMouseEnter={() => setIsHeroInteracting(true)}
          onMouseLeave={() => setIsHeroInteracting(false)}
          onFocusCapture={() => setIsHeroInteracting(true)}
          onBlurCapture={() => setIsHeroInteracting(false)}
        >
          <div className="hero-copy" key={slide.title}>
            <p className="eyebrow">{slide.eyebrow}</p>
            <h2>{slide.title}</h2>
            <p>{slide.description}</p>
            <button type="button" className="solid-btn hero-cta" onClick={() => setFilterOpen(true)}>
              {slide.ctaText || "Khám phá"}
            </button>
          </div>

          <div className="hero-controls">
            <button
              type="button"
              className="ghost-btn hero-toggle"
              onClick={() => setIsAutoPlay((current) => !current)}
              aria-pressed={isAutoPlay}
            >
              {isAutoPlay ? "Tạm dừng" : "Phát"}
            </button>

            <div className="hero-dots" aria-label="Điều hướng banner">
              {heroSlides.map((item, index) => (
                <button
                  key={`hero-dot-${index}`}
                  type="button"
                  className={`hero-dot ${activeSlide === index ? "active" : ""}`}
                  onClick={() => setActiveSlide(index)}
                  aria-label={`Chuyển đến banner ${index + 1}: ${item.eyebrow}`}
                />
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (section.type === "category-showcase") {
      const limit = clamp(Number(categoryConfig.limit || 8), 2, 20);

      return (
        <section key={section.id} className="page-card category-showcase">
          <div className="section-head">
            <h3>{categoryConfig.title || "Danh mục nổi bật"}</h3>
          </div>
          <p className="muted-text">{categoryConfig.subtitle || "Khám phá nhanh theo danh mục"}</p>

          <div className="category-chip-grid">
            {categories.slice(0, limit).map((category) => (
              <button
                key={category}
                type="button"
                className={`ghost-btn ${filters.category === category ? "active-chip" : ""}`}
                onClick={() => {
                  setFilters((current) => ({ ...current, category }));
                  const productGrid = document.getElementById("dynamic-product-grid");
                  productGrid?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                {category}
              </button>
            ))}
          </div>
        </section>
      );
    }

    if (section.type === "product-grid") {
      const filterFields = (
        <>
          <div className="filter-grid-compact">
            <label>
              Danh mục
              <select
                value={filters.category}
                onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}
              >
                <option value="all">Tất cả</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Sắp xếp
              <select
                value={filters.sort}
                onChange={(event) => setFilters((current) => ({ ...current, sort: event.target.value }))}
              >
                <option value="newest">Mới nhất</option>
                <option value="popular">Bán chạy</option>
                <option value="price-asc">Giá tăng dần</option>
                <option value="price-desc">Giá giảm dần</option>
              </select>
            </label>

            <label>
              Giá từ
              <input
                type="number"
                min="0"
                value={filters.minPrice}
                onChange={(event) => setFilters((current) => ({ ...current, minPrice: event.target.value }))}
              />
            </label>

            <label>
              Giá đến
              <input
                type="number"
                min="0"
                value={filters.maxPrice}
                onChange={(event) => setFilters((current) => ({ ...current, maxPrice: event.target.value }))}
              />
            </label>
          </div>
          <div className="filter-panel-actions">
            <button type="button" className="ghost-btn" onClick={clearAdvancedFilters}>
              Xóa tất cả
            </button>
            <button type="button" className="solid-btn" onClick={() => setFilterOpen(false)}>
              Xong
            </button>
          </div>
        </>
      );

      return (
        <section key={section.id} id="dynamic-product-grid" className="page-stack">
          <section className="search-strip page-card">
            <div className="search-input-wrap">
              <input
                type="text"
                placeholder="Tìm theo tên, mô tả, danh mục..."
                value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
                aria-label="Tìm sản phẩm"
              />
            </div>

            {showFilters ? (
              <div className="filter-toolbar">
                <button
                  type="button"
                  className="ghost-btn filter-trigger"
                  onClick={() => setFilterOpen((current) => !current)}
                  aria-expanded={filterOpen}
                  aria-controls="advanced-filter-panel"
                >
                  Bộ lọc nâng cao
                  {activeFilterCount ? <span className="filter-count">{activeFilterCount}</span> : null}
                </button>
                {activeFilterCount ? (
                  <button type="button" className="ghost-btn" onClick={clearAdvancedFilters}>
                    Xóa tất cả
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="filter-toolbar" />
            )}

            <p className="muted-text">
              {loadingProducts ? "Đang tải sản phẩm..." : `Tìm thấy ${pagination.total || 0} sản phẩm`}
            </p>
          </section>

          {!isMobile && showFilters && filterOpen ? (
            <section id="advanced-filter-panel" className="page-card filter-inline-panel">
              {filterFields}
            </section>
          ) : null}

          {isMobile && showFilters && filterOpen ? (
            <div className="mobile-filter-backdrop" onClick={() => setFilterOpen(false)} role="presentation">
              <section
                id="advanced-filter-panel"
                className="mobile-filter-sheet"
                role="dialog"
                aria-modal="true"
                aria-labelledby="mobile-filter-title"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="mobile-filter-head">
                  <h3 id="mobile-filter-title">Bộ lọc nâng cao</h3>
                  <button type="button" className="ghost-btn" onClick={() => setFilterOpen(false)}>
                    Đóng
                  </button>
                </div>
                {filterFields}
              </section>
            </div>
          ) : null}

          {productsError ? <div className="alert-box">{productsError}</div> : null}

          {loadingProducts ? (
            <section className="page-card center">
              <p>Đang tải sản phẩm...</p>
            </section>
          ) : (
            <>
              <section className="product-grid">
                {products.map((product) => (
                  <ProductCard
                    key={product._id}
                    product={product}
                    onQuickView={setQuickViewProduct}
                    onAddToCart={onAddToCart}
                    isAdded={addedProductId === product._id}
                  />
                ))}
              </section>

              {!products.length ? (
                <section className="page-card center">
                  <p>Không có sản phẩm phù hợp bộ lọc hiện tại.</p>
                </section>
              ) : null}

              <div className="pager">
                <button
                  type="button"
                  className="ghost-btn"
                  disabled={pagination.page <= 1}
                  onClick={() => setPagination((current) => ({ ...current, page: current.page - 1 }))}
                >
                  Trước
                </button>
                <span>
                  Trang {pagination.page} / {pagination.totalPages}
                </span>
                <button
                  type="button"
                  className="ghost-btn"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPagination((current) => ({ ...current, page: current.page + 1 }))}
                >
                  Sau
                </button>
              </div>
            </>
          )}
        </section>
      );
    }

    if (section.type === "banner") {
      const currentBanner = bannerSlides[activeBannerSlide] || bannerSlides[0] || null;

      if (!currentBanner) {
        return null;
      }

      const bannerStyle = currentBanner.imageUrl
        ? {
            backgroundImage: `linear-gradient(145deg, rgba(0, 0, 0, 0.46), rgba(0, 0, 0, 0.28)), url(${currentBanner.imageUrl})`,
            backgroundSize: "cover",
            backgroundPosition: "center"
          }
        : {
            background: `linear-gradient(120deg, ${currentBanner.backgroundColor || "#0e7490"}, var(--accent))`
          };

      return (
        <section
          key={section.id}
          className="page-card promo-banner promo-banner-dynamic"
          style={bannerStyle}
          onMouseEnter={() => setIsBannerInteracting(true)}
          onMouseLeave={() => setIsBannerInteracting(false)}
          onFocusCapture={() => setIsBannerInteracting(true)}
          onBlurCapture={() => setIsBannerInteracting(false)}
        >
          <div className="promo-banner-copy" key={currentBanner.id || currentBanner.title || activeBannerSlide}>
            <h3>{currentBanner.title || "Banner quảng cáo"}</h3>
            <p>{currentBanner.description || "Thêm banner quảng cáo tại đây"}</p>
            {currentBanner.ctaText ? (
              <button type="button" className="solid-btn promo-banner-cta" onClick={() => onBannerCtaClick(currentBanner.ctaLink)}>
                {currentBanner.ctaText}
              </button>
            ) : null}
          </div>

          {bannerSlides.length > 1 ? (
            <div className="promo-banner-controls">
              <div className="promo-banner-nav">
                <button type="button" className="ghost-btn" onClick={() => stepBannerSlide(-1)} aria-label="Banner trước">
                  ←
                </button>
                <button type="button" className="ghost-btn" onClick={() => stepBannerSlide(1)} aria-label="Banner sau">
                  →
                </button>
              </div>

              <button
                type="button"
                className="ghost-btn hero-toggle"
                onClick={() => setIsBannerAutoPlay((current) => !current)}
                aria-pressed={isBannerAutoPlay}
              >
                {isBannerAutoPlay ? "Tạm dừng" : "Phát"}
              </button>

              <div className="promo-banner-dots" aria-label="Điều hướng banner quảng cáo">
                {bannerSlides.map((item, index) => (
                  <button
                    key={`promo-dot-${item.id || index}`}
                    type="button"
                    className={`promo-banner-dot ${activeBannerSlide === index ? "active" : ""}`}
                    onClick={() => {
                      setActiveBannerSlide(index);
                      if (index <= 0) {
                        setBannerDirection(1);
                      } else if (index >= bannerSlides.length - 1) {
                        setBannerDirection(-1);
                      }
                    }}
                    aria-label={`Chuyển đến banner ${index + 1}: ${item.title || "Banner"}`}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </section>
      );
    }

    return null;
  };

  return (
    <section className="page-stack homepage-dynamic">
      {loadingSettings ? (
        <section className="page-card center">
          <p>Đang tải cấu hình homepage...</p>
        </section>
      ) : null}

      {settingsError ? <div className="alert-box">{settingsError}</div> : null}

      {orderedSections.map((section) => renderSection(section))}

      <HomepageEditToolbar />

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={onAddToCart}
      />

      {!orderedSections.length && !loadingSettings ? (
        <section className="page-card center">
          <p>Homepage chưa có section nào để hiển thị.</p>
          {user?.role === "admin" ? <p className="muted-text">Bật Edit Mode để cấu hình section.</p> : null}
        </section>
      ) : null}
    </section>
  );
};

export default HomePage;
