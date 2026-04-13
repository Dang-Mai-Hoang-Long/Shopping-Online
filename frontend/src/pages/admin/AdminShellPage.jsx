import { NavLink, Outlet } from "react-router-dom";

const MODULES = [
  { to: "/admin/products", label: "Sản phẩm" },
  { to: "/admin/categories", label: "Danh mục" },
  { to: "/admin/orders", label: "Đơn hàng" },
  { to: "/admin/reports", label: "Báo cáo" },
  { to: "/admin/users", label: "Người dùng" }
];

const AdminShellPage = () => {
  return (
    <section className="page-stack admin-dashboard-root">
      <div className="section-head">
        <h2>Quản trị cửa hàng</h2>
      </div>

      <nav className="admin-tabs admin-route-tabs" aria-label="Điều hướng quản trị">
        {MODULES.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `tab-btn admin-route-tab ${isActive ? "active" : ""}`}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </section>
  );
};

export default AdminShellPage;
