import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../contexts/ToastContext.jsx";
import { useWishlist } from "../contexts/WishlistContext.jsx";

const formatVnd = (value) => new Intl.NumberFormat("vi-VN").format(Number(value || 0));

const QuickViewModal = ({ product, onClose, onAddToCart }) => {
  const navigate = useNavigate();
  const { info, success, error: notifyError } = useToast();
  const { isInWishlist, toggleWishlist } = useWishlist();

  const [adding, setAdding] = useState(false);
  const [togglingWishlist, setTogglingWishlist] = useState(false);

  useEffect(() => {
    if (!product) {
      return undefined;
    }

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [product, onClose]);

  const pricing = useMemo(() => {
    const discountPercent = Math.max(0, Number(product?.discountPercent || 0));
    const basePrice = Number(product?.price || 0);
    const finalPrice =
      discountPercent > 0 ? Number(product?.finalPrice || basePrice * (1 - discountPercent / 100)) : basePrice;

    return {
      discountPercent,
      basePrice,
      finalPrice
    };
  }, [product]);

  if (!product) {
    return null;
  }

  const onWishlistClick = async () => {
    setTogglingWishlist(true);

    try {
      const nextIsSaved = await toggleWishlist(product._id);
      if (nextIsSaved) {
        success("Đã thêm sản phẩm vào wishlist", "Wishlist");
      } else {
        info("Đã xóa sản phẩm khỏi wishlist", "Wishlist");
      }
    } catch (err) {
      if (err.code === "AUTH_REQUIRED") {
        info("Vui lòng đăng nhập để lưu wishlist", "Cần đăng nhập");
        navigate("/login");
        return;
      }

      notifyError(err.response?.data?.message || "Không thể cập nhật wishlist");
    } finally {
      setTogglingWishlist(false);
    }
  };

  const onAdd = async () => {
    setAdding(true);
    try {
      await onAddToCart(product._id, null, product.imageUrl);
      onClose?.();
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="quick-view-backdrop" onClick={onClose} role="presentation">
      <section
        className="quick-view-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-view-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="quick-view-close" onClick={onClose} aria-label="Đóng xem nhanh">
          x
        </button>

        <div className="quick-view-media">
          <img src={product.imageUrl} alt={product.name} />
        </div>

        <article className="quick-view-content">
          <p className="product-category">{product.category}</p>
          <h3 id="quick-view-title">{product.name}</h3>
          <p className="product-rating-line">
            <span>{"★".repeat(Math.max(1, Math.round(Number(product.rating || 0))))}</span>
            <span>{Number(product.rating || 0).toFixed(1)}</span>
            <span>({Number(product.reviewsCount || 0)} đánh giá)</span>
          </p>
          <p>{product.description || "Sản phẩm được tuyển chọn với chất lượng ổn định."}</p>

          <div className="quick-view-pricing">
            {pricing.discountPercent > 0 ? <s>{formatVnd(pricing.basePrice)} VND</s> : null}
            <strong>{formatVnd(pricing.finalPrice)} VND</strong>
            {pricing.discountPercent > 0 ? (
              <span className="discount-badge">-{pricing.discountPercent}%</span>
            ) : null}
          </div>

          <p>Tồn kho: {Number(product.stock || 0)} sản phẩm</p>

          <div className="quick-view-actions">
            <button
              type="button"
              className="solid-btn"
              onClick={onAdd}
              disabled={adding || Number(product.stock || 0) <= 0}
            >
              {adding ? "Đang thêm..." : Number(product.stock || 0) > 0 ? "Thêm vào giỏ" : "Hết hàng"}
            </button>
            <button type="button" className="ghost-btn" onClick={onWishlistClick} disabled={togglingWishlist}>
              {isInWishlist(product._id) ? "Bỏ wishlist" : "Lưu wishlist"}
            </button>
            <button type="button" className="ghost-btn" onClick={() => navigate(`/products/${product._id}`)}>
              Xem chi tiết
            </button>
          </div>
        </article>
      </section>
    </div>
  );
};

export default QuickViewModal;
