import { useEffect, useState } from "react";
import api, { getErrors } from "../api/client";
import { useAuth } from "../context/AuthContext";
import "../dashboard.css";

const NHAN_VAI_TRO = {
  customer: "Khách hàng",
  staff: "Nhân viên",
  owner: "Chủ sân",
  admin: "Quản trị viên",
};

const FORM_TAO_MOI = {
  name: "",
  email: "",
  password: "",
  role: "staff",
};

export default function QuanLyNguoiDung() {
  const { user: taiKhoanHienTai } = useAuth();
  const [danhSach, setDanhSach] = useState([]);
  const [dangTai, setDangTai] = useState(true);
  const [dangLuu, setDangLuu] = useState(false);
  const [idDangCapNhat, setIdDangCapNhat] = useState(null);

  const [tuKhoa, setTuKhoa] = useState("");
  const [locVaiTro, setLocVaiTro] = useState("");
  const [form, setForm] = useState(FORM_TAO_MOI);
  const [loi, setLoi] = useState("");
  const [thongBao, setThongBao] = useState("");

  async function taiDanhSach(q = tuKhoa, role = locVaiTro) {
    setDangTai(true);
    setLoi("");
    try {
      const params = {};
      if (q.trim()) params.q = q.trim();
      if (role) params.role = role;

      const res = await api.get("/admin/users", { params });
      const duLieu = Array.isArray(res.data) ? res.data : res.data.data || [];
      setDanhSach(duLieu);
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setDangTai(false);
    }
  }

  useEffect(() => {
    taiDanhSach("", "");
  }, []);

  async function xuLyTaoTaiKhoan(e) {
    e.preventDefault();
    setLoi("");
    setThongBao("");

    if (!form.name.trim() || !form.email.trim() || !form.password.trim()) {
      setLoi("Vui lòng nhập đầy đủ họ tên, email và mật khẩu.");
      return;
    }

    setDangLuu(true);
    try {
      const res = await api.post("/admin/users", {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      });
      const moi = res.data?.data || res.data;
      setDanhSach((prev) => [...prev, moi]);
      setForm(FORM_TAO_MOI);
      setThongBao(`Đã tạo tài khoản "${moi.email}".`);
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setDangLuu(false);
    }
  }

  async function doiVaiTro(nguoiDung, vaiTroMoi) {
    if (nguoiDung.role === vaiTroMoi) return;
    setIdDangCapNhat(nguoiDung.id);
    setLoi("");
    setThongBao("");
    try {
      const res = await api.put(`/admin/users/${nguoiDung.id}`, { role: vaiTroMoi });
      const daSua = res.data?.data || res.data;
      setDanhSach((prev) => prev.map((u) => (u.id === nguoiDung.id ? daSua : u)));
      setThongBao(`Đã đổi vai trò của ${nguoiDung.name} sang ${NHAN_VAI_TRO[vaiTroMoi]}.`);
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setIdDangCapNhat(null);
    }
  }

  async function chuyenTrangThaiKhoa(nguoiDung) {
    const trangThaiMoi = !nguoiDung.is_active;
    setIdDangCapNhat(nguoiDung.id);
    setLoi("");
    setThongBao("");
    try {
      const res = await api.put(`/admin/users/${nguoiDung.id}`, { is_active: trangThaiMoi });
      const daSua = res.data?.data || res.data;
      setDanhSach((prev) => prev.map((u) => (u.id === nguoiDung.id ? daSua : u)));
      setThongBao(
        trangThaiMoi
          ? `Đã mở khóa tài khoản ${nguoiDung.email}.`
          : `Đã khóa tài khoản ${nguoiDung.email}.`
      );
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setIdDangCapNhat(null);
    }
  }

  async function datLaiMatKhau(nguoiDung) {
    const matKhauMoi = window.prompt(`Nhập mật khẩu mới cho ${nguoiDung.email} (tối thiểu 6 ký tự):`);
    if (!matKhauMoi) return;
    if (matKhauMoi.length < 6) {
      setLoi("Mật khẩu mới phải từ 6 ký tự trở lên.");
      return;
    }

    setIdDangCapNhat(nguoiDung.id);
    setLoi("");
    setThongBao("");
    try {
      await api.put(`/admin/users/${nguoiDung.id}`, { password: matKhauMoi });
      setThongBao(`Đã đặt lại mật khẩu cho ${nguoiDung.email}.`);
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setIdDangCapNhat(null);
    }
  }

  const tongSo = danhSach.length;
  const soBiKhoa = danhSach.filter((u) => !u.is_active).length;

  return (
    <div className="qls-wrap">
      <div className="qls-stats">
        <div className="qls-stat-card">
          <span className="qls-stat-label">Tổng tài khoản</span>
          <strong className="qls-stat-value">{tongSo}</strong>
        </div>
        <div className="qls-stat-card qls-stat-card--active">
          <span className="qls-stat-label">Đang hoạt động</span>
          <strong className="qls-stat-value qls-stat-value--active">{tongSo - soBiKhoa}</strong>
        </div>
        <div className="qls-stat-card qls-stat-card--maintenance">
          <span className="qls-stat-label">Đang bị khóa</span>
          <strong className="qls-stat-value qls-stat-value--maintenance">{soBiKhoa}</strong>
        </div>
      </div>

      {loi && <div className="qls-alert qls-alert--error">{loi}</div>}
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      {/* Form tạo nhanh tài khoản (owner / staff / admin / customer) */}
      <form className="qls-form" onSubmit={xuLyTaoTaiKhoan}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Tạo tài khoản mới</h2>
        </div>

        <div className="qls-form__grid">
          <div>
            <label className="qls-label">Họ và tên *</label>
            <input
              type="text"
              placeholder="Nguyễn Văn A"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="qls-input"
            />
          </div>

          <div>
            <label className="qls-label">Email đăng nhập *</label>
            <input
              type="email"
              placeholder="nhanvien@dragon.vn"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="qls-input"
            />
          </div>

          <div>
            <label className="qls-label">Mật khẩu *</label>
            <input
              type="password"
              placeholder="Tối thiểu 6 ký tự"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="qls-input"
            />
          </div>

          <div>
            <label className="qls-label">Vai trò</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="qls-input"
            >
              <option value="customer">Khách hàng (customer)</option>
              <option value="staff">Nhân viên (staff)</option>
              <option value="owner">Chủ sân (owner)</option>
              <option value="admin">Quản trị viên (admin)</option>
            </select>
          </div>
        </div>

        <div className="qls-form__actions">
          <button type="submit" disabled={dangLuu} className="qls-btn-primary">
            {dangLuu ? "Đang tạo..." : "+ Tạo tài khoản"}
          </button>
        </div>
      </form>

      {/* Thanh tìm kiếm & lọc vai trò */}
      <div className="qlnd-filter-bar">
        <input
          type="text"
          placeholder="Tìm theo tên hoặc email..."
          value={tuKhoa}
          onChange={(e) => setTuKhoa(e.target.value)}
          className="qls-input qlnd-search"
        />
        <select
          value={locVaiTro}
          onChange={(e) => {
            const val = e.target.value;
            setLocVaiTro(val);
            taiDanhSach(tuKhoa, val);
          }}
          className="qls-input qlnd-role-filter"
        >
          <option value="">Tất cả vai trò</option>
          <option value="customer">Khách hàng</option>
          <option value="staff">Nhân viên</option>
          <option value="owner">Chủ sân</option>
          <option value="admin">Quản trị viên</option>
        </select>
        <button
          type="button"
          className="qls-btn-secondary"
          onClick={() => taiDanhSach(tuKhoa, locVaiTro)}
        >
          Tìm kiếm
        </button>
      </div>

      {/* Bảng danh sách người dùng */}
      <div className="qls-table-box">
        {dangTai ? (
          <p className="qls-loading">Đang tải danh sách người dùng...</p>
        ) : (
          <table className="qls-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Họ tên</th>
                <th>Email</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th className="qls-th-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {danhSach.length === 0 ? (
                <tr>
                  <td colSpan={6} className="qls-empty">
                    Không tìm thấy tài khoản nào.
                  </td>
                </tr>
              ) : (
                danhSach.map((u) => {
                  const laChinhMinh = taiKhoanHienTai?.id === u.id;
                  const dangXuLy = idDangCapNhat === u.id;
                  const hoatDong = Boolean(u.is_active ?? true);

                  return (
                    <tr key={u.id}>
                      <td>{u.id}</td>
                      <td className="qls-cell-name">
                        {u.name} {laChinhMinh && <span className="qlnd-you">(Bạn)</span>}
                      </td>
                      <td className="qls-cell-desc">{u.email}</td>
                      <td>
                        <select
                          disabled={laChinhMinh || dangXuLy}
                          value={u.role}
                          onChange={(e) => doiVaiTro(u, e.target.value)}
                          className="qlnd-role-select"
                        >
                          <option value="customer">Khách hàng</option>
                          <option value="staff">Nhân viên</option>
                          <option value="owner">Chủ sân</option>
                          <option value="admin">Quản trị viên</option>
                        </select>
                      </td>
                      <td>
                        <span
                          className={`qls-badge ${
                            hoatDong ? "qls-badge--active" : "qls-badge--maintenance"
                          }`}
                        >
                          {hoatDong ? "Hoạt động" : "Đã khóa"}
                        </span>
                      </td>
                      <td className="qls-cell-actions">
                        <div className="qls-actions">
                          <button
                            type="button"
                            disabled={laChinhMinh || dangXuLy}
                            onClick={() => chuyenTrangThaiKhoa(u)}
                            className={`qls-btn-toggle ${
                              hoatDong
                                ? "qls-btn-toggle--to-maintenance"
                                : "qls-btn-toggle--to-active"
                            }`}
                          >
                            {hoatDong ? "Khóa" : "Mở khóa"}
                          </button>
                          <button
                            type="button"
                            disabled={dangXuLy}
                            onClick={() => datLaiMatKhau(u)}
                            className="qls-btn-secondary"
                          >
                            Đổi MK
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}