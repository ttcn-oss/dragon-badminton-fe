import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { homeByRole, useAuth } from "../context/AuthContext";
import { getErrors } from "../api/client";
import Logo from "../components/Logo";
import "../auth.css";

function isAllowedPathForRole(pathname, role) {
  if (!pathname || pathname === "/" || pathname === "/login" || pathname === "/register") {
    return false;
  }
  if (pathname.startsWith("/admin")) return role === "admin";
  if (pathname.startsWith("/owner")) return role === "owner";
  if (pathname.startsWith("/staff")) return role === "staff";
  if (pathname.startsWith("/user")) return role === "customer";
  return false;
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Nếu đã đăng nhập sẵn thì tự động đưa về đúng trang theo vai trò
  useEffect(() => {
    if (user?.role) {
      navigate(homeByRole(user.role), { replace: true });
    }
  }, [user, navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    setSubmitting(true);

    try {
      const loggedInUser = await login(email.trim(), password);
      const from = location.state?.from?.pathname;
      const target = isAllowedPathForRole(from, loggedInUser.role)
        ? from
        : homeByRole(loggedInUser.role);

      navigate(target, { replace: true });
    } catch (err) {
      const { fields, message } = getErrors(err);
      setFieldErrors(fields);
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit} noValidate>
        <div className="auth-header">
          <Logo />
          <h1>Chào mừng trở lại</h1>
          <p className="auth-subtitle">Đăng nhập vào hệ thống Dragon Badminton</p>
        </div>

        {error && (
          <div className="auth-error" role="alert">
            {error}
          </div>
        )}

        <label className="auth-field">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError("");
            }}
            placeholder="admin@dragon.vn"
            required
            autoFocus
            autoComplete="email"
            disabled={submitting}
          />
          {fieldErrors.email && (
            <span className="field-error">{fieldErrors.email[0]}</span>
          )}
        </label>

        <label className="auth-field">
          <div className="auth-label-row">
            <span>Mật khẩu</span>
            <Link to="/forgot-password" className="auth-forgot-link">
              Quên mật khẩu?
            </Link>
          </div>

          <div className="auth-password-wrap">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError("");
              }}
              placeholder="Nhập mật khẩu"
              required
              autoComplete="current-password"
              disabled={submitting}
            />
            <button
              type="button"
              className="auth-eye-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              tabIndex={-1}
            >
              {showPassword ? "Ẩn" : "Hiện"}
            </button>
          </div>

          {fieldErrors.password && (
            <span className="field-error">{fieldErrors.password[0]}</span>
          )}
        </label>

        <button type="submit" className="auth-submit-btn" disabled={submitting}>
          {submitting ? "Đang xác thực..." : "Đăng nhập"}
        </button>

        <div className="auth-footer">
          Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link>
        </div>
      </form>
    </div>
  );
}