import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api/client.js";
import { useCart } from "../contexts/CartContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { trackFunnelStep } from "../utils/analytics.js";

const formatVnd = (value) => new Intl.NumberFormat("vi-VN").format(value || 0);

const ProductDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { success, error: notifyError, info } = useToast();

  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadProduct = async () => {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get(`/products/${id}`);
        setProduct(data.product);
        trackFunnelStep("product_view", { productId: data.product?._id || id });
      } catch (err) {
        setError(err.response?.data?.message || "Không tìm thấy sản phẩm");
      } finally {
        setLoading(false);
      }
    };

    loadProduct();
  }, [id]);

  const handleAdd = async () => {
    try {
      await addToCart(product._id, quantity);
      trackFunnelStep("product_to_cart", { productId: product._id, quantity });
      success("Đã thêm sản phẩm vào giỏ hàng", "Thêm giỏ thành công");
      navigate("/cart");
    } catch (err) {
      const message = String(err.response?.data?.message || err.message || "").toLowerCase();

      if (err.response?.status === 401 || message.includes("đăng nhập") || message.includes("dang nhap")) {
        info("Vui lòng đăng nhập để tiếp tục", "Cần đăng nhập");
        navigate("/login");
        return;
      }
      notifyError(err.response?.data?.message || "Không thể thêm vào giỏ");
    }
  };

  if (loading) {
    return (
      <section className="page-card center">
        <p>Đang tải chi tiết sản phẩm...</p>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="page-card center">
        <p>{error || "Không tìm thấy sản phẩm."}</p>
        <Link to="/" className="solid-btn link-btn">
          Về trang chủ
        </Link>
      </section>
    );
  }

  return (
    <section className="detail-layout">
      <div className="detail-image-wrap">
        <img src={product.imageUrl} alt={product.name} />
      </div>

      <article className="page-card">
        <span className="product-category">{product.category}</span>
        <h2>{product.name}</h2>
        <p>{product.description || "Sản phẩm được chọn lọc với chất lượng ổn định."}</p>
        <p className="detail-price">{formatVnd(product.price)} VND</p>
        <p>Tồn kho hiện tại: {product.stock} sản phẩm</p>

        <div className="inline-form">
          <label htmlFor="qty">Số lượng</label>
          <input
            id="qty"
            type="number"
            min="1"
            max={product.stock}
            value={quantity}
            onChange={(event) => setQuantity(Math.max(1, Number(event.target.value || 1)))}
          />
          <button type="button" className="solid-btn" onClick={handleAdd} disabled={product.stock <= 0}>
            {product.stock > 0 ? "Thêm vào giỏ" : "Hết hàng"}
          </button>
        </div>
      </article>
    </section>
  );
};

export default ProductDetailPage;
