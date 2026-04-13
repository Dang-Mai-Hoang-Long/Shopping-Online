export const HOMEPAGE_SETTINGS_KEY = "homepage_config";

const DEFAULT_LAYOUT_SETTINGS = {
  header: {
    badgeText: "Launcher",
    brandTitle: "Cửa hàng trực tuyến"
  },
  footer: {
    brandName: "Launcher Shop",
    description: "Nền tảng bán hàng React + MongoDB tối ưu cho tốc độ xử lý đơn.",
    hotline: "1900 8088",
    copyrightText: "Launcher."
  }
};

const createDefaultBannerSlide = (id, overrides = {}) => ({
  id,
  imageUrl: "",
  imageSource: "url",
  title: "Banner quảng cáo",
  description: "Thêm banner quảng cáo của bạn tại đây",
  ctaText: "Tìm hiểu thêm",
  ctaLink: "/",
  backgroundColor: "#0e7490",
  ...overrides
});

export const DEFAULT_HOMEPAGE_SETTINGS = {
  key: HOMEPAGE_SETTINGS_KEY,
  layout: DEFAULT_LAYOUT_SETTINGS,
  sections: [
    {
      id: "hero-section",
      type: "hero",
      order: 1,
      visible: true,
      config: {
        slides: [
          {
            id: "slide-1",
            eyebrow: "Giao nhanh trong ngày",
            title: "Mua sắm hiện đại với kho hàng cập nhật theo thời gian thực",
            description:
              "Thêm sản phẩm chỉ với một chạm, tồn kho cập nhật ngay, đơn hàng xử lý nhanh và minh bạch.",
            ctaText: "Khám phá sản phẩm hot",
            ctaLink: "/",
            backgroundColor: "#0e7490",
            imageUrl: ""
          },
          {
            id: "slide-2",
            eyebrow: "Ưu đãi theo danh mục",
            title: "Lọc thông minh, tìm chính xác món bạn cần trong vài giây",
            description:
              "Tìm kiếm realtime theo tên, giá, danh mục, độ phổ biến mà không cần bấm nút áp dụng.",
            ctaText: "Mở bộ lọc",
            ctaLink: "/",
            backgroundColor: "#d97706",
            imageUrl: ""
          },
          {
            id: "slide-3",
            eyebrow: "Trải nghiệm mượt",
            title: "Hiệu ứng động tinh gọn, thao tác rõ ràng, mua hàng tự nhiên",
            description:
              "Mọi thao tác thêm giỏ, chỉnh sửa, thanh toán đều có phản hồi trực quan ngay lập tức.",
            ctaText: "Bắt đầu mua sắm",
            ctaLink: "/",
            backgroundColor: "#047857",
            imageUrl: ""
          }
        ],
        autoplay: true,
        interval: 4600
      }
    },
    {
      id: "featured-categories",
      type: "category-showcase",
      order: 2,
      visible: true,
      config: {
        title: "Danh mục nổi bật",
        subtitle: "Khám phá các danh mục sản phẩm phổ biến",
        limit: 8
      }
    },
    {
      id: "product-grid",
      type: "product-grid",
      order: 3,
      visible: true,
      config: {
        title: "Sản phẩm nổi bật",
        showFilters: true,
        itemsPerPage: 12,
        defaultSort: "newest"
      }
    },
    {
      id: "promotional-banner",
      type: "banner",
      order: 4,
      visible: false,
      config: {
        slides: [
          createDefaultBannerSlide("promo-slide-1", {
            title: "Flash sale cuối tuần",
            description: "Giảm sâu đến 40% cho các ngành hàng bán chạy.",
            ctaText: "Mua ngay",
            ctaLink: "/",
            backgroundColor: "#1d4ed8"
          }),
          createDefaultBannerSlide("promo-slide-2", {
            title: "Miễn phí vận chuyển",
            description: "Áp dụng cho đơn hàng từ 500.000 VND trên toàn quốc.",
            ctaText: "Khám phá ưu đãi",
            ctaLink: "/",
            backgroundColor: "#eb6a2f"
          })
        ],
        autoplay: true,
        interval: 4300
      }
    }
  ],
  theme: {
    primaryColor: "#0e7490",
    accentColor: "#d97706",
    dangerColor: "#be123c",
    successColor: "#047857",
    buttonRadius: "12px",
    fontHeading: "Bricolage Grotesque",
    fontBody: "Manrope"
  }
};

const SECTION_DEFAULTS_BY_TYPE = {
  hero: DEFAULT_HOMEPAGE_SETTINGS.sections.find((item) => item.type === "hero")?.config || {},
  banner: DEFAULT_HOMEPAGE_SETTINGS.sections.find((item) => item.type === "banner")?.config || {},
  "product-grid": DEFAULT_HOMEPAGE_SETTINGS.sections.find((item) => item.type === "product-grid")?.config || {},
  "category-showcase":
    DEFAULT_HOMEPAGE_SETTINGS.sections.find((item) => item.type === "category-showcase")?.config || {}
};

const toPlain = (value) => {
  if (value === undefined || value === null) {
    return value;
  }

  return JSON.parse(JSON.stringify(value));
};

const normalizeAssetUrl = (url) => {
  const raw = String(url || "").trim();

  if (!raw) {
    return "";
  }

  if (!/^https?:\/\//i.test(raw)) {
    return raw;
  }

  try {
    const parsed = new URL(raw);

    if (parsed.pathname.startsWith("/resource/")) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    return raw;
  }

  return raw;
};

const normalizeLayout = (layout) => ({
  header: {
    ...DEFAULT_LAYOUT_SETTINGS.header,
    ...(layout?.header || {})
  },
  footer: {
    ...DEFAULT_LAYOUT_SETTINGS.footer,
    ...(layout?.footer || {})
  }
});

const DEFAULT_BANNER_CONFIG = SECTION_DEFAULTS_BY_TYPE.banner || {};
const DEFAULT_BANNER_SLIDE =
  DEFAULT_BANNER_CONFIG.slides?.[0] || createDefaultBannerSlide("promo-slide-1");

const normalizeBannerSlide = (slide, index) => {
  const fallbackSlide = DEFAULT_BANNER_CONFIG.slides?.[index] || DEFAULT_BANNER_SLIDE;

  const mergedSlide = {
    ...toPlain(DEFAULT_BANNER_SLIDE),
    ...toPlain(fallbackSlide),
    ...toPlain(slide || {})
  };

  return {
    ...mergedSlide,
    id: String(slide?.id || fallbackSlide?.id || `promo-slide-${index + 1}`),
    imageSource: slide?.imageSource === "resource" ? "resource" : "url",
    imageUrl: normalizeAssetUrl(mergedSlide.imageUrl)
  };
};

const normalizeBannerConfig = (config = {}) => {
  const currentConfig = toPlain(config || {}) || {};
  const parsedInterval = Number(currentConfig.interval);
  const providedSlides = Array.isArray(currentConfig.slides) ? currentConfig.slides : [];
  const hasLegacyFields =
    Boolean(currentConfig.title) ||
    Boolean(currentConfig.description) ||
    Boolean(currentConfig.imageUrl) ||
    Boolean(currentConfig.ctaText) ||
    Boolean(currentConfig.ctaLink) ||
    Boolean(currentConfig.backgroundColor);

  const legacySlide = hasLegacyFields
    ? [
        createDefaultBannerSlide("promo-slide-1", {
          title: currentConfig.title,
          description: currentConfig.description,
          imageUrl: currentConfig.imageUrl,
          ctaText: currentConfig.ctaText,
          ctaLink: currentConfig.ctaLink,
          backgroundColor: currentConfig.backgroundColor,
          imageSource: currentConfig.imageSource === "resource" ? "resource" : "url"
        })
      ]
    : [];

  const rawSlides =
    providedSlides.length > 0
      ? providedSlides
      : legacySlide.length > 0
        ? legacySlide
        : DEFAULT_BANNER_CONFIG.slides || [];

  return {
    ...toPlain(DEFAULT_BANNER_CONFIG),
    ...currentConfig,
    slides: rawSlides.map((slide, index) => normalizeBannerSlide(slide, index)),
    autoplay: currentConfig.autoplay !== false,
    interval:
      Number.isFinite(parsedInterval) && parsedInterval > 0
        ? parsedInterval
        : Number(DEFAULT_BANNER_CONFIG.interval || 4300)
  };
};

const normalizeSection = (section, fallback, index) => {
  const safeType = String(section?.type || fallback.type || "custom");
  const fallbackConfig = SECTION_DEFAULTS_BY_TYPE[safeType] || {};
  let nextConfig = {
    ...toPlain(fallbackConfig),
    ...toPlain(section?.config || {})
  };

  if (safeType === "banner") {
    nextConfig = normalizeBannerConfig(nextConfig);
  }

  return {
    id: String(section?.id || fallback.id || `${safeType}-${index + 1}`),
    type: safeType,
    order: Number(section?.order || index + 1),
    visible: section?.visible !== false,
    config: nextConfig
  };
};

export const cloneHomepageSettings = () => toPlain(DEFAULT_HOMEPAGE_SETTINGS);

export const normalizeHomepageSettings = (raw) => {
  const base = cloneHomepageSettings();

  if (!raw || typeof raw !== "object") {
    return base;
  }

  const incomingSections = Array.isArray(raw.sections) ? raw.sections : [];
  const normalizedIncoming = incomingSections.map((item, index) =>
    normalizeSection(item, { id: item?.id || "", type: item?.type || "custom", config: {} }, index)
  );

  const byId = new Map(normalizedIncoming.map((item) => [item.id, item]));

  for (const section of base.sections) {
    if (!byId.has(section.id)) {
      byId.set(section.id, normalizeSection(section, section, section.order - 1));
    }
  }

  const normalizedSections = [...byId.values()]
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0))
    .map((item, index) => ({
      ...item,
      order: index + 1
    }));

  return {
    key: String(raw.key || base.key),
    layout: normalizeLayout(raw.layout),
    sections: normalizedSections,
    theme: {
      ...base.theme,
      ...(raw.theme || {})
    }
  };
};
