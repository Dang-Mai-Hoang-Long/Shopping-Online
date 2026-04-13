import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useToast } from "../contexts/ToastContext.jsx";

const PHONE_PATTERN = /^[0-9]{9,11}$/;

const validateRegisterField = (field, value) => {
  const text = String(value || "").trim();

  if (field === "name") {
    if (!text) return "Vui lòng nhập họ tên";
    if (text.length < 2) return "Họ tên cần tối thiểu 2 ký tự";
    return "";
  }

  if (field === "email") {
    if (!text) return "Vui lòng nhập email";
    if (!text.includes("@") || text.startsWith("@") || text.endsWith("@")) {
      return "Email không hợp lệ";
    }
    return "";
  }

  if (field === "username") {
    if (!text) return "";
    if (text.length < 3) return "Tên đăng nhập cần tối thiểu 3 ký tự";
    return "";
  }

  if (field === "phone") {
    if (!text) return "";
    if (!PHONE_PATTERN.test(text)) return "Số điện thoại gồm 9-11 chữ số";
    return "";
  }

  if (field === "password") {
    if (!value) return "Vui lòng nhập mật khẩu";
    if (String(value).length < 6) return "Mật khẩu cần tối thiểu 6 ký tự";
    return "";
  }

  return "";
};

const RegisterPage = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const { success, error: notifyError } = useToast();

  const [form, setForm] = useState({
    name: "",
    username: "",
    phone: "",
    email: "",
    password: ""
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: validateRegisterField(field, value) }));
  };

  const validateBeforeSubmit = () => {
    const nextErrors = {
      name: validateRegisterField("name", form.name),
      email: validateRegisterField("email", form.email),
      username: validateRegisterField("username", form.username),
      phone: validateRegisterField("phone", form.phone),
      password: validateRegisterField("password", form.password)
    };

    setFieldErrors(nextErrors);

    return Object.values(nextErrors).every((item) => !item);
  };

  const onSubmit = async (event) => {
    event.preventDefault();

    if (!validateBeforeSubmit()) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      await register(form);
      success("Đăng ký thành công", "Chào mừng bạn");
      navigate("/");
    } catch (err) {
      const message = err.response?.data?.message || "Đăng ký thất bại";
      setError(message);
      notifyError(message, "Không thể đăng ký");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-wrap">
      <form className="page-card" onSubmit={onSubmit}>
        <h2>Tạo tài khoản mới</h2>

        <label htmlFor="name">Họ tên</label>
        <input
          id="name"
          autoComplete="name"
          value={form.name}
          onChange={(event) => updateField("name", event.target.value)}
          onBlur={(event) =>
            setFieldErrors((current) => ({
              ...current,
              name: validateRegisterField("name", event.target.value)
            }))
          }
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={fieldErrors.name ? "name-error" : undefined}
          required
        />
        {fieldErrors.name ? (
          <p id="name-error" className="field-error">
            {fieldErrors.name}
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
              phone: validateRegisterField("phone", event.target.value)
            }))
          }
          aria-invalid={Boolean(fieldErrors.phone)}
          aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
          placeholder="Ví dụ: 0901234567"
        />
        {fieldErrors.phone ? (
          <p id="phone-error" className="field-error">
            {fieldErrors.phone}
          </p>
        ) : null}

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(event) => updateField("email", event.target.value)}
          onBlur={(event) =>
            setFieldErrors((current) => ({
              ...current,
              email: validateRegisterField("email", event.target.value)
            }))
          }
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "email-error" : undefined}
          required
        />
        {fieldErrors.email ? (
          <p id="email-error" className="field-error">
            {fieldErrors.email}
          </p>
        ) : null}

        <label htmlFor="username">Tên đăng nhập (tùy chọn)</label>
        <input
          id="username"
          autoComplete="username"
          value={form.username}
          onChange={(event) => updateField("username", event.target.value)}
          onBlur={(event) =>
            setFieldErrors((current) => ({
              ...current,
              username: validateRegisterField("username", event.target.value)
            }))
          }
          aria-invalid={Boolean(fieldErrors.username)}
          aria-describedby={fieldErrors.username ? "username-error" : undefined}
          placeholder="Nếu bỏ trống sẽ tự tạo từ email"
        />
        {fieldErrors.username ? (
          <p id="username-error" className="field-error">
            {fieldErrors.username}
          </p>
        ) : null}

        <label htmlFor="password">Mật khẩu</label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          minLength="6"
          value={form.password}
          onChange={(event) => updateField("password", event.target.value)}
          onBlur={(event) =>
            setFieldErrors((current) => ({
              ...current,
              password: validateRegisterField("password", event.target.value)
            }))
          }
          aria-invalid={Boolean(fieldErrors.password)}
          aria-describedby={fieldErrors.password ? "password-register-error" : undefined}
          required
        />
        {fieldErrors.password ? (
          <p id="password-register-error" className="field-error">
            {fieldErrors.password}
          </p>
        ) : null}

        {error ? <p className="alert-box">{error}</p> : null}

        <button type="submit" className="solid-btn" disabled={loading}>
          {loading ? "Đang xử lý..." : "Đăng ký"}
        </button>

        <p>
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
        </p>
      </form>
    </section>
  );
};

export default RegisterPage;
