import { useEffect, useMemo, useState } from "react";
import api, { getErrors } from "../api/client";
import { docDonKhachHang, luuDonKhachHang } from "./KhachHangDatSan";
import "../dashboard.css";

const STORAGE_CONFIG = "dragon_admin_system_config_v1";
const STORAGE_NOTICES = "dragon_admin_notices_v1";
const STORAGE_PRICING = "dragon_chu_san_pricing_v1";

const CAU_HINH_MAC_DINH = {
  brandName: "DRAGON BADMINTON",
  bankName: "BIDV",
  accountNumber: "7601237546",
  accountHolder: "DRAGON BADMINTON",
  openHour: "06:00",
  closeHour: "23:30",
  slotMinutes: 30,
  autoConfirmQr: true,
};

const THONG_BAO_ADMIN_MAC_DINH = [
  {
    id: 1,
    title: "Webhook thanh toán VietQR / SePay",
    content: "Giám sát luồng đối soát mã đơn DB-... và cập nhật trạng thái đơn đặt sân tự động.",
    isRead: false,
  },
  {
    id: 2,
    title: "Kiểm tra phân quyền & tài khoản quản trị",
    content: "Rà soát tài khoản nhân viên, chủ sân và trạng thái khóa/mở tài khoản định kỳ.",
    isRead: false,
  },
];

const BANG_GIA_MAC_DINH = [
  { id: 1, label: "Khung sáng / trưa", timeRange: "06:00 - 16:00", unitPrice: 40000, note: "Mỗi khung 30 phút" },
  { id: 2, label: "Khung cao điểm chiều - tối", timeRange: "16:00 - 22:00", unitPrice: 55000, note: "Mỗi khung 30 phút" },
  { id: 3, label: "Khung đêm", timeRange: "22:00 - 23:30", unitPrice: 45000, note: "Mỗi khung 30 phút" },
];

function docConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG);
    if (!raw) return CAU_HINH_MAC_DINH;
    return { ...CAU_HINH_MAC_DINH, ...JSON.parse(raw) };
  } catch {
    return CAU_HINH_MAC_DINH;
  }
}

function ghiConfig(cfg) {
  try {
    localStorage.setItem(STORAGE_CONFIG, JSON.stringify(cfg));
  } catch {
    // Bỏ qua lỗi lưu trữ trình duyệt
  }
}

function docThongBao() {
  try {
    const raw = localStorage.getItem(STORAGE_NOTICES);
    if (!raw) return THONG_BAO_ADMIN_MAC_DINH;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : THONG_BAO_ADMIN_MAC_DINH;
  } catch {
    return THONG_BAO_ADMIN_MAC_DINH;
  }
}

function ghiThongBao(list) {
  try {
    localStorage.setItem(STORAGE_NOTICES, JSON.stringify(list));
  } catch {
    // Bỏ qua lỗi lưu trữ trình duyệt
  }
}

function docBangGia() {
  try {
    const raw = localStorage.getItem(STORAGE_PRICING);
    if (!raw) return BANG_GIA_MAC_DINH;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : BANG_GIA_MAC_DINH;
  } catch {
    return BANG_GIA_MAC_DINH;
  }
}

function ghiBangGia(list) {
  try {
    localStorage.setItem(STORAGE_PRICING, JSON.stringify(list));
    window.dispatchEvent(new Event("dragon_pricing_updated"));
  } catch {
    // Bỏ qua lỗi lưu trữ trình duyệt
  }
}

function formatTien(so) {
  return `${Number(so || 0).toLocaleString("vi-VN")} đ`;
}

function chuanHoaTrangThai(status) {
  if (status === "pending_payment") return "pending";
  return status || "pending";
}

function nhanTrangThaiGiaoDich(status) {
  switch (chuanHoaTrangThai(status)) {
    case "confirmed":
    case "checked_in":
      return { text: "Thành công", cls: "qls-badge--active" };
    case "pending":
      return { text: "Chờ thanh toán", cls: "kh-badge--pending" };
    case "cancelled":
      return { text: "Đã hủy", cls: "qls-badge--maintenance" };
    default:
      return { text: status || "Chờ xử lý", cls: "kh-badge--pending" };
  }
}

function BangGiaAdmin() {
  const [bangGia, setBangGia] = useState(() => docBangGia());
  const [tenKhung, setTenKhung] = useState("");
  const [khoangGio, setKhoangGio] = useState("18:00 - 20:00");
  const [donGia, setDonGia] = useState(50000);
  const [thongBao, setThongBao] = useState("");

  function themKhungGia(e) {
    e.preventDefault();
    if (!tenKhung.trim()) return;
    const moi = {
      id: Date.now(),
      label: tenKhung.trim(),
      timeRange: khoangGio.trim() || "06:00 - 22:00",
      unitPrice: Math.max(0, Number(donGia) || 0),
      note: "Mỗi khung 30 phút",
    };
    const capNhat = [...bangGia, moi];
    setBangGia(capNhat);
    ghiBangGia(capNhat);
    setTenKhung("");
    setThongBao("Đã thêm khung giá mới.");
  }

  function doiDonGia(id, giaMoi) {
    const capNhat = bangGia.map((item) =>
      item.id === id
        ? { ...item, unitPrice: Math.max(0, Number(giaMoi) || 0) }
        : item
    );
    setBangGia(capNhat);
    ghiBangGia(capNhat);
    setThongBao("Đã cập nhật đơn giá khung giờ.");
  }

  function xoaKhung(id) {
    const capNhat = bangGia.filter((item) => item.id !== id);
    setBangGia(capNhat);
    ghiBangGia(capNhat);
    setThongBao("Đã xóa khung giá.");
  }

  return (
    <div className="qls-wrap">
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      <form className="qls-form" onSubmit={themKhungGia}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Thêm khung giờ bảng giá</h2>
        </div>

        <div className="qls-form__grid">
          <div>
            <label className="qls-label">Tên khung giá *</label>
            <input
              type="text"
              className="qls-input"
              placeholder="Ví dụ: Khung giờ vàng"
              value={tenKhung}
              onChange={(e) => setTenKhung(e.target.value)}
            />
          </div>

          <div>
            <label className="qls-label">Khung giờ</label>
            <input
              type="text"
              className="qls-input"
              value={khoangGio}
              onChange={(e) => setKhoangGio(e.target.value)}
            />
          </div>

          <div>
            <label className="qls-label">Đơn giá / 30 phút (đ)</label>
            <input
              type="number"
              min={0}
              step={5000}
              className="qls-input"
              value={donGia}
              onChange={(e) => setDonGia(e.target.value)}
            />
          </div>
        </div>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary">
            + Thêm khung giá
          </button>
        </div>
      </form>

      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>Khung giá</th>
              <th>Giờ áp dụng</th>
              <th>Đơn giá / 30 phút</th>
              <th>Ghi chú</th>
              <th className="qls-th-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {bangGia.map((item) => (
              <tr key={item.id}>
                <td className="qls-cell-name">{item.label}</td>
                <td>{item.timeRange}</td>
                <td>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    className="qls-input"
                    style={{ width: 130, display: "inline-block", marginRight: 8 }}
                    value={item.unitPrice}
                    onChange={(e) => doiDonGia(item.id, e.target.value)}
                  />
                  <b>{formatTien(item.unitPrice)}</b>
                </td>
                <td className="qls-cell-desc">{item.note}</td>
                <td className="qls-cell-actions">
                  <button
                    type="button"
                    className="qls-btn-danger"
                    onClick={() => xoaKhung(item.id)}
                  >
                    Xóa
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function CauHinhHeThongAdmin() {
  const [config, setConfig] = useState(() => docConfig());
  const [thongBao, setThongBao] = useState("");

  function luuCauHinh(e) {
    e.preventDefault();
    ghiConfig(config);
    setThongBao("Đã lưu cấu hình hệ thống và thông tin thanh toán VietQR.");
  }

  function datLaiMacDinh() {
    setConfig(CAU_HINH_MAC_DINH);
    ghiConfig(CAU_HINH_MAC_DINH);
    setThongBao("Đã khôi phục cấu hình mặc định.");
  }

  return (
    <div className="qls-wrap">
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      <form className="qls-form" onSubmit={luuCauHinh}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Cấu hình vận hành & tài khoản VietQR</h2>
        </div>

        <div className="qls-form__grid">
          <div>
            <label className="qls-label">Tên hệ thống / sân</label>
            <input
              type="text"
              className="qls-input"
              value={config.brandName}
              onChange={(e) => setConfig({ ...config, brandName: e.target.value })}
            />
          </div>

          <div>
            <label className="qls-label">Ngân hàng nhận QR</label>
            <input
              type="text"
              className="qls-input"
              value={config.bankName}
              onChange={(e) => setConfig({ ...config, bankName: e.target.value })}
            />
          </div>

          <div>
            <label className="qls-label">Số tài khoản</label>
            <input
              type="text"
              className="qls-input"
              value={config.accountNumber}
              onChange={(e) => setConfig({ ...config, accountNumber: e.target.value })}
            />
          </div>

          <div>
            <label className="qls-label">Chủ tài khoản</label>
            <input
              type="text"
              className="qls-input"
              value={config.accountHolder}
              onChange={(e) => setConfig({ ...config, accountHolder: e.target.value })}
            />
          </div>

          <div>
            <label className="qls-label">Giờ mở cửa</label>
            <input
              type="time"
              className="qls-input"
              value={config.openHour}
              onChange={(e) => setConfig({ ...config, openHour: e.target.value })}
            />
          </div>

          <div>
            <label className="qls-label">Giờ đóng cửa</label>
            <input
              type="time"
              className="qls-input"
              value={config.closeHour}
              onChange={(e) => setConfig({ ...config, closeHour: e.target.value })}
            />
          </div>

          <div>
            <label className="qls-label">Thời lượng mỗi khung (phút)</label>
            <select
              className="qls-input"
              value={config.slotMinutes}
              onChange={(e) =>
                setConfig({ ...config, slotMinutes: Number(e.target.value) || 30 })
              }
            >
              <option value={30}>30 phút</option>
              <option value={60}>60 phút</option>
            </select>
          </div>

          <div>
            <label className="qls-label">Tự động xác nhận qua Webhook QR</label>
            <select
              className="qls-input"
              value={config.autoConfirmQr ? "true" : "false"}
              onChange={(e) =>
                setConfig({ ...config, autoConfirmQr: e.target.value === "true" })
              }
            >
              <option value="true">Bật tự động đối soát</option>
              <option value="false">Tắt (duyệt thủ công)</option>
            </select>
          </div>
        </div>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary">
            Lưu cấu hình
          </button>
          <button type="button" className="qls-btn-secondary" onClick={datLaiMacDinh}>
            Khôi phục mặc định
          </button>
        </div>
      </form>
    </div>
  );
}

function GiaoDichAdmin() {
  const [giaoDich, setGiaoDich] = useState([]);
  const [locTrangThai, setLocTrangThai] = useState("all");
  const [tuKhoa, setTuKhoa] = useState("");
  const [loading, setLoading] = useState(true);
  const [thongBao, setThongBao] = useState(null);

  function taiGiaoDich() {
    const localDon = docDonKhachHang().map((d) => ({
      ...d,
      status: chuanHoaTrangThai(d.status),
      amount: Number(d.total_amount ?? d.total_price ?? 0),
      source: "local",
    }));

    api
      .get("/staff/bookings")
      .then((res) => {
        const apiDon = Array.isArray(res.data) ? res.data : res.data?.data || [];
        const map = new Map();

        for (const item of apiDon) {
          if (!item?.code) continue;
          map.set(item.code, {
            ...item,
            status: chuanHoaTrangThai(item.status),
            amount: Number(item.total_amount ?? item.total_price ?? 0),
            source: "api",
          });
        }

        for (const item of localDon) {
          if (!item?.code || map.has(item.code)) continue;
          map.set(item.code, item);
        }

        setGiaoDich(Array.from(map.values()));
      })
      .catch((err) => {
        setGiaoDich(localDon);
        setThongBao({ type: "error", text: getErrors(err).message });
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    taiGiaoDich();
  }, []);

  async function xacNhanGiaoDich(item) {
    try {
      if (item.source === "api") {
        await api.post(`/bookings/${item.code}/confirm`);
      }
      const capNhatLocal = docDonKhachHang().map((d) =>
        d.code === item.code ? { ...d, status: "confirmed" } : d
      );
      luuDonKhachHang(capNhatLocal);
      setThongBao({ type: "success", text: `Đã xác nhận giao dịch ${item.code}.` });
      taiGiaoDich();
    } catch (err) {
      setThongBao({ type: "error", text: getErrors(err).message });
    }
  }

  const danhSachLoc = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    return giaoDich.filter((gd) => {
      const st = chuanHoaTrangThai(gd.status);
      const khopTrangThai =
        locTrangThai === "all" ||
        (locTrangThai === "success" && (st === "confirmed" || st === "checked_in")) ||
        locTrangThai === st;
      const khopTuKhoa =
        !q ||
        String(gd.code || "").toLowerCase().includes(q) ||
        String(gd.date || "").toLowerCase().includes(q);
      return khopTrangThai && khopTuKhoa;
    });
  }, [giaoDich, locTrangThai, tuKhoa]);

  const tongThanhCong = giaoDich
    .filter((gd) => gd.status === "confirmed" || gd.status === "checked_in")
    .reduce((sum, gd) => sum + Number(gd.amount || 0), 0);

  const tongCho = giaoDich
    .filter((gd) => gd.status === "pending")
    .reduce((sum, gd) => sum + Number(gd.amount || 0), 0);

  if (loading) {
    return (
      <div className="qls-table-box">
        <p className="qls-loading">Đang tải danh sách giao dịch...</p>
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
          <span className="qls-stat-label">Tổng giao dịch</span>
          <strong className="qls-stat-value">{giaoDich.length}</strong>
        </div>
        <div className="qls-stat-card qls-stat-card--active">
          <span className="qls-stat-label">Giá trị thành công</span>
          <strong className="qls-stat-value qls-stat-value--active">
            {formatTien(tongThanhCong)}
          </strong>
        </div>
        <div className="qls-stat-card qls-stat-card--maintenance">
          <span className="qls-stat-label">Giá trị chờ thanh toán</span>
          <strong className="qls-stat-value qls-stat-value--maintenance">
            {formatTien(tongCho)}
          </strong>
        </div>
      </div>

      <div className="qlnd-filter-bar">
        <input
          type="text"
          className="qls-input qlnd-search"
          placeholder="Tìm theo mã giao dịch / mã đơn..."
          value={tuKhoa}
          onChange={(e) => setTuKhoa(e.target.value)}
        />
        <select
          className="qls-input qlnd-role-filter"
          value={locTrangThai}
          onChange={(e) => setLocTrangThai(e.target.value)}
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="success">Thành công</option>
          <option value="pending">Chờ thanh toán</option>
          <option value="cancelled">Đã hủy</option>
        </select>
        <button type="button" className="qls-btn-secondary" onClick={taiGiaoDich}>
          Làm mới
        </button>
      </div>

      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>Mã đơn</th>
              <th>Ngày</th>
              <th>Số tiền</th>
              <th>Trạng thái</th>
              <th className="qls-th-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {danhSachLoc.length === 0 ? (
              <tr>
                <td colSpan={5} className="qls-empty">
                  Không có giao dịch nào phù hợp.
                </td>
              </tr>
            ) : (
              danhSachLoc.map((gd) => {
                const st = nhanTrangThaiGiaoDich(gd.status);
                return (
                  <tr key={gd.code}>
                    <td className="qls-cell-name">{gd.code}</td>
                    <td>{gd.date || "—"}</td>
                    <td>{formatTien(gd.amount)}</td>
                    <td>
                      <span className={`qls-badge ${st.cls}`}>{st.text}</span>
                    </td>
                    <td className="qls-cell-actions">
                      {gd.status === "pending" && (
                        <button
                          type="button"
                          className="qls-btn-toggle qls-btn-toggle--to-active"
                          onClick={() => xacNhanGiaoDich(gd)}
                        >
                          Xác nhận tiền
                        </button>
                      )}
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

function ThongBaoAdmin() {
  const [items, setItems] = useState(() => docThongBao());

  function danhDauDaDoc(id) {
    const capNhat = items.map((tb) => (tb.id === id ? { ...tb, isRead: true } : tb));
    setItems(capNhat);
    ghiThongBao(capNhat);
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
                <td className="qls-cell-name">{tb.title}</td>
                <td className="qls-cell-desc">{tb.content}</td>
                <td>
                  <span
                    className={`qls-badge ${
                      tb.isRead ? "qls-badge--active" : "kh-badge--pending"
                    }`}
                  >
                    {tb.isRead ? "Đã đọc" : "Mới"}
                  </span>
                </td>
                <td className="qls-cell-actions">
                  {!tb.isRead && (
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

export default function AdminCacTab({ tabName }) {
  const ten = (tabName || "").normalize("NFC").toLowerCase().trim();

  if (ten.includes("giá")) {
    return <BangGiaAdmin />;
  }
  if (ten.includes("cấu hình")) {
    return <CauHinhHeThongAdmin />;
  }
  if (ten.includes("giao dịch")) {
    return <GiaoDichAdmin />;
  }
  if (ten.includes("thông báo")) {
    return <ThongBaoAdmin />;
  }
  return null;
}