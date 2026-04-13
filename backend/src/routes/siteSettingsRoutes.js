import express from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import asyncHandler from "../utils/asyncHandler.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import SiteSettings from "../models/SiteSettings.js";
import { uploadSingle, handleUploadError } from "../middleware/uploadMiddleware.js";
import { processImage, getImageUrl } from "../utils/imageService.js";

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const resourceDir = path.join(__dirname, "../../../resource");

if (!fs.existsSync(resourceDir)) {
  fs.mkdirSync(resourceDir, { recursive: true });
}

const resourceStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, resourceDir);
  },
  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname || "").toLowerCase() || ".png";
    const baseName = path
      .basename(file.originalname || "banner", extension)
      .replace(/[^a-z0-9-_]/gi, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60);

    const safeName = baseName || "banner";
    const suffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${safeName}-${suffix}${extension}`);
  }
});

const uploadResourceImage = multer({
  storage: resourceStorage,
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];

    if (!allowedMimeTypes.includes(file.mimetype)) {
      cb(new Error("Invalid file type. Only JPEG, PNG, and WebP images are allowed."), false);
      return;
    }

    cb(null, true);
  },
  limits: {
    fileSize: 5 * 1024 * 1024
  }
}).single("image");

/**
 * @route   GET /api/site-settings/:key
 * @desc    Get site settings by key
 * @access  Public
 */
router.get(
  "/:key",
  asyncHandler(async (req, res) => {
    const { key } = req.params;
    console.log('[SiteSettings] GET request for key:', key);

    let settings = await SiteSettings.findOne({ key });
    console.log('[SiteSettings] Found:', !!settings);
    
    if (settings) {
      console.log('[SiteSettings] Sections count:', settings.sections?.length);
    }

    // If settings don't exist, return default
    if (!settings) {
      return res.json({
        success: true,
        data: null,
        message: "No settings found. Using defaults."
      });
    }

    res.json({
      success: true,
      data: settings
    });
  })
);

/**
 * @route   PUT /api/site-settings/:key
 * @desc    Update site settings by key
 * @access  Private/Admin
 */
router.put(
  "/:key",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const { key } = req.params;
    const { sections, theme, layout } = req.body;

    let settings = await SiteSettings.findOne({ key });

    if (!settings) {
      // Create new settings
      settings = new SiteSettings({
        key,
        sections: sections || [],
        theme: theme || {},
        layout: layout || {},
        updatedBy: req.user._id
      });
    } else {
      // Update existing settings
      if (sections !== undefined) settings.sections = sections;
      if (theme !== undefined) settings.theme = { ...settings.theme, ...theme };
      if (layout !== undefined) {
        settings.layout = {
          ...settings.layout,
          ...layout,
          header: {
            ...settings.layout?.header,
            ...layout?.header
          },
          footer: {
            ...settings.layout?.footer,
            ...layout?.footer
          }
        };
      }
      settings.updatedBy = req.user._id;
    }

    await settings.save();

    res.json({
      success: true,
      data: settings,
      message: "Settings updated successfully"
    });
  })
);

/**
 * @route   POST /api/site-settings/upload
 * @desc    Upload image for site settings (banners, hero images)
 * @access  Private/Admin
 */
router.post(
  "/upload",
  protect,
  adminOnly,
  uploadSingle,
  handleUploadError,
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded"
      });
    }

    try {
      // Process the uploaded image
      const processedImage = await processImage(req.file.filename, {
        width: 1920,
        quality: 85,
        format: "webp",
        createThumbnail: true,
        thumbnailWidth: 400
      });

      const imageUrl = getImageUrl(processedImage.filename);
      const thumbnailUrl = getImageUrl(processedImage.thumbnailFilename, true);

      res.json({
        success: true,
        data: {
          url: imageUrl,
          thumbnailUrl,
          filename: processedImage.filename,
          width: processedImage.width,
          height: processedImage.height
        },
        message: "Image uploaded successfully"
      });
    } catch (error) {
      console.error("Error processing image:", error);
      res.status(500).json({
        success: false,
        message: "Failed to process image"
      });
    }
  })
);

/**
 * @route   POST /api/site-settings/upload-resource
 * @desc    Upload local image into resource folder and return static URL
 * @access  Private/Admin
 */
router.post(
  "/upload-resource",
  protect,
  adminOnly,
  uploadResourceImage,
  handleUploadError,
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded"
      });
    }

    const imageUrl = `/resource/${req.file.filename}`;

    res.json({
      success: true,
      data: {
        url: imageUrl,
        filename: req.file.filename,
        storage: "resource"
      },
      message: "Resource image uploaded successfully"
    });
  })
);

/**
 * @route   DELETE /api/site-settings/:key
 * @desc    Reset site settings to default
 * @access  Private/Admin
 */
router.delete(
  "/:key",
  protect,
  adminOnly,
  asyncHandler(async (req, res) => {
    const { key } = req.params;

    await SiteSettings.deleteOne({ key });

    res.json({
      success: true,
      message: "Settings reset to default"
    });
  })
);

export default router;
