import { useEffect, useState } from "react";
import api, { getErrors } from "../api/client";
import "../dashboard.css";

const FORM_RONG = {
  name: "",
  description: "",
  image_url: "",
  status: "active",
};

export default function QuanLySan() {
  const [danhSachSan, setDanhSachSan] = useState([]);
  const [dangTai, setDangTai] = useState(true);
  const [dangLuu, setDangLuu] = useState(false);
  const [idDangChuyenTrangThai, setIdDangChuyenTrangThai] = useState(null);
  const [loi, setLoi] = useState("");
  const [thongBao, setThongBao] = useState("");

  const [idDangSua, setIdDangSua] = useState(null);
  const [form, setForm] = useState(FORM_RONG);

  async function taiDanhSachSan() {
    setDangTai(true);
    setLoi("");
    try {
      const res = await api.get("/courts");
      const duLieu = Array.isArray(res.data) ? res.data : res.data.data || [];
      setDanhSachSan(duLieu);
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setDangTai(false);
    }
  }

  useEffect(() => {
    taiDanhSachSan();
  }, []);

  function batDauSua(san) {
    setIdDangSua(san.id);
    setForm({
      name: san.name || "",
      description: san.description || "",
      image_url: san.image_url || "",
      status: san.status || "active",
    });
    setThongBao("");
    setLoi("");
  }

  function huySua() {
    setIdDangSua(null);
    setForm(FORM_RONG);
    setLoi("");
  }

  async function xuLyLuu(e) {
    e.preventDefault();
    setLoi("");
    setThongBao("");

    if (!form.name.trim()) {
      setLoi("Vui lòng nhập tên sân.");
      return;
    }

    setDangLuu(true);
    try {
      const duLieuGui = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        image_url: form.image_url.trim() || null,
        status: form.status,
      };

      if (idDangSua !== null) {
        const res = await api.put(`/courts/${idDangSua}`, duLieuGui);
        const sanDaCapNhat = res.data?.data || res.data;
        setDanhSachSan((prev) =>
          prev.map((san) => (san.id === idDangSua ? sanDaCapNhat : san))
        );
        setThongBao(`Đã cập nhật "${sanDaCapNhat.name}".`);
        huySua();
      } else {
        const res = await api.post("/courts", duLieuGui);
        const sanMoi = res.data?.data || res.data;
        setDanhSachSan((prev) => [...prev, sanMoi]);
        setThongBao(`Đã thêm "${sanMoi.name}".`);
        setForm(FORM_RONG);
      }
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setDangLuu(false);
    }
  }

  async function chuyenTrangThai(san) {
    const trangThaiMoi = san.status === "active" ? "maintenance" : "active";
    setIdDangChuyenTrangThai(san.id);
    setLoi("");
    setThongBao("");

    try {
      const res = await api.put(`/courts/${san.id}`, { status: trangThaiMoi });
      const sanDaCapNhat = res.data?.data || res.data;
      setDanhSachSan((prev) =>
        prev.map((item) => (item.id === san.id ? sanDaCapNhat : item))
      );
      setThongBao(
        `${san.name} đã chuyển sang ${
          trangThaiMoi === "active" ? "Hoạt động" : "Bảo trì"
        }.`
      );
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setIdDangChuyenTrangThai(null);
    }
  }

  async function xoaSan(san) {
    if (!window.confirm(`Xóa "${san.name}"?`)) return;
    setLoi("");
    setThongBao("");

    try {
      await api.delete(`/courts/${san.id}`);
      setDanhSachSan((prev) => prev.filter((item) => item.id !== san.id));
      if (idDangSua === san.id) huySua();
      setThongBao(`Đã xóa "${san.name}".`);
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  const soSanHoatDong = danhSachSan.filter((s) => s.status === "active").length;
  const soSanBaoTri = danhSachSan.length - soSanHoatDong;

  return (
    <div className="qls-wrap">
      <div className="qls-stats">
        <div className="qls-stat-card">
          <span className="qls-stat-label">Tổng số sân</span>
          <strong className="qls-stat-value">{danhSachSan.length}</strong>
        </div>
        <div className="qls-stat-card qls-stat-card--active">
          <span className="qls-stat-label">Đang hoạt động</span>
          <strong className="qls-stat-value qls-stat-value--active">
            {soSanHoatDong}
          </strong>
        </div>
        <div className="qls-stat-card qls-stat-card--maintenance">
          <span className="qls-stat-label">Đang bảo trì</span>
          <strong className="qls-stat-value qls-stat-value--maintenance">
            {soSanBaoTri}
          </strong>
        </div>
      </div>

      {loi && <div className="qls-alert qls-alert--error">{loi}</div>}
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      <form className="qls-form" onSubmit={xuLyLuu}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">
            {idDangSua !== null ? `Sửa thông tin sân #${idDangSua}` : "Thêm sân mới"}
          </h2>
          {idDangSua !== null && (
            <button type="button" className="qls-btn-secondary" onClick={huySua}>
              Hủy sửa
            </button>
          )}
        </div>

        <div className="qls-form__grid">
          <div>
            <label className="qls-label">Tên sân *</label>
            <input
              type="text"
              placeholder="Ví dụ: Sân 13"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="qls-input"
            />
          </div>

          <div>
            <label className="qls-label">Trạng thái</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="qls-input"
            >
              <option value="active">Hoạt động</option>
              <option value="maintenance">Bảo trì</option>
            </select>
          </div>

          <div>
            <label className="qls-label">Mô tả</label>
            <input
              type="text"
              placeholder="Thảm PVC, đèn chống chói..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="qls-input"
            />
          </div>

          <div>
            <label className="qls-label">Đường dẫn ảnh</label>
            <input
              type="text"
              placeholder="/images/san-1.jpg"
              value={form.image_url}
              onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              className="qls-input"
            />
          </div>
        </div>

        <div className="qls-form__actions">
          <button type="submit" disabled={dangLuu} className="qls-btn-primary">
            {dangLuu
              ? "Đang lưu..."
              : idDangSua !== null
              ? "Lưu thay đổi"
              : "+ Thêm sân"}
          </button>
        </div>
      </form>

      <div className="qls-table-box">
        {dangTai ? (
          <p style={{ padding: 16, margin: 0 }}>Đang tải danh sách sân...</p>
        ) : (
          <table className="qls-table">
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên sân</th>
                <th>Mô tả</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: "right" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {danhSachSan.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", color: "#64748b" }}>
                    Chưa có sân nào.
                  </td>
                </tr>
              ) : (
                danhSachSan.map((san) => {
                  const dangHoatDong = san.status === "active";
                  const dangDoi = idDangChuyenTrangThai === san.id;
                  return (
                    <tr key={san.id}>
                      <td>{san.id}</td>
                      <td style={{ fontWeight: 600, color: "#0f172a" }}>{san.name}</td>
                      <td style={{ color: "#475569" }}>{san.description || "—"}</td>
                      <td>
                        <span
                          className={`qls-badge ${
                            dangHoatDong ? "qls-badge--active" : "qls-badge--maintenance"
                          }`}
                        >
                          {dangHoatDong ? "Hoạt động" : "Bảo trì"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <div className="qls-actions">
                          <button
                            type="button"
                            disabled={dangDoi}
                            onClick={() => chuyenTrangThai(san)}
                            className={`qls-btn-toggle ${
                              dangHoatDong
                                ? "qls-btn-toggle--to-maintenance"
                                : "qls-btn-toggle--to-active"
                            }`}
                          >
                            {dangDoi
                              ? "..."
                              : dangHoatDong
                              ? "Chuyển bảo trì"
                              : "Bật hoạt động"}
                          </button>

                          <button
                            type="button"
                            onClick={() => batDauSua(san)}
                            className="qls-btn-secondary"
                          >
                            Sửa
                          </button>

                          <button
                            type="button"
                            onClick={() => xoaSan(san)}
                            className="qls-btn-danger"
                          >
                            Xóa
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