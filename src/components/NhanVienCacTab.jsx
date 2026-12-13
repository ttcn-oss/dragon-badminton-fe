import { useEffect, useMemo, useState } from "react";
import api, { getErrors } from "../api/client";
import KhachHangDatSan, { docDonKhachHang, luuDonKhachHang } from "./KhachHangDatSan";
import "../dashboard.css";

const STORAGE_PHU_TRO = "dragon_phu_tro_orders_v1";
const STORAGE_PHU_TRO_CATALOG = "dragon_phu_tro_catalog_v1";
const STORAGE_CONFIG = "dragon_admin_system_config_v1";
export const STORAGE_MAINTENANCE_SLOTS = "dragon_court_maintenance_slots_v1";

const QR_BANK_BIN = "970418"; // BIDV
const QR_ACCOUNT_NO = "7601237546";
const QR_ACCOUNT_NAME = "DRAGON BADMINTON";

const THU_OPTIONS = [
  { value: 1, label: "Thứ 2" },
  { value: 2, label: "Thứ 3" },
  { value: 3, label: "Thứ 4" },
  { value: 4, label: "Thứ 5" },
  { value: 5, label: "Thứ 6" },
  { value: 6, label: "Thứ 7" },
  { value: 0, label: "Chủ nhật" },
];

const DANH_MUC_VOT = [
  { id: "vot-thuong", name: "Thuê vợt cầu lông (lượt)", price: 30000, unit: "lượt" },
  { id: "vot-cao-cap", name: "Thuê vợt cao cấp (lượt)", price: 50000, unit: "lượt" },
  { id: "ong-cau", name: "Bán ống cầu lông", price: 180000, unit: "ống" },
];

const DANH_MUC_NUOC = [
  { id: "revive", name: "Revive điện giải", price: 15000, unit: "chai" },
  { id: "nuoc-suoi", name: "Nước suối đóng chai", price: 10000, unit: "chai" },
  { id: "tra-dao", name: "Trà đào / Nước ngọt lon", price: 18000, unit: "lon" },
];

export function docBaoTriKhungGio() {
  try {
    const raw = localStorage.getItem(STORAGE_MAINTENANCE_SLOTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function luuBaoTriKhungGio(list) {
  try {
    localStorage.setItem(STORAGE_MAINTENANCE_SLOTS, JSON.stringify(list));
    window.dispatchEvent(new Event("dragon_maintenance_updated"));
  } catch {
    // Bỏ qua lỗi lưu trữ trình duyệt
  }
}

function layHomNayIso() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function doiGioSangPhut(hhmm) {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function kiemTraKhungGioBaoTri(
  maintenanceList,
  { courtId, date, slotStart, slotEnd }
) {
  const s1 = doiGioSangPhut(slotStart);
  const e1 = doiGioSangPhut(slotEnd);
  if (s1 === null || e1 === null) return null;

  return (
    (maintenanceList || []).find((m) => {
      if (String(m.court_id) !== String(courtId) || m.date !== date) return false;
      const s2 = doiGioSangPhut(m.start_time);
      const e2 = doiGioSangPhut(m.end_time);
      if (s2 === null || e2 === null) return false;
      return Math.max(s1, s2) < Math.min(e1, e2);
    }) || null
  );
}

function docCatalogPhuTro() {
  try {
    const raw = localStorage.getItem(STORAGE_PHU_TRO_CATALOG);
    if (!raw) return { nuoc: DANH_MUC_NUOC, vot: DANH_MUC_VOT };
    const parsed = JSON.parse(raw);
    return {
      nuoc:
        Array.isArray(parsed?.nuoc) && parsed.nuoc.length > 0
          ? parsed.nuoc
          : DANH_MUC_NUOC,
      vot:
        Array.isArray(parsed?.vot) && parsed.vot.length > 0
          ? parsed.vot
          : DANH_MUC_VOT,
    };
  } catch {
    return { nuoc: DANH_MUC_NUOC, vot: DANH_MUC_VOT };
  }
}

export function docPhieuPhuTro() {
  try {
    const raw = localStorage.getItem(STORAGE_PHU_TRO);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function luuPhieuPhuTro(list) {
  try {
    localStorage.setItem(STORAGE_PHU_TRO, JSON.stringify(list));
    window.dispatchEvent(new Event("dragon_phu_tro_updated"));
  } catch {
    // Bỏ qua lỗi lưu trữ trình duyệt
  }
}

function formatTien(so) {
  return `${Number(so || 0).toLocaleString("vi-VN")} đ`;
}

function chuanHoaStatus(st) {
  return st === "pending_payment" ? "pending" : st || "pending";
}

function layTienDon(don) {
  return Number(don?.total_amount ?? don?.total_price ?? 0) || 0;
}

function taoLinkVietQR({ amount, addInfo }) {
  let bankBin = QR_BANK_BIN;
  let accountNo = QR_ACCOUNT_NO;
  let accountName = QR_ACCOUNT_NAME;

  try {
    const raw = localStorage.getItem(STORAGE_CONFIG);
    if (raw) {
      const cfg = JSON.parse(raw);
      if (cfg.bankBin) bankBin = String(cfg.bankBin).trim();
      if (cfg.accountNumber) accountNo = String(cfg.accountNumber).trim();
      if (cfg.accountHolder) accountName = String(cfg.accountHolder).trim();
    }
  } catch {
    // Dùng giá trị mặc định
  }

  const soTien = Math.max(0, Math.round(Number(amount) || 0));
  const noiDung = encodeURIComponent(String(addInfo || "").trim());
  const chuTK = encodeURIComponent(accountName);
  return `https://img.vietqr.io/image/${bankBin}-${accountNo}-compact2.png?amount=${soTien}&addInfo=${noiDung}&accountName=${chuTK}`;
}

function nhanTrangThaiSeries(status) {
  switch (status) {
    case "confirmed":
      return { text: "Đã thanh toán / Hiệu lực", cls: "qls-badge--active" };
    case "awaiting_payment":
      return { text: "Đã duyệt — Chờ thanh toán", cls: "kh-badge--pending" };
    case "cancelled":
      return { text: "Đã hủy", cls: "qls-badge--maintenance" };
    default:
      return { text: "Chờ duyệt", cls: "kh-badge--pending" };
  }
}

export function BaoTriTheoKhungGio({ roleLabel = "Nhân viên quầy" }) {
  const [courts, setCourts] = useState([]);
  const [dsBaoTri, setDsBaoTri] = useState(() => docBaoTriKhungGio());

  const [courtId, setCourtId] = useState("");
  const [date, setDate] = useState(layHomNayIso);
  const [startTime, setStartTime] = useState("14:00");
  const [endTime, setEndTime] = useState("16:00");
  const [reason, setReason] = useState("");

  const [locSan, setLocSan] = useState("all");
  const [locNgay, setLocNgay] = useState("");
  const [loi, setLoi] = useState("");
  const [thongBao, setThongBao] = useState("");

  useEffect(() => {
    api
      .get("/courts")
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setCourts(list);
        if (list.length > 0) {
          setCourtId((prev) => prev || String(list[0].id));
        }
      })
      .catch((err) => setLoi(getErrors(err).message));
  }, []);

  useEffect(() => {
    const sync = () => setDsBaoTri(docBaoTriKhungGio());
    window.addEventListener("storage", sync);
    window.addEventListener("dragon_maintenance_updated", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("dragon_maintenance_updated", sync);
    };
  }, []);

  function themLichBaoTri(e) {
    e.preventDefault();
    setLoi("");
    setThongBao("");

    const startMin = doiGioSangPhut(startTime);
    const endMin = doiGioSangPhut(endTime);

    if (!courtId) {
      setLoi("Vui lòng chọn sân cần bảo trì.");
      return;
    }
    if (!date) {
      setLoi("Vui lòng chọn ngày bảo trì.");
      return;
    }
    if (startMin === null || endMin === null || endMin <= startMin) {
      setLoi("Giờ kết thúc phải lớn hơn giờ bắt đầu.");
      return;
    }

    const trungKhung = dsBaoTri.some((item) => {
      if (String(item.court_id) !== String(courtId) || item.date !== date) {
        return false;
      }
      const s2 = doiGioSangPhut(item.start_time);
      const e2 = doiGioSangPhut(item.end_time);
      if (s2 === null || e2 === null) return false;
      return Math.max(startMin, s2) < Math.min(endMin, e2);
    });

    if (trungKhung) {
      setLoi("Khung giờ này đã có lịch bảo trì trùng lặp trên sân đã chọn.");
      return;
    }

    const courtObj = courts.find((c) => String(c.id) === String(courtId));
    const lichMoi = {
      id: `MT-${Date.now().toString().slice(-6)}`,
      court_id: Number(courtId),
      court_name: courtObj?.name || `Sân #${courtId}`,
      date,
      start_time: startTime,
      end_time: endTime,
      reason: reason.trim() || "Bảo trì định kỳ",
      created_by: roleLabel,
      created_at: new Date().toLocaleString("vi-VN"),
    };

    const capNhat = [lichMoi, ...dsBaoTri];
    setDsBaoTri(capNhat);
    luuBaoTriKhungGio(capNhat);
    setReason("");
    setThongBao(
      `Đã khóa khung giờ bảo trì ${lichMoi.start_time} - ${lichMoi.end_time} ngày ${lichMoi.date} cho ${lichMoi.court_name}.`
    );
  }

  function huyLichBaoTri(item) {
    if (
      !window.confirm(
        `Gỡ lịch bảo trì ${item.start_time} - ${item.end_time} (${item.date}) của ${item.court_name}?`
      )
    ) {
      return;
    }
    const capNhat = dsBaoTri.filter((x) => x.id !== item.id);
    setDsBaoTri(capNhat);
    luuBaoTriKhungGio(capNhat);
    setThongBao(`Đã gỡ lịch bảo trì #${item.id}.`);
  }

  const danhSachLoc = useMemo(() => {
    return dsBaoTri.filter((item) => {
      const khopSan = locSan === "all" || String(item.court_id) === String(locSan);
      const khopNgay = !locNgay || item.date === locNgay;
      return khopSan && khopNgay;
    });
  }, [dsBaoTri, locSan, locNgay]);

  return (
    <div className="qls-wrap">
      {loi && <div className="qls-alert qls-alert--error">{loi}</div>}
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      <form className="qls-form" onSubmit={themLichBaoTri}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Đặt lịch bảo trì sân theo khung giờ</h2>
        </div>

        <div className="qls-form__grid">
          <div>
            <label className="qls-label">Sân *</label>
            <select
              className="qls-input"
              value={courtId}
              onChange={(e) => setCourtId(e.target.value)}
            >
              {courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.status !== "active" ? "(Đang bảo trì toàn ngày)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="qls-label">Ngày bảo trì *</label>
            <input
              type="date"
              className="qls-input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="qls-label">Từ giờ *</label>
            <input
              type="time"
              step={1800}
              className="qls-input"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="qls-label">Đến giờ *</label>
            <input
              type="time"
              step={1800}
              className="qls-input"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="qls-label">Lý do bảo trì</label>
            <input
              type="text"
              className="qls-input"
              placeholder="Ví dụ: Thay lưới, sửa đèn, lau thảm..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary">
            + Thêm khung bảo trì
          </button>
        </div>
      </form>

      <div className="qlnd-filter-bar">
        <select
          className="qls-input qlnd-role-filter"
          value={locSan}
          onChange={(e) => setLocSan(e.target.value)}
        >
          <option value="all">Tất cả sân</option>
          {courts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          type="date"
          className="qls-input qlnd-role-filter"
          value={locNgay}
          onChange={(e) => setLocNgay(e.target.value)}
        />

        {locNgay && (
          <button
            type="button"
            className="qls-btn-secondary"
            onClick={() => setLocNgay("")}
          >
            Xóa lọc ngày
          </button>
        )}
      </div>

      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>Mã</th>
              <th>Sân</th>
              <th>Ngày</th>
              <th>Khung giờ bảo trì</th>
              <th>Lý do</th>
              <th>Người tạo</th>
              <th className="qls-th-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {danhSachLoc.length === 0 ? (
              <tr>
                <td colSpan={7} className="qls-empty">
                  Chưa có lịch bảo trì theo khung giờ nào.
                </td>
              </tr>
            ) : (
              danhSachLoc.map((item) => (
                <tr key={item.id}>
                  <td className="qls-cell-name">{item.id}</td>
                  <td>{item.court_name}</td>
                  <td>{item.date}</td>
                  <td>
                    <span className="qls-badge qls-badge--maintenance">
                      {item.start_time} - {item.end_time}
                    </span>
                  </td>
                  <td className="qls-cell-desc">{item.reason || "—"}</td>
                  <td>{item.created_by || "—"}</td>
                  <td className="qls-cell-actions">
                    <button
                      type="button"
                      className="qls-btn-danger"
                      onClick={() => huyLichBaoTri(item)}
                    >
                      Gỡ bảo trì
                    </button>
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

export function DatCoDinhNoiBo() {
  const [courts, setCourts] = useState([]);
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [thongBao, setThongBao] = useState("");
  const [loi, setLoi] = useState("");

  const [tenKhach, setTenKhach] = useState("");
  const [sdt, setSdt] = useState("");
  const [courtId, setCourtId] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [weeks, setWeeks] = useState(4);
  const [weekdays, setWeekdays] = useState([2, 4]);
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("20:00");
  const [daThu, setDaThu] = useState(false);
  const [qrModalItem, setQrModalItem] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  async function taiDuLieu(showLoading = false) {
    if (showLoading) setLoading(true);
    setLoi("");
    try {
      const [resSan, resSeries] = await Promise.all([
        api.get("/courts"),
        api.get("/staff/booking-series"),
      ]);
      const sanList = Array.isArray(resSan.data) ? resSan.data : resSan.data?.data || [];
      setCourts(sanList);
      if (sanList.length > 0 && !courtId) {
        setCourtId(String(sanList[0].id));
      }
      setList(Array.isArray(resSeries.data) ? resSeries.data : []);
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    taiDuLieu(true);
  }, []);

  useEffect(() => {
    if (!qrModalItem?.hold_expires_at) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [qrModalItem?.hold_expires_at]);

  const qrBookingCode = qrModalItem?.booking_code;
  useEffect(() => {
    if (!qrBookingCode) return;
    const timer = setInterval(async () => {
      try {
        const { data } = await api.get(`/bookings/${qrBookingCode}`);
        if (data.status === "confirmed") {
          setThongBao(
            `Đã nhận thanh toán đơn ${data.code}. Lịch cố định đã được xác nhận!`
          );
          setQrModalItem(null);
          window.dispatchEvent(new Event("dragon_bookings_updated"));
          taiDuLieu(false);
        } else if (data.status === "cancelled") {
          setLoi(
            `Đơn ${data.code} đã bị hủy (${data.cancel_reason || "hết thời gian giữ chỗ"}).`
          );
          setQrModalItem(null);
          window.dispatchEvent(new Event("dragon_bookings_updated"));
          taiDuLieu(false);
        }
      } catch {
        // lỗi mạng tạm thời
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [qrBookingCode]);

  function batThu(val) {
    setWeekdays((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]
    );
  }

  async function taoLichCoDinh(e) {
    e.preventDefault();
    setThongBao("");
    setLoi("");

    if (!tenKhach.trim() || !sdt.trim() || weekdays.length === 0) {
      setLoi("Vui lòng nhập đầy đủ tên khách, SĐT và chọn ít nhất 1 thứ.");
      return;
    }

    try {
      const { data } = await api.post("/staff/booking-series", {
        customer_name: tenKhach.trim(),
        customer_phone: sdt.trim(),
        court_id: Number(courtId),
        start_date: startDate,
        weeks: Number(weeks),
        weekdays,
        start_time: startTime,
        end_time: endTime,
        paid: daThu,
      });

      const wasPaid = daThu;
      setTenKhach("");
      setSdt("");
      setDaThu(false);
      window.dispatchEvent(new Event("dragon_bookings_updated"));
      await taiDuLieu(false);

      if (!wasPaid && (data?.qr_url || data?.booking_code)) {
        setQrModalItem(data);
        setThongBao(
          `Đã khóa slot và tạo mã QR thanh toán (${data.booking_code}) cho lịch cố định #${data.id}.`
        );
      } else {
        setThongBao("Đã tạo lịch cố định thành công.");
      }
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  async function duyetLich(id) {
    setThongBao("");
    setLoi("");
    try {
      const { data } = await api.post(`/staff/booking-series/${id}/approve`);
      setThongBao(`Đã duyệt lịch cố định #${id}. Đã mở mã QR thanh toán cho khách.`);
      window.dispatchEvent(new Event("dragon_bookings_updated"));
      await taiDuLieu(false);
      if (data?.qr_url || data?.booking_code) {
        setQrModalItem(data);
      }
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  async function xacNhanThanhToan(id, method = "cash") {
    setThongBao("");
    setLoi("");
    try {
      await api.post(`/staff/booking-series/${id}/pay`, { method });
      setThongBao(`Đã xác nhận thanh toán cho lịch cố định #${id}.`);
      setQrModalItem(null);
      window.dispatchEvent(new Event("dragon_bookings_updated"));
      taiDuLieu(false);
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  async function huyLich(id) {
    if (!window.confirm(`Hủy lịch cố định #${id}?`)) return;
    setThongBao("");
    setLoi("");
    try {
      await api.post(`/booking-series/${id}/cancel`);
      setThongBao(`Đã hủy lịch cố định #${id}.`);
      if (qrModalItem?.id === id) setQrModalItem(null);
      window.dispatchEvent(new Event("dragon_bookings_updated"));
      taiDuLieu(false);
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  const conLaiGiay = qrModalItem?.hold_expires_at
    ? Math.max(0, Math.floor((new Date(qrModalItem.hold_expires_at).getTime() - now) / 1000))
    : 0;
  const phut = String(Math.floor(conLaiGiay / 60)).padStart(2, "0");
  const giay = String(conLaiGiay % 60).padStart(2, "0");
  const pay = qrModalItem?.payment;
  const qrImgSrc = pay?.qr_url || qrModalItem?.qr_url || "";

  return (
    <div className="qls-wrap">
      {loi && <div className="qls-alert qls-alert--error">{loi}</div>}
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      {qrModalItem && (
        <div className="kh-qr-grid" style={{ marginBottom: 16 }}>
          <div className="qls-form kh-qr-card">
            <div className="qls-form__head">
              <h2 className="qls-form__title">Quét mã QR bằng app ngân hàng</h2>
              <button
                type="button"
                className="qls-btn-secondary"
                onClick={() => setQrModalItem(null)}
              >
                Đóng QR
              </button>
            </div>
            <div className="kh-qr-box">
              {qrImgSrc ? (
                <img
                  className="kh-qr-img"
                  src={qrImgSrc}
                  alt={`QR thanh toán ${qrModalItem.booking_code || qrModalItem.id}`}
                />
              ) : (
                <div className="kh-qr-placeholder">
                  <span>Chưa cấu hình SePay</span>
                  <strong>{qrModalItem.booking_code || `#${qrModalItem.id}`}</strong>
                </div>
              )}
            </div>
            <p className="kh-countdown">
              {qrModalItem.hold_expires_at ? (
                conLaiGiay > 0 ? (
                  <>
                    Thời gian giữ chỗ còn lại: <b>{phut}:{giay}</b>
                  </>
                ) : (
                  <b>Đang chờ thanh toán chuyển khoản...</b>
                )
              ) : (
                <b>Đang chờ thanh toán chuyển khoản...</b>
              )}
            </p>
            <p className="kh-muted kh-qr-waiting">
              ⏳ Đang chờ thanh toán — trang sẽ tự cập nhật khi nhận được tiền.
            </p>
          </div>

          <div className="qls-form">
            <h2 className="qls-form__title">Thông tin chuyển khoản</h2>
            <ul className="tqa-notice-list">
              <li>
                <span>Ngân hàng: </span>
                <b>{pay?.bank || "BIDV"}</b>
              </li>
              <li>
                <span>Số tài khoản: </span>
                <b>{pay?.account || QR_ACCOUNT_NO}</b>
              </li>
              {pay?.account_name && (
                <li>
                  <span>Chủ tài khoản: </span>
                  <b>{pay.account_name}</b>
                </li>
              )}
              <li>
                <span>Số tiền: </span>
                <b>{formatTien(qrModalItem.total_amount)}</b>
              </li>
              <li>
                <span>Nội dung CK: </span>
                <b>{qrModalItem.booking_code || `SERIES-${qrModalItem.id}`}</b>
              </li>
              <li>
                <span>Ngày bắt đầu: </span>
                <b>
                  {qrModalItem.start_date} ({qrModalItem.weeks} tuần)
                </b>
              </li>
              <li>
                <span>Sân & Khung giờ: </span>
                <b>
                  {qrModalItem.court_name} ({qrModalItem.start_time} - {qrModalItem.end_time})
                </b>
              </li>
            </ul>
            <p className="kh-muted">Chuyển đúng số tiền và nội dung để hệ thống tự xác nhận.</p>

            <div className="qls-form__actions">
              <button
                type="button"
                className="qls-btn-primary"
                onClick={() => xacNhanThanhToan(qrModalItem.id, "qr")}
              >
                Xác nhận đã nhận tiền
              </button>
              <button
                type="button"
                className="qls-btn-sm qls-btn-delete"
                onClick={() => huyLich(qrModalItem.id)}
              >
                Hủy giữ chỗ
              </button>
            </div>
          </div>
        </div>
      )}

      <form className="qls-form" onSubmit={taoLichCoDinh}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Tạo lịch đặt sân cố định cho khách</h2>
        </div>

        <div className="qls-form__grid">
          <div>
            <label className="qls-label">Tên khách *</label>
            <input
              className="qls-input"
              value={tenKhach}
              onChange={(e) => setTenKhach(e.target.value)}
              placeholder="Họ tên khách hàng"
              required
            />
          </div>

          <div>
            <label className="qls-label">Số điện thoại *</label>
            <input
              className="qls-input"
              value={sdt}
              onChange={(e) => setSdt(e.target.value)}
              placeholder="09xxxxxxxx"
              required
            />
          </div>

          <div>
            <label className="qls-label">Sân</label>
            <select
              className="qls-input"
              value={courtId}
              onChange={(e) => setCourtId(e.target.value)}
            >
              {courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.status !== "active" ? "(Bảo trì)" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="qls-label">Ngày bắt đầu</label>
            <input
              type="date"
              className="qls-input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div>
            <label className="qls-label">Số tuần</label>
            <input
              type="number"
              min={1}
              max={24}
              className="qls-input"
              value={weeks}
              onChange={(e) => setWeeks(Number(e.target.value))}
            />
          </div>

          <div>
            <label className="qls-label">Giờ bắt đầu</label>
            <input
              type="time"
              step={1800}
              className="qls-input"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>

          <div>
            <label className="qls-label">Giờ kết thúc</label>
            <input
              type="time"
              step={1800}
              className="qls-input"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
        </div>

        <div className="kh-days-group" style={{ marginTop: 12 }}>
          {THU_OPTIONS.map((t) => {
            const active = weekdays.includes(t.value);
            return (
              <button
                key={t.value}
                type="button"
                className={active ? "qls-btn-primary" : "qls-btn-secondary"}
                onClick={() => batThu(t.value)}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <label style={{ display: "flex", gap: 8, marginTop: 12, fontSize: 14 }}>
          <input
            type="checkbox"
            checked={daThu}
            onChange={(e) => setDaThu(e.target.checked)}
          />
          Khách đã thanh toán ngay khi lập lịch
        </label>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary">
            + Tạo lịch cố định
          </button>
        </div>
      </form>

      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Khách hàng</th>
              <th>Sân</th>
              <th>Từ ngày</th>
              <th>Số tuần</th>
              <th>Khung giờ</th>
              <th>Tổng tiền</th>
              <th>Trạng thái</th>
              <th className="qls-th-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="qls-empty">
                  Đang tải danh sách lịch cố định...
                </td>
              </tr>
            ) : list.length === 0 ? (
              <tr>
                <td colSpan={9} className="qls-empty">
                  Chưa có lịch cố định nào.
                </td>
              </tr>
            ) : (
              list.map((item) => {
                const st = nhanTrangThaiSeries(item.status);
                return (
                  <tr key={item.id}>
                    <td>#{item.id}</td>
                    <td className="qls-cell-name">
                      {item.customer_name}
                      {item.customer_phone ? ` (${item.customer_phone})` : ""}
                    </td>
                    <td>{item.court_name}</td>
                    <td>{item.start_date}</td>
                    <td>{item.weeks} tuần</td>
                    <td>
                      {item.start_time} - {item.end_time}
                    </td>
                    <td>{formatTien(item.total_amount)}</td>
                    <td>
                      <span className={`qls-badge ${st.cls}`}>{st.text}</span>
                    </td>
                    <td className="qls-cell-actions">
                      <div className="qls-actions">
                        {item.status === "pending" && (
                          <button
                            type="button"
                            className="qls-btn-toggle qls-btn-toggle--to-active"
                            onClick={() => duyetLich(item.id)}
                          >
                            Duyệt lịch
                          </button>
                        )}
                        {(item.status === "pending" || item.status === "awaiting_payment") && (
                          <>
                            {(item.qr_url || item.booking_code) && (
                              <button
                                type="button"
                                className="qls-btn-secondary"
                                onClick={() => setQrModalItem(item)}
                              >
                                Mã QR
                              </button>
                            )}
                            <button
                              type="button"
                              className="qls-btn-primary"
                              onClick={() => xacNhanThanhToan(item.id, "cash")}
                            >
                              Thu tiền
                            </button>
                          </>
                        )}
                        {item.status !== "cancelled" && (
                          <button
                            type="button"
                            className="qls-btn-danger"
                            onClick={() => huyLich(item.id)}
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

function SanDaDatNhanVien() {
  const [donList, setDonList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loi, setLoi] = useState("");
  const [thongBao, setThongBao] = useState("");
  const [locTrangThai, setLocTrangThai] = useState("all");
  const [tuKhoa, setTuKhoa] = useState("");

  function taiDanhSachDon(showLoading = true) {
    if (showLoading) setLoading(true);
    setLoi("");

    const localDon = docDonKhachHang().map((d) => ({
      ...d,
      status: chuanHoaStatus(d.status),
      _source: "local",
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
            status: chuanHoaStatus(item.status),
            _source: "api",
          });
        }

        for (const item of localDon) {
          if (!item?.code || map.has(item.code)) continue;
          map.set(item.code, item);
        }

        setDonList(Array.from(map.values()));
      })
      .catch((err) => {
        setDonList(localDon);
        setLoi(getErrors(err).message);
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    taiDanhSachDon(true);
  }, []);

  async function xacNhanDon(don) {
    setLoi("");
    setThongBao("");
    try {
      if (don._source === "api") {
        await api.post(`/bookings/${don.code}/confirm`);
      }
      const capNhatLocal = docDonKhachHang().map((d) =>
        d.code === don.code ? { ...d, status: "confirmed" } : d
      );
      luuDonKhachHang(capNhatLocal);
      setThongBao(`Đã xác nhận thanh toán cho đơn ${don.code}.`);
      taiDanhSachDon(false);
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  async function checkInDon(don) {
    setLoi("");
    setThongBao("");
    try {
      if (don._source === "api") {
        await api.post(`/bookings/${don.code}/check-in`);
      }
      const capNhatLocal = docDonKhachHang().map((d) =>
        d.code === don.code ? { ...d, status: "checked_in" } : d
      );
      luuDonKhachHang(capNhatLocal);
      setThongBao(`Đã check-in cho đơn ${don.code}.`);
      taiDanhSachDon(false);
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  async function huyDon(don) {
    if (!window.confirm(`Hủy đơn ${don.code}?`)) return;
    setLoi("");
    setThongBao("");
    try {
      if (don._source === "api") {
        await api.post(`/bookings/${don.code}/cancel`);
      }
      const capNhatLocal = docDonKhachHang().map((d) =>
        d.code === don.code ? { ...d, status: "cancelled" } : d
      );
      luuDonKhachHang(capNhatLocal);
      setThongBao(`Đã hủy đơn ${don.code}.`);
      taiDanhSachDon(false);
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  function nhanTrangThai(status) {
    switch (chuanHoaStatus(status)) {
      case "confirmed":
        return { text: "Đã xác nhận", cls: "qls-badge--active" };
      case "checked_in":
        return { text: "Đã check-in", cls: "qls-badge--active" };
      case "cancelled":
        return { text: "Đã hủy", cls: "qls-badge--maintenance" };
      default:
        return { text: "Chờ thanh toán", cls: "kh-badge--pending" };
    }
  }

  const danhSachLoc = useMemo(() => {
    const q = tuKhoa.trim().toLowerCase();
    return donList.filter((d) => {
      const st = chuanHoaStatus(d.status);
      const khopTrangThai = locTrangThai === "all" || st === locTrangThai;
      const khopTuKhoa =
        !q ||
        String(d.code || "").toLowerCase().includes(q) ||
        String(d.customer_name || "").toLowerCase().includes(q) ||
        String(d.customer_phone || "").toLowerCase().includes(q) ||
        String(d.date || "").toLowerCase().includes(q) ||
        (d.slots || []).some((s) =>
          `${s.court_name || ""} ${s.slot || ""}`.toLowerCase().includes(q)
        );
      return khopTrangThai && khopTuKhoa;
    });
  }, [donList, locTrangThai, tuKhoa]);

  return (
    <div className="qls-wrap">
      {loi && <div className="qls-alert qls-alert--error">{loi}</div>}
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      <div className="qlnd-filter-bar">
        <input
          type="text"
          className="qls-input qlnd-search"
          placeholder="Tìm theo mã đơn, tên khách, SĐT, tên sân, ngày..."
          value={tuKhoa}
          onChange={(e) => setTuKhoa(e.target.value)}
        />
        <select
          className="qls-input qlnd-role-filter"
          value={locTrangThai}
          onChange={(e) => setLocTrangThai(e.target.value)}
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="pending">Chờ thanh toán</option>
          <option value="confirmed">Đã xác nhận</option>
          <option value="checked_in">Đã check-in</option>
          <option value="cancelled">Đã hủy</option>
        </select>
        <button
          type="button"
          className="qls-btn-secondary"
          onClick={() => taiDanhSachDon(true)}
        >
          Làm mới
        </button>
      </div>

      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>Mã đơn</th>
              <th>Khách hàng</th>
              <th>Ngày chơi</th>
              <th>Sân & Khung giờ</th>
              <th>Số tiền</th>
              <th>Trạng thái</th>
              <th className="qls-th-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="qls-empty">
                  Đang tải danh sách sân đã đặt...
                </td>
              </tr>
            ) : danhSachLoc.length === 0 ? (
              <tr>
                <td colSpan={7} className="qls-empty">
                  Chưa có sân nào được đặt.
                </td>
              </tr>
            ) : (
              danhSachLoc.map((don) => {
                const st = nhanTrangThai(don.status);
                const statusChuan = chuanHoaStatus(don.status);
                return (
                  <tr key={don.code}>
                    <td className="qls-cell-name">{don.code}</td>
                    <td>
                      {don.customer_name || "Khách"}
                      {don.customer_phone ? ` (${don.customer_phone})` : ""}
                    </td>
                    <td>{don.date || "—"}</td>
                    <td className="qls-cell-desc">
                      {(don.slots || [])
                        .map((s) => `${s.court_name} (${s.slot})`)
                        .join(", ") || "—"}
                    </td>
                    <td>{formatTien(layTienDon(don))}</td>
                    <td>
                      <span className={`qls-badge ${st.cls}`}>{st.text}</span>
                    </td>
                    <td className="qls-cell-actions">
                      <div className="qls-actions">
                        {statusChuan === "pending" && (
                          <button
                            type="button"
                            className="qls-btn-toggle qls-btn-toggle--to-active"
                            onClick={() => xacNhanDon(don)}
                          >
                            Xác nhận tiền
                          </button>
                        )}
                        {statusChuan === "confirmed" && (
                          <button
                            type="button"
                            className="qls-btn-primary"
                            onClick={() => checkInDon(don)}
                          >
                            Check-in
                          </button>
                        )}
                        {statusChuan !== "cancelled" && statusChuan !== "checked_in" && (
                          <button
                            type="button"
                            className="qls-btn-danger"
                            onClick={() => huyDon(don)}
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

function BanNuocThueVot() {
  const [catalog, setCatalog] = useState(() => docCatalogPhuTro());
  const [loaiDichVu, setLoaiDichVu] = useState("vot");
  const [sanPhamId, setSanPhamId] = useState(() => docCatalogPhuTro().vot[0]?.id || "");
  const [soLuong, setSoLuong] = useState(1);
  const [phuongThuc, setPhuongThuc] = useState("qr");
  const [ghiChu, setGhiChu] = useState("");
  const [dsPhieu, setDsPhieu] = useState(() => docPhieuPhuTro());
  const [phieuQrDangMo, setPhieuQrDangMo] = useState(null);
  const [thongBao, setThongBao] = useState("");

  useEffect(() => {
    const syncCatalog = () => setCatalog(docCatalogPhuTro());
    syncCatalog();
    window.addEventListener("storage", syncCatalog);
    window.addEventListener("dragon_phu_tro_catalog_updated", syncCatalog);
    return () => {
      window.removeEventListener("storage", syncCatalog);
      window.removeEventListener("dragon_phu_tro_catalog_updated", syncCatalog);
    };
  }, []);

  const danhSachChon = loaiDichVu === "nuoc" ? catalog.nuoc : catalog.vot;
  const sanPhamDangChon =
    danhSachChon.find((x) => x.id === sanPhamId) || danhSachChon[0];

  function doiLoai(loaiMoi) {
    setLoaiDichVu(loaiMoi);
    const listMoi = loaiMoi === "nuoc" ? catalog.nuoc : catalog.vot;
    setSanPhamId(listMoi[0]?.id || "");
  }

  function taoPhieu(e) {
    e.preventDefault();
    if (!sanPhamDangChon) return;
    const qty = Math.max(1, Number(soLuong) || 1);
    const unitPrice = Number(sanPhamDangChon.price || 0);
    const totalAmount = qty * unitPrice;
    const isQr = phuongThuc === "qr";

    const phieuMoi = {
      id: `PT${Date.now().toString().slice(-6)}`,
      type: loaiDichVu,
      item_name: sanPhamDangChon.name,
      unit: sanPhamDangChon.unit,
      quantity: qty,
      unit_price: unitPrice,
      total_amount: totalAmount,
      payment_method: phuongThuc,
      status: isQr ? "pending_qr" : "paid",
      note: ghiChu.trim(),
      created_at: new Date().toLocaleString("vi-VN"),
    };

    const capNhat = [phieuMoi, ...dsPhieu];
    setDsPhieu(capNhat);
    luuPhieuPhuTro(capNhat);
    setSoLuong(1);
    setGhiChu("");

    if (isQr) {
      setPhieuQrDangMo(phieuMoi);
      setThongBao(`Đã tạo mã QR cho phiếu ${phieuMoi.id} (${formatTien(totalAmount)}).`);
    } else {
      setThongBao(
        `Đã lưu phiếu tiền mặt ${phieuMoi.id}: ${phieuMoi.item_name} x${phieuMoi.quantity} (${formatTien(totalAmount)}).`
      );
    }
  }

  function xacNhanDaThanhToanQr(id) {
    const capNhat = dsPhieu.map((p) =>
      p.id === id ? { ...p, status: "paid", paid_at: new Date().toLocaleString("vi-VN") } : p
    );
    setDsPhieu(capNhat);
    luuPhieuPhuTro(capNhat);
    if (phieuQrDangMo?.id === id) setPhieuQrDangMo(null);
    setThongBao(`Đã xác nhận thanh toán QR cho phiếu ${id}.`);
  }

  function xoaPhieu(id) {
    if (!window.confirm(`Xóa phiếu ${id}?`)) return;
    const capNhat = dsPhieu.filter((p) => p.id !== id);
    setDsPhieu(capNhat);
    luuPhieuPhuTro(capNhat);
    if (phieuQrDangMo?.id === id) setPhieuQrDangMo(null);
    setThongBao(`Đã xóa phiếu ${id}.`);
  }

  const phieuDaThu = dsPhieu.filter((p) => p.status !== "pending_qr");
  const tongTienNuoc = phieuDaThu
    .filter((p) => p.type === "nuoc")
    .reduce((s, p) => s + Number(p.total_amount || 0), 0);
  const tongTienVot = phieuDaThu
    .filter((p) => p.type === "vot")
    .reduce((s, p) => s + Number(p.total_amount || 0), 0);

  return (
    <div className="qls-wrap">
      <div className="qls-stats">
        <div className="qls-stat-card qls-stat-card--active">
          <span className="qls-stat-label">Doanh thu bán nước</span>
          <strong className="qls-stat-value qls-stat-value--active">
            {formatTien(tongTienNuoc)}
          </strong>
        </div>
        <div className="qls-stat-card">
          <span className="qls-stat-label">Doanh thu thuê vợt / cầu</span>
          <strong className="qls-stat-value">{formatTien(tongTienVot)}</strong>
        </div>
        <div className="qls-stat-card qls-stat-card--maintenance">
          <span className="qls-stat-label">Tổng phiếu đã lập</span>
          <strong className="qls-stat-value qls-stat-value--maintenance">
            {dsPhieu.length}
          </strong>
        </div>
      </div>

      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      {phieuQrDangMo && (
        <div className="qls-form" style={{ textAlign: "center" }}>
          <div className="qls-form__head">
            <h2 className="qls-form__title">
              Thanh toán QR — {phieuQrDangMo.item_name} ({phieuQrDangMo.id})
            </h2>
            <button
              type="button"
              className="qls-btn-secondary"
              onClick={() => setPhieuQrDangMo(null)}
            >
              Đóng QR
            </button>
          </div>

          <img
            src={taoLinkVietQR({
              amount: phieuQrDangMo.total_amount,
              addInfo: phieuQrDangMo.id,
            })}
            alt={`Mã QR thanh toán ${phieuQrDangMo.id}`}
            style={{ width: 240, height: 240, objectFit: "contain", margin: "8px auto" }}
          />

          <p style={{ margin: "6px 0 12px" }}>
            Số tiền: <b>{formatTien(phieuQrDangMo.total_amount)}</b> — Nội dung CK:{" "}
            <b>{phieuQrDangMo.id}</b>
          </p>

          <div className="qls-form__actions" style={{ justifyContent: "center" }}>
            {phieuQrDangMo.status === "pending_qr" && (
              <button
                type="button"
                className="qls-btn-primary"
                onClick={() => xacNhanDaThanhToanQr(phieuQrDangMo.id)}
              >
                Xác nhận đã nhận tiền QR
              </button>
            )}
          </div>
        </div>
      )}

      <form className="qls-form" onSubmit={taoPhieu}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Lập phiếu bán nước / thuê vợt</h2>
        </div>

        <div className="qls-form__grid">
          <div>
            <label className="qls-label">Loại dịch vụ</label>
            <select
              className="qls-input"
              value={loaiDichVu}
              onChange={(e) => doiLoai(e.target.value)}
            >
              <option value="vot">Thuê vợt / cầu</option>
              <option value="nuoc">Bán nước</option>
            </select>
          </div>

          <div>
            <label className="qls-label">Mặt hàng / gói thuê</label>
            <select
              className="qls-input"
              value={sanPhamDangChon?.id || ""}
              onChange={(e) => setSanPhamId(e.target.value)}
            >
              {danhSachChon.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} — {formatTien(item.price)}/{item.unit}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="qls-label">Số lượng</label>
            <input
              type="number"
              min={1}
              className="qls-input"
              value={soLuong}
              onChange={(e) => setSoLuong(e.target.value)}
            />
          </div>

          <div>
            <label className="qls-label">Thanh toán</label>
            <select
              className="qls-input"
              value={phuongThuc}
              onChange={(e) => setPhuongThuc(e.target.value)}
            >
              <option value="qr">Mã QR (SePay / VietQR)</option>
              <option value="cash">Tiền mặt</option>
            </select>
          </div>

          <div>
            <label className="qls-label">Ghi chú (sân / khách)</label>
            <input
              type="text"
              className="qls-input"
              placeholder="Ví dụ: Sân 2, thuê 2 vợt..."
              value={ghiChu}
              onChange={(e) => setGhiChu(e.target.value)}
            />
          </div>
        </div>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary">
            {phuongThuc === "qr" ? "Tạo mã QR (" : "+ Lưu phiếu ("}
            {formatTien(
              Math.max(1, Number(soLuong) || 1) * Number(sanPhamDangChon?.price || 0)
            )}
            )
          </button>
        </div>
      </form>

      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>Mã phiếu</th>
              <th>Loại</th>
              <th>Mặt hàng</th>
              <th>SL</th>
              <th>Thành tiền</th>
              <th>Thanh toán</th>
              <th>Thời gian</th>
              <th>Ghi chú</th>
              <th className="qls-th-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {dsPhieu.length === 0 ? (
              <tr>
                <td colSpan={9} className="qls-empty">
                  Chưa có phiếu bán nước hoặc thuê vợt nào.
                </td>
              </tr>
            ) : (
              dsPhieu.map((p) => {
                const choQr = p.status === "pending_qr";
                return (
                  <tr key={p.id}>
                    <td className="qls-cell-name">{p.id}</td>
                    <td>
                      <span
                        className={`qls-badge ${
                          p.type === "nuoc" ? "qls-badge--active" : "kh-badge--pending"
                        }`}
                      >
                        {p.type === "nuoc" ? "Bán nước" : "Thuê vợt"}
                      </span>
                    </td>
                    <td>{p.item_name}</td>
                    <td>{p.quantity}</td>
                    <td className="qls-cell-name">{formatTien(p.total_amount)}</td>
                    <td>
                      <span
                        className={`qls-badge ${
                          choQr ? "kh-badge--pending" : "qls-badge--active"
                        }`}
                      >
                        {p.payment_method === "qr"
                          ? choQr
                            ? "QR - Chờ thu"
                            : "QR - Đã thu"
                          : "Tiền mặt"}
                      </span>
                    </td>
                    <td>{p.created_at || "—"}</td>
                    <td className="qls-cell-desc">{p.note || "—"}</td>
                    <td className="qls-cell-actions">
                      <div className="qls-actions">
                        {p.payment_method === "qr" && (
                          <button
                            type="button"
                            className="qls-btn-secondary"
                            onClick={() => setPhieuQrDangMo(p)}
                          >
                            Mã QR
                          </button>
                        )}
                        {choQr && (
                          <button
                            type="button"
                            className="qls-btn-toggle qls-btn-toggle--to-active"
                            onClick={() => xacNhanDaThanhToanQr(p.id)}
                          >
                            Xác nhận QR
                          </button>
                        )}
                        <button
                          type="button"
                          className="qls-btn-danger"
                          onClick={() => xoaPhieu(p.id)}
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
      </div>
    </div>
  );
}

function QuanLySanNhanVien() {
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
      setCourts((prev) =>
        prev.map((c) => (c.id === court.id ? { ...c, status: trangThaiMoi } : c))
      );
      setThongBao(
        `Đã đổi ${court.name} sang trạng thái ${
          trangThaiMoi === "active" ? "Hoạt động" : "Bảo trì"
        }.`
      );
    } catch (err) {
      setError(getErrors(err).message);
    }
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

function ThongBaoCaTruc() {
  const [items, setItems] = useState([
    {
      id: 1,
      tieuDe: "Quy trình nhận sân & thanh toán QR",
      noiDung: "Đối chiếu mã đơn / mã phiếu thanh toán trước khi mở đèn và giao sân.",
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

  if (ten.includes("bảo trì")) {
    return <BaoTriTheoKhungGio roleLabel="Nhân viên quầy" />;
  }
  if (ten.includes("cố định")) {
    return <DatCoDinhNoiBo />;
  }
  if (ten.startsWith("đặt sân")) {
    return <KhachHangDatSan nhanVien />;
  }
  if (ten.includes("đã đặt") || ten.includes("đơn")) {
    return <SanDaDatNhanVien />;
  }
  if (ten.includes("nước") || ten.includes("vợt")) {
    return <BanNuocThueVot />;
  }
  if (ten.includes("quản lý sân") || ten.includes("sân")) {
    return <QuanLySanNhanVien />;
  }
  if (ten.includes("thông báo")) {
    return <ThongBaoCaTruc />;
  }

  return <KhachHangDatSan nhanVien />;
}