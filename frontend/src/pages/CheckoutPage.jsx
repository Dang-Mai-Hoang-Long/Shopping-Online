import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client.js";
import { useCart } from "../contexts/CartContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";
import { trackFunnelStep } from "../utils/analytics.js";

const formatVnd = (value) => new Intl.NumberFormat("vi-VN").format(value || 0);
const PHONE_PATTERN = /^[0-9]{9,11}$/;

const validateCheckoutField = (field, value) => {
  const text = String(value || "").trim();

  if (field === "fullName") {
    if (!text) return "Vui lòng nhập họ tên người nhận";
    if (text.length < 2) return "Họ tên cần tối thiểu 2 ký tự";
    return "";
  }

  if (field === "phone") {
    if (!text) return "Vui lòng nhập số điện thoại";
    if (!PHONE_PATTERN.test(text)) return "Số điện thoại gồm 9-11 chữ số";
    return "";
  }

  if (field === "line1") {
    if (!text) return "Vui lòng nhập địa chỉ nhận hàng";
    if (text.length < 5) return "Địa chỉ quá ngắn";
    return "";
  }

  if (field === "city") {
    if (!text) return "Vui lòng nhập tỉnh/thành";
    return "";
  }

  if (field === "district") {
    if (!text) return "Vui lòng nhập quận/huyện";
    return "";
  }

  return "";
};

const CheckoutPage = () => {
  const navigate = useNavigate();
  const { cart, refreshCart } = useCart();
  const { success, error: notifyError } = useToast();

  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    line1: "",
    city: "",
    district: "",
    notes: "",
    paymentMethod: "COD"
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const shippingFee = useMemo(() => (cart.subtotal >= 500000 ? 0 : 30000), [cart.subtotal]);

  useEffect(() => {
    if (!cart.items.length) return;
    trackFunnelStep("checkout_view", {
      items: Number(cart.totalItems || 0),
      subtotal: Number(cart.subtotal || 0)
    });
  }, [cart.items.length, cart.totalItems, cart.subtotal]);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    if (["fullName", "phone", "line1", "city", "district"].includes(field)) {
      setFieldErrors((current) => ({
        ...current,
        [field]: validateCheckoutField(field, value)
      }));
    }
  };

  const validateBeforeSubmit = () => {
    const nextErrors = {
      fullName: validateCheckoutField("fullName", form.fullName),
      phone: validateCheckoutField("phone", form.phone),
      line1: validateCheckoutField("line1", form.line1),
      city: validateCheckoutField("city", form.city),
      district: validateCheckoutField("district", form.district)
    };

    setFieldErrors(nextErrors);
    return Object.values(nextErrors).every((item) => !item);
  };

  if (!cart.items.length) {
    return (
      <section className="page-card center">
        <h2>Không có sản phẩm nào trong giỏ</h2>
        <button type="button" className="solid-btn" onClick={() => navigate("/")}>
          Về cửa hàng
        </button>
      </section>
    );
  }

  const submitOrder = async (event) => {
    event.preventDefault();

    if (!validateBeforeSubmit()) {
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const payload = {
        shippingAddress: {
          fullName: form.fullName,
          phone: form.phone,
          line1: form.line1,
          city: form.city,
          district: form.district,
          notes: form.notes
        },
        paymentMethod: form.paymentMethod
      };

      const { data } = await api.post("/orders/checkout", payload);
      await refreshCart();
      trackFunnelStep("order_created", {
        orderId: data.order?._id,
        paymentMethod: form.paymentMethod,
        subtotal: Number(cart.subtotal || 0),
        shippingFee
      });
      success("Đơn hàng đã được tạo thành công", "Thanh toán thành công", 3000);
      navigate(`/orders?created=${data.order._id}`);
    } catch (err) {
      const message = err.response?.data?.message || "Đặt đơn thất bại";
      setError(message);
      notifyError(message, "Thanh toán thất bại");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="checkout-layout">
      <form className="page-card" onSubmit={submitOrder}>
        <h2>Thông tin giao hàng</h2>

        <label htmlFor="fullName">Họ và tên</label>
        <input
          id="fullName"
          autoComplete="shipping name"
          value={form.fullName}
          onChange={(event) => updateField("fullName", event.target.value)}
          onBlur={(event) =>
            setFieldErrors((current) => ({
              ...current,
              fullName: validateCheckoutField("fullName", event.target.value)
            }))
          }
          aria-invalid={Boolean(fieldErrors.fullName)}
          aria-describedby={fieldErrors.fullName ? "checkout-fullName-error" : undefined}
          required
        />
        {fieldErrors.fullName ? (
          <p id="checkout-fullName-error" className="field-error">
            {fieldErrors.fullName}
          </p>
        ) : null}

        <label htmlFor="phone">Số điện thoại</label>
        <input
          id="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={form.phone}
          onChange={(event) => updateField("phone", event.target.value)}
          onBlur={(event) =>
            setFieldErrors((current) => ({
              ...current,
              phone: validateCheckoutField("phone", event.target.value)
            }))
          }
          aria-invalid={Boolean(fieldErrors.phone)}
          aria-describedby={fieldErrors.phone ? "checkout-phone-error" : undefined}
          required
        />
        {fieldErrors.phone ? (
          <p id="checkout-phone-error" className="field-error">
            {fieldErrors.phone}
          </p>
        ) : null}

        <label htmlFor="line1">Địa chỉ</label>
        <input
          id="line1"
          autoComplete="shipping street-address"
          value={form.line1}
          onChange={(event) => updateField("line1", event.target.value)}
          onBlur={(event) =>
            setFieldErrors((current) => ({
              ...current,
              line1: validateCheckoutField("line1", event.target.value)
            }))
          }
          aria-invalid={Boolean(fieldErrors.line1)}
          aria-describedby={fieldErrors.line1 ? "checkout-line1-error" : undefined}
          required
        />
        {fieldErrors.line1 ? (
          <p id="checkout-line1-error" className="field-error">
            {fieldErrors.line1}
          </p>
        ) : null}

        <div className="split-two">
          <div>
            <label htmlFor="city">Tỉnh/Thành</label>
            <input
              id="city"
              autoComplete="shipping address-level1"
              value={form.city}
              onChange={(event) => updateField("city", event.target.value)}
              onBlur={(event) =>
                setFieldErrors((current) => ({
                  ...current,
                  city: validateCheckoutField("city", event.target.value)
                }))
              }
              aria-invalid={Boolean(fieldErrors.city)}
              aria-describedby={fieldErrors.city ? "checkout-city-error" : undefined}
              required
            />
            {fieldErrors.city ? (
              <p id="checkout-city-error" className="field-error">
                {fieldErrors.city}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor="district">Quận/Huyện</label>
            <input
              id="district"
              autoComplete="shipping address-level2"
              value={form.district}
              onChange={(event) => updateField("district", event.target.value)}
              onBlur={(event) =>
                setFieldErrors((current) => ({
                  ...current,
                  district: validateCheckoutField("district", event.target.value)
                }))
              }
              aria-invalid={Boolean(fieldErrors.district)}
              aria-describedby={fieldErrors.district ? "checkout-district-error" : undefined}
              required
            />
            {fieldErrors.district ? (
              <p id="checkout-district-error" className="field-error">
                {fieldErrors.district}
              </p>
            ) : null}
          </div>
        </div>

        <label htmlFor="notes">Ghi chú</label>
        <textarea
          id="notes"
          rows="3"
          value={form.notes}
          onChange={(event) => updateField("notes", event.target.value)}
          autoComplete="off"
        />

        <label htmlFor="paymentMethod">Phương thức thanh toán</label>
        <select
          id="paymentMethod"
          value={form.paymentMethod}
          onChange={(event) => setForm((current) => ({ ...current, paymentMethod: event.target.value }))}
        >
          <option value="COD">COD</option>
          <option value="BANK_TRANSFER">Chuyển khoản</option>
          <option value="CARD">Thẻ ngân hàng</option>
        </select>

        {error ? <p className="alert-box">{error}</p> : null}

        <button type="submit" className="solid-btn" disabled={submitting}>
          {submitting ? "Đang đặt đơn..." : "Xác nhận đặt hàng"}
        </button>
      </form>

      <aside className="page-card">
        <h3>Tóm tắt đơn hàng</h3>
        <ul className="summary-list">
          {cart.items.map((item) => (
            <li key={item.product} className="summary-item-with-image">
              <img src={item.imageUrl} alt={item.name} className="summary-item-image" />
              <div className="summary-item-meta">
                <span>
                  {item.name} x {item.quantity}
                </span>
                <small>{formatVnd(item.price)} VND / sp</small>
              </div>
              <strong>{formatVnd(item.price * item.quantity)} VND</strong>
            </li>
          ))}
        </ul>

        <p>
          Tạm tính: <strong>{formatVnd(cart.subtotal)} VND</strong>
        </p>
        <p>
          Phí vận chuyển: <strong>{formatVnd(shippingFee)} VND</strong>
        </p>
        <p className="checkout-total">
          Tổng thanh toán: <strong>{formatVnd(cart.subtotal + shippingFee)} VND</strong>
        </p>
      </aside>
    </section>
  );
};

export default CheckoutPage;
