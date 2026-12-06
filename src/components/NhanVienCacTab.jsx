import { useEffect, useState } from "react";
import api, { getErrors } from "../api/client";

import NhanVienDonDatSan from "./NhanVienDonDatSan";
import "../dashboard.css";
import KhachHangDatSan from "./KhachHangDatSan";
function SoDoSanNhanVien() {
  const [courts, setCourts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [thongBao, setThongBao] = useState("");

  useEffect(() => {
    let huy = false;
    setLoading(true);
    api
      .get("/courts")
      .then((res) => {
        if (huy) return;
        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setCourts(list);
      })
      .catch((err) => {
        if (!huy) setError(getErrors(err).message);
      })
      .finally(() => {
        if (!huy) setLoading(false);
      });
    return () => {
      huy = true;
    };
  }, []);

  async function doiTrangThaiSan(court) {
  const trangThaiMoi = court.status === "active" ? "maintenance" : "active";
  const cauHoi =
    trangThaiMoi === "maintenance"
      ? `Chuyển "${court.name}" sang BẢO TRÌ?`
      : `Mở lại hoạt động cho "${court.name}"?`;
  if (!window.confirm(cauHoi)) return;

  setThongBao("");
  setError("");
  try {
    await api.put(`/courts/${court.id}`, {
      name: court.name,
      description: court.description || null,
      image_url: court.image_url || null,
      status: trangThaiMoi,
    });
  } catch (err) {
    setError(getErrors(err).message);
    return;
  }
  setCourts((prev) =>
    prev.map((c) => (c.id === court.id ? { ...c, status: trangThaiMoi } : c))
  );
  setThongBao(
    `Đã đổi ${court.name} sang trạng thái ${
      trangThaiMoi === "active" ? "Hoạt động" : "Bảo trì"
    }.`
  );
}

  if (loading) {
    return (
      <div className="qls-table-box">
        <p className="qls-loading">Đang tải danh sách sân...</p>
      </div>
    );
  }

  return (
    <div className="qls-wrap">
      {error && <div className="qls-alert qls-alert--error">{error}</div>}
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>Tên sân</th>
              <th>Mô tả</th>
              <th>Trạng thái</th>
              <th className="qls-th-right">Cập nhật nhanh</th>
            </tr>
          </thead>
          <tbody>
            {courts.length === 0 ? (
              <tr>
                <td colSpan={4} className="qls-empty">
                  Chưa có sân nào trong hệ thống.
                </td>
              </tr>
            ) : (
              courts.map((court) => {
                const isActive = court.status === "active";
                return (
                  <tr key={court.id}>
                    <td className="qls-cell-name">{court.name}</td>
                    <td className="qls-cell-desc">{court.description || "—"}</td>
                    <td>
                      <span
                        className={`qls-badge ${
                          isActive ? "qls-badge--active" : "qls-badge--maintenance"
                        }`}
                      >
                        {isActive ? "Hoạt động" : "Bảo trì"}
                      </span>
                    </td>
                    <td className="qls-cell-actions">
                      <button
                        type="button"
                        className={`qls-btn-toggle ${
                          isActive
                            ? "qls-btn-toggle--to-maintenance"
                            : "qls-btn-toggle--to-active"
                        }`}
                        onClick={() => doiTrangThaiSan(court)}
                      >
                        {isActive ? "Chuyển bảo trì" : "Mở hoạt động"}
                      </button>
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

function CheckInNhanh() {
  const [maDon, setMaDon] = useState("");
  const [ketQua, setKetQua] = useState(null);
  const [loi, setLoi] = useState("");
  const [dangGui, setDangGui] = useState(false);

  async function xuLyCheckIn(e) {
    e.preventDefault();
    setLoi("");
    setKetQua(null);

    const codeCanTim = maDon.trim().toUpperCase();
    if (!codeCanTim) return;

    setDangGui(true);
    try {
      const { data: don } = await api.get(`/bookings/${codeCanTim}`);

      if (don.status === "cancelled") {
        setLoi(`Đơn ${codeCanTim} đã bị hủy, không thể check-in.`);
        return;
      }
      if (don.status === "pending") {
        setLoi(`Đơn ${codeCanTim} chưa thanh toán, không thể check-in.`);
        return;
      }
      if (don.status === "checked_in") {
        setLoi(`Đơn ${codeCanTim} đã check-in trước đó.`);
        return;
      }

      const { data } = await api.post(`/bookings/${codeCanTim}/check-in`);
      setKetQua(data.booking || data);
      setMaDon("");
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setDangGui(false);
    }
  }

  return (
    <div className="qls-wrap">
      {loi && <div className="qls-alert qls-alert--error">{loi}</div>}
      {ketQua && (
        <div className="qls-alert qls-alert--success">
          Check-in thành công đơn <b>{ketQua.code}</b> (Ngày {ketQua.date}).
        </div>
      )}

      <form className="qls-form" onSubmit={xuLyCheckIn}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Check-in khách bằng mã đơn</h2>
        </div>

        <div className="qlnd-filter-bar">
          <input
            type="text"
            className="qls-input qlnd-search"
            value={maDon}
            onChange={(e) => setMaDon(e.target.value)}
            placeholder="Nhập mã đơn (VD: DB2612068YTWT)..."
            required
          />
          <button type="submit" className="qls-btn-primary" disabled={dangGui}>
            {dangGui ? "Đang kiểm tra..." : "Xác nhận check-in"}
          </button>
        </div>
      </form>
    </div>
  );
}

function ThongBaoCaTruc() {
  const [items, setItems] = useState([
    {
      id: 1,
      tieuDe: "Quy trình check-in ca trực",
      noiDung: "Đối chiếu mã đơn và xác nhận thanh toán trước khi mở đèn/nhận sân.",
      daDoc: false,
    },
    {
      id: 2,
      tieuDe: "Kiểm tra tình trạng sân cuối ca",
      noiDung: "Báo ngay nếu phát hiện lưới rách, đèn hư hoặc mặt sân trơn trượt.",
      daDoc: false,
    },
  ]);

  function danhDauDaDoc(id) {
    setItems((prev) =>
      prev.map((x) => (x.id === id ? { ...x, daDoc: true } : x))
    );
  }

  return (
    <div className="qls-wrap">
      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>Tiêu đề</th>
              <th>Nội dung</th>
              <th>Trạng thái</th>
              <th className="qls-th-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.map((tb) => (
              <tr key={tb.id}>
                <td className="qls-cell-name">{tb.tieuDe}</td>
                <td className="qls-cell-desc">{tb.noiDung}</td>
                <td>
                  <span
                    className={`qls-badge ${
                      tb.daDoc ? "qls-badge--active" : "kh-badge--pending"
                    }`}
                  >
                    {tb.daDoc ? "Đã đọc" : "Mới"}
                  </span>
                </td>
                <td className="qls-cell-actions">
                  {!tb.daDoc && (
                    <button
                      type="button"
                      className="qls-btn-secondary"
                      onClick={() => danhDauDaDoc(tb.id)}
                    >
                      Đánh dấu đã đọc
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function NhanVienCacTab({ tabName }) {
  const ten = (tabName || "").normalize("NFC").toLowerCase().trim();

  if (ten.startsWith("đặt sân")) {
    return <KhachHangDatSan nhanVien />;
  }
  if (ten.includes("thống kê")) {
    return <NhanVienDonDatSan />;
  }
  if (ten.includes("thông báo")) {
    return <ThongBaoCaTruc />;
  }
  if (ten.includes("sân") || ten.includes("lịch")) {
    return <SoDoSanNhanVien />;
  }
  return <NhanVienDonDatSan />;
}