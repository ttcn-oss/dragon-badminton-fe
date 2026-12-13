import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get("/me")
      .then((res) => setUser(res.data.user ?? res.data))
      .catch(() => localStorage.removeItem("token"))
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const { data } = await api.post("/login", { email, password });
    localStorage.setItem("token", data.token);
    setUser(data.user);
    return data.user;
  }

  async function register(form) {
    const { data } = await api.post("/register", form);
    if (data.token) {
      localStorage.setItem("token", data.token);
      setUser(data.user);
      return data.user;
    }
    return null;
  }

  function loginWithGoogle(payload) {
    const token = payload?.token ?? payload?.access_token;
    const loggedInUser = payload?.user ?? payload?.data?.user ?? payload;
    if (token) {
      localStorage.setItem("token", token);
    }
    if (loggedInUser) {
      setUser(loggedInUser);
    }
    return loggedInUser;
  }

  async function logout() {
    try {
      await api.post("/logout");
    } catch {
      // bỏ qua, vẫn đăng xuất phía FE
    }
    localStorage.removeItem("token");
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, loginWithGoogle, logout, setUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

export function homeByRole(role) {
  switch (role) {
    case "admin":
      return "/admin";
    case "owner":
      return "/owner";
    case "staff":
      return "/staff";
    default:
      return "/user";
  }
}