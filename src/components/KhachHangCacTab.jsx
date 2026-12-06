import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import api, { getErrors } from "../api/client";
import "../dashboard.css";

const dinhDangTien = (n) => `${Number(n || 0).toLocaleString("vi-VN")} đ`;

function ThanhToanQR({ onChuyenTab }) {
  const [don, setDon] = useState(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [thongBao, setThongBao] = useState(null); // { type, text }

  // Lấy đơn chờ thanh toán mới nhất
  useEffect(() => {
    api
      .get("/bookings", { params: { status: "pending" } })
      .then((res) => setDon(res.data[0] || null))
      .catch((err) => setThongBao({ type: "error", text: getErrors(err).message }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // 3 giây hỏi server 1 lần: khi SePay báo tiền vào, webhook đổi đơn sang confirmed
  const code = don?.code;
  useEffect(() => {
    if (!code) return;
    const timer = setInterval(async () => {
      try {
        const { data } = await api.get(`/bookings/${code}`);
        if (data.status === "confirmed") {
          setThongBao({ type: "success", text: `Đã nhận thanh toán đơn ${data.code}. Lịch sân đã được xác nhận!` });
          setDon(null);
        } else if (data.status === "cancelled") {
          setThongBao({ type: "error", text: `Đơn ${data.code} đã bị hủy (${data.cancel_reason || "hết thời gian giữ chỗ"}).` });
          setDon(null);
        }
      } catch {
        // lỗi mạng tạm thời: thử lại lần sau
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [code]);

  async function huyDon() {
    try {
      await api.post(`/bookings/${code}/cancel`);
      setThongBao({ type: "error", text: `Đã hủy đơn ${code}.` });
      setDon(null);
    } catch (err) {
      setThongBao({ type: "error", text: getErrors(err).message });
    }
  }

  const conLaiGiay = don?.hold_expires_at
    ? Math.max(0, Math.floor((new Date(don.hold_expires_at).getTime() - now) / 1000))
    : 0;
  const phut = String(Math.floor(conLaiGiay / 60)).padStart(2, "0");
  const giay = String(conLaiGiay % 60).padStart(2, "0");
  const pay = don?.payment;

  if (loading) {
    return <div className="qls-table-box"><p className="qls-loading">Đang tải đơn chờ thanh toán...</p></div>;
  }

  return (
    <div className="qls-wrap">
      {thongBao && (
        <div className={`qls-alert ${thongBao.type === "success" ? "qls-alert--success" : "qls-alert--error"}`}>
          {thongBao.text}
        </div>
      )}

      {!don ? (
        <div className="qls-form">
          <p className="kh-muted">Hiện không có đơn đặt sân nào đang chờ thanh toán.</p>
          <div className="qls-form__actions">
            <button type="button" className="qls-btn-primary" onClick={() => onChuyenTab?.("Lịch sân trống")}>
              Chọn lịch sân trống
            </button>
            <button type="button" className="qls-btn-secondary" onClick={() => onChuyenTab?.("Đơn của tôi")}>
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
                <img className="kh-qr-img" src={pay.qr_url} alt={`QR thanh toán ${don.code}`} />
              ) : (
                <div className="kh-qr-placeholder">
                  <span>Chưa cấu hình SePay</span>
                  <strong>{don.code}</strong>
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
            <p className="kh-muted kh-qr-waiting">⏳ Đang chờ thanh toán — trang sẽ tự cập nhật khi nhận được tiền.</p>
          </div>

          <div className="qls-form">
            <h2 className="qls-form__title">Thông tin chuyển khoản</h2>
            <ul className="tqa-notice-list">
              <li><span>Ngân hàng: </span><b>{pay?.bank}</b></li>
              <li><span>Số tài khoản: </span><b>{pay?.account}</b></li>
              {pay?.account_name && <li><span>Chủ tài khoản: </span><b>{pay.account_name}</b></li>}
              <li><span>Số tiền: </span><b>{dinhDangTien(don.total_amount)}</b></li>
              <li><span>Nội dung CK: </span><b>{don.code}</b></li>
              <li><span>Ngày chơi: </span><b>{don.date}</b></li>
              <li>
                <span>Khung giờ: </span>
                <b>{don.slots.map((s) => `${s.court_name} (${s.slot})`).join(", ")}</b>
              </li>
            </ul>
            <p className="kh-muted">Chuyển đúng số tiền và nội dung để hệ thống tự xác nhận.</p>

            <div className="qls-form__actions">
              <button type="button" className="qls-btn-secondary" onClick={() => onChuyenTab?.("Đơn của tôi")}>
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

  useEffect(taiLai, []);

  const danhSachLoc = useMemo(() => {
    if (locTrangThai === "all") return donList;
    return donList.filter((d) => d.status === locTrangThai);
  }, [donList, locTrangThai]);

  async function huyDon(code) {
    try {
      await api.post(`/bookings/${code}/cancel`);
      taiLai();
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  function nhanTrangThai(status) {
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
              <tr><td colSpan={6} className="qls-empty">Đang tải...</td></tr>
            ) : danhSachLoc.length === 0 ? (
              <tr><td colSpan={6} className="qls-empty">Chưa có đơn đặt sân nào.</td></tr>
            ) : (
              danhSachLoc.map((don) => {
                const st = nhanTrangThai(don.status);
                return (
                  <tr key={don.code}>
                    <td className="qls-cell-name">{don.code}</td>
                    <td>{don.date}</td>
                    <td className="qls-cell-desc">
                      {don.slots.map((s) => `${s.court_name} (${s.slot})`).join(", ")}
                    </td>
                    <td>{dinhDangTien(don.total_amount)}</td>
                    <td>
                      <span className={`qls-badge ${st.cls}`}>{st.text}</span>
                    </td>
                    <td>
                      {don.status === "pending" && (
                        <div className="qls-actions">
                          <button type="button" className="qls-btn-sm qls-btn-toggle" onClick={() => onChuyenTab?.("Thanh toán QR")}>
                            Thanh toán
                          </button>
                          <button type="button" className="qls-btn-sm qls-btn-delete" onClick={() => huyDon(don.code)}>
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

function DatCoDinh() {
  const [sanTen, setSanTen] = useState("Sân 1");
  const [gioBatDau, setGioBatDau] = useState("18:00");
  const [gioKetThuc, setGioKetThuc] = useState("20:00");
  const [soTuan, setSoTuan] = useState(4);
  const [thuChon, setThuChon] = useState(["Thứ 3", "Thứ 5"]);
  const [dsCoDinh, setDsCoDinh] = useState([]);
  const [thongBao, setThongBao] = useState("");

  const cacThu = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];

  function batThu(thu) {
    setThuChon((prev) =>
      prev.includes(thu) ? prev.filter((x) => x !== thu) : [...prev, thu]
    );
  }

  function guiDangKy(e) {
    e.preventDefault();
    if (thuChon.length === 0) return;
    const banGhi = {
      id: Date.now(),
      san: sanTen,
      thu: thuChon.join(", "),
      gio: `${gioBatDau} - ${gioKetThuc}`,
      soTuan,
      trangThai: "Chờ duyệt lịch cố định",
    };
    setDsCoDinh((prev) => [banGhi, ...prev]);
    setThongBao("Đã gửi yêu cầu đặt lịch cố định thành công!");
  }

  return (
    <div className="qls-wrap">
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      <form className="qls-form" onSubmit={guiDangKy}>
        <div className="qls-form__head">
          <h2 className="qls-form__title">Đăng ký lịch đánh cố định</h2>
        </div>

        <div className="kh-form-row">
          <label>
            <span>Sân mong muốn</span>
            <input value={sanTen} onChange={(e) => setSanTen(e.target.value)} required />
          </label>
          <label>
            <span>Giờ bắt đầu</span>
            <input type="time" value={gioBatDau} onChange={(e) => setGioBatDau(e.target.value)} />
          </label>
          <label>
            <span>Giờ kết thúc</span>
            <input type="time" value={gioKetThuc} onChange={(e) => setGioKetThuc(e.target.value)} />
          </label>
          <label>
            <span>Số tuần áp dụng</span>
            <input
              type="number"
              min={1}
              max={24}
              value={soTuan}
              onChange={(e) => setSoTuan(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="kh-days-group">
          {cacThu.map((thu) => {
            const active = thuChon.includes(thu);
            return (
              <button
                key={thu}
                type="button"
                className={active ? "qls-btn-primary" : "qls-btn-secondary"}
                onClick={() => batThu(thu)}
              >
                {thu}
              </button>
            );
          })}
        </div>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary">Gửi đăng ký cố định</button>
        </div>
      </form>

      {dsCoDinh.length > 0 && (
        <div className="qls-table-box">
          <table className="qls-table">
            <thead>
              <tr>
                <th>Sân</th>
                <th>Các thứ</th>
                <th>Khung giờ</th>
                <th>Số tuần</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {dsCoDinh.map((item) => (
                <tr key={item.id}>
                  <td className="qls-cell-name">{item.san}</td>
                  <td>{item.thu}</td>
                  <td>{item.gio}</td>
                  <td>{item.soTuan} tuần</td>
                  <td><span className="qls-badge kh-badge--pending">{item.trangThai}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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
                <option key={n} value={n}>{n} sao</option>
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
          <button type="submit" className="qls-btn-primary">Gửi đánh giá</button>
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
  const { user } = useAuth();
  const [hoTen, setHoTen] = useState(user?.name || "");
  const [email] = useState(user?.email || "");
  const [sdt, setSdt] = useState(user?.phone || "");
  const [thongBao, setThongBao] = useState("");
  const [loi, setLoi] = useState("");

  useEffect(() => {
    setHoTen(user?.name || "");
    setSdt(user?.phone || "");
  }, [user]);

  async function luuHoSo(e) {
    e.preventDefault();
    setThongBao("");
    setLoi("");
    try {
      await api.put("/me", { name: hoTen, phone: sdt });
      setThongBao("Đã cập nhật thông tin hồ sơ.");
    } catch (err) {
      setLoi(getErrors(err).message);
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
            <input value={hoTen} onChange={(e) => setHoTen(e.target.value)} required />
          </label>
          <label>
            <span>Email</span>
            <input value={email} disabled />
          </label>
          <label>
            <span>Số điện thoại</span>
            <input value={sdt} onChange={(e) => setSdt(e.target.value)} placeholder="09xxxxxxxx" />
          </label>
        </div>

        <div className="qls-form__actions">
          <button type="submit" className="qls-btn-primary">Lưu thay đổi</button>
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
                  <span className={`qls-badge ${tb.daDoc ? "qls-badge--active" : "kh-badge--pending"}`}>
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
      return <DatCoDinh />;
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