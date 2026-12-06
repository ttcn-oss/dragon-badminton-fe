import { useEffect, useMemo, useState } from "react";
import api, { getErrors } from "../api/client";
import "../dashboard.css";

function generateTimeSlots() {
  const slots = [];
  for (let h = 6; h < 22; h++) {
    const hh = String(h).padStart(2, "0");
    const nextHh = String(h + 1).padStart(2, "0");
    slots.push(`${hh}:00-${hh}:30`);
    slots.push(`${hh}:30-${nextHh}:00`);
  }
  return slots;
}

const TIME_SLOTS = generateTimeSlots();
const KEY_DON_TAM = "dragon_kh_bookings_v1";
const dinhDangTien = (n) => `${Number(n || 0).toLocaleString("vi-VN")} đ`;

// Ngày hôm nay theo giờ máy (không dùng toISOString vì bị lệch sang UTC)
function layHomNay() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// Khung giờ đã trôi qua trong ngày hôm nay thì không cho chọn
function daQua(date, slot) {
  return new Date(`${date}T${slot.slice(0, 5)}:00`).getTime() < Date.now();
}

function chuanHoaBooked(rawBooked) {
  if (!Array.isArray(rawBooked)) return [];
  return rawBooked
    .map((item) => {
      if (typeof item === "string") {
        const parts = item.split("_");
        if (parts.length >= 2) {
          const courtId = parts[0].trim();
          const timePart = parts.slice(1).join("_").trim().slice(0, 5);
          return `${courtId}_${timePart}`;
        }
        return item.trim();
      }
      if (item && typeof item === "object") {
        const courtId = item.court_id ?? item.courtId;
        const rawSlot = String(item.slot ?? item.time ?? item.start_time ?? "");
        if (courtId != null && rawSlot) {
          return `${courtId}_${rawSlot.slice(0, 5)}`;
        }
      }
      return null;
    })
    .filter(Boolean);
}

export function docDonKhachHang() {
  try {
    const raw = localStorage.getItem(KEY_DON_TAM);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function luuDonKhachHang(list) {
  try {
    localStorage.setItem(KEY_DON_TAM, JSON.stringify(list));
  } catch {
    // bỏ qua lỗi storage
  }
}

export default function KhachHangDatSan({ onChuyenTab, nhanVien = false }) {
  const [courts, setCourts] = useState([]);
  const [date, setDate] = useState(layHomNay);
  const [daDatSet, setDaDatSet] = useState(() => new Set());
  const [bangGia, setBangGia] = useState({});
  const [lanTai, setLanTai] = useState(0);
  const [selected, setSelected] = useState([]);
  const [moXacNhan, setMoXacNhan] = useState(false);
  const [ghiChu, setGhiChu] = useState("");
  const [loading, setLoading] = useState(true);
  const [dangLuu, setDangLuu] = useState(false);
  const [error, setError] = useState("");
  const [tenKhach, setTenKhach] = useState("");
  const [sdt, setSdt] = useState("");
  const [daThu, setDaThu] = useState(false);
  const [thanhCong, setThanhCong] = useState("");

  // Đơn chờ thanh toán QR dành cho nhân viên mở cho khách quét ngay tại quầy
  const [donQrNhanVien, setDonQrNhanVien] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let huy = false;
    setLoading(true);
    setError("");

    Promise.all([api.get("/courts"), api.get("/bookings/availability", { params: { date } })])
      .then(([resSan, resLich]) => {
        if (huy) return;
        const list = Array.isArray(resSan.data) ? resSan.data : resSan.data.data || [];
        setCourts(list);
        const rawBooked = resLich.data?.booked ?? resLich.data?.data?.booked ?? [];
        setDaDatSet(new Set(chuanHoaBooked(rawBooked)));
        setBangGia(resLich.data?.prices || resLich.data?.data?.prices || {});
        setSelected([]);
        setMoXacNhan(false);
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
  }, [date, lanTai]);

  // Đếm ngược giữ chỗ khi đang hiển thị QR cho khách
  useEffect(() => {
    if (!donQrNhanVien) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [donQrNhanVien]);

  // Tự động hỏi server mỗi 3 giây để cập nhật khi khách đã chuyển khoản QR
  const qrCode = donQrNhanVien?.code;
  useEffect(() => {
    if (!qrCode) return;
    const timer = setInterval(async () => {
      try {
        const { data } = await api.get(`/bookings/${qrCode}`);
        if (data.status === "confirmed") {
          setThanhCong(`Đã nhận thanh toán QR cho đơn ${data.code}!`);
          setDonQrNhanVien(null);
          setLanTai((n) => n + 1);
        } else if (data.status === "cancelled") {
          setError(`Đơn ${data.code} đã bị hủy (${data.cancel_reason || "hết thời gian giữ chỗ"}).`);
          setDonQrNhanVien(null);
          setLanTai((n) => n + 1);
        }
      } catch {
        // bỏ qua lỗi mạng tạm thời
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [qrCode]);

  function giaKhung(slot) {
    const gio = slot.slice(0, 5);
    return bangGia[gio] ?? bangGia[`${gio}:00`] ?? null;
  }

  const tongTien = useMemo(
    () => selected.reduce((sum, item) => sum + item.price, 0),
    [selected]
  );

  function toggleSlot(court, slot) {
    if (court.status !== "active") return;
    const key = `${court.id}_${slot}`;
    if (daDatSet.has(`${court.id}_${slot.slice(0, 5)}`) || daQua(date, slot)) return;
    if (giaKhung(slot) === null) return;

    setSelected((prev) =>
      prev.some((item) => item.key === key)
        ? prev.filter((item) => item.key !== key)
        : [
            ...prev,
            {
              key,
              court_id: court.id,
              court_name: court.name,
              slot,
              price: giaKhung(slot),
            },
          ]
    );
  }

  async function xacNhanGiuCho(e) {
    e.preventDefault();
    if (selected.length === 0) return;

    setDangLuu(true);
    setError("");
    setThanhCong("");

    const slots = selected.map(({ court_id, slot }) => ({ court_id, slot }));

    try {
      if (nhanVien) {
        const res = await api.post("/staff/bookings", {
          date,
          customer_name: tenKhach.trim(),
          customer_phone: sdt.trim(),
          paid: daThu,
          slots,
        });
        const payload = res.data?.data ?? res.data?.booking ?? res.data ?? {};
        const maDon = payload.code || payload.booking_code || "";

        if (daThu) {
          setThanhCong(`Đã đặt sân cho khách${maDon ? `, mã đơn ${maDon}` : ""} (đã thanh toán).`);
          setDonQrNhanVien(null);
        } else {
          setThanhCong(`Đã tạo đơn giữ chỗ${maDon ? ` ${maDon}` : ""}. Mở mã QR bên dưới cho khách quét.`);
          setDonQrNhanVien(payload);
          setNow(Date.now());
        }

        setTenKhach("");
        setSdt("");
      } else {
        await api.post("/bookings", { date, note: ghiChu.trim(), slots });
      }
    } catch (err) {
      setDangLuu(false);
      setError(getErrors(err).message);
      setLanTai((n) => n + 1);
      return;
    }

    setDaDatSet((prev) => {
      const next = new Set(prev);
      slots.forEach(({ court_id, slot }) => {
        next.add(`${court_id}_${slot.slice(0, 5)}`);
      });
      return next;
    });

    setSelected([]);
    setGhiChu("");
    setMoXacNhan(false);
    setDangLuu(false);

    if (nhanVien) {
      setLanTai((n) => n + 1);
    } else {
      onChuyenTab?.("Thanh toán QR");
    }
  }

  async function huyDonQrNhanVien() {
    if (!donQrNhanVien?.code) return;
    try {
      await api.post(`/bookings/${donQrNhanVien.code}/cancel`);
      setError(`Đã hủy đơn giữ chỗ ${donQrNhanVien.code}.`);
      setDonQrNhanVien(null);
      setLanTai((n) => n + 1);
    } catch (err) {
      setError(getErrors(err).message);
    }
  }

  if (loading) {
    return (
      <div className="qls-table-box">
        <p className="qls-loading">Đang tải danh sách sân từ máy chủ...</p>
      </div>
    );
  }

  if (error && courts.length === 0) {
    return <div className="qls-alert qls-alert--error">Lỗi tải sân: {error}</div>;
  }

  const conLaiGiay = donQrNhanVien?.hold_expires_at
    ? Math.max(0, Math.floor((new Date(donQrNhanVien.hold_expires_at).getTime() - now) / 1000))
    : 0;
  const phut = String(Math.floor(conLaiGiay / 60)).padStart(2, "0");
  const giay = String(conLaiGiay % 60).padStart(2, "0");
  const pay = donQrNhanVien?.payment;

  return (
    <div className="qls-wrap">
      {error && <div className="qls-alert qls-alert--error">{error}</div>}
      {thanhCong && <div className="qls-alert qls-alert--success">{thanhCong}</div>}

      {nhanVien && donQrNhanVien && (
        <div className="kh-qr-grid">
          <div className="qls-form kh-qr-card">
            <h2 className="qls-form__title">Mã QR thanh toán cho khách</h2>
            <div className="kh-qr-box">
              {pay?.qr_url ? (
                <img
                  className="kh-qr-img"
                  src={pay.qr_url}
                  alt={`QR thanh toán ${donQrNhanVien.code}`}
                />
              ) : (
                <div className="kh-qr-placeholder">
                  <span>Chưa cấu hình SePay</span>
                  <strong>{donQrNhanVien.code}</strong>
                </div>
              )}
            </div>
            <p className="kh-countdown">
              {conLaiGiay > 0 ? (
                <>Thời gian giữ chỗ còn lại: <b>{phut}:{giay}</b></>
              ) : (
                <b>Đã hết thời gian giữ chỗ, đang kiểm tra lại...</b>
              )}
            </p>
            <p className="kh-muted kh-qr-waiting">
              ⏳ Đang chờ khách chuyển khoản — tự cập nhật khi nhận được tiền.
            </p>
          </div>

          <div className="qls-form">
            <h2 className="qls-form__title">Thông tin chuyển khoản đơn {donQrNhanVien.code}</h2>
            <ul className="tqa-notice-list">
              <li><span>Ngân hàng: </span><b>{pay?.bank || "—"}</b></li>
              <li><span>Số tài khoản: </span><b>{pay?.account || "—"}</b></li>
              {pay?.account_name && <li><span>Chủ tài khoản: </span><b>{pay.account_name}</b></li>}
              <li><span>Số tiền: </span><b>{dinhDangTien(donQrNhanVien.total_amount)}</b></li>
              <li><span>Nội dung CK: </span><b>{donQrNhanVien.code}</b></li>
              <li><span>Ngày chơi: </span><b>{donQrNhanVien.date}</b></li>
              <li>
                <span>Khung giờ: </span>
                <b>
                  {(donQrNhanVien.slots || [])
                    .map((s) => `${s.court_name} (${s.slot})`)
                    .join(", ")}
                </b>
              </li>
            </ul>
            <p className="kh-muted">Cho khách quét QR hoặc chuyển đúng số tiền và nội dung để hệ thống tự xác nhận.</p>

            <div className="qls-form__actions">
              <button
                type="button"
                className="qls-btn-secondary"
                onClick={() => setDonQrNhanVien(null)}
              >
                Ẩn mã QR
              </button>
              <button
                type="button"
                className="qls-btn-sm qls-btn-delete"
                onClick={huyDonQrNhanVien}
              >
                Hủy giữ chỗ
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="qls-form">
        <div className="kh-toolbar">
          <label className="kh-date-label">
            <span>Ngày đặt sân</span>
            <input
              type="date"
              value={date}
              min={layHomNay()}
              onChange={(e) => {
                setDate(e.target.value);
                setSelected([]);
              }}
            />
          </label>

          <div className="kh-toolbar-right">
            <span>
              Tổng số sân: <b>{courts.length}</b>
            </span>
            <div className="kh-legend">
              <span><i className="kh-dot kh-dot--free" /> Trống</span>
              <span><i className="kh-dot kh-dot--selected" /> Đang chọn</span>
              <span><i className="kh-dot kh-dot--booked" /> Đã đặt</span>
              <span><i className="kh-dot kh-dot--past" /> Đã qua</span>
              <span><i className="kh-dot kh-dot--maint" /> Bảo trì</span>
            </div>
          </div>
        </div>
      </div>

      <div className="kh-grid-wrap">
        <table className="kh-grid-table">
          <thead>
            <tr>
              <th className="kh-sticky-col">Sân / Khung giờ</th>
              {TIME_SLOTS.map((slot) => (
                <th key={slot}>{slot}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {courts.map((court) => {
              const isMaintenance = court.status !== "active";
              return (
                <tr key={court.id}>
                  <td className="kh-sticky-col kh-court-cell">
                    <div>
                      <strong>{court.name}</strong>
                      {isMaintenance && (
                        <span className="kh-tag-maint">(Bảo trì)</span>
                      )}
                    </div>
                  </td>
                  {TIME_SLOTS.map((slot) => {
                    const key = `${court.id}_${slot}`;
                    const isPicked = selected.some((item) => item.key === key);
                    const isBooked = daDatSet.has(`${court.id}_${slot.slice(0, 5)}`);
                    const isPast = daQua(date, slot);
                    const disabled = isMaintenance || isBooked || isPast;

                    let cls = "kh-cell kh-cell--free";
                    let label = "";
                    if (isMaintenance) {
                      cls = "kh-cell kh-cell--maint";
                      label = "—";
                    } else if (isBooked) {
                      cls = "kh-cell kh-cell--booked";
                    } else if (isPast) {
                      cls = "kh-cell kh-cell--past";
                    } else if (isPicked) {
                      cls = "kh-cell kh-cell--selected";
                    }

                    return (
                      <td
                        key={slot}
                        className={cls}
                        onClick={() => !disabled && toggleSlot(court, slot)}
                        title={`${court.name} • ${slot} • ${(giaKhung(slot) ?? 0).toLocaleString("vi-VN")}đ`}
                      >
                        {label}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected.length > 0 && (
        <div className="qls-form">
          <div className="qls-form__head">
            <h2 className="qls-form__title">
              Đã chọn {selected.length} khung giờ ({selected.length * 30} phút) ngày{" "}
              {date} — Tạm tính: {tongTien.toLocaleString("vi-VN")} đ
            </h2>
          </div>

          <ul className="kh-selected-list">
            {selected.map((s) => (
              <li key={s.key}>
                <span>
                  <b>{s.court_name}</b> — {s.slot}
                </span>
                <span>{s.price.toLocaleString("vi-VN")} đ</span>
              </li>
            ))}
          </ul>

          {!moXacNhan ? (
            <div className="qls-form__actions">
              <button
                type="button"
                className="qls-btn-primary"
                onClick={() => setMoXacNhan(true)}
              >
                Tiếp tục đặt sân
              </button>
              <button
                type="button"
                className="qls-btn-secondary"
                onClick={() => setSelected([])}
              >
                Bỏ chọn
              </button>
            </div>
          ) : (
            <form onSubmit={xacNhanGiuCho} className="kh-confirm-box">
              {nhanVien ? (
                <>
                  <div className="kh-form-row">
                    <label>
                      <span>Tên khách</span>
                      <input
                        value={tenKhach}
                        onChange={(e) => setTenKhach(e.target.value)}
                        required
                      />
                    </label>
                    <label>
                      <span>Số điện thoại</span>
                      <input
                        value={sdt}
                        onChange={(e) => setSdt(e.target.value)}
                        placeholder="09xxxxxxxx"
                        required
                      />
                    </label>
                  </div>
                  <label style={{ display: "flex", gap: 8, fontSize: 14 }}>
                    <input
                      type="checkbox"
                      checked={daThu}
                      onChange={(e) => setDaThu(e.target.checked)}
                    />
                    Khách đã thanh toán tại quầy
                  </label>
                </>
              ) : (
                <label className="kh-note-field">
                  <span>Ghi chú đặt sân (tùy chọn)</span>
                  <input
                    type="text"
                    value={ghiChu}
                    onChange={(e) => setGhiChu(e.target.value)}
                    placeholder="Ví dụ: đánh cầu đôi, thuê thêm vợt..."
                  />
                </label>
              )}

              <div className="qls-form__actions">
                <button
                  type="submit"
                  className="qls-btn-primary"
                  disabled={dangLuu}
                >
                  {dangLuu
                    ? "Đang đặt..."
                    : nhanVien
                    ? "Xác nhận đặt sân"
                    : "Xác nhận giữ chỗ (5 phút)"}
                </button>
                <button
                  type="button"
                  className="qls-btn-secondary"
                  onClick={() => setMoXacNhan(false)}
                >
                  Quay lại
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}