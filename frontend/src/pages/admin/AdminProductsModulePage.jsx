import { useEffect, useMemo, useState } from "react";
import api from "../../api/client.js";
import AppModal from "../../components/AppModal.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import useDebouncedValue from "../../hooks/useDebouncedValue.js";
import { createProductForm, formatVnd } from "./adminUtils.js";

const AdminProductsModulePage = () => {
  const { success, error: notifyError } = useToast();

  const [products, setProducts] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [submittingProduct, setSubmittingProduct] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  const [filters, setFilters] = useState({
    search: "",
    category: "all",
    status: "all",
    sort: "newest",
    page: 1
  });

  const [bulkAction, setBulkAction] = useState("activate");
  const [bulkValue, setBulkValue] = useState(0);
  const [runningBulk, setRunningBulk] = useState(false);

  const [detailProduct, setDetailProduct] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editorMode, setEditorMode] = useState("");
  const [editingProductId, setEditingProductId] = useState("");
  const [productForm, setProductForm] = useState(createProductForm());

  const debouncedSearch = useDebouncedValue(filters.search, 320);

  const activeCategoryNames = useMemo(
    () => categories.filter((item) => item.isActive).map((item) => item.name),
    [categories]
  );

  const loadProducts = async () => {
    setLoadingProducts(true);
    try {
      const { data } = await api.get("/products/admin/all", {
        params: {
          search: debouncedSearch,
          category: filters.category,
          status: filters.status,
          sort: filters.sort,
          page: filters.page,
          limit: 12
        }
      });
      setProducts(data.products || []);
      setPagination({
        page: data.pagination?.page || 1,
        totalPages: data.pagination?.totalPages || 1,
        total: data.pagination?.total || 0
      });
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể tải danh sách sản phẩm");
    } finally {
      setLoadingProducts(false);
    }
  };

  const loadCategories = async () => {
    setLoadingCategories(true);
    try {
      const { data } = await api.get("/categories/admin/all", {
        params: {
          page: 1,
          limit: 100
        }
      });
      setCategories(data.categories || []);
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể tải danh mục");
    } finally {
      setLoadingCategories(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    loadProducts();
  }, [debouncedSearch, filters.category, filters.status, filters.sort, filters.page]);

  useEffect(() => {
    setSelectedIds((current) => current.filter((id) => products.some((item) => item._id === id)));
  }, [products]);

  const closeEditor = () => {
    setEditorMode("");
    setEditingProductId("");
    setProductForm(createProductForm(activeCategoryNames[0] || ""));
  };

  const openCreateModal = () => {
    setEditorMode("create");
    setEditingProductId("");
    setProductForm(createProductForm(activeCategoryNames[0] || ""));
  };

  const openEditModal = (product) => {
    setEditorMode("edit");
    setEditingProductId(product._id);
    setProductForm({
      name: product.name,
      description: product.description,
      price: product.price,
      discountPercent: product.discountPercent || 0,
      category: product.category,
      imageUrl: product.imageUrl,
      stock: product.stock,
      rating: product.rating || 0,
      reviewsCount: product.reviewsCount || 0,
      isActive: product.isActive
    });
  };

  const onProductSubmit = async (event) => {
    event.preventDefault();
    setSubmittingProduct(true);

    const payload = {
      ...productForm,
      category: String(productForm.category || "").trim(),
      price: Number(productForm.price),
      stock: Number(productForm.stock),
      discountPercent: Number(productForm.discountPercent),
      rating: Number(productForm.rating),
      reviewsCount: Number(productForm.reviewsCount)
    };

    if (!payload.category) {
      notifyError("Vui lòng chọn danh mục cho sản phẩm");
      setSubmittingProduct(false);
      return;
    }

    try {
      if (editorMode === "edit" && editingProductId) {
        await api.put(`/products/${editingProductId}`, payload);
        success("Sản phẩm đã được cập nhật", "Hoàn tất");
      } else {
        await api.post("/products", payload);
        success("Đã thêm sản phẩm mới", "Hoàn tất");
      }

      closeEditor();
      await loadProducts();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể lưu sản phẩm");
    } finally {
      setSubmittingProduct(false);
    }
  };

  const removeProduct = async (productId) => {
    try {
      await api.delete(`/products/${productId}`);
      success("Đã xóa sản phẩm", "Hoàn tất");
      setDeleteTarget(null);
      await loadProducts();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể xóa sản phẩm");
    }
  };

  const toggleSelectAll = (checked) => {
    if (!checked) {
      setSelectedIds([]);
      return;
    }

    setSelectedIds(products.map((item) => item._id));
  };

  const toggleOne = (productId, checked) => {
    setSelectedIds((current) => {
      if (checked) {
        return [...new Set([...current, productId])];
      }

      return current.filter((id) => id !== productId);
    });
  };

  const runBulkAction = async () => {
    if (!selectedIds.length) {
      notifyError("Vui lòng chọn ít nhất 1 sản phẩm");
      return;
    }

    setRunningBulk(true);
    try {
      await api.patch("/products/admin/bulk", {
        ids: selectedIds,
        action: bulkAction,
        value: bulkAction === "set-discount" ? Number(bulkValue) : undefined
      });

      setSelectedIds([]);
      success("Bulk action đã hoàn tất", "Admin products");
      await loadProducts();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể thực thi bulk action");
    } finally {
      setRunningBulk(false);
    }
  };

  const allChecked = products.length > 0 && selectedIds.length === products.length;

  return (
    <section className="page-stack">
      <section className="page-card admin-filter-card">
        <div className="section-head">
          <h3>Lọc sản phẩm</h3>
          <button type="button" className="solid-btn" onClick={openCreateModal}>
            Thêm sản phẩm
          </button>
        </div>

        <div className="user-filter-row three-col">
          <input
            type="text"
            placeholder="Tìm theo tên, mô tả, danh mục..."
            value={filters.search}
            onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value, page: 1 }))}
          />

          <select
            value={filters.category}
            onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value, page: 1 }))}
          >
            <option value="all">Tất cả danh mục</option>
            {categories.map((category) => (
              <option key={category._id} value={category.name}>
                {category.name}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: 1 }))}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang bán</option>
            <option value="inactive">Đang ẩn</option>
          </select>
        </div>

        <div className="user-filter-row three-col">
          <select
            value={filters.sort}
            onChange={(event) => setFilters((current) => ({ ...current, sort: event.target.value, page: 1 }))}
          >
            <option value="newest">Mới nhất</option>
            <option value="oldest">Cũ nhất</option>
            <option value="price-asc">Giá tăng</option>
            <option value="price-desc">Giá giảm</option>
            <option value="stock-desc">Tồn kho cao</option>
            <option value="stock-asc">Tồn kho thấp</option>
            <option value="rating-desc">Rating cao</option>
            <option value="sold-desc">Bán chạy</option>
          </select>
        </div>
      </section>

      <section className="page-card admin-filter-card">
        <h3>Bulk actions ({selectedIds.length})</h3>
        <div className="user-filter-row three-col">
          <select value={bulkAction} onChange={(event) => setBulkAction(event.target.value)}>
            <option value="activate">Kích hoạt</option>
            <option value="deactivate">Ẩn sản phẩm</option>
            <option value="set-discount">Đặt discount %</option>
            <option value="delete">Xóa</option>
          </select>
          {bulkAction === "set-discount" ? (
            <input
              type="number"
              min="0"
              max="100"
              value={bulkValue}
              onChange={(event) => setBulkValue(event.target.value)}
              placeholder="Discount %"
            />
          ) : (
            <div />
          )}
          <button type="button" className="solid-btn" onClick={runBulkAction} disabled={runningBulk || !selectedIds.length}>
            {runningBulk ? "Đang chạy..." : "Thực thi"}
          </button>
        </div>
      </section>

      <section className="page-card admin-list">
        <div className="section-head">
          <h3>Danh sách sản phẩm ({pagination.total || 0})</h3>
          {!!products.length ? (
            <label className="inline-check">
              <input type="checkbox" checked={allChecked} onChange={(event) => toggleSelectAll(event.target.checked)} />
              Chọn tất cả trên trang
            </label>
          ) : null}
        </div>

        {loadingProducts ? (
          <div className="skeleton-stack" aria-hidden="true">
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : null}

        {!loadingProducts && !products.length ? <p>Không có sản phẩm phù hợp.</p> : null}

        {products.map((product) => (
          <article key={product._id} className="admin-row product-admin-row">
            <img src={product.imageUrl} alt={product.name} className="table-thumb" />

            <div className="admin-row-content">
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(product._id)}
                  onChange={(event) => toggleOne(product._id, event.target.checked)}
                />
                <strong>{product.name}</strong>
              </label>
              <p className="muted-text">Danh mục: {product.category}</p>
              <p className="muted-text">
                Giá: {formatVnd(product.price)} VND | Tồn: {Number(product.stock || 0)} | Đã bán: {Number(product.soldCount || 0)}
              </p>
              <p className={`status-badge ${product.isActive ? "" : "status-off"}`}>
                {product.isActive ? "Đang bán" : "Đang ẩn"}
              </p>
            </div>

            <div className="admin-actions action-inline-wrap">
              <button type="button" className="ghost-btn" onClick={() => setDetailProduct(product)}>
                Xem chi tiết
              </button>
              <button type="button" className="ghost-btn" onClick={() => openEditModal(product)}>
                Sửa
              </button>
              <button type="button" className="ghost-btn danger" onClick={() => setDeleteTarget(product)}>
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

      <AppModal open={Boolean(detailProduct)} title="Chi tiết sản phẩm" onClose={() => setDetailProduct(null)} width={760}>
        {detailProduct ? (
          <article className="admin-detail-grid">
            <div className="admin-detail-media">
              <img src={detailProduct.imageUrl} alt={detailProduct.name} />
            </div>
            <div className="admin-detail-content">
              <h4>{detailProduct.name}</h4>
              <p className="muted-text">Danh mục: {detailProduct.category}</p>
              <p>{detailProduct.description || "Chưa có mô tả"}</p>
              <p>
                Giá: <strong>{formatVnd(detailProduct.price)} VND</strong>
              </p>
              <p>
                Tồn kho: <strong>{Number(detailProduct.stock || 0)}</strong>
              </p>
              <p>
                Discount: <strong>{Number(detailProduct.discountPercent || 0)}%</strong>
              </p>
              <p>
                Rating: <strong>{Number(detailProduct.rating || 0).toFixed(1)}</strong> ({Number(detailProduct.reviewsCount || 0)} đánh giá)
              </p>
              <p className={`status-badge ${detailProduct.isActive ? "" : "status-off"}`}>
                {detailProduct.isActive ? "Đang bán" : "Đang ẩn"}
              </p>
            </div>
          </article>
        ) : null}
      </AppModal>

      <AppModal
        open={Boolean(editorMode)}
        title={editorMode === "edit" ? "Sửa sản phẩm" : "Thêm sản phẩm mới"}
        onClose={closeEditor}
        width={780}
      >
        <form className="admin-form" onSubmit={onProductSubmit}>
          <label htmlFor="modal-product-name">Tên sản phẩm</label>
          <input
            id="modal-product-name"
            value={productForm.name}
            onChange={(event) => setProductForm((current) => ({ ...current, name: event.target.value }))}
            required
          />

          <label htmlFor="modal-product-category">Danh mục</label>
          <select
            id="modal-product-category"
            value={productForm.category}
            onChange={(event) => setProductForm((current) => ({ ...current, category: event.target.value }))}
            required
            disabled={!activeCategoryNames.length || loadingCategories}
          >
            <option value="">Chọn danh mục</option>
            {activeCategoryNames.map((categoryName) => (
              <option key={categoryName} value={categoryName}>
                {categoryName}
              </option>
            ))}
          </select>

          {!activeCategoryNames.length ? (
            <p className="muted-text">Bạn cần tạo và kích hoạt ít nhất một danh mục trước khi thêm sản phẩm.</p>
          ) : null}

          <div className="split-two">
            <div>
              <label htmlFor="modal-product-price">Giá</label>
              <input
                id="modal-product-price"
                type="number"
                min="0"
                value={productForm.price}
                onChange={(event) => setProductForm((current) => ({ ...current, price: event.target.value }))}
                required
              />
            </div>
            <div>
              <label htmlFor="modal-product-stock">Tồn kho</label>
              <input
                id="modal-product-stock"
                type="number"
                min="0"
                value={productForm.stock}
                onChange={(event) => setProductForm((current) => ({ ...current, stock: event.target.value }))}
                required
              />
            </div>
          </div>

          <div className="split-two">
            <div>
              <label htmlFor="modal-product-discount">Discount %</label>
              <input
                id="modal-product-discount"
                type="number"
                min="0"
                max="100"
                value={productForm.discountPercent}
                onChange={(event) => setProductForm((current) => ({ ...current, discountPercent: event.target.value }))}
              />
            </div>
            <div>
              <label htmlFor="modal-product-rating">Rating</label>
              <input
                id="modal-product-rating"
                type="number"
                min="0"
                max="5"
                step="0.1"
                value={productForm.rating}
                onChange={(event) => setProductForm((current) => ({ ...current, rating: event.target.value }))}
              />
            </div>
          </div>

          <label htmlFor="modal-product-reviews">Reviews count</label>
          <input
            id="modal-product-reviews"
            type="number"
            min="0"
            value={productForm.reviewsCount}
            onChange={(event) => setProductForm((current) => ({ ...current, reviewsCount: event.target.value }))}
          />

          <label htmlFor="modal-product-image-url">Image URL</label>
          <input
            id="modal-product-image-url"
            value={productForm.imageUrl}
            onChange={(event) => setProductForm((current) => ({ ...current, imageUrl: event.target.value }))}
            placeholder="https://..."
          />

          <label htmlFor="modal-product-description">Mô tả</label>
          <textarea
            id="modal-product-description"
            rows="4"
            value={productForm.description}
            onChange={(event) => setProductForm((current) => ({ ...current, description: event.target.value }))}
          />

          <label className="inline-check">
            <input
              type="checkbox"
              checked={productForm.isActive}
              onChange={(event) => setProductForm((current) => ({ ...current, isActive: event.target.checked }))}
            />
            Hiển thị trên cửa hàng
          </label>

          <div className="app-modal-actions">
            <button type="button" className="ghost-btn" onClick={closeEditor} disabled={submittingProduct}>
              Hủy
            </button>
            <button type="submit" className="solid-btn" disabled={submittingProduct || !activeCategoryNames.length}>
              {submittingProduct ? "Đang lưu..." : editorMode === "edit" ? "Cập nhật" : "Thêm mới"}
            </button>
          </div>
        </form>
      </AppModal>

      <AppModal
        open={Boolean(deleteTarget)}
        title="Xóa sản phẩm"
        onClose={() => setDeleteTarget(null)}
        actions={
          <>
            <button type="button" className="ghost-btn" onClick={() => setDeleteTarget(null)}>
              Hủy
            </button>
            <button
              type="button"
              className="ghost-btn danger"
              onClick={() => removeProduct(deleteTarget?._id)}
            >
              Xác nhận xóa
            </button>
          </>
        }
        width={540}
      >
        <p>
          Bạn chắc chắn muốn xóa sản phẩm <strong>{deleteTarget?.name}</strong>?
        </p>
      </AppModal>
    </section>
  );
};

export default AdminProductsModulePage;
