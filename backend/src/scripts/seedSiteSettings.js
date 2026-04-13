import dotenv from "dotenv";
import SiteSettings from "../models/SiteSettings.js";
import connectDB from "../config/db.js";
import { fileURLToPath } from "url";
import path from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
dotenv.config({ path: path.join(__dirname, "../../.env") });

const defaultHomepageConfig = {
  key: "homepage_config",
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
            eyebrow: "Khuyến mãi đặc biệt",
            title: "Giảm giá lên đến 50%",
            description: "Khám phá bộ sưu tập mới nhất với ưu đãi hấp dẫn",
            ctaText: "Mua ngay",
            ctaLink: "/products",
            backgroundColor: "#0e7490",
            imageUrl: "",
          },
          {
            id: "slide-2",
            eyebrow: "Sản phẩm mới",
            title: "Xu hướng thời trang 2026",
            description: "Cập nhật phong cách với những sản phẩm hot nhất",
            ctaText: "Khám phá",
            ctaLink: "/products?sort=newest",
            backgroundColor: "#d97706",
            imageUrl: "",
          },
          {
            id: "slide-3",
            eyebrow: "Miễn phí vận chuyển",
            title: "Đơn hàng từ 500.000đ",
            description: "Giao hàng nhanh chóng trên toàn quốc",
            ctaText: "Xem thêm",
            ctaLink: "/products",
            backgroundColor: "#047857",
            imageUrl: "",
          },
        ],
        autoplay: true,
        interval: 4600,
      },
    },
    {
      id: "featured-categories",
      type: "category-showcase",
      order: 2,
      visible: true,
      config: {
        title: "Danh mục nổi bật",
        subtitle: "Khám phá các danh mục sản phẩm phổ biến",
        limit: 6,
      },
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
        defaultSort: "popular",
      },
    },
    {
      id: "promotional-banner",
      type: "banner",
      order: 4,
      visible: false,
      config: {
        imageUrl: "",
        title: "Banner quảng cáo",
        description: "Thêm banner quảng cáo của bạn tại đây",
        ctaText: "Tìm hiểu thêm",
        ctaLink: "/products",
        backgroundColor: "#0e7490",
      },
    },
  ],
  theme: {
    primaryColor: "#0e7490",
    accentColor: "#d97706",
    dangerColor: "#be123c",
    successColor: "#047857",
    buttonRadius: "0.5rem",
    fontHeading: "Bricolage Grotesque",
    fontBody: "Manrope",
  },
  updatedBy: null,
};

async function seedSiteSettings({ skipConnect = false } = {}) {
  if (!skipConnect) {
    await connectDB();
  }

  // Check if homepage config already exists
  const existingConfig = await SiteSettings.findOne({ key: "homepage_config" });

  if (existingConfig) {
    console.log("⚠️  Homepage configuration already exists");
    console.log(
      "   Skipping seed. Delete existing config first if you want to reset.",
    );
    return { created: false };
  }

  // Create default configuration
  const siteSettings = new SiteSettings(defaultHomepageConfig);
  await siteSettings.save();

  console.log("✅ Default site settings created successfully");
  console.log("\nDefault configuration:");
  console.log(
    `  - ${defaultHomepageConfig.sections.length} sections configured`,
  );
  console.log(
    `  - Hero carousel with ${defaultHomepageConfig.sections[0].config.slides.length} slides`,
  );
  console.log(
    `  - Theme colors: ${defaultHomepageConfig.theme.primaryColor}, ${defaultHomepageConfig.theme.accentColor}`,
  );

  return { created: true };
}

const runSeedSiteSettingsCli = async () => {
  try {
    await seedSiteSettings();
    process.exit(0);
  } catch (error) {
    console.error("❌ Error seeding site settings:", error);
    process.exit(1);
  }
};

// Run if executed directly
const isDirectRun =
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isDirectRun) {
  runSeedSiteSettingsCli();
}

export default seedSiteSettings;
