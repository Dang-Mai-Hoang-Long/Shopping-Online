import { Link, useNavigate } from "react-router-dom";
import { useToast } from "../contexts/ToastContext.jsx";
import { useWishlist } from "../contexts/WishlistContext.jsx";

const formatVnd = (value) => new Intl.NumberFormat("vi-VN").format(value || 0);

const getStars = (rating) => {
  const rounded = Math.max(0, Math.min(5, Math.round(Number(rating || 0))));
  return `${"★".repeat(rounded)}${"☆".repeat(5 - rounded)}`;
};

const isRecentProduct = (product) => {
  if (product?.isNew) {
    return true;
  }

  if (!product?.createdAt) {
    return false;
  }

  const createdAt = new Date(product.createdAt).getTime();
  const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
  return Number.isFinite(createdAt) && createdAt >= fourteenDaysAgo;
};

const ProductCard = ({ product, onAddToCart, onQuickView, isAdded = false }) => {
  const navigate = useNavigate();
  const { info, success, error: notifyError } = useToast();
  const { isInWishlist, toggleWishlist } = useWishlist();

  const discountPercent = Math.max(0, Number(product.discountPercent || 0));
  const basePrice = Number(product.price || 0);
  const finalPrice =
    discountPercent > 0 ? Number(product.finalPrice || basePrice * (1 - discountPercent / 100)) : basePrice;
  const showNewBadge = isRecentProduct(product);
  const showBestSellerBadge = Number(product.soldCount || 0) >= 300;

  const onWishlistClick = async (event) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      const nextIsSaved = await toggleWishlist(product._id);
      if (nextIsSaved) {
        success("Đã thêm sản phẩm vào wishlist", "Wishlist");
      } else {
        info("Đã xóa sản phẩm khỏi wishlist", "Wishlist");
      }
    } catch (err) {
      if (err.code === "AUTH_REQUIRED") {
        info("Vui lòng đăng nhập để dùng wishlist", "Cần đăng nhập");
        navigate("/login");
        return;
      }

      notifyError(err.response?.data?.message || "Không thể cập nhật wishlist");
    }
  };

  return (
    <article className={`product-card ${isAdded ? "product-added" : ""}`}>
      <Link to={`/products/${product._id}`} className="product-image-wrap">
        <img src={product.imageUrl} alt={product.name} className="product-image" loading="lazy" />

        <div className="product-card-badges">
          {showNewBadge ? <span className="product-badge">New</span> : null}
          {showBestSellerBadge ? <span className="product-badge hot">Best Seller</span> : null}
          {discountPercent > 0 ? <span className="product-badge sale">-{discountPercent}%</span> : null}
        </div>

        <button
          type="button"
          className={`wishlist-fab ${isInWishlist(product._id) ? "active" : ""}`}
          onClick={onWishlistClick}
          aria-label={isInWishlist(product._id) ? "Bỏ khỏi wishlist" : "Thêm vào wishlist"}
        >
          {isInWishlist(product._id) ? "♥" : "♡"}
        </button>

        {onQuickView ? (
          <button
            type="button"
            className="quick-view-btn"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onQuickView(product);
            }}
          >
            Quick View
          </button>
        ) : null}
      </Link>

      <div className="product-content">
        <span className="product-category">{product.category}</span>
        <h3>
          <Link to={`/products/${product._id}`}>{product.name}</Link>
        </h3>
        <p className="product-description">{product.description || "Sản phẩm chất lượng cao cho nhu cầu hằng ngày."}</p>

        <div className="product-rating" aria-label={`Đánh giá ${Number(product.rating || 0).toFixed(1)} trên 5`}>
          <span className="stars">{getStars(product.rating)}</span>
          <span>{Number(product.rating || 0).toFixed(1)}</span>
          <span>({Number(product.reviewsCount || 0)})</span>
        </div>

        <div className="product-meta">
          <div className="price-stack">
            {discountPercent > 0 ? <s>{formatVnd(basePrice)} VND</s> : null}
            <strong>{formatVnd(finalPrice)} VND</strong>
          </div>
          <span>Còn {product.stock} sp</span>
        </div>

        <button
          type="button"
          onClick={(event) => onAddToCart(product._id, event.currentTarget, product.imageUrl)}
          className="solid-btn add-cart-btn"
          disabled={product.stock <= 0}
        >
          {product.stock > 0 ? "Thêm vào giỏ" : "Hết hàng"}
        </button>
      </div>
    </article>
  );
};

export default ProductCard;
