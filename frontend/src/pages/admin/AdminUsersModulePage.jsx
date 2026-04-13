import { useEffect, useState } from "react";
import api from "../../api/client.js";
import AppModal from "../../components/AppModal.jsx";
import { useToast } from "../../contexts/ToastContext.jsx";
import useDebouncedValue from "../../hooks/useDebouncedValue.js";
import { createUserForm } from "./adminUtils.js";

const AdminUsersModulePage = () => {
  const { success, error: notifyError } = useToast();

  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [usersPagination, setUsersPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [userFilters, setUserFilters] = useState({
    search: "",
    role: "all",
    status: "all",
    page: 1
  });

  const [detailUser, setDetailUser] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [editingUserId, setEditingUserId] = useState("");
  const [savingUser, setSavingUser] = useState(false);
  const [userForm, setUserForm] = useState(createUserForm());

  const debouncedUserSearch = useDebouncedValue(userFilters.search, 320);

  const loadUsers = async () => {
    setLoadingUsers(true);
    try {
      const { data } = await api.get("/admin/users", {
        params: {
          search: debouncedUserSearch,
          role: userFilters.role,
          status: userFilters.status,
          page: userFilters.page,
          limit: 12
        }
      });

      setUsers(data.users || []);
      setUsersPagination({
        page: data.pagination?.page || 1,
        totalPages: data.pagination?.totalPages || 1,
        total: data.pagination?.total || 0
      });
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể tải danh sách người dùng");
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, [debouncedUserSearch, userFilters.role, userFilters.status, userFilters.page]);

  const closeEditor = () => {
    setEditingUserId("");
    setUserForm(createUserForm());
  };

  const openEditUser = (user) => {
    setEditingUserId(user._id);
    setUserForm({
      name: user.name || "",
      username: user.username || "",
      email: user.email || "",
      phone: user.phone || "",
      role: user.role || "customer",
      isLocked: Boolean(user.isLocked),
      newPassword: ""
    });
  };

  const onUserSubmit = async (event) => {
    event.preventDefault();

    if (!editingUserId) {
      notifyError("Vui lòng chọn tài khoản cần chỉnh sửa");
      return;
    }

    setSavingUser(true);

    try {
      await api.patch(`/admin/users/${editingUserId}`, {
        name: userForm.name,
        username: userForm.username,
        email: userForm.email,
        phone: userForm.phone,
        role: userForm.role,
        isLocked: userForm.isLocked,
        newPassword: userForm.newPassword
      });

      success("Thông tin tài khoản đã được cập nhật", "Hoàn tất");
      closeEditor();
      await loadUsers();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể cập nhật tài khoản");
    } finally {
      setSavingUser(false);
    }
  };

  const removeUser = async (userId) => {
    try {
      await api.delete(`/admin/users/${userId}`);
      success("Đã xóa người dùng", "Hoàn tất");
      setDeleteTarget(null);
      await loadUsers();
    } catch (err) {
      notifyError(err.response?.data?.message || "Không thể xóa tài khoản");
    }
  };

  return (
    <section className="page-stack">
      <section className="page-card admin-filter-card">
        <h3>Lọc người dùng</h3>

        <input
          type="text"
          placeholder="Tìm theo tên, email, username, số điện thoại..."
          value={userFilters.search}
          onChange={(event) =>
            setUserFilters((current) => ({
              ...current,
              search: event.target.value,
              page: 1
            }))
          }
        />

        <div className="user-filter-row">
          <select
            value={userFilters.role}
            onChange={(event) =>
              setUserFilters((current) => ({ ...current, role: event.target.value, page: 1 }))
            }
          >
            <option value="all">Tất cả vai trò</option>
            <option value="customer">Customer</option>
            <option value="admin">Admin</option>
          </select>

          <select
            value={userFilters.status}
            onChange={(event) =>
              setUserFilters((current) => ({ ...current, status: event.target.value, page: 1 }))
            }
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="active">Đang hoạt động</option>
            <option value="locked">Đã khóa</option>
          </select>
        </div>
      </section>

      <section className="page-card admin-list">
        <h3>Danh sách người dùng ({usersPagination.total || 0})</h3>

        {loadingUsers ? (
          <div className="skeleton-stack" aria-hidden="true">
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : null}

        {!loadingUsers && !users.length ? <p>Không có tài khoản phù hợp bộ lọc.</p> : null}

        {users.map((user) => (
          <article key={user._id} className="user-row">
            <div>
              <h4>{user.name}</h4>
              <p className="muted-text">@{user.username || "unknown"}</p>
              <p>{user.email}</p>
              <p className="muted-text">{user.phone || "Chưa cập nhật số điện thoại"}</p>
              <p className={`status-badge ${user.isLocked ? "status-off" : ""}`}>
                {user.isLocked ? "Đã khóa" : "Đang hoạt động"} | {user.role}
              </p>
            </div>

            <div className="admin-actions action-inline-wrap">
              <button type="button" className="ghost-btn" onClick={() => setDetailUser(user)}>
                Xem chi tiết
              </button>
              <button type="button" className="ghost-btn" onClick={() => openEditUser(user)}>
                Sửa
              </button>
              <button type="button" className="ghost-btn danger" onClick={() => setDeleteTarget(user)}>
                Xóa
              </button>
            </div>
          </article>
        ))}

        <div className="pager">
          <button
            type="button"
            className="ghost-btn"
            disabled={userFilters.page <= 1}
            onClick={() => setUserFilters((current) => ({ ...current, page: current.page - 1 }))}
          >
            Trước
          </button>
          <span>
            Trang {userFilters.page} / {usersPagination.totalPages}
          </span>
          <button
            type="button"
            className="ghost-btn"
            disabled={userFilters.page >= usersPagination.totalPages}
            onClick={() => setUserFilters((current) => ({ ...current, page: current.page + 1 }))}
          >
            Sau
          </button>
        </div>
      </section>

      <AppModal open={Boolean(detailUser)} title="Chi tiết người dùng" onClose={() => setDetailUser(null)} width={640}>
        {detailUser ? (
          <div className="page-stack">
            <h4>{detailUser.name}</h4>
            <p>
              Username: <strong>@{detailUser.username || "unknown"}</strong>
            </p>
            <p>
              Email: <strong>{detailUser.email}</strong>
            </p>
            <p>
              Số điện thoại: <strong>{detailUser.phone || "Chưa cập nhật"}</strong>
            </p>
            <p>
              Vai trò: <strong>{detailUser.role}</strong>
            </p>
            <p>
              Trạng thái: <strong>{detailUser.isLocked ? "Đã khóa" : "Đang hoạt động"}</strong>
            </p>
            <p className="muted-text">
              Tạo lúc: {detailUser.createdAt ? new Date(detailUser.createdAt).toLocaleString("vi-VN") : "N/A"}
            </p>
            <p className="muted-text">
              Đăng nhập gần nhất: {detailUser.lastLoginAt ? new Date(detailUser.lastLoginAt).toLocaleString("vi-VN") : "Chưa có"}
            </p>
          </div>
        ) : null}
      </AppModal>

      <AppModal open={Boolean(editingUserId)} title="Sửa thông tin người dùng" onClose={closeEditor} width={700}>
        <form className="admin-form" onSubmit={onUserSubmit}>
          <label htmlFor="modal-user-name">Họ tên</label>
          <input
            id="modal-user-name"
            value={userForm.name}
            onChange={(event) => setUserForm((current) => ({ ...current, name: event.target.value }))}
            required
          />

          <label htmlFor="modal-user-username">Username</label>
          <input
            id="modal-user-username"
            value={userForm.username}
            onChange={(event) => setUserForm((current) => ({ ...current, username: event.target.value }))}
            required
          />

          <label htmlFor="modal-user-email">Email</label>
          <input
            id="modal-user-email"
            type="email"
            value={userForm.email}
            onChange={(event) => setUserForm((current) => ({ ...current, email: event.target.value }))}
            required
          />

          <label htmlFor="modal-user-phone">Số điện thoại</label>
          <input
            id="modal-user-phone"
            type="tel"
            inputMode="tel"
            value={userForm.phone}
            onChange={(event) => setUserForm((current) => ({ ...current, phone: event.target.value }))}
          />

          <div className="split-two">
            <div>
              <label htmlFor="modal-user-role">Quyền</label>
              <select
                id="modal-user-role"
                value={userForm.role}
                onChange={(event) => setUserForm((current) => ({ ...current, role: event.target.value }))}
              >
                <option value="customer">customer</option>
                <option value="admin">admin</option>
              </select>
            </div>
            <div>
              <label htmlFor="modal-user-password">Set mật khẩu mới</label>
              <input
                id="modal-user-password"
                type="password"
                minLength="6"
                value={userForm.newPassword}
                onChange={(event) => setUserForm((current) => ({ ...current, newPassword: event.target.value }))}
                placeholder="Để trống nếu không đổi"
              />
            </div>
          </div>

          <label className="inline-check">
            <input
              type="checkbox"
              checked={userForm.isLocked}
              onChange={(event) => setUserForm((current) => ({ ...current, isLocked: event.target.checked }))}
            />
            Khóa tài khoản
          </label>

          <div className="app-modal-actions">
            <button type="button" className="ghost-btn" onClick={closeEditor} disabled={savingUser}>
              Hủy
            </button>
            <button type="submit" className="solid-btn" disabled={savingUser}>
              {savingUser ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          </div>
        </form>
      </AppModal>

      <AppModal
        open={Boolean(deleteTarget)}
        title="Xóa tài khoản"
        onClose={() => setDeleteTarget(null)}
        actions={
          <>
            <button type="button" className="ghost-btn" onClick={() => setDeleteTarget(null)}>
              Hủy
            </button>
            <button type="button" className="ghost-btn danger" onClick={() => removeUser(deleteTarget?._id)}>
              Xác nhận xóa
            </button>
          </>
        }
        width={540}
      >
        <p>
          Bạn chắc chắn muốn xóa tài khoản <strong>{deleteTarget?.name}</strong>?
        </p>
      </AppModal>
    </section>
  );
};

export default AdminUsersModulePage;
