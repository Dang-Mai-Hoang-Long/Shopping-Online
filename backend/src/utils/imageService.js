import sharp from "sharp";
import path from "path";
import fs from "fs/promises";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadsDir = path.join(__dirname, "../../uploads");
const thumbsDir = path.join(uploadsDir, "thumbs");

// Ensure directories exist
async function ensureDirectories() {
  try {
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.mkdir(thumbsDir, { recursive: true });
  } catch (error) {
    console.error("Error creating directories:", error);
  }
}

ensureDirectories();

/**
 * Process and optimize uploaded image
 * @param {string} filename - Name of the uploaded file
 * @param {Object} options - Processing options
 * @returns {Promise<Object>} - Processed image info
 */
export async function processImage(filename, options = {}) {
  const {
    width = 1200,
    height = null,
    quality = 85,
    format = "webp",
    createThumbnail = true,
    thumbnailWidth = 300
  } = options;

  const inputPath = path.join(uploadsDir, filename);
  const ext = path.extname(filename);
  const nameWithoutExt = path.basename(filename, ext);
  const outputFilename = `${nameWithoutExt}.${format}`;
  const outputPath = path.join(uploadsDir, outputFilename);

  try {
    // Process main image
    let sharpInstance = sharp(inputPath);

    // Get original metadata
    const metadata = await sharpInstance.metadata();

    // Resize if needed
    if (width || height) {
      sharpInstance = sharpInstance.resize(width, height, {
        fit: "inside",
        withoutEnlargement: true
      });
    }

    // Convert and optimize
    if (format === "webp") {
      sharpInstance = sharpInstance.webp({ quality });
    } else if (format === "jpeg" || format === "jpg") {
      sharpInstance = sharpInstance.jpeg({ quality });
    } else if (format === "png") {
      sharpInstance = sharpInstance.png({ quality });
    }

    await sharpInstance.toFile(outputPath);

    // Create thumbnail if requested
    let thumbnailFilename = null;
    if (createThumbnail) {
      thumbnailFilename = `thumb-${outputFilename}`;
      const thumbnailPath = path.join(thumbsDir, thumbnailFilename);

      await sharp(inputPath)
        .resize(thumbnailWidth, null, {
          fit: "inside",
          withoutEnlargement: true
        })
        .webp({ quality: 80 })
        .toFile(thumbnailPath);
    }

    // Delete original file if format changed
    if (format !== ext.substring(1)) {
      await fs.unlink(inputPath);
    }

    return {
      filename: outputFilename,
      thumbnailFilename,
      width: metadata.width,
      height: metadata.height,
      format: metadata.format,
      size: metadata.size
    };
  } catch (error) {
    console.error("Error processing image:", error);
    throw new Error(`Failed to process image: ${error.message}`);
  }
}

/**
 * Delete image file and its thumbnail
 * @param {string} filename - Name of the file to delete
 */
export async function deleteImage(filename) {
  try {
    const imagePath = path.join(uploadsDir, filename);
    const thumbnailPath = path.join(thumbsDir, `thumb-${filename}`);

    // Delete main image
    try {
      await fs.unlink(imagePath);
    } catch (err) {
      console.log("Main image not found:", filename);
    }

    // Delete thumbnail
    try {
      await fs.unlink(thumbnailPath);
    } catch (err) {
      console.log("Thumbnail not found:", filename);
    }

    return true;
  } catch (error) {
    console.error("Error deleting image:", error);
    return false;
  }
}

/**
 * Get image URL path
 * @param {string} filename - Name of the file
 * @param {boolean} isThumbnail - Whether to get thumbnail URL
 * @returns {string} - Image URL path
 */
export function getImageUrl(filename, isThumbnail = false) {
  if (!filename) return null;

  const baseUrl = String(process.env.BASE_URL || "").replace(/\/$/, "");
  const thumbName = String(filename).startsWith("thumb-") ? String(filename) : `thumb-${filename}`;
  
  if (isThumbnail) {
    return `${baseUrl}/uploads/thumbs/${thumbName}`;
  }
  
  return `${baseUrl}/uploads/${filename}`;
}

/**
 * Validate image file
 * @param {Object} file - Multer file object
 * @returns {boolean} - Whether file is valid
 */
export function validateImage(file) {
  if (!file) return false;

  const allowedMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
  const maxSize = 5 * 1024 * 1024; // 5MB

  if (!allowedMimeTypes.includes(file.mimetype)) {
    throw new Error("Invalid file type. Only JPEG, PNG, and WebP are allowed.");
  }

  if (file.size > maxSize) {
    throw new Error("File too large. Maximum size is 5MB.");
  }

  return true;
}

export default {
  processImage,
  deleteImage,
  getImageUrl,
  validateImage
};
