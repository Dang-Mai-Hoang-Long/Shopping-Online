import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";

const validateLoginField = (field, value) => {
  const nextValue = String(value || "").trim();

  if (field === "identifier") {
    if (!nextValue) return "Vui lòng nhập email hoặc tên đăng nhập";
    if (nextValue.length < 3) return "Thông tin đăng nhập quá ngắn";
    return "";
  }

  if (field === "password") {
    if (!value) return "Vui lòng nhập mật khẩu";
    if (String(value).length < 6) return "Mật khẩu cần tối thiểu 6 ký tự";
    return "";
  }

  return "";
};

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { success, error: notifyError } = useToast();

  const [form, setForm] = useState({ identifier: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fromPath = location.state?.from?.pathname || "/";

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: validateLoginField(field, value) }));
  };

  const validateBeforeSubmit = () => {
    const nextErrors = {
      identifier: validateLoginField("identifier", form.identifier),
      password: validateLoginField("password", form.password)
    };

    setFieldErrors(nextErrors);
    return !nextErrors.identifier && !nextErrors.password;
  };

  const onSubmit = async (event) => {
    event.preventDefault();

    if (!validateBeforeSubmit()) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      await login(form);
      success("Đăng nhập thành công", "Xin chào");
      navigate(fromPath, { replace: true });
    } catch (err) {
      const message = err.response?.data?.message || "Đăng nhập thất bại";
      setError(message);
      notifyError(message, "Không thể đăng nhập");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-wrap">
      <form className="page-card" onSubmit={onSubmit}>
        <h2>Đăng nhập</h2>

        <label htmlFor="identifier">Email hoặc tên đăng nhập</label>
        <input
          id="identifier"
          type="text"
          autoComplete="username"
          value={form.identifier}
          onChange={(event) => updateField("identifier", event.target.value)}
          onBlur={(event) =>
            setFieldErrors((current) => ({
              ...current,
              identifier: validateLoginField("identifier", event.target.value)
            }))
          }
          aria-invalid={Boolean(fieldErrors.identifier)}
          aria-describedby={fieldErrors.identifier ? "identifier-error" : undefined}
          required
        />
        {fieldErrors.identifier ? (
          <p id="identifier-error" className="field-error">
            {fieldErrors.identifier}
          </p>
        ) : null}

        <label htmlFor="password">Mật khẩu</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(event) => updateField("password", event.target.value)}
          onBlur={(event) =>
            setFieldErrors((current) => ({
              ...current,
              password: validateLoginField("password", event.target.value)
            }))
          }
          aria-invalid={Boolean(fieldErrors.password)}
          aria-describedby={fieldErrors.password ? "password-error" : undefined}
          required
        />
        {fieldErrors.password ? (
          <p id="password-error" className="field-error">
            {fieldErrors.password}
          </p>
        ) : null}

        {error ? <p className="alert-box">{error}</p> : null}

        <button type="submit" className="solid-btn" disabled={loading}>
          {loading ? "Đang xử lý..." : "Đăng nhập"}
        </button>

        <p className="muted-text">Tài khoản quản trị mặc định: admin / admin123</p>

        <p>
          Chưa có tài khoản? <Link to="/register">Đăng ký tại đây</Link>
        </p>
      </form>
    </section>
  );
};

export default LoginPage;
