import { useMemo, useState } from "react";
import { docDonKhachHang, luuDonKhachHang } from "./KhachHangDatSan";
import "../dashboard.css";

function layHomNay() {
  return new Date().toISOString().slice(0, 10);
}

function nhanTrangThai(status) {
  switch (status) {
    case "checked_in":
      return { text: "Đã check-in", cls: "qls-badge--active" };
    case "confirmed":
      return { text: "Đã xác nhận", cls: "qls-badge--active" };
    case "pending_payment":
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
  const [dsDon, setDsDon] = useState(() => docDonKhachHang());
  const [thongBao, setThongBao] = useState("");

  const thongKe = useMemo(() => {
    const donTheoNgay = dsDon.filter((d) => !ngayLoc || d.date === ngayLoc);
    return {
      tong: donTheoNgay.length,
      choThanhToan: donTheoNgay.filter((d) => d.status === "pending_payment").length,
      daXacNhan: donTheoNgay.filter((d) => d.status === "confirmed").length,
      daCheckIn: donTheoNgay.filter((d) => d.status === "checked_in").length,
    };
  }, [dsDon, ngayLoc]);

  const danhSachHienThi = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    return dsDon.filter((don) => {
      const khopNgay = !ngayLoc || don.date === ngayLoc;
      const khopTrangThai = trangThaiLoc === "all" || don.status === trangThaiLoc;
      const danhSachSlotText = (don.slots || [])
        .map((s) => `${s.court_name} ${s.slot}`)
        .join(" ")
        .toLowerCase();
      const khopTuKhoa =
        !q ||
        String(don.code || "").toLowerCase().includes(q) ||
        String(don.note || "").toLowerCase().includes(q) ||
        danhSachSlotText.includes(q);

      return khopNgay && khopTrangThai && khopTuKhoa;
    });
  }, [dsDon, ngayLoc, trangThaiLoc, tuKhoa]);

  function capNhatTrangThaiDon(code, trangThaiMoi, loiNhan) {
    const capNhat = docDonKhachHang().map((d) =>
      d.code === code
        ? {
            ...d,
            status: trangThaiMoi,
            checked_in_at:
              trangThaiMoi === "checked_in" ? new Date().toISOString() : d.checked_in_at,
          }
        : d
    );
    luuDonKhachHang(capNhat);
    setDsDon(capNhat);
    setThongBao(loiNhan);
  }

  return (
    <div className="qls-wrap">
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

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
          <span className="qls-stat-label">Đã xác nhận</span>
          <span className="qls-stat-value qls-stat-value--active">
            {thongKe.daXacNhan}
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
            <option value="pending_payment">Chờ thanh toán</option>
            <option value="confirmed">Đã xác nhận</option>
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
              <th>Ghi chú</th>
              <th>Tổng tiền</th>
              <th>Trạng thái</th>
              <th className="qls-th-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {danhSachHienThi.length === 0 ? (
              <tr>
                <td colSpan={7} className="qls-empty">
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
                    <td className="qls-cell-desc">{don.note || "—"}</td>
                    <td>{Number(don.total_price || 0).toLocaleString("vi-VN")} đ</td>
                    <td>
                      <span className={`qls-badge ${st.cls}`}>{st.text}</span>
                    </td>
                    <td className="qls-cell-actions">
                      <div className="qls-actions">
                        {don.status === "pending_payment" && (
                          <button
                            type="button"
                            className="qls-btn-toggle qls-btn-toggle--to-active"
                            onClick={() =>
                              capNhatTrangThaiDon(
                                don.code,
                                "confirmed",
                                `Đã xác nhận thanh toán cho đơn ${don.code}.`
                              )
                            }
                          >
                            Xác nhận TT
                          </button>
                        )}

                        {(don.status === "confirmed" ||
                          don.status === "pending_payment") && (
                          <button
                            type="button"
                            className="qls-btn-secondary"
                            onClick={() =>
                              capNhatTrangThaiDon(
                                don.code,
                                "checked_in",
                                `Đã check-in khách cho đơn ${don.code}.`
                              )
                            }
                          >
                            Check-in
                          </button>
                        )}

                        {don.status !== "cancelled" && don.status !== "checked_in" && (
                          <button
                            type="button"
                            className="qls-btn-danger"
                            onClick={() =>
                              capNhatTrangThaiDon(
                                don.code,
                                "cancelled",
                                `Đã hủy đơn ${don.code}.`
                              )
                            }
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