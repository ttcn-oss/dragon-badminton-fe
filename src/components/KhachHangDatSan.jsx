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
const DON_GIA_30_PHUT = 45000;
const KEY_DON_TAM = "dragon_kh_bookings_v1";

function layHomNay() {
  return new Date().toISOString().slice(0, 10);
}

function tinhTienKhungGio(slot) {
  const gioBatDau = Number(slot.split(":")[0]);
  return gioBatDau >= 17 ? DON_GIA_30_PHUT + 15000 : DON_GIA_30_PHUT;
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

export default function KhachHangDatSan({ onChuyenTab }) {
  const [courts, setCourts] = useState([]);
  const [date, setDate] = useState(layHomNay);
  const [daDatSet, setDaDatSet] = useState(() => new Set());
  const [selected, setSelected] = useState([]);
  const [moXacNhan, setMoXacNhan] = useState(false);
  const [ghiChu, setGhiChu] = useState("");
  const [loading, setLoading] = useState(true);
  const [dangLuu, setDangLuu] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let huy = false;
    setLoading(true);
    setError("");

    api
      .get("/courts")
      .then((res) => {
        if (huy) return;
        const list = Array.isArray(res.data) ? res.data : res.data.data || [];
        setCourts(list);

        const donHienCo = docDonKhachHang().filter(
          (d) => d.date === date && d.status !== "cancelled"
        );
        const daKhoa = new Set();
        for (const don of donHienCo) {
          for (const item of don.slots || []) {
            daKhoa.add(`${item.court_id}_${item.slot}`);
          }
        }
        setDaDatSet(daKhoa);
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
  }, [date]);

  const tongTien = useMemo(
    () => selected.reduce((sum, item) => sum + item.price, 0),
    [selected]
  );

  function toggleSlot(court, slot) {
    if (court.status !== "active") return;
    const key = `${court.id}_${slot}`;
    if (daDatSet.has(key)) return;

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
              price: tinhTienKhungGio(slot),
            },
          ]
    );
  }

  async function xacNhanGiuCho(e) {
    e.preventDefault();
    if (selected.length === 0) return;

    setDangLuu(true);
    setError("");

    const payload = {
      date,
      note: ghiChu.trim(),
      slots: selected.map(({ court_id, slot, price }) => ({
        court_id,
        slot,
        price,
      })),
    };

    const maDonDuPhong = `DB-${Date.now().toString().slice(-6)}`;
    let donTaoRa = {
      id: maDonDuPhong,
      code: maDonDuPhong,
      date,
      note: ghiChu.trim(),
      slots: selected,
      total_price: tongTien,
      status: "pending_payment",
      expires_at: Date.now() + 5 * 60 * 1000,
      created_at: new Date().toISOString(),
    };

    try {
      const res = await api.post("/bookings", payload);
      const data = res.data?.data || res.data || {};
      donTaoRa = {
        ...donTaoRa,
        id: data.id || donTaoRa.id,
        code: data.code || donTaoRa.code,
        total_price: data.total_price ?? donTaoRa.total_price,
        status: data.status || donTaoRa.status,
      };
    } catch {
      // Nếu backend chưa mở /api/bookings thì vẫn dùng đơn dự phòng để test tiếp QR & Đơn của tôi
    }

    luuDonKhachHang([donTaoRa, ...docDonKhachHang()]);
    setSelected([]);
    setGhiChu("");
    setMoXacNhan(false);
    setDangLuu(false);

    onChuyenTab?.("Thanh toán QR");
  }

  if (loading) {
    return (
      <div className="qls-table-box">
        <p className="qls-loading">Đang tải danh sách sân từ máy chủ...</p>
      </div>
    );
  }

  if (error) {
    return <div className="qls-alert qls-alert--error">Lỗi tải sân: {error}</div>;
  }

  return (
    <div className="qls-wrap">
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
                    const isBooked = daDatSet.has(key);
                    const disabled = isMaintenance || isBooked;

                    let cls = "kh-cell kh-cell--free";
                    let label = "";
                    if (isMaintenance) {
                      cls = "kh-cell kh-cell--maint";
                      label = "—";
                    } else if (isBooked) {
                      cls = "kh-cell kh-cell--booked";
                    } else if (isPicked) {
                      cls = "kh-cell kh-cell--selected";
                    }

                    return (
                      <td
                        key={slot}
                        className={cls}
                        onClick={() => !disabled && toggleSlot(court, slot)}
                        title={`${court.name} • ${slot} • ${tinhTienKhungGio(slot).toLocaleString("vi-VN")}đ`}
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
              <label className="kh-note-field">
                <span>Ghi chú đặt sân (tùy chọn)</span>
                <input
                  type="text"
                  value={ghiChu}
                  onChange={(e) => setGhiChu(e.target.value)}
                  placeholder="Ví dụ: đánh cầu đôi, thuê thêm vợt..."
                />
              </label>

              <div className="qls-form__actions">
                <button
                  type="submit"
                  className="qls-btn-primary"
                  disabled={dangLuu}
                >
                  {dangLuu ? "Đang tạo giữ chỗ..." : "Xác nhận giữ chỗ (5 phút)"}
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