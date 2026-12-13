import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import api, { getErrors } from "../api/client";
import "../dashboard.css";

const dinhDangTien = (n) => `${Number(n || 0).toLocaleString("vi-VN")} đ`;

const TEN_THU = {
  0: "Chủ nhật",
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
};

function layHomNayIso() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function chuanHoaSdtVn(raw) {
  let digits = String(raw || "").replace(/[\s.-]/g, "").trim();
  if (digits.startsWith("+84")) digits = "0" + digits.slice(3);
  else if (digits.startsWith("84") && digits.length === 11) digits = "0" + digits.slice(2);
  return digits;
}

function kiemTraSdtVn(raw) {
  const s = chuanHoaSdtVn(raw);
  if (!/^0(3|5|7|8|9)\d{8}$/.test(s)) return false;
  if (/^0\d(\d)\1{7}$/.test(s)) return false;
  return true;
}

function ThanhToanQR({ onChuyenTab }) {
  const [don, setDon] = useState(null);
  const [seriesDon, setSeriesDon] = useState(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [thongBao, setThongBao] = useState(null);

  useEffect(() => {
    let huy = false;
    setLoading(true);

    async function taiDonChoThanhToan() {
      try {
        const resBookings = await api.get("/bookings", { params: { status: "pending" } });
        const listBookings = Array.isArray(resBookings.data) ? resBookings.data : [];
        if (listBookings.length > 0) {
          if (!huy) {
            setDon(listBookings[0]);
            setSeriesDon(null);
            setLoading(false);
          }
          return;
        }

        const resSeries = await api.get("/booking-series");
        const listSeries = Array.isArray(resSeries.data) ? resSeries.data : [];
        const awaitingSeries =
          listSeries.find(
            (s) =>
              (s.status === "awaiting_payment" || s.status === "pending") &&
              s.booking_code
          ) || null;

        if (!awaitingSeries) {
          if (!huy) {
            setDon(null);
            setSeriesDon(null);
            setLoading(false);
          }
          return;
        }

        try {
          const { data: chiTietDon } = await api.get(
            `/bookings/${awaitingSeries.booking_code}`
          );
          if (!huy) {
            setDon(chiTietDon);
            setSeriesDon(awaitingSeries);
            setLoading(false);
          }
        } catch {
          if (!huy) {
            setDon({
              code: awaitingSeries.booking_code,
              total_amount: awaitingSeries.total_amount,
              hold_expires_at: awaitingSeries.hold_expires_at,
              date: awaitingSeries.start_date,
              slots: [
                {
                  court_name: awaitingSeries.court_name,
                  slot: `${awaitingSeries.start_time}-${awaitingSeries.end_time}`,
                },
              ],
              payment: awaitingSeries.payment || { qr_url: awaitingSeries.qr_url },
            });
            setSeriesDon(awaitingSeries);
            setLoading(false);
          }
        }
      } catch (err) {
        if (!huy) {
          setThongBao({ type: "error", text: getErrors(err).message });
          setLoading(false);
        }
      }
    }

    taiDonChoThanhToan();
    return () => {
      huy = true;
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const code = don?.code || seriesDon?.booking_code;
  useEffect(() => {
    if (!code) return;
    const timer = setInterval(async () => {
      try {
        const { data } = await api.get(`/bookings/${code}`);
        if (data.status === "confirmed") {
          setThongBao({
            type: "success",
            text: `Đã nhận thanh toán đơn ${data.code}. Lịch sân đã được xác nhận!`,
          });
          setDon(null);
          setSeriesDon(null);
          window.dispatchEvent(new Event("dragon_bookings_updated"));
        } else if (data.status === "cancelled") {
          setThongBao({
            type: "error",
            text: `Đơn ${data.code} đã bị hủy (${data.cancel_reason || "hết thời gian giữ chỗ"}).`,
          });
          setDon(null);
          setSeriesDon(null);
          window.dispatchEvent(new Event("dragon_bookings_updated"));
        }
      } catch {
        // lỗi mạng tạm thời: thử lại lần sau
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [code]);

  async function huyDon() {
    if (!code || !window.confirm(`Bạn chắc chắn muốn hủy giữ chỗ đơn ${code}?`)) return;
    try {
      if (seriesDon?.id) {
        await api.post(`/booking-series/${seriesDon.id}/cancel`);
      } else {
        await api.post(`/bookings/${code}/cancel`);
      }
      setThongBao({ type: "error", text: `Đã hủy đơn ${code}.` });
      setDon(null);
      setSeriesDon(null);
      window.dispatchEvent(new Event("dragon_bookings_updated"));
    } catch (err) {
      setThongBao({ type: "error", text: getErrors(err).message });
    }
  }

  const conLaiGiay = don?.hold_expires_at
    ? Math.max(0, Math.floor((new Date(don.hold_expires_at).getTime() - now) / 1000))
    : 0;
  const phut = String(Math.floor(conLaiGiay / 60)).padStart(2, "0");
  const giay = String(conLaiGiay % 60).padStart(2, "0");
  const pay = don?.payment || seriesDon?.payment || { qr_url: seriesDon?.qr_url };
  const soTien = don?.total_amount ?? seriesDon?.total_amount ?? 0;
  const ngayChoi =
    don?.date || (seriesDon ? `${seriesDon.start_date} (${seriesDon.weeks} tuần)` : "—");
  const khungGioText =
    Array.isArray(don?.slots) && don.slots.length > 0
      ? don.slots.map((s) => `${s.court_name} (${s.slot})`).join(", ")
      : seriesDon
      ? `${seriesDon.court_name} (${seriesDon.start_time}-${seriesDon.end_time})`
      : "—";

  if (loading) {
    return (
      <div className="qls-table-box">
        <p className="qls-loading">Đang tải đơn chờ thanh toán...</p>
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

      {!code ? (
        <div className="qls-form">
          <p className="kh-muted">Hiện không có đơn đặt sân nào đang chờ thanh toán.</p>
          <div className="qls-form__actions">
            <button
              type="button"
              className="qls-btn-primary"
              onClick={() => onChuyenTab?.("Lịch sân trống")}
            >
              Chọn lịch sân trống
            </button>
            <button
              type="button"
              className="qls-btn-secondary"
              onClick={() => onChuyenTab?.("Đơn của tôi")}
            >
              Xem đơn của tôi
            </button>
          </div>
        </div>
      ) : (
        <div className="kh-qr-grid">
          <div className="qls-form kh-qr-card">
            <h2 className="qls-form__title">Quét mã QR bằng app ngân hàng</h2>
            <div className="kh-qr-box">
              {pay?.qr_url ? (
                <img className="kh-qr-img" src={pay.qr_url} alt={`QR thanh toán ${code}`} />
              ) : (
                <div className="kh-qr-placeholder">
                  <span>Chưa cấu hình SePay</span>
                  <strong>{code}</strong>
                </div>
              )}
            </div>
            <p className="kh-countdown">
              {conLaiGiay > 0 ? (
                <>
                  Thời gian giữ chỗ còn lại: <b>{phut}:{giay}</b>
                </>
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
                <b>{pay?.bank}</b>
              </li>
              <li>
                <span>Số tài khoản: </span>
                <b>{pay?.account}</b>
              </li>
              {pay?.account_name && (
                <li>
                  <span>Chủ tài khoản: </span>
                  <b>{pay.account_name}</b>
                </li>
              )}
              <li>
                <span>Số tiền: </span>
                <b>{dinhDangTien(soTien)}</b>
              </li>
              <li>
                <span>Nội dung CK: </span>
                <b>{code}</b>
              </li>
              <li>
                <span>Ngày chơi: </span>
                <b>{ngayChoi}</b>
              </li>
              <li>
                <span>Khung giờ: </span>
                <b>{khungGioText}</b>
              </li>
            </ul>
            <p className="kh-muted">Chuyển đúng số tiền và nội dung để hệ thống tự xác nhận.</p>

            <div className="qls-form__actions">
              <button
                type="button"
                className="qls-btn-secondary"
                onClick={() => onChuyenTab?.("Đơn của tôi")}
              >
                Xem đơn của tôi
              </button>
              <button type="button" className="qls-btn-sm qls-btn-delete" onClick={huyDon}>
                Hủy giữ chỗ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DonCuaToi({ onChuyenTab }) {
  const [donList, setDonList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loi, setLoi] = useState("");
  const [locTrangThai, setLocTrangThai] = useState("all");

  function taiLai() {
    setLoading(true);
    api
      .get("/bookings")
      .then((res) => setDonList(res.data))
      .catch((err) => setLoi(getErrors(err).message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    taiLai();
    const onChanged = () => taiLai();
    window.addEventListener("dragon_bookings_updated", onChanged);
    return () => window.removeEventListener("dragon_bookings_updated", onChanged);
  }, []);

  const danhSachLoc = useMemo(() => {
    if (locTrangThai === "all") return donList;
    if (locTrangThai === "confirmed") {
      return donList.filter((d) => d.status === "confirmed" || d.status === "checked_in");
    }
    return donList.filter((d) => d.status === locTrangThai);
  }, [donList, locTrangThai]);

  async function huyDon(code) {
    if (!window.confirm(`Hủy đơn đặt sân ${code}?`)) return;
    try {
      await api.post(`/bookings/${code}/cancel`);
      window.dispatchEvent(new Event("dragon_bookings_updated"));
      taiLai();
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  function nhanTrangThai(status) {
    if (status === "checked_in") return { text: "Đã check-in", cls: "qls-badge--active" };
    if (status === "confirmed") return { text: "Đã thanh toán", cls: "qls-badge--active" };
    if (status === "cancelled") return { text: "Đã hủy", cls: "qls-badge--maintenance" };
    return { text: "Chờ thanh toán", cls: "kh-badge--pending" };
  }

  return (
    <div className="qls-wrap">
      {loi && <div className="qls-alert qls-alert--error">{loi}</div>}
      <div className="qls-form">
        <div className="qls-form__actions">
          {[
            ["all", "Tất cả"],
            ["pending", "Chờ thanh toán"],
            ["confirmed", "Đã thanh toán"],
            ["cancelled", "Đã hủy"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={locTrangThai === key ? "qls-btn-primary" : "qls-btn-secondary"}
              onClick={() => setLocTrangThai(key)}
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
              <th>Ngày</th>
              <th>Khung giờ</th>
              <th>Tổng tiền</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="qls-empty">
                  Đang tải...
                </td>
              </tr>
            ) : danhSachLoc.length === 0 ? (
              <tr>
                <td colSpan={6} className="qls-empty">
                  Chưa có đơn đặt sân nào.
                </td>
              </tr>
            ) : (
              danhSachLoc.map((don) => {
                const st = nhanTrangThai(don.status);
                return (
                  <tr key={don.code}>
                    <td className="qls-cell-name">{don.code}</td>
                    <td>{don.date}</td>
                    <td className="qls-cell-desc">
                      {(don.slots || []).map((s) => `${s.court_name} (${s.slot})`).join(", ")}
                    </td>
                    <td>{dinhDangTien(don.total_amount)}</td>
                    <td>
                      <span className={`qls-badge ${st.cls}`}>{st.text}</span>
                    </td>
                    <td>
                      {don.status === "pending" && (
                        <div className="qls-actions">
                          <button
                            type="button"
                            className="qls-btn-sm qls-btn-toggle"
                            onClick={() => onChuyenTab?.("Thanh toán QR")}
                          >
                            Thanh toán
                          </button>
                          <button
                            type="button"
                            className="qls-btn-sm qls-btn-delete"
                            onClick={() => huyDon(don.code)}
                          >
                            Hủy
                          </button>
                        </div>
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

function DatCoDinh({ onChuyenTab }) {
  const [courts, setCourts] = useState([]);
  const [courtId, setCourtId] = useState("");
  const [startDate, setStartDate] = useState(layHomNayIso);
  const [gioBatDau, setGioBatDau] = useState("18:00");
  const [gioKetThuc, setGioKetThuc] = useState("20:00");
  const [soTuan, setSoTuan] = useState(4);
  const [thuChon, setThuChon] = useState([2, 4]);
  const [dsCoDinh, setDsCoDinh] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dangGui, setDangGui] = useState(false);
  const [thongBao, setThongBao] = useState("");
  const [loi, setLoi] = useState("");

  const cacThu = [1, 2, 3, 4, 5, 6, 0];

  async function taiDanhSach() {
    setLoi("");
    try {
      const [resSan, resSeries] = await Promise.all([
        api.get("/courts"),
        api.get("/booking-series"),
      ]);
      const sanList = Array.isArray(resSan.data) ? resSan.data : resSan.data?.data || [];
      setCourts(sanList);
      if (sanList.length > 0) {
        setCourtId((prev) => prev || String(sanList[0].id));
      }
      setDsCoDinh(Array.isArray(resSeries.data) ? resSeries.data : []);
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    taiDanhSach();
    const onChanged = () => taiDanhSach();
    window.addEventListener("dragon_bookings_updated", onChanged);
    return () => window.removeEventListener("dragon_bookings_updated", onChanged);
  }, []);

  function batThu(val) {
    setThuChon((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]
    );
  }

  async function guiDangKy(e) {
    e.preventDefault();
    setThongBao("");
    setLoi("");

    if (!courtId) {
      setLoi("Vui lòng chọn sân.");
      return;
    }
    if (thuChon.length === 0) {
      setLoi("Vui lòng chọn ít nhất 1 thứ trong tuần.");
      return;
    }

    setDangGui(true);
    try {
      await api.post("/booking-series", {
        court_id: Number(courtId),
        start_date: startDate,
        weeks: Number(soTuan),
        weekdays: thuChon,
        start_time: gioBatDau,
        end_time: gioKetThuc,
      });
      window.dispatchEvent(new Event("dragon_bookings_updated"));
      onChuyenTab?.("Thanh toán QR");
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setDangGui(false);
    }
  }

  async function huyLichCoDinh(id) {
    if (!window.confirm("Bạn chắc chắn muốn hủy yêu cầu lịch cố định này?")) return;
    setLoi("");
    setThongBao("");
    try {
      await api.post(`/booking-series/${id}/cancel`);
      setThongBao("Đã hủy lịch cố định và giải phóng các khung giờ liên quan.");
      window.dispatchEvent(new Event("dragon_bookings_updated"));
      await taiDanhSach();
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  function nhanTrangThai(status) {
    if (status === "confirmed") {
      return { text: "Đã thanh toán / Hiệu lực", cls: "qls-badge--active" };
    }
    if (status === "awaiting_payment") {
      return { text: "Đã duyệt — Chờ thanh toán", cls: "kh-badge--pending" };
    }
    if (status === "cancelled") {
      return { text: "Đã hủy", cls: "qls-badge--maintenance" };
    }
    return { text: "Chờ duyệt", cls: "kh-badge--pending" };
  }

  function dinhDangThu(item) {
    if (Array.isArray(item.weekdays) && item.weekdays.length > 0) {
      return item.weekdays.map((w) => TEN_THU[w] ?? `Thứ ${w}`).join(", ");
    }
    return TEN_THU[item.weekday] ?? `Thứ ${item.weekday}`;
  }

  return (
    <div className="qls-wrap">
      {loi && <div className="qls-alert qls-alert--error">{loi}</div>}
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      <form className="qls-form" onSubmit={guiDangKy}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Đăng ký lịch đánh cố định</h2>
        </div>

        <div className="kh-form-row">
          <label>
            <span>Sân mong muốn</span>
            <select
              value={courtId}
              onChange={(e) => setCourtId(e.target.value)}
              disabled={courts.length === 0}
            >
              {courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.status !== "active" ? "(Bảo trì)" : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Ngày bắt đầu</span>
            <input
              type="date"
              value={startDate}
              min={layHomNayIso()}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
          </label>
          <label>
            <span>Giờ bắt đầu</span>
            <input
              type="time"
              step={1800}
              value={gioBatDau}
              onChange={(e) => setGioBatDau(e.target.value)}
              required
            />
          </label>
          <label>
            <span>Giờ kết thúc</span>
            <input
              type="time"
              step={1800}
              value={gioKetThuc}
              onChange={(e) => setGioKetThuc(e.target.value)}
              required
            />
          </label>
          <label>
            <span>Số tuần áp dụng</span>
            <input
              type="number"
              min={1}
              max={24}
              value={soTuan}
              onChange={(e) => setSoTuan(Number(e.target.value))}
              required
            />
          </label>
        </div>

        <div className="kh-days-group">
          {cacThu.map((val) => {
            const active = thuChon.includes(val);
            return (
              <button
                key={val}
                type="button"
                className={active ? "qls-btn-primary" : "qls-btn-secondary"}
                onClick={() => batThu(val)}
              >
                {TEN_THU[val]}
              </button>
            );
          })}
        </div>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary" disabled={dangGui}>
            {dangGui ? "Đang gửi..." : "Gửi đăng ký cố định"}
          </button>
          <button type="button" className="qls-btn-secondary" onClick={taiDanhSach}>
            Tải lại trạng thái
          </button>
        </div>
      </form>

      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>Mã đơn</th>
              <th>Sân</th>
              <th>Các thứ</th>
              <th>Từ ngày</th>
              <th>Khung giờ</th>
              <th>Số tuần</th>
              <th>Tổng tiền</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="qls-empty">
                  Đang tải danh sách lịch cố định...
                </td>
              </tr>
            ) : dsCoDinh.length === 0 ? (
              <tr>
                <td colSpan={9} className="qls-empty">
                  Bạn chưa có yêu cầu đặt lịch cố định nào.
                </td>
              </tr>
            ) : (
              dsCoDinh.map((item) => {
                const st = nhanTrangThai(item.status);
                return (
                  <tr key={item.id}>
                    <td className="qls-cell-name">{item.booking_code || "—"}</td>
                    <td>{item.court_name}</td>
                    <td>{dinhDangThu(item)}</td>
                    <td>{item.start_date}</td>
                    <td>
                      {item.start_time} - {item.end_time}
                    </td>
                    <td>{item.weeks} tuần</td>
                    <td>{dinhDangTien(item.total_amount)}</td>
                    <td>
                      <span className={`qls-badge ${st.cls}`}>{st.text}</span>
                    </td>
                    <td>
                      <div className="qls-actions">
                        {item.status === "awaiting_payment" && item.booking_code && (
                          <button
                            type="button"
                            className="qls-btn-sm qls-btn-toggle"
                            onClick={() => onChuyenTab?.("Thanh toán QR")}
                          >
                            Thanh toán
                          </button>
                        )}
                        {item.status !== "cancelled" && (
                          <button
                            type="button"
                            className="qls-btn-sm qls-btn-delete"
                            onClick={() => huyLichCoDinh(item.id)}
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

function DanhGiaSan() {
  const [san, setSan] = useState("Sân 1");
  const [soSao, setSoSao] = useState(5);
  const [nhanXet, setNhanXet] = useState("");
  const [dsDanhGia, setDsDanhGia] = useState([
    { id: 1, san: "Sân 1", sao: 5, noiDung: "Thảm êm, đèn sáng đều, không bị chói." },
  ]);

  function guiDanhGia(e) {
    e.preventDefault();
    if (!nhanXet.trim()) return;
    setDsDanhGia((prev) => [
      { id: Date.now(), san, sao: soSao, noiDung: nhanXet.trim() },
      ...prev,
    ]);
    setNhanXet("");
  }

  return (
    <div className="qls-wrap">
      <form className="qls-form" onSubmit={guiDanhGia}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Đánh giá chất lượng sân</h2>
        </div>

        <div className="kh-form-row">
          <label>
            <span>Sân đã chơi</span>
            <input value={san} onChange={(e) => setSan(e.target.value)} required />
          </label>
          <label>
            <span>Mức đánh giá (1 - 5 sao)</span>
            <select value={soSao} onChange={(e) => setSoSao(Number(e.target.value))}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} sao
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="kh-note-field">
          <span>Nhận xét của bạn</span>
          <input
            value={nhanXet}
            onChange={(e) => setNhanXet(e.target.value)}
            placeholder="Chia sẻ trải nghiệm về mặt sân, ánh sáng, vệ sinh..."
            required
          />
        </label>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary">
            Gửi đánh giá
          </button>
        </div>
      </form>

      <div className="qls-table-box">
        <table className="qls-table">
          <thead>
            <tr>
              <th>Sân</th>
              <th>Đánh giá</th>
              <th>Nhận xét</th>
            </tr>
          </thead>
          <tbody>
            {dsDanhGia.map((dg) => (
              <tr key={dg.id}>
                <td className="qls-cell-name">{dg.san}</td>
                <td>{"★".repeat(dg.soSao || dg.sao)}</td>
                <td className="qls-cell-desc">{dg.noiDung}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function HoSoKhachHang() {
  const { user, setUser } = useAuth();
  const [hoTen, setHoTen] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [sdt, setSdt] = useState(user?.phone || "");
  const [thongBao, setThongBao] = useState("");
  const [loi, setLoi] = useState("");
  const [dangLuuHoSo, setDangLuuHoSo] = useState(false);

  const [matKhauHienTai, setMatKhauHienTai] = useState("");
  const [matKhauMoi, setMatKhauMoi] = useState("");
  const [xacNhanMatKhau, setXacNhanMatKhau] = useState("");
  const [thongBaoMk, setThongBaoMk] = useState("");
  const [loiMk, setLoiMk] = useState("");
  const [dangDoiMk, setDangDoiMk] = useState(false);

  useEffect(() => {
    setHoTen(user?.name || "");
    setEmail(user?.email || "");
    setSdt(user?.phone || "");
    api
      .get("/me")
      .then((res) => {
        const u = res.data?.user ?? res.data;
        if (u?.name !== undefined) setHoTen(u.name || "");
        if (u?.email !== undefined) setEmail(u.email || "");
        if (u?.phone !== undefined) setSdt(u.phone || "");
      })
      .catch(() => {});
  }, [user]);

  async function luuHoSo(e) {
    e.preventDefault();
    setThongBao("");
    setLoi("");

    const tenSach = hoTen.trim();
    if (tenSach.length < 2) {
      setLoi("Họ và tên phải có ít nhất 2 ký tự.");
      return;
    }

    const sdtSach = chuanHoaSdtVn(sdt);
    if (sdtSach && !kiemTraSdtVn(sdtSach)) {
      setLoi("Số điện thoại không hợp lệ (phải đủ 10 số, đầu 03, 05, 07, 08 hoặc 09).");
      return;
    }

    setDangLuuHoSo(true);
    try {
      const res = await api.put("/me", { name: tenSach, phone: sdtSach || null });
      const updatedUser = res.data?.user ?? res.data;
      if (updatedUser?.name !== undefined) setHoTen(updatedUser.name || "");
      if (updatedUser?.phone !== undefined) setSdt(updatedUser.phone || "");
      if (typeof setUser === "function" && updatedUser && typeof updatedUser === "object") {
        setUser((prev) => ({ ...(prev || {}), ...updatedUser }));
      }
      setThongBao("Đã cập nhật thông tin hồ sơ.");
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setDangLuuHoSo(false);
    }
  }

  async function doiMatKhau(e) {
    e.preventDefault();
    setThongBaoMk("");
    setLoiMk("");

    if (!matKhauHienTai) {
      setLoiMk("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    if (matKhauMoi.length < 8) {
      setLoiMk("Mật khẩu mới phải có ít nhất 8 ký tự.");
      return;
    }
    if (matKhauMoi !== xacNhanMatKhau) {
      setLoiMk("Mật khẩu mới và xác nhận mật khẩu không khớp.");
      return;
    }
    if (matKhauMoi === matKhauHienTai) {
      setLoiMk("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }

    setDangDoiMk(true);
    try {
      await api.put("/me/password", {
        current_password: matKhauHienTai,
        password: matKhauMoi,
        password_confirmation: xacNhanMatKhau,
      });
      setMatKhauHienTai("");
      setMatKhauMoi("");
      setXacNhanMatKhau("");
      setThongBaoMk("Đã đổi mật khẩu thành công.");
    } catch (err) {
      setLoiMk(getErrors(err).message);
    } finally {
      setDangDoiMk(false);
    }
  }

  return (
    <div className="qls-wrap">
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}
      {loi && <div className="qls-alert qls-alert--error">{loi}</div>}

      <form className="qls-form" onSubmit={luuHoSo}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Thông tin cá nhân</h2>
        </div>

        <div className="kh-form-row">
          <label>
            <span>Họ và tên</span>
            <input
              value={hoTen}
              onChange={(e) => setHoTen(e.target.value)}
              disabled={dangLuuHoSo}
              required
            />
          </label>
          <label>
            <span>Email</span>
            <input value={email} disabled />
          </label>
          <label>
            <span>Số điện thoại</span>
            <input
              value={sdt}
              onChange={(e) => setSdt(e.target.value)}
              placeholder="09xxxxxxxx"
              maxLength={12}
              disabled={dangLuuHoSo}
            />
          </label>
        </div>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary" disabled={dangLuuHoSo}>
            {dangLuuHoSo ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </div>
      </form>

      {thongBaoMk && <div className="qls-alert qls-alert--success">{thongBaoMk}</div>}
      {loiMk && <div className="qls-alert qls-alert--error">{loiMk}</div>}

      <form className="qls-form" onSubmit={doiMatKhau}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Đổi mật khẩu</h2>
        </div>

        <div className="kh-form-row">
          <label>
            <span>Mật khẩu hiện tại</span>
            <input
              type="password"
              value={matKhauHienTai}
              onChange={(e) => setMatKhauHienTai(e.target.value)}
              placeholder="Nhập mật khẩu hiện tại"
              autoComplete="current-password"
              disabled={dangDoiMk}
              required
            />
          </label>
          <label>
            <span>Mật khẩu mới</span>
            <input
              type="password"
              value={matKhauMoi}
              onChange={(e) => setMatKhauMoi(e.target.value)}
              placeholder="Tối thiểu 8 ký tự"
              autoComplete="new-password"
              disabled={dangDoiMk}
              required
            />
          </label>
          <label>
            <span>Nhập lại mật khẩu mới</span>
            <input
              type="password"
              value={xacNhanMatKhau}
              onChange={(e) => setXacNhanMatKhau(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              autoComplete="new-password"
              disabled={dangDoiMk}
              required
            />
          </label>
        </div>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary" disabled={dangDoiMk}>
            {dangDoiMk ? "Đang cập nhật..." : "Đổi mật khẩu"}
          </button>
        </div>
      </form>
    </div>
  );
}

function ThongBaoKhachHang() {
  const [dsThongBao, setDsThongBao] = useState([
    {
      id: 1,
      tieuDe: "Chào mừng đến Dragon Badminton",
      noiDung: "Chọn ngày và bấm vào các ô khung giờ 30 phút để giữ chỗ nhanh.",
      daDoc: false,
    },
    {
      id: 2,
      tieuDe: "Lưu ý giữ chỗ 5 phút",
      noiDung: "Sau khi tạo đơn đặt sân, vui lòng thanh toán QR trong 5 phút để giữ khung giờ.",
      daDoc: false,
    },
  ]);

  function danhDauDaDoc(id) {
    setDsThongBao((prev) =>
      prev.map((tb) => (tb.id === id ? { ...tb, daDoc: true } : tb))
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
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {dsThongBao.map((tb) => (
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
                <td>
                  {!tb.daDoc && (
                    <button
                      type="button"
                      className="qls-btn-sm qls-btn-edit"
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

export default function KhachHangCacTab({ tabName, onChuyenTab }) {
  switch (tabName) {
    case "Thanh toán QR":
      return <ThanhToanQR onChuyenTab={onChuyenTab} />;
    case "Đơn của tôi":
      return <DonCuaToi onChuyenTab={onChuyenTab} />;
    case "Đặt cố định":
      return <DatCoDinh onChuyenTab={onChuyenTab} />;
    case "Đánh giá":
      return <DanhGiaSan />;
    case "Hồ sơ":
      return <HoSoKhachHang />;
    case "Thông báo":
      return <ThongBaoKhachHang />;
    default:
      return null;
  }
}