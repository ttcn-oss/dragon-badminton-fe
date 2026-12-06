import { useEffect, useMemo, useState } from "react";
import api, { getErrors } from "../api/client";
import { docDonKhachHang, luuDonKhachHang } from "./KhachHangDatSan";
import "../dashboard.css";

const FORM_RONG = {
  name: "",
  description: "",
  image_url: "",
  status: "active",
};

const STORAGE_BANG_GIA = "dragon_chu_san_pricing_v1";
const STORAGE_THONG_BAO = "dragon_chu_san_notices_v1";

const BANG_GIA_MAC_DINH = [
  { id: 1, label: "Khung sáng / trưa", timeRange: "06:00 - 16:00", unitPrice: 40000, note: "Mỗi khung 30 phút" },
  { id: 2, label: "Khung cao điểm chiều - tối", timeRange: "16:00 - 22:00", unitPrice: 55000, note: "Mỗi khung 30 phút" },
  { id: 3, label: "Khung đêm", timeRange: "22:00 - 23:30", unitPrice: 45000, note: "Mỗi khung 30 phút" },
];

const THONG_BAO_MAC_DINH = [
  {
    id: 1,
    title: "Đối soát VietQR tự động BIDV (7601237546)",
    content: "Các đơn chuyển khoản đúng mã đơn DB-xxxxxx sẽ tự chuyển sang Đã xác nhận.",
    isRead: false,
  },
  {
    id: 2,
    title: "Kiểm tra tình trạng mặt sân & đèn chiếu sáng",
    content: "Rà soát các sân đang bảo trì hoặc lịch cao điểm buổi tối để kịp thời điều chỉnh.",
    isRead: false,
  },
];

function docStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function ghiStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Bỏ qua lỗi lưu trữ trình duyệt
  }
}

function formatTien(so) {
  return `${Number(so || 0).toLocaleString("vi-VN")} đ`;
}

export default function QuanLySan({ tabName = "Quản lý sân", onChuyenTab }) {
  // === STATE QUẢN LÝ SÂN (GIỮ NGUYÊN 100%) ===
  const [danhSachSan, setDanhSachSan] = useState([]);
  const [dangTai, setDangTai] = useState(true);
  const [dangLuu, setDangLuu] = useState(false);
  const [idDangChuyenTrangThai, setIdDangChuyenTrangThai] = useState(null);
  const [loi, setLoi] = useState("");
  const [thongBao, setThongBao] = useState("");

  const [idDangSua, setIdDangSua] = useState(null);
  const [form, setForm] = useState(FORM_RONG);

  // === STATE CÁC TAB KHÁC CỦA CHỦ SÂN ===
  const [donList, setDonList] = useState(() => docDonKhachHang());
  const [locTrangThaiDon, setLocTrangThaiDon] = useState("all");
  const [thongBaoDon, setThongBaoDon] = useState("");

  const [bangGia, setBangGia] = useState(() =>
    docStorage(STORAGE_BANG_GIA, BANG_GIA_MAC_DINH)
  );
  const [tenKhung, setTenKhung] = useState("");
  const [khoangGio, setKhoangGio] = useState("18:00 - 20:00");
  const [donGia, setDonGia] = useState(50000);
  const [thongBaoGia, setThongBaoGia] = useState("");

  const [dsThongBao, setDsThongBao] = useState(() =>
    docStorage(STORAGE_THONG_BAO, THONG_BAO_MAC_DINH)
  );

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

  useEffect(() => {
    setDonList(docDonKhachHang());
  }, [tabName]);

  // === HÀM XỬ LÝ QUẢN LÝ SÂN (GIỮ NGUYÊN 100%) ===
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

    const cauHoi =
      trangThaiMoi === "maintenance"
        ? `Bạn có chắc muốn chuyển "${san.name}" sang chế độ BẢO TRÌ?\nKhách sẽ không đặt được sân này.`
        : `Bạn có chắc muốn MỞ LẠI hoạt động cho "${san.name}"?\nKhách sẽ đặt được sân này.`;

    if (!window.confirm(cauHoi)) return;

    setIdDangChuyenTrangThai(san.id);
    setLoi("");
    setThongBao("");

    try {
      const res = await api.put(`/courts/${san.id}`, {
        name: san.name,
        description: san.description || null,
        image_url: san.image_url || null,
        status: trangThaiMoi,
      });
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

  // === HÀM XỬ LÝ ĐƠN ĐẶT SÂN / BẢNG GIÁ / THÔNG BÁO ===
  const danhSachDonLoc = useMemo(() => {
    if (locTrangThaiDon === "all") return donList;
    return donList.filter((d) => d.status === locTrangThaiDon);
  }, [donList, locTrangThaiDon]);

  function capNhatTrangThaiDon(code, statusMoi) {
    const tatCa = docDonKhachHang().map((d) =>
      d.code === code
        ? {
            ...d,
            status: statusMoi,
            paid_at:
              statusMoi === "confirmed"
                ? d.paid_at || new Date().toLocaleTimeString("vi-VN")
                : d.paid_at,
          }
        : d
    );
    luuDonKhachHang(tatCa);
    setDonList(tatCa);
    setThongBaoDon(
      statusMoi === "confirmed"
        ? `Đã xác nhận thanh toán cho đơn ${code}.`
        : `Đã hủy đơn ${code}.`
    );
  }

  function themKhungGia(e) {
    e.preventDefault();
    if (!tenKhung.trim()) return;
    const moi = {
      id: Date.now(),
      label: tenKhung.trim(),
      timeRange: khoangGio.trim() || "06:00 - 22:00",
      unitPrice: Number(donGia) || 45000,
      note: "Mỗi khung 30 phút",
    };
    const capNhat = [...bangGia, moi];
    setBangGia(capNhat);
    ghiStorage(STORAGE_BANG_GIA, capNhat);
    setTenKhung("");
    setThongBaoGia("Đã thêm khung giá mới.");
  }

  function capNhatGia(id, giaMoi) {
    const capNhat = bangGia.map((item) =>
      item.id === id ? { ...item, unitPrice: Math.max(0, Number(giaMoi) || 0) } : item
    );
    setBangGia(capNhat);
    ghiStorage(STORAGE_BANG_GIA, capNhat);
  }

  function xoaKhungGia(id) {
    const capNhat = bangGia.filter((item) => item.id !== id);
    setBangGia(capNhat);
    ghiStorage(STORAGE_BANG_GIA, capNhat);
    setThongBaoGia("Đã xóa khung giá.");
  }

  function danhDauDaDoc(id) {
    const capNhat = dsThongBao.map((tb) =>
      tb.id === id ? { ...tb, isRead: true } : tb
    );
    setDsThongBao(capNhat);
    ghiStorage(STORAGE_THONG_BAO, capNhat);
  }

  const soSanHoatDong = danhSachSan.filter((s) => s.status === "active").length;
  const soSanBaoTri = danhSachSan.length - soSanHoatDong;
  const donDaXacNhan = donList.filter((d) => d.status === "confirmed");
  const donChoThanhToan = donList.filter((d) => d.status === "pending_payment");
  const tongDoanhThu = donDaXacNhan.reduce(
    (sum, d) => sum + Number(d.total_price || 0),
    0
  );
  const doanhThuCho = donChoThanhToan.reduce(
    (sum, d) => sum + Number(d.total_price || 0),
    0
  );

  // =========================================================
  // TAB 1: TỔNG QUAN
  // =========================================================
  if (tabName === "Tổng quan") {
    return (
      <div className="qls-wrap">
        <div className="qls-stats">
          <div className="qls-stat-card">
            <span className="qls-stat-label">Sân đang hoạt động</span>
            <strong className="qls-stat-value">
              {soSanHoatDong}/{danhSachSan.length}
            </strong>
          </div>
          <div className="qls-stat-card qls-stat-card--active">
            <span className="qls-stat-label">Đơn đã xác nhận</span>
            <strong className="qls-stat-value qls-stat-value--active">
              {donDaXacNhan.length}
            </strong>
          </div>
          <div className="qls-stat-card qls-stat-card--maintenance">
            <span className="qls-stat-label">Doanh thu đã thu</span>
            <strong className="qls-stat-value qls-stat-value--maintenance">
              {formatTien(tongDoanhThu)}
            </strong>
          </div>
        </div>

        <div className="qls-form">
          <div className="qls-form__head">
            <h2 className="qls-form__title">Điều hướng nhanh</h2>
          </div>
          <div className="qls-form__actions">
            <button
              type="button"
              className="qls-btn-primary"
              onClick={() => onChuyenTab?.("Đơn đặt sân")}
            >
              Xem đơn đặt sân ({donList.length})
            </button>
            <button
              type="button"
              className="qls-btn-secondary"
              onClick={() => onChuyenTab?.("Quản lý sân")}
            >
              Quản lý sân ({danhSachSan.length})
            </button>
            <button
              type="button"
              className="qls-btn-secondary"
              onClick={() => onChuyenTab?.("Doanh thu")}
            >
              Báo cáo doanh thu
            </button>
          </div>
        </div>

        <div className="qls-table-box">
          <table className="qls-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Ngày chơi</th>
                <th>Số tiền</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {donList.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", color: "#64748b" }}>
                    Chưa có đơn đặt sân nào.
                  </td>
                </tr>
              ) : (
                donList.slice(0, 5).map((don) => (
                  <tr key={don.code}>
                    <td style={{ fontWeight: 600 }}>{don.code}</td>
                    <td>{don.date || "—"}</td>
                    <td>{formatTien(don.total_price)}</td>
                    <td>
                      <span
                        className={`qls-badge ${
                          don.status === "confirmed"
                            ? "qls-badge--active"
                            : "qls-badge--maintenance"
                        }`}
                      >
                        {don.status === "confirmed"
                          ? "Đã xác nhận"
                          : don.status === "cancelled"
                          ? "Đã hủy"
                          : "Chờ thanh toán"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // =========================================================
  // TAB 3: ĐƠN ĐẶT SÂN
  // =========================================================
  if (tabName === "Đơn đặt sân") {
    return (
      <div className="qls-wrap">
        <div className="qls-stats">
          <div className="qls-stat-card">
            <span className="qls-stat-label">Tổng số đơn</span>
            <strong className="qls-stat-value">{donList.length}</strong>
          </div>
          <div className="qls-stat-card qls-stat-card--active">
            <span className="qls-stat-label">Đã xác nhận</span>
            <strong className="qls-stat-value qls-stat-value--active">
              {donDaXacNhan.length}
            </strong>
          </div>
          <div className="qls-stat-card qls-stat-card--maintenance">
            <span className="qls-stat-label">Chờ thanh toán QR</span>
            <strong className="qls-stat-value qls-stat-value--maintenance">
              {donChoThanhToan.length}
            </strong>
          </div>
        </div>

        {thongBaoDon && <div className="qls-alert qls-alert--success">{thongBaoDon}</div>}

        <div className="qls-form">
          <div className="qls-form__actions">
            {[
              ["all", "Tất cả"],
              ["pending_payment", "Chờ thanh toán"],
              ["confirmed", "Đã xác nhận"],
              ["cancelled", "Đã hủy"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={locTrangThaiDon === key ? "qls-btn-primary" : "qls-btn-secondary"}
                onClick={() => setLocTrangThaiDon(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="qls-table-box">
          <table className="qls-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Ngày chơi</th>
                <th>Khung giờ</th>
                <th>Số tiền</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: "right" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {danhSachDonLoc.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", color: "#64748b" }}>
                    Không có đơn đặt sân nào.
                  </td>
                </tr>
              ) : (
                danhSachDonLoc.map((don) => (
                  <tr key={don.code}>
                    <td style={{ fontWeight: 600 }}>{don.code}</td>
                    <td>{don.date || "—"}</td>
                    <td>
                      {(don.slots || [])
                        .map((s) => `${s.court_name} (${s.slot})`)
                        .join(", ") || "Theo lịch giữ chỗ"}
                    </td>
                    <td>{formatTien(don.total_price)}</td>
                    <td>
                      <span
                        className={`qls-badge ${
                          don.status === "confirmed"
                            ? "qls-badge--active"
                            : "qls-badge--maintenance"
                        }`}
                      >
                        {don.status === "confirmed"
                          ? "Đã xác nhận"
                          : don.status === "cancelled"
                          ? "Đã hủy"
                          : "Chờ thanh toán"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <div className="qls-actions">
                        {don.status !== "confirmed" && don.status !== "cancelled" && (
                          <button
                            type="button"
                            className="qls-btn-toggle qls-btn-toggle--to-active"
                            onClick={() => capNhatTrangThaiDon(don.code, "confirmed")}
                          >
                            Xác nhận tiền
                          </button>
                        )}
                        {don.status !== "cancelled" && (
                          <button
                            type="button"
                            className="qls-btn-danger"
                            onClick={() => capNhatTrangThaiDon(don.code, "cancelled")}
                          >
                            Hủy đơn
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // =========================================================
  // TAB 4: BẢNG GIÁ
  // =========================================================
  if (tabName === "Bảng giá") {
    return (
      <div className="qls-wrap">
        {thongBaoGia && <div className="qls-alert qls-alert--success">{thongBaoGia}</div>}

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
                <th style={{ textAlign: "right" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {bangGia.map((item) => (
                <tr key={item.id}>
                  <td style={{ fontWeight: 600 }}>{item.label}</td>
                  <td>{item.timeRange}</td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      className="qls-input"
                      style={{ width: 130, display: "inline-block", marginRight: 8 }}
                      value={item.unitPrice}
                      onChange={(e) => capNhatGia(item.id, e.target.value)}
                    />
                    <b>{formatTien(item.unitPrice)}</b>
                  </td>
                  <td>{item.note}</td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      className="qls-btn-danger"
                      onClick={() => xoaKhungGia(item.id)}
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

  // =========================================================
  // TAB 5: DOANH THU
  // =========================================================
  if (tabName === "Doanh thu") {
    return (
      <div className="qls-wrap">
        <div className="qls-stats">
          <div className="qls-stat-card qls-stat-card--active">
            <span className="qls-stat-label">Đã thực thu (Confirmed)</span>
            <strong className="qls-stat-value qls-stat-value--active">
              {formatTien(tongDoanhThu)}
            </strong>
          </div>
          <div className="qls-stat-card qls-stat-card--maintenance">
            <span className="qls-stat-label">Đang chờ thanh toán QR</span>
            <strong className="qls-stat-value qls-stat-value--maintenance">
              {formatTien(doanhThuCho)}
            </strong>
          </div>
          <div className="qls-stat-card">
            <span className="qls-stat-label">Số đơn đã thanh toán</span>
            <strong className="qls-stat-value">{donDaXacNhan.length}</strong>
          </div>
        </div>

        <div className="qls-table-box">
          <table className="qls-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Ngày chơi</th>
                <th>Thời điểm đối soát</th>
                <th style={{ textAlign: "right" }}>Số tiền</th>
              </tr>
            </thead>
            <tbody>
              {donDaXacNhan.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", color: "#64748b" }}>
                    Chưa có giao dịch đã xác nhận.
                  </td>
                </tr>
              ) : (
                donDaXacNhan.map((don) => (
                  <tr key={don.code}>
                    <td style={{ fontWeight: 600 }}>{don.code}</td>
                    <td>{don.date || "—"}</td>
                    <td>{don.paid_at || "Đã đối soát"}</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>
                      {formatTien(don.total_price)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // =========================================================
  // TAB 6: THÔNG BÁO
  // =========================================================
  if (tabName === "Thông báo") {
    return (
      <div className="qls-wrap">
        <div className="qls-table-box">
          <table className="qls-table">
            <thead>
              <tr>
                <th>Tiêu đề</th>
                <th>Nội dung</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: "right" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {dsThongBao.map((tb) => (
                <tr key={tb.id}>
                  <td style={{ fontWeight: 600 }}>{tb.title}</td>
                  <td>{tb.content}</td>
                  <td>
                    <span
                      className={`qls-badge ${
                        tb.isRead ? "qls-badge--active" : "qls-badge--maintenance"
                      }`}
                    >
                      {tb.isRead ? "Đã đọc" : "Mới"}
                    </span>
                  </td>
                  <td style={{ textAlign: "right" }}>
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

  // =========================================================
  // TAB 2 (MẶC ĐỊNH): QUẢN LÝ SÂN — GIỮ NGUYÊN 100% CODE CỦA BẠN
  // =========================================================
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