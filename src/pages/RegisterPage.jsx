import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { homeByRole, useAuth } from "../context/AuthContext";
import api, { getErrors } from "../api/client";
import Logo from "../components/Logo";
import "../auth.css";

export default function RegisterPage() {
  const auth = useAuth();
  const { register, loginWithGoogle } = auth;
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
  });
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [needVerify, setNeedVerify] = useState(false);

  const isBusy = submitting || googleSubmitting;

  function update(field) {
    return (e) => setForm({ ...form, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setFieldErrors({});

    if (form.password.length < 8) {
      setFieldErrors({ password: ["Mật khẩu tối thiểu 8 ký tự."] });
      return;
    }
    if (form.password !== form.password_confirmation) {
      setFieldErrors({ password_confirmation: ["Mật khẩu nhập lại không khớp."] });
      return;
    }

    setSubmitting(true);
    try {
      const user = await register(form);
      if (user) navigate(homeByRole(user.role), { replace: true });
      else setNeedVerify(true);
    } catch (err) {
      const { fields, message } = getErrors(err);
      setFieldErrors(fields);
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleRegister() {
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
        intent: "register",
      });

      const loggedInUser = loginWithGoogle(res.data);
      navigate(homeByRole(loggedInUser?.role || "customer"), { replace: true });
    } catch (err) {
      const { message } = getErrors(err);
      setError(message || "Không thể đăng ký/đăng nhập bằng Google.");
    } finally {
      setGoogleSubmitting(false);
    }
  }

  if (needVerify) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <Logo />
          <h1>Kiểm tra email của bạn</h1>
          <p className="auth-note">
            Mình đã gửi link xác thực tới <b>{form.email}</b>. Bấm vào link đó rồi quay lại{" "}
            <Link to="/login">đăng nhập</Link>.
          </p>
        </div>
      </div>
    );
  }

  const fieldError = (name) =>
    fieldErrors[name] && <span className="field-error">{fieldErrors[name][0]}</span>;

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={handleSubmit}>
        <Logo />
        <h1>Đăng ký</h1>

        {error && <div className="auth-error">{error}</div>}

        <label>
          Họ và tên
          <input
            value={form.name}
            onChange={update("name")}
            placeholder="Nguyễn Văn A"
            required
            autoComplete="name"
            disabled={isBusy}
          />
          {fieldError("name")}
        </label>

        <label>
          Email
          <input
            type="email"
            value={form.email}
            onChange={update("email")}
            placeholder="ban@example.com"
            required
            autoComplete="email"
            disabled={isBusy}
          />
          {fieldError("email")}
        </label>

        <label>
          Mật khẩu
          <input
            type="password"
            value={form.password}
            onChange={update("password")}
            placeholder="Tối thiểu 8 ký tự"
            required
            autoComplete="new-password"
            disabled={isBusy}
          />
          {fieldError("password")}
        </label>

        <label>
          Nhập lại mật khẩu
          <input
            type="password"
            value={form.password_confirmation}
            onChange={update("password_confirmation")}
            placeholder="Nhập lại mật khẩu"
            required
            autoComplete="new-password"
            disabled={isBusy}
          />
          {fieldError("password_confirmation")}
        </label>

        <button type="submit" disabled={isBusy}>
          {submitting ? "Đang tạo tài khoản..." : "Đăng ký"}
        </button>

        <div className="auth-divider" role="separator">
          <span>hoặc</span>
        </div>

        <button
          type="button"
          className="auth-google-btn"
          onClick={handleGoogleRegister}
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
            {googleSubmitting ? "Đang kết nối Google..." : "Đăng ký / Đăng nhập với Google"}
          </span>
        </button>

        <div className="auth-links center">
          <span>
            Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
          </span>
        </div>
      </form>
    </div>
  );
}