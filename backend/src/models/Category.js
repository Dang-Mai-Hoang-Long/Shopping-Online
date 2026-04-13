import mongoose from "mongoose";
import slugify from "slugify";

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    nameKey: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    description: {
      type: String,
      default: ""
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

categorySchema.pre("validate", function setKeys(next) {
  if (this.name) {
    const normalized = this.name.trim();
    this.name = normalized;
    this.nameKey = normalized.toLowerCase();
    this.slug = slugify(normalized, { lower: true, strict: true, trim: true });
  }

  next();
});

const Category = mongoose.model("Category", categorySchema);

export default Category;
