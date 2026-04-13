import mongoose from "mongoose";

const siteSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    sections: [
      {
        id: {
          type: String,
          required: true
        },
        type: {
          type: String,
          required: true,
          enum: ["hero", "banner", "product-grid", "category-showcase", "custom"]
        },
        order: {
          type: Number,
          required: true,
          default: 0
        },
        visible: {
          type: Boolean,
          default: true
        },
        config: {
          type: mongoose.Schema.Types.Mixed,
          default: {}
        }
      }
    ],
    theme: {
      primaryColor: {
        type: String,
        default: "#0e7490"
      },
      accentColor: {
        type: String,
        default: "#d97706"
      },
      dangerColor: {
        type: String,
        default: "#be123c"
      },
      successColor: {
        type: String,
        default: "#047857"
      },
      buttonRadius: {
        type: String,
        default: "0.5rem"
      },
      fontHeading: {
        type: String,
        default: "Bricolage Grotesque"
      },
      fontBody: {
        type: String,
        default: "Manrope"
      }
    },
    layout: {
      header: {
        badgeText: {
          type: String,
          default: "Launcher",
          trim: true
        },
        brandTitle: {
          type: String,
          default: "Cửa hàng trực tuyến",
          trim: true
        }
      },
      footer: {
        brandName: {
          type: String,
          default: "Launcher Shop",
          trim: true
        },
        description: {
          type: String,
          default: "Nền tảng bán hàng React + MongoDB tối ưu cho tốc độ xử lý đơn.",
          trim: true
        },
        hotline: {
          type: String,
          default: "1900 8088",
          trim: true
        },
        copyrightText: {
          type: String,
          default: "Launcher.",
          trim: true
        }
      }
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    }
  },
  {
    timestamps: true
  }
);

const SiteSettings = mongoose.model("SiteSettings", siteSettingsSchema);

export default SiteSettings;
