import { useEffect, useState } from "react";
import api from "../../api/client.js";
import AppModal from "../../components/AppModal.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import useDebouncedValue from "../../hooks/useDebouncedValue.js";
import { createCategoryForm } from "./adminUtils.js";

const AdminCategoriesModulePage = () => {
  const { success, error: notifyError } = useToast();

  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [submittingCategory, setSubmittingCategory] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [runningBulk, setRunningBulk] = useState(false);
  const [bulkAction, setBulkAction] = useState("activate");
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [filters, setFilters] = useState({
    search: "",
    status: "all",
    page: 1
  });

  const [detailCategory, setDetailCategory] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editorMode, setEditorMode] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState("");
  const [categoryForm, setCategoryForm] = useState(createCategoryForm());

  const debouncedSearch = useDebouncedValue(filters.search, 320);

  const loadCategories = async () => {
    setLoadingCategories(true);
    try {
      const { data } = await api.get("/categories/admin/all", {
        params: {
          search: debouncedSearch,
          status: filters.status,
          page: filters.page,
          limit: 12
        }
      });
      setCategories(data.categories || []);
      setPagination({
        page: data.pagination?.page || 1,
        totalPages: data.pagination?.totalPages || 1,
        total: data.pagination?.total || 0
      });
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể tải danh mục");
    } finally {
      setLoadingCategories(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, [debouncedSearch, filters.status, filters.page]);

  useEffect(() => {
    setSelectedIds((current) => current.filter((id) => categories.some((item) => item._id === id)));
  }, [categories]);

  const closeEditor = () => {
    setEditorMode("");
    setEditingCategoryId("");
    setCategoryForm(createCategoryForm());
  };

  const openCreateModal = () => {
    setEditorMode("create");
    setEditingCategoryId("");
    setCategoryForm(createCategoryForm());
  };

  const openEditModal = (category) => {
    setEditorMode("edit");
    setEditingCategoryId(category._id);
    setCategoryForm({
      name: category.name,
      description: category.description || "",
      isActive: Boolean(category.isActive)
    });
  };

  const onCategorySubmit = async (event) => {
    event.preventDefault();
    setSubmittingCategory(true);

    const payload = {
      name: String(categoryForm.name || "").trim(),
      description: String(categoryForm.description || "").trim(),
      isActive: Boolean(categoryForm.isActive)
    };

    if (!payload.name) {
      notifyError("Vui lòng nhập tên danh mục");
      setSubmittingCategory(false);
      return;
    }

    try {
      if (editorMode === "edit" && editingCategoryId) {
        await api.put(`/categories/${editingCategoryId}`, payload);
        success("Danh mục đã được cập nhật", "Hoàn tất");
      } else {
        await api.post("/categories", payload);
        success("Đã thêm danh mục mới", "Hoàn tất");
      }

      closeEditor();
      await loadCategories();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể lưu danh mục");
    } finally {
      setSubmittingCategory(false);
    }
  };

  const removeCategory = async (categoryId) => {
    try {
      await api.delete(`/categories/${categoryId}`);
      success("Danh mục đã được xóa", "Hoàn tất");
      setDeleteTarget(null);
      await loadCategories();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể xóa danh mục");
    }
  };

  const runBulkAction = async () => {
    if (!selectedIds.length) {
      notifyError("Vui lòng chọn ít nhất 1 danh mục");
      return;
    }

    setRunningBulk(true);
    try {
      await api.patch("/categories/bulk", {
        ids: selectedIds,
        action: bulkAction
      });
      setSelectedIds([]);
      success("Bulk action danh mục hoàn tất", "Admin categories");
      await loadCategories();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể chạy bulk action");
    } finally {
      setRunningBulk(false);
    }
  };

  const allChecked = categories.length > 0 && selectedIds.length === categories.length;

  return (
    <section className="page-stack">
      <section className="page-card admin-filter-card">
        <div className="section-head">
          <h3>Lọc danh mục</h3>
          <button type="button" className="solid-btn" onClick={openCreateModal}>
            Thêm danh mục
          </button>
        </div>

        <div className="user-filter-row">
          <input
            type="text"
            placeholder="Tìm theo tên hoặc mô tả..."
            value={filters.search}
            onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value, page: 1 }))}
          />
          <select
            value={filters.status}
            onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: 1 }))}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="inactive">Đang tạm dừng</option>
          </select>
        </div>
      </section>

      <section className="page-card admin-filter-card">
        <h3>Bulk actions ({selectedIds.length})</h3>
        <div className="user-filter-row">
          <select value={bulkAction} onChange={(event) => setBulkAction(event.target.value)}>
            <option value="activate">Kích hoạt</option>
            <option value="deactivate">Tạm dừng</option>
            <option value="delete">Xóa</option>
          </select>
          <button type="button" className="solid-btn" onClick={runBulkAction} disabled={runningBulk || !selectedIds.length}>
            {runningBulk ? "Đang chạy..." : "Thực thi"}
          </button>
        </div>
      </section>

      <section className="page-card admin-list">
        <div className="section-head">
          <h3>Danh sách danh mục ({pagination.total || 0})</h3>
          {!!categories.length ? (
            <label className="inline-check">
              <input
                type="checkbox"
                checked={allChecked}
                onChange={(event) => {
                  if (!event.target.checked) {
                    setSelectedIds([]);
                    return;
                  }
                  setSelectedIds(categories.map((item) => item._id));
                }}
              />
              Chọn tất cả trên trang
            </label>
          ) : null}
        </div>

        {loadingCategories ? (
          <div className="skeleton-stack" aria-hidden="true">
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : null}

        {!loadingCategories && !categories.length ? <p>Chưa có danh mục nào.</p> : null}

        {categories.map((category) => (
          <article key={category._id} className="category-row">
            <div>
              <label className="inline-check">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(category._id)}
                  onChange={(event) => {
                    if (event.target.checked) {
                      setSelectedIds((current) => [...new Set([...current, category._id])]);
                    } else {
                      setSelectedIds((current) => current.filter((id) => id !== category._id));
                    }
                  }}
                />
                <strong>{category.name}</strong>
              </label>
              <p>{category.description || "Chưa có mô tả"}</p>
              <p className="muted-text">
                Sản phẩm: {category.productCount || 0} | Đang bán: {category.activeProductCount || 0}
              </p>
              <p className={`status-badge ${category.isActive ? "" : "status-off"}`}>
                {category.isActive ? "Đang hoạt động" : "Đang tạm dừng"}
              </p>
            </div>
            <div className="admin-actions action-inline-wrap">
              <button type="button" className="ghost-btn" onClick={() => setDetailCategory(category)}>
                Xem chi tiết
              </button>
              <button type="button" className="ghost-btn" onClick={() => openEditModal(category)}>
                Sửa
              </button>
              <button type="button" className="ghost-btn danger" onClick={() => setDeleteTarget(category)}>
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

      <AppModal open={Boolean(detailCategory)} title="Chi tiết danh mục" onClose={() => setDetailCategory(null)} width={620}>
        {detailCategory ? (
          <div className="page-stack">
            <h4>{detailCategory.name}</h4>
            <p>{detailCategory.description || "Chưa có mô tả"}</p>
            <p>
              Tổng sản phẩm: <strong>{detailCategory.productCount || 0}</strong>
            </p>
            <p>
              Sản phẩm đang bán: <strong>{detailCategory.activeProductCount || 0}</strong>
            </p>
            <p className={`status-badge ${detailCategory.isActive ? "" : "status-off"}`}>
              {detailCategory.isActive ? "Đang hoạt động" : "Đang tạm dừng"}
            </p>
          </div>
        ) : null}
      </AppModal>

      <AppModal
        open={Boolean(editorMode)}
        title={editorMode === "edit" ? "Sửa danh mục" : "Thêm danh mục mới"}
        onClose={closeEditor}
        width={640}
      >
        <form className="admin-form" onSubmit={onCategorySubmit}>
          <label htmlFor="modal-category-name">Tên danh mục</label>
          <input
            id="modal-category-name"
            value={categoryForm.name}
            onChange={(event) =>
              setCategoryForm((current) => ({ ...current, name: event.target.value }))
            }
            required
          />

          <label htmlFor="modal-category-description">Mô tả</label>
          <textarea
            id="modal-category-description"
            rows="4"
            value={categoryForm.description}
            onChange={(event) =>
              setCategoryForm((current) => ({ ...current, description: event.target.value }))
            }
          />

          <label className="inline-check">
            <input
              type="checkbox"
              checked={categoryForm.isActive}
              onChange={(event) =>
                setCategoryForm((current) => ({ ...current, isActive: event.target.checked }))
              }
            />
            Kích hoạt danh mục
          </label>

          <div className="app-modal-actions">
            <button type="button" className="ghost-btn" onClick={closeEditor} disabled={submittingCategory}>
              Hủy
            </button>
            <button type="submit" className="solid-btn" disabled={submittingCategory}>
              {submittingCategory ? "Đang lưu..." : editorMode === "edit" ? "Cập nhật" : "Thêm mới"}
            </button>
          </div>
        </form>
      </AppModal>

      <AppModal
        open={Boolean(deleteTarget)}
        title="Xóa danh mục"
        onClose={() => setDeleteTarget(null)}
        actions={
          <>
            <button type="button" className="ghost-btn" onClick={() => setDeleteTarget(null)}>
              Hủy
            </button>
            <button
              type="button"
              className="ghost-btn danger"
              onClick={() => removeCategory(deleteTarget?._id)}
            >
              Xác nhận xóa
            </button>
          </>
        }
        width={540}
      >
        <p>
          Bạn chắc chắn muốn xóa danh mục <strong>{deleteTarget?.name}</strong>?
        </p>
      </AppModal>
    </section>
  );
};

export default AdminCategoriesModulePage;
