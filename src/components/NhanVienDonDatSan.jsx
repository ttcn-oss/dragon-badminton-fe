import { useEffect, useMemo, useState } from "react";
import api, { getErrors } from "../api/client";
import "../dashboard.css";

function layHomNay() {
  const d = new Date();
  const thang = String(d.getMonth() + 1).padStart(2, "0");
  const ngay = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${thang}-${ngay}`;
}

function nhanTrangThai(status) {
  switch (status) {
    case "checked_in":
      return { text: "Đã check-in", cls: "qls-badge--active" };
    case "confirmed":
      return { text: "Đã thanh toán", cls: "qls-badge--active" };
    case "pending":
      return { text: "Chờ thanh toán", cls: "kh-badge--pending" };
    case "cancelled":
      return { text: "Đã hủy", cls: "qls-badge--maintenance" };
    default:
      return { text: status || "Chờ xử lý", cls: "kh-badge--pending" };
  }
}

export default function NhanVienDonDatSan() {
  const [ngayLoc, setNgayLoc] = useState(layHomNay);
  const [trangThaiLoc, setTrangThaiLoc] = useState("all");
  const [tuKhoa, setTuKhoa] = useState("");
  const [dsDon, setDsDon] = useState([]);
  const [loading, setLoading] = useState(true);
  const [thongBao, setThongBao] = useState(null); // { type, text }

  function taiLai() {
    api
      .get("/staff/bookings")
      .then((res) => setDsDon(Array.isArray(res.data) ? res.data : []))
      .catch((err) => setThongBao({ type: "error", text: getErrors(err).message }))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    taiLai();
    const timer = setInterval(taiLai, 10000); // tự làm mới 10 giây/lần
    return () => clearInterval(timer);
  }, []);

  const thongKe = useMemo(() => {
    const donTheoNgay = dsDon.filter((d) => !ngayLoc || d.date === ngayLoc);
    return {
      tong: donTheoNgay.length,
      choThanhToan: donTheoNgay.filter((d) => d.status === "pending").length,
      daThanhToan: donTheoNgay.filter((d) => d.status === "confirmed").length,
      daCheckIn: donTheoNgay.filter((d) => d.status === "checked_in").length,
    };
  }, [dsDon, ngayLoc]);

  const danhSachHienThi = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    return dsDon.filter((don) => {
      const khopNgay = !ngayLoc || don.date === ngayLoc;
      const khopTrangThai = trangThaiLoc === "all" || don.status === trangThaiLoc;
      const slotText = (don.slots || [])
        .map((s) => `${s.court_name} ${s.slot}`)
        .join(" ")
        .toLowerCase();
      const khopTuKhoa =
        !q || String(don.code || "").toLowerCase().includes(q) || slotText.includes(q);
      return khopNgay && khopTrangThai && khopTuKhoa;
    });
  }, [dsDon, ngayLoc, trangThaiLoc, tuKhoa]);

  async function checkIn(code) {
    try {
      await api.post(`/bookings/${code}/check-in`);
      setThongBao({ type: "success", text: `Đã check-in khách cho đơn ${code}.` });
      taiLai();
    } catch (err) {
      setThongBao({ type: "error", text: getErrors(err).message });
    }
  }

  async function huyDon(code) {
    if (!window.confirm(`Hủy đơn ${code}?`)) return;
    try {
      await api.post(`/bookings/${code}/cancel`);
      setThongBao({ type: "success", text: `Đã hủy đơn ${code}.` });
      taiLai();
    } catch (err) {
      setThongBao({ type: "error", text: getErrors(err).message });
    }
  }

  if (loading) {
    return (
      <div className="qls-table-box">
        <p className="qls-loading">Đang tải danh sách đơn...</p>
      </div>
    );
  }

  return (
    <div className="qls-wrap">
      {thongBao && (
        <div
          className={`qls-alert ${
            thongBao.type === "success" ? "qls-alert--success" : "qls-alert--error"
          }`}
        >
          {thongBao.text}
        </div>
      )}

      <div className="qls-stats">
        <div className="qls-stat-card">
          <span className="qls-stat-label">Tổng đơn theo ngày</span>
          <span className="qls-stat-value">{thongKe.tong}</span>
        </div>
        <div className="qls-stat-card qls-stat-card--maintenance">
          <span className="qls-stat-label">Chờ thanh toán</span>
          <span className="qls-stat-value qls-stat-value--maintenance">
            {thongKe.choThanhToan}
          </span>
        </div>
        <div className="qls-stat-card qls-stat-card--active">
          <span className="qls-stat-label">Đã thanh toán</span>
          <span className="qls-stat-value qls-stat-value--active">
            {thongKe.daThanhToan}
          </span>
        </div>
        <div className="qls-stat-card qls-stat-card--active">
          <span className="qls-stat-label">Đã check-in</span>
          <span className="qls-stat-value qls-stat-value--active">
            {thongKe.daCheckIn}
          </span>
        </div>
      </div>

      <div className="qls-form">
        <div className="qlnd-filter-bar">
          <label className="kh-date-label">
            <span>Ngày</span>
            <input
              type="date"
              value={ngayLoc}
              onChange={(e) => setNgayLoc(e.target.value)}
            />
          </label>

          <button
            type="button"
            className="qls-btn-secondary"
            onClick={() => setNgayLoc("")}
          >
            Tất cả ngày
          </button>

          <input
            type="text"
            className="qls-input qlnd-search"
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
            placeholder="Tìm mã đơn, sân, khung giờ..."
          />

          <select
            className="qls-input qlnd-role-filter"
            value={trangThaiLoc}
            onChange={(e) => setTrangThaiLoc(e.target.value)}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="pending">Chờ thanh toán</option>
            <option value="confirmed">Đã thanh toán</option>
            <option value="checked_in">Đã check-in</option>
            <option value="cancelled">Đã hủy</option>
          </select>
        </div>
      </div>

      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>Mã đơn</th>
              <th>Ngày</th>
              <th>Khung giờ / Sân</th>
              <th>Tổng tiền</th>
              <th>Trạng thái</th>
              <th className="qls-th-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {danhSachHienThi.length === 0 ? (
              <tr>
                <td colSpan={6} className="qls-empty">
                  Không có đơn đặt sân nào phù hợp bộ lọc.
                </td>
              </tr>
            ) : (
              danhSachHienThi.map((don) => {
                const st = nhanTrangThai(don.status);
                return (
                  <tr key={don.code}>
                    <td className="qls-cell-name">{don.code}</td>
                    <td>{don.date}</td>
                    <td className="qls-cell-desc">
                      {(don.slots || [])
                        .map((s) => `${s.court_name} (${s.slot})`)
                        .join(", ")}
                    </td>
                    <td>{Number(don.total_amount || 0).toLocaleString("vi-VN")} đ</td>
                    <td>
                      <span className={`qls-badge ${st.cls}`}>{st.text}</span>
                    </td>
                    <td className="qls-cell-actions">
                      <div className="qls-actions">
                        {don.status === "confirmed" && (
                          <button
                            type="button"
                            className="qls-btn-secondary"
                            onClick={() => checkIn(don.code)}
                          >
                            Check-in
                          </button>
                        )}
                        {don.status === "pending" && (
                          <button
                            type="button"
                            className="qls-btn-danger"
                            onClick={() => huyDon(don.code)}
                          >
                            Hủy
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}