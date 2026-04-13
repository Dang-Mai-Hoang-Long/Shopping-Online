import mongoose from "mongoose";

const wishlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },
    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          required: true
        },
        addedAt: {
          type: Date,
          default: Date.now
        }
      }
    ]
  },
  {
    timestamps: true
  }
);

// Index for checking if product is in wishlist
wishlistSchema.index({ "items.product": 1 });

// Method to add product to wishlist
wishlistSchema.methods.addProduct = function(productId) {
  const exists = this.items.some(
    item => item.product.toString() === productId.toString()
  );
  
  if (!exists) {
    this.items.push({ product: productId });
  }
  
  return this.save();
};

// Method to remove product from wishlist
wishlistSchema.methods.removeProduct = function(productId) {
  this.items = this.items.filter(
    item => item.product.toString() !== productId.toString()
  );
  
  return this.save();
};

// Method to check if product is in wishlist
wishlistSchema.methods.hasProduct = function(productId) {
  return this.items.some(
    item => item.product.toString() === productId.toString()
  );
};

const Wishlist = mongoose.model("Wishlist", wishlistSchema);

export default Wishlist;
