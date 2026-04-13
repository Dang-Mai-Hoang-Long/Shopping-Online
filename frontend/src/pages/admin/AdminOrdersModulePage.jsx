import { useEffect, useMemo, useState } from "react";
import api from "../../api/client.js";
import AppModal from "../../components/AppModal.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import useDebouncedValue from "../../hooks/useDebouncedValue.js";
import { formatVnd } from "./adminUtils.js";

const ORDER_STATUS_OPTIONS = [
  { value: "pending", label: "Chờ duyệt" },
  { value: "confirmed", label: "Đã xác nhận" },
  { value: "shipping", label: "Đang giao" },
  { value: "completed", label: "Hoàn tất" },
  { value: "cancelled", label: "Đã hủy" }
];

const PAYMENT_STATUS_OPTIONS = [
  { value: "pending", label: "Chờ thanh toán" },
  { value: "paid", label: "Đã thanh toán" },
  { value: "failed", label: "Thanh toán lỗi" }
];

const ORDER_STATUS_LABEL = Object.fromEntries(ORDER_STATUS_OPTIONS.map((item) => [item.value, item.label]));
const PAYMENT_STATUS_LABEL = Object.fromEntries(PAYMENT_STATUS_OPTIONS.map((item) => [item.value, item.label]));

const getOrderBadgeClass = (orderStatus) => (orderStatus === "cancelled" ? "status-badge status-off" : "status-badge");

const getPaymentBadgeClass = (paymentStatus) =>
  paymentStatus === "failed" ? "status-badge status-off" : "status-badge";

const getShortOrderCode = (id) => String(id || "").slice(-8).toUpperCase();

const AdminOrdersModulePage = () => {
  const { success, error: notifyError } = useToast();

  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [savingReview, setSavingReview] = useState(false);
  const [runningBulk, setRunningBulk] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkStatus, setBulkStatus] = useState("confirmed");

  const [filters, setFilters] = useState({
    search: "",
    orderStatus: "all",
    paymentStatus: "all",
    sort: "newest",
    page: 1
  });

  const [detailOrder, setDetailOrder] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reviewOrderId, setReviewOrderId] = useState("");
  const [reviewForm, setReviewForm] = useState({
    orderStatus: "pending",
    paymentStatus: "pending"
  });

  const debouncedSearch = useDebouncedValue(filters.search, 320);

  const loadOrders = async () => {
    setLoadingOrders(true);
    try {
      const { data } = await api.get("/orders/admin/all", {
        params: {
          search: debouncedSearch,
          orderStatus: filters.orderStatus,
          paymentStatus: filters.paymentStatus,
          sort: filters.sort,
          page: filters.page,
          limit: 10
        }
      });
      const nextOrders = data.orders || [];
      setOrders(nextOrders);
      setPagination({
        page: data.pagination?.page || 1,
        totalPages: data.pagination?.totalPages || 1,
        total: data.pagination?.total || 0
      });
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể tải danh sách đơn hàng");
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [debouncedSearch, filters.orderStatus, filters.paymentStatus, filters.sort, filters.page]);

  useEffect(() => {
    setSelectedIds((current) => current.filter((id) => orders.some((item) => item._id === id)));
  }, [orders]);

  const selectedReviewOrder = useMemo(
    () => orders.find((item) => item._id === reviewOrderId) || null,
    [orders, reviewOrderId]
  );

  useEffect(() => {
    if (!selectedReviewOrder) {
      return;
    }

    setReviewForm({
      orderStatus: selectedReviewOrder.orderStatus || "pending",
      paymentStatus: selectedReviewOrder.paymentStatus || "pending"
    });
  }, [selectedReviewOrder]);

  const openReviewModal = (order) => {
    setReviewOrderId(order._id);
    setReviewForm({
      orderStatus: order.orderStatus || "pending",
      paymentStatus: order.paymentStatus || "pending"
    });
  };

  const closeReviewModal = () => {
    setReviewOrderId("");
    setReviewForm({ orderStatus: "pending", paymentStatus: "pending" });
  };

  const onSubmitReview = async (event) => {
    event.preventDefault();

    if (!reviewOrderId) {
      notifyError("Vui lòng chọn đơn hàng cần cập nhật");
      return;
    }

    setSavingReview(true);
    try {
      await api.patch(`/orders/admin/${reviewOrderId}/status`, {
        orderStatus: reviewForm.orderStatus,
        paymentStatus: reviewForm.paymentStatus
      });

      success("Trạng thái đơn hàng đã được cập nhật", "Hoàn tất");
      closeReviewModal();
      await loadOrders();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể cập nhật trạng thái đơn hàng");
    } finally {
      setSavingReview(false);
    }
  };

  const runBulkStatusUpdate = async () => {
    if (!selectedIds.length) {
      notifyError("Vui lòng chọn ít nhất 1 đơn hàng");
      return;
    }

    setRunningBulk(true);
    try {
      await api.patch("/orders/admin/bulk-status", {
        ids: selectedIds,
        orderStatus: bulkStatus
      });

      setSelectedIds([]);
      success("Cập nhật trạng thái hàng loạt thành công", "Admin orders");
      await loadOrders();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể cập nhật trạng thái hàng loạt");
    } finally {
      setRunningBulk(false);
    }
  };

  const removeOrder = async (orderId) => {
    try {
      await api.delete(`/orders/admin/${orderId}`);
      success("Đã xóa đơn hàng", "Hoàn tất");
      setDeleteTarget(null);
      await loadOrders();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể xóa đơn hàng");
    }
  };

  const allChecked = orders.length > 0 && selectedIds.length === orders.length;

  return (
    <section className="page-stack">
      <section className="page-card admin-filter-card">
        <h3>Lọc đơn hàng</h3>

        <input
          type="text"
          placeholder="Tìm theo mã đơn, tên khách, email, số điện thoại..."
          value={filters.search}
          onChange={(event) =>
            setFilters((current) => ({
              ...current,
              search: event.target.value,
              page: 1
            }))
          }
        />

        <div className="user-filter-row">
          <select
            value={filters.orderStatus}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                orderStatus: event.target.value,
                page: 1
              }))
            }
          >
            <option value="all">Tất cả trạng thái đơn</option>
            {ORDER_STATUS_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <select
            value={filters.paymentStatus}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                paymentStatus: event.target.value,
                page: 1
              }))
            }
          >
            <option value="all">Tất cả trạng thái thanh toán</option>
            {PAYMENT_STATUS_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <select
            value={filters.sort}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                sort: event.target.value,
                page: 1
              }))
            }
          >
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="total-desc">Tổng tiền giảm dần</option>
            <option value="total-asc">Tổng tiền tăng dần</option>
          </select>
        </div>

        <h4>Bulk cập nhật trạng thái</h4>
        <div className="user-filter-row">
          <select value={bulkStatus} onChange={(event) => setBulkStatus(event.target.value)}>
            {ORDER_STATUS_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="solid-btn"
            onClick={runBulkStatusUpdate}
            disabled={runningBulk || !selectedIds.length}
          >
            {runningBulk ? "Đang cập nhật..." : `Cập nhật ${selectedIds.length} đơn`}
          </button>
        </div>
      </section>

      <section className="page-card admin-list">
        <div className="section-head">
          <h3>Danh sách đơn hàng ({pagination.total || 0})</h3>

          {!!orders.length ? (
            <label className="inline-check">
              <input
                type="checkbox"
                checked={allChecked}
                onChange={(event) => {
                  if (!event.target.checked) {
                    setSelectedIds([]);
                    return;
                  }
                  setSelectedIds(orders.map((item) => item._id));
                }}
              />
              Chọn tất cả trên trang
            </label>
          ) : null}
        </div>

        {loadingOrders ? (
          <div className="skeleton-stack" aria-hidden="true">
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : null}

        {!loadingOrders && !orders.length ? <p>Không có đơn hàng phù hợp bộ lọc.</p> : null}

        {orders.map((order) => (
          <article key={order._id} className="order-card">
            <div className="order-top">
              <div>
                <label className="inline-check">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(order._id)}
                    onChange={(event) => {
                      if (event.target.checked) {
                        setSelectedIds((current) => [...new Set([...current, order._id])]);
                      } else {
                        setSelectedIds((current) => current.filter((id) => id !== order._id));
                      }
                    }}
                  />
                  Chọn đơn
                </label>
                <h4>Mã đơn: {getShortOrderCode(order._id)}</h4>
                <p className="muted-text">{new Date(order.createdAt).toLocaleString("vi-VN")}</p>
                <p className="muted-text">
                  Khách: {order.user?.name || order.shippingAddress?.fullName || "N/A"}
                  {order.user?.email ? ` | ${order.user.email}` : ""}
                </p>
              </div>

              <div className="admin-actions action-inline-wrap">
                <span className={getOrderBadgeClass(order.orderStatus)}>
                  {ORDER_STATUS_LABEL[order.orderStatus] || order.orderStatus}
                </span>
                <span className={getPaymentBadgeClass(order.paymentStatus)}>
                  {PAYMENT_STATUS_LABEL[order.paymentStatus] || order.paymentStatus}
                </span>
              </div>
            </div>

            <p className="muted-text">
              Địa chỉ: {order.shippingAddress?.line1}, {order.shippingAddress?.district}, {order.shippingAddress?.city}
            </p>
            <p>
              Tổng thanh toán: <strong>{formatVnd(order.totalAmount)} VND</strong>
            </p>

            <div className="inline-form">
              <button type="button" className="ghost-btn" onClick={() => setDetailOrder(order)}>
                Xem chi tiết
              </button>
              <button type="button" className="ghost-btn" onClick={() => openReviewModal(order)}>
                Sửa
              </button>
              <button type="button" className="ghost-btn danger" onClick={() => setDeleteTarget(order)}>
                Xóa
              </button>
            </div>
          </article>
        ))}

        <div className="pager">
          <button
            type="button"
            className="ghost-btn"
            disabled={filters.page <= 1}
            onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
          >
            Trước
          </button>
          <span>
            Trang {filters.page} / {pagination.totalPages}
          </span>
          <button
            type="button"
            className="ghost-btn"
            disabled={filters.page >= pagination.totalPages}
            onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
          >
            Sau
          </button>
        </div>
      </section>

      <AppModal open={Boolean(detailOrder)} title="Chi tiết đơn hàng" onClose={() => setDetailOrder(null)} width={840}>
        {detailOrder ? (
          <section className="page-stack">
            <p>
              Mã đơn: <strong>{getShortOrderCode(detailOrder._id)}</strong>
            </p>
            <p>
              Người nhận: <strong>{detailOrder.shippingAddress?.fullName || "N/A"}</strong>
            </p>
            <p className="muted-text">
              SĐT: {detailOrder.shippingAddress?.phone || "N/A"} | {detailOrder.shippingAddress?.line1}, {detailOrder.shippingAddress?.district}, {detailOrder.shippingAddress?.city}
            </p>
            <p>
              Thanh toán: <strong>{detailOrder.paymentMethod || "N/A"}</strong>
            </p>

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
              Tổng thanh toán: <strong>{formatVnd(detailOrder.totalAmount)} VND</strong>
            </p>
          </section>
        ) : null}
      </AppModal>

      <AppModal open={Boolean(reviewOrderId)} title="Sửa trạng thái đơn hàng" onClose={closeReviewModal} width={700}>
        <form className="admin-form" onSubmit={onSubmitReview}>
          <p className="muted-text">
            Đơn: <strong>{selectedReviewOrder ? getShortOrderCode(selectedReviewOrder._id) : "N/A"}</strong>
          </p>

          <label htmlFor="modal-order-status">Trạng thái đơn hàng</label>
          <select
            id="modal-order-status"
            value={reviewForm.orderStatus}
            onChange={(event) =>
              setReviewForm((current) => ({
                ...current,
                orderStatus: event.target.value
              }))
            }
          >
            {ORDER_STATUS_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <label htmlFor="modal-payment-status">Trạng thái thanh toán</label>
          <select
            id="modal-payment-status"
            value={reviewForm.paymentStatus}
            onChange={(event) =>
              setReviewForm((current) => ({
                ...current,
                paymentStatus: event.target.value
              }))
            }
          >
            {PAYMENT_STATUS_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <div className="app-modal-actions">
            <button type="button" className="ghost-btn" onClick={closeReviewModal} disabled={savingReview}>
              Hủy
            </button>
            <button type="submit" className="solid-btn" disabled={savingReview}>
              {savingReview ? "Đang cập nhật..." : "Lưu thay đổi"}
            </button>
          </div>
        </form>
      </AppModal>

      <AppModal
        open={Boolean(deleteTarget)}
        title="Xóa đơn hàng"
        onClose={() => setDeleteTarget(null)}
        actions={
          <>
            <button type="button" className="ghost-btn" onClick={() => setDeleteTarget(null)}>
              Hủy
            </button>
            <button type="button" className="ghost-btn danger" onClick={() => removeOrder(deleteTarget?._id)}>
              Xác nhận xóa
            </button>
          </>
        }
        width={540}
      >
        <p>
          Bạn chắc chắn muốn xóa đơn <strong>{deleteTarget ? getShortOrderCode(deleteTarget._id) : ""}</strong>?
        </p>
      </AppModal>
    </section>
  );
};

export default AdminOrdersModulePage;
