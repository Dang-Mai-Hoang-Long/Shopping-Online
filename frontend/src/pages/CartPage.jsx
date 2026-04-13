import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useCart } from "../contexts/CartContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { trackFunnelStep } from "../utils/analytics.js";

const formatVnd = (value) => new Intl.NumberFormat("vi-VN").format(value || 0);

const CartPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { cart, updateItemQuantity, removeItem, clearCart } = useCart();
  const { success, error: notifyError } = useToast();

  useEffect(() => {
    if (!isAuthenticated) return;
    trackFunnelStep("cart_view", {
      items: Number(cart.totalItems || 0),
      subtotal: Number(cart.subtotal || 0)
    });
  }, [isAuthenticated, cart.totalItems, cart.subtotal]);

  if (!isAuthenticated) {
    return (
      <section className="page-card center">
        <h2>Bạn cần đăng nhập để xem giỏ hàng</h2>
        <Link to="/login" className="solid-btn link-btn">
          Đăng nhập ngay
        </Link>
      </section>
    );
  }

  const increase = async (item) => {
    try {
      await updateItemQuantity(item.product, item.quantity + 1);
      success("Đã tăng số lượng sản phẩm", "Cập nhật giỏ hàng");
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể tăng số lượng");
    }
  };

  const decrease = async (item) => {
    try {
      await updateItemQuantity(item.product, item.quantity - 1);
      success("Đã giảm số lượng sản phẩm", "Cập nhật giỏ hàng");
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể giảm số lượng");
    }
  };

  const removeCartItem = async (productId) => {
    try {
      await removeItem(productId);
      success("Đã xóa sản phẩm khỏi giỏ", "Cập nhật giỏ hàng");
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể xóa sản phẩm");
    }
  };

  const clearAllItems = async () => {
    try {
      await clearCart();
      success("Giỏ hàng đã được làm trống", "Hoàn tất");
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể xóa toàn bộ giỏ hàng");
    }
  };

  const goCheckout = () => {
    trackFunnelStep("cart_to_checkout", {
      items: Number(cart.totalItems || 0),
      subtotal: Number(cart.subtotal || 0)
    });
    navigate("/checkout");
  };

  return (
    <section className="page-stack cart-page">
      <div className="section-head">
        <h2>Giỏ hàng của bạn</h2>
        {!!cart.items.length ? (
          <button type="button" className="ghost-btn" onClick={clearAllItems}>
            Xóa tất cả
          </button>
        ) : null}
      </div>

      {!cart.items.length ? (
        <section className="page-card center">
          <p>Giỏ hàng đang trống.</p>
          <Link to="/" className="solid-btn link-btn">
            Tiếp tục mua sắm
          </Link>
        </section>
      ) : (
        <>
          <section className="page-card">
            <div className="cart-table-head">
              <span>Sản phẩm</span>
              <span>Giá</span>
              <span>Số lượng</span>
              <span>Tạm tính</span>
              <span>Thao tác</span>
            </div>

            {cart.items.map((item) => (
              <div className="cart-row" key={item.product}>
                <div className="cart-product">
                  <img src={item.imageUrl} alt={item.name} />
                  <p>{item.name}</p>
                </div>

                <div className="cart-meta-cell">
                  <span className="cart-meta-label">Giá</span>
                  <span>{formatVnd(item.price)} VND</span>
                </div>

                <div className="cart-meta-cell">
                  <span className="cart-meta-label">Số lượng</span>
                  <div className="qty-controls">
                    <button type="button" onClick={() => decrease(item)} aria-label={`Giảm số lượng ${item.name}`}>
                      -
                    </button>
                    <span>{item.quantity}</span>
                    <button type="button" onClick={() => increase(item)} aria-label={`Tăng số lượng ${item.name}`}>
                      +
                    </button>
                  </div>
                </div>

                <div className="cart-meta-cell">
                  <span className="cart-meta-label">Tạm tính</span>
                  <strong>{formatVnd(item.price * item.quantity)} VND</strong>
                </div>

                <div className="cart-meta-cell cart-action-cell">
                  <span className="cart-meta-label">Thao tác</span>
                  <button
                    type="button"
                    className="ghost-btn"
                    onClick={() => removeCartItem(item.product)}
                    aria-label={`Xóa ${item.name} khỏi giỏ hàng`}
                  >
                    Xóa
                  </button>
                </div>
              </div>
            ))}
          </section>

          <section className="page-card cart-summary">
            <p>
              Tổng số lượng: <strong>{cart.totalItems}</strong>
            </p>
            <p>
              Tạm tính: <strong>{formatVnd(cart.subtotal)} VND</strong>
            </p>
            <button type="button" className="solid-btn" onClick={goCheckout}>
              Tiến hành thanh toán
            </button>
          </section>

          <section className="cart-mobile-cta" aria-label="Thanh toán nhanh">
            <div>
              <p>Tạm tính</p>
              <strong>{formatVnd(cart.subtotal)} VND</strong>
            </div>
            <button type="button" className="solid-btn" onClick={goCheckout}>
              Thanh toán
            </button>
          </section>
        </>
      )}
    </section>
  );
};

export default CartPage;
