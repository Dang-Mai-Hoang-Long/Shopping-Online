import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../api/client.js";
import AppModal from "../components/AppModal.jsx";

const formatVnd = (value) => new Intl.NumberFormat("vi-VN").format(value || 0);

const statusLabel = {
  pending: "Đang xử lý",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao",
  completed: "Hoàn tất",
  cancelled: "Đã hủy"
};

const paymentStatusLabel = {
  pending: "Chờ thanh toán",
  paid: "Đã thanh toán",
  failed: "Thanh toán lỗi"
};

const paymentMethodLabel = {
  COD: "COD",
  BANK_TRANSFER: "Chuyển khoản",
  CARD: "Thẻ ngân hàng"
};

const OrdersPage = () => {
  const location = useLocation();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detailOrder, setDetailOrder] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    const loadOrders = async () => {
      setLoading(true);
      setError("");

      try {
        const { data } = await api.get("/orders/my");
        setOrders(data.orders || []);
      } catch (err) {
        setError(err.response?.data?.message || "Không thể tải danh sách đơn hàng");
      } finally {
        setLoading(false);
      }
    };

    loadOrders();
  }, []);

  const openOrderDetail = async (order) => {
    setDetailOrder(order);
    setLoadingDetail(true);

    try {
      const { data } = await api.get(`/orders/${order._id}`);
      if (data?.order) {
        setDetailOrder(data.order);
      }
    } catch {
      setDetailOrder(order);
    } finally {
      setLoadingDetail(false);
    }
  };

  const createdOrderId = new URLSearchParams(location.search).get("created");

  if (loading) {
    return (
      <section className="page-card center">
        <p>Đang tải danh sách đơn hàng...</p>
      </section>
    );
  }

  return (
    <section className="page-stack">
      <div className="section-head">
        <h2>Đơn hàng của tôi</h2>
      </div>

      {error ? <div className="alert-box">{error}</div> : null}

      {!orders.length ? (
        <section className="page-card center">
          <p>Bạn chưa có đơn hàng nào.</p>
        </section>
      ) : (
        <div className="orders-list">
          {orders.map((order) => (
            <article
              key={order._id}
              className={`order-card ${createdOrderId === order._id ? "order-highlight" : ""}`}
            >
              <div className="order-top">
                <div>
                  <h3>Mã đơn: {order._id.slice(-8).toUpperCase()}</h3>
                  <p>{new Date(order.createdAt).toLocaleString("vi-VN")}</p>
                </div>
                <span className="status-badge">{statusLabel[order.orderStatus] || order.orderStatus}</span>
              </div>

              <ul className="summary-list">
                {(order.items || []).slice(0, 2).map((item) => (
                  <li key={`${order._id}-${item.product}-${item.name}`} className="summary-item-with-image">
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

              {order.items?.length > 2 ? (
                <p className="muted-text">+{order.items.length - 2} sản phẩm khác</p>
              ) : null}

              <p>
                Tổng thanh toán: <strong>{formatVnd(order.totalAmount)} VND</strong>
              </p>
              <p>
                Địa chỉ: {order.shippingAddress?.line1}, {order.shippingAddress?.district},{" "}
                {order.shippingAddress?.city}
              </p>

              <div className="inline-form">
                <button type="button" className="ghost-btn" onClick={() => openOrderDetail(order)}>
                  Xem chi tiết đơn hàng
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <AppModal
        open={Boolean(detailOrder)}
        title={detailOrder ? `Chi tiết đơn ${detailOrder._id.slice(-8).toUpperCase()}` : "Chi tiết đơn hàng"}
        onClose={() => setDetailOrder(null)}
        width={860}
      >
        {loadingDetail ? (
          <section className="page-stack">
            <p>Đang tải chi tiết đơn hàng...</p>
          </section>
        ) : null}

        {!loadingDetail && detailOrder ? (
          <section className="page-stack">
            <div className="order-detail-meta-grid">
              <p>
                Trạng thái đơn: <strong>{statusLabel[detailOrder.orderStatus] || detailOrder.orderStatus}</strong>
              </p>
              <p>
                Thanh toán: <strong>{paymentStatusLabel[detailOrder.paymentStatus] || detailOrder.paymentStatus}</strong>
              </p>
              <p>
                Phương thức: <strong>{paymentMethodLabel[detailOrder.paymentMethod] || detailOrder.paymentMethod}</strong>
              </p>
              <p>
                Ngày đặt: <strong>{new Date(detailOrder.createdAt).toLocaleString("vi-VN")}</strong>
              </p>
            </div>

            <p>
              Người nhận: <strong>{detailOrder.shippingAddress?.fullName || "N/A"}</strong> | {detailOrder.shippingAddress?.phone || "N/A"}
            </p>
            <p className="muted-text">
              Địa chỉ giao: {detailOrder.shippingAddress?.line1}, {detailOrder.shippingAddress?.district}, {detailOrder.shippingAddress?.city}
            </p>
            {detailOrder.shippingAddress?.notes ? <p>Ghi chú: {detailOrder.shippingAddress.notes}</p> : null}

            <div className="order-items-detail-list">
              {(detailOrder.items || []).map((item) => (
                <article key={`${detailOrder._id}-${item.product}-${item.name}`} className="order-item-detail-row">
                  <img src={item.imageUrl} alt={item.name} />
                  <div>
                    <strong>{item.name}</strong>
                    <p className="muted-text">Số lượng: {item.quantity}</p>
                    <p className="muted-text">Đơn giá: {formatVnd(item.price)} VND</p>
                  </div>
                  <strong>{formatVnd(item.price * item.quantity)} VND</strong>
                </article>
              ))}
            </div>

            <p>
              Tạm tính: <strong>{formatVnd(detailOrder.subtotal)} VND</strong>
            </p>
            <p>
              Phí vận chuyển: <strong>{formatVnd(detailOrder.shippingFee)} VND</strong>
            </p>
            <p>
              Tổng thanh toán: <strong>{formatVnd(detailOrder.totalAmount)} VND</strong>
            </p>
          </section>
        ) : null}
      </AppModal>
    </section>
  );
};

export default OrdersPage;
