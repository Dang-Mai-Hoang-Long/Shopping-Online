import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

const HomePage = lazy(() => import("./pages/HomePage.jsx"));
const ProductDetailPage = lazy(() => import("./pages/ProductDetailPage.jsx"));
const CartPage = lazy(() => import("./pages/CartPage.jsx"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage.jsx"));
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const RegisterPage = lazy(() => import("./pages/RegisterPage.jsx"));
const OrdersPage = lazy(() => import("./pages/OrdersPage.jsx"));
const AdminShellPage = lazy(() => import("./pages/admin/AdminShellPage.jsx"));
const AdminProductsModulePage = lazy(() => import("./pages/admin/AdminProductsModulePage.jsx"));
const AdminCategoriesModulePage = lazy(() => import("./pages/admin/AdminCategoriesModulePage.jsx"));
const AdminReportsModulePage = lazy(() => import("./pages/admin/AdminReportsModulePage.jsx"));
const AdminUsersModulePage = lazy(() => import("./pages/admin/AdminUsersModulePage.jsx"));
const AdminOrdersModulePage = lazy(() => import("./pages/admin/AdminOrdersModulePage.jsx"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage.jsx"));

const RouteFallback = () => (
  <section className="page-card center">
    <p>Đang tải trang...</p>
  </section>
);

const App = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />

          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <OrdersPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute role="admin">
                <AdminShellPage />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/admin/orders" replace />} />
            <Route path="products" element={<AdminProductsModulePage />} />
            <Route path="categories" element={<AdminCategoriesModulePage />} />
            <Route path="orders" element={<AdminOrdersModulePage />} />
            <Route path="reports" element={<AdminReportsModulePage />} />
            <Route path="users" element={<AdminUsersModulePage />} />
          </Route>

          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<Navigate to="/404" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
};

export default App;
