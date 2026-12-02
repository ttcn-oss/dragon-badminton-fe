import { useEffect, useState } from "react";
import api, { getErrors } from "../api/client";
import "../dashboard.css";

export default function TongQuanAdmin({ onSelectMenu }) {
  const [courts, setCourts] = useState([]);
  const [users, setUsers] = useState([]);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState("");

  useEffect(() => {
    let huy = false;

    async function taiDuLieuTongQuan() {
      setDangTai(true);
      setLoi("");
      try {
        const [courtsRes, usersRes] = await Promise.all([
          api.get("/courts"),
          api.get("/admin/users"),
        ]);

        if (huy) return;
        const dsSan = Array.isArray(courtsRes.data)
          ? courtsRes.data
          : courtsRes.data.data || [];
        const dsUser = Array.isArray(usersRes.data)
          ? usersRes.data
          : usersRes.data.data || [];

        setCourts(dsSan);
        setUsers(dsUser);
      } catch (err) {
        if (!huy) setLoi(getErrors(err).message);
      } finally {
        if (!huy) setDangTai(false);
      }
    }

    taiDuLieuTongQuan();
    return () => {
      huy = true;
    };
  }, []);

  const tongSan = courts.length;
  const sanHoatDong = courts.filter((c) => c.status === "active").length;
  const sanBaoTri = courts.filter((c) => c.status === "maintenance").length;

  const tongTaiKhoan = users.length;
  const soKhachHang = users.filter((u) => u.role === "customer").length;
  const soNhanVien = users.filter((u) => u.role === "staff").length;
  const soChuSan = users.filter((u) => u.role === "owner").length;
  const soAdmin = users.filter((u) => u.role === "admin").length;

  return (
    <div className="qls-wrap">
      {loi && <div className="qls-alert qls-alert--error">{loi}</div>}

      {dangTai ? (
        <div className="qls-table-box">
          <p className="qls-loading">Đang tải dữ liệu tổng quan hệ thống...</p>
        </div>
      ) : (
        <>
          {/* Thống kê sân */}
          <div className="qls-stats">
            <div className="qls-stat-card">
              <span className="qls-stat-label">Tổng số sân</span>
              <strong className="qls-stat-value">{tongSan}</strong>
            </div>
            <div className="qls-stat-card qls-stat-card--active">
              <span className="qls-stat-label">Sân đang hoạt động</span>
              <strong className="qls-stat-value qls-stat-value--active">
                {sanHoatDong}
              </strong>
            </div>
            <div className="qls-stat-card qls-stat-card--maintenance">
              <span className="qls-stat-label">Sân đang bảo trì</span>
              <strong className="qls-stat-value qls-stat-value--maintenance">
                {sanBaoTri}
              </strong>
            </div>
          </div>

          {/* Thống kê người dùng */}
          <div className="qls-stats">
            <div className="qls-stat-card">
              <span className="qls-stat-label">Tổng tài khoản</span>
              <strong className="qls-stat-value">{tongTaiKhoan}</strong>
            </div>
            <div className="qls-stat-card">
              <span className="qls-stat-label">Khách hàng / Nhân viên</span>
              <strong className="qls-stat-value">
                {soKhachHang} / {soNhanVien}
              </strong>
            </div>
            <div className="qls-stat-card">
              <span className="qls-stat-label">Chủ sân / Quản trị viên</span>
              <strong className="qls-stat-value">
                {soChuSan} / {soAdmin}
              </strong>
            </div>
          </div>

          {/* Lối tắt điều hướng nhanh */}
          <div className="qls-form">
            <div className="qls-form__head">
              <h2 className="qls-form__title">Truy cập nhanh các phân hệ quản trị</h2>
            </div>
            <div className="qls-form__actions">
              <button
                type="button"
                className="qls-btn-primary"
                onClick={() => onSelectMenu?.("Người dùng")}
              >
                Quản lý người dùng
              </button>
              <button
                type="button"
                className="qls-btn-secondary"
                onClick={() => onSelectMenu?.("Quản lý sân")}
              >
                Quản lý sân
              </button>
              <button
                type="button"
                className="qls-btn-secondary"
                onClick={() => onSelectMenu?.("Cấu hình hệ thống")}
              >
                Cấu hình hệ thống
              </button>
              <button
                type="button"
                className="qls-btn-secondary"
                onClick={() => onSelectMenu?.("Giao dịch")}
              >
                Giao dịch
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}