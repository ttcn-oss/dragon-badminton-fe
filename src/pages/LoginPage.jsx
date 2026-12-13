import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { homeByRole, useAuth } from "../context/AuthContext";
import api, { getErrors } from "../api/client";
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
  const auth = useAuth();
  const { user, login, loginWithGoogle } = auth;
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const isBusy = submitting || googleSubmitting;

  useEffect(() => {
    if (user?.role) {
      navigate(homeByRole(user.role), { replace: true });
    }
  }, [user, navigate]);

  function finishAuth(loggedInUser) {
    const role = loggedInUser?.role || "customer";
    const from = location.state?.from?.pathname;
    const target = isAllowedPathForRole(from, role) ? from : homeByRole(role);
    navigate(target, { replace: true });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setFieldErrors({});
    setSubmitting(true);

    try {
      const loggedInUser = await login(email.trim(), password);
      finishAuth(loggedInUser);
    } catch (err) {
      const { fields, message } = getErrors(err);
      setFieldErrors(fields);
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError("");
    setFieldErrors({});
    setGoogleSubmitting(true);

    try {
      const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

      if (!clientId || !window.google?.accounts?.oauth2) {
        const baseUrl = api.defaults?.baseURL || "";
        window.location.href = `${baseUrl}/auth/google/redirect`;
        return;
      }

      const tokenResponse = await new Promise((resolve, reject) => {
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: "openid email profile",
          callback: (res) => {
            if (res?.error) reject(new Error(res.error));
            else resolve(res);
          },
        });
        tokenClient.requestAccessToken();
      });

      const res = await api.post("/auth/google", {
        access_token: tokenResponse.access_token,
      });

      const loggedInUser = loginWithGoogle(res.data);
      finishAuth(loggedInUser);
    } catch (err) {
      const { message } = getErrors(err);
      setError(message || "Không thể đăng nhập bằng tài khoản Google.");
    } finally {
      setGoogleSubmitting(false);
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
            disabled={isBusy}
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
              disabled={isBusy}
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

        <button type="submit" className="auth-submit-btn" disabled={isBusy}>
          {submitting ? "Đang xác thực..." : "Đăng nhập"}
        </button>

        <div className="auth-divider" role="separator">
          <span>hoặc</span>
        </div>

        <button
          type="button"
          className="auth-google-btn"
          onClick={handleGoogleLogin}
          disabled={isBusy}
        >
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          <span>
            {googleSubmitting ? "Đang kết nối Google..." : "Tiếp tục với tài khoản Google"}
          </span>
        </button>

        <div className="auth-footer">
          Chưa có tài khoản? <Link to="/register">Đăng ký ngay</Link>
        </div>
      </form>
    </div>
  );
}