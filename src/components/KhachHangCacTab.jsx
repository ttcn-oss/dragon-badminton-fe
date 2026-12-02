import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import api, { getErrors } from "../api/client";
import { docDonKhachHang, luuDonKhachHang } from "./KhachHangDatSan";
import "../dashboard.css";

function ThanhToanQR({ onChuyenTab }) {
  const [donList, setDonList] = useState(() =>
    docDonKhachHang().filter((d) => d.status === "pending_payment")
  );
  const [now, setNow] = useState(() => Date.now());
  const [thongBao, setThongBao] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const donDangCho = donList[0] || null;
  const conLaiGiay = donDangCho?.expires_at
    ? Math.max(0, Math.floor((donDangCho.expires_at - now) / 1000))
    : 0;

  const phut = String(Math.floor(conLaiGiay / 60)).padStart(2, "0");
  const giay = String(conLaiGiay % 60).padStart(2, "0");

  function xacNhanDaChuyenKhoan(maDon) {
    const tatCa = docDonKhachHang().map((d) =>
      d.code === maDon ? { ...d, status: "confirmed" } : d
    );
    luuDonKhachHang(tatCa);
    setDonList(tatCa.filter((d) => d.status === "pending_payment"));
    setThongBao(`Đã ghi nhận thanh toán cho đơn ${maDon}. Lịch sân đã được xác nhận!`);
  }

  return (
    <div className="qls-wrap">
      {thongBao && <div className="qls-alert qls-alert--success">{thongBao}</div>}

      {!donDangCho ? (
        <div className="qls-form">
          <p className="kh-muted">Hiện không có đơn đặt sân nào đang chờ thanh toán QR.</p>
          <button
            type="button"
            className="qls-btn-primary"
            onClick={() => onChuyenTab?.("Lịch sân trống")}
          >
            Chọn lịch sân trống
          </button>
        </div>
      ) : (
        <div className="kh-qr-grid">
          <div className="qls-form kh-qr-card">
            <h2 className="qls-form__title">Quét mã QR chuyển khoản</h2>
            <div className="kh-qr-box">
              <div className="kh-qr-placeholder">
                <span>DRAGON BADMINTON</span>
                <strong>{donDangCho.code}</strong>
                <small>{Number(donDangCho.total_price || 0).toLocaleString("vi-VN")} đ</small>
              </div>
            </div>
            <p className="kh-countdown">
              Thời gian giữ chỗ còn lại: <b>{phut}:{giay}</b>
            </p>
          </div>

          <div className="qls-form">
            <h2 className="qls-form__title">Thông tin đơn giữ chỗ</h2>
            <ul className="tqa-notice-list">
              <li><span>Mã đơn:</span><b>{donDangCho.code}</b></li>
              <li><span>Ngày chơi:</span><b>{donDangCho.date}</b></li>
              <li><span>Nội dung CK:</span><b>{donDangCho.code}</b></li>
              <li>
                <span>Số tiền:</span>
                <b>{Number(donDangCho.total_price || 0).toLocaleString("vi-VN")} đ</b>
              </li>
            </ul>

            <div className="qls-form__actions">
              <button
                type="button"
                className="qls-btn-primary"
                disabled={conLaiGiay === 0}
                onClick={() => xacNhanDaChuyenKhoan(donDangCho.code)}
              >
                Tôi đã chuyển khoản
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
        </div>
      )}
    </div>
  );
}

function DonCuaToi({ onChuyenTab }) {
  const [donList, setDonList] = useState(() => docDonKhachHang());
  const [locTrangThai, setLocTrangThai] = useState("all");

  const danhSachLoc = useMemo(() => {
    if (locTrangThai === "all") return donList;
    return donList.filter((d) => d.status === locTrangThai);
  }, [donList, locTrangThai]);

  function huyDon(code) {
    const capNhat = docDonKhachHang().map((d) =>
      d.code === code ? { ...d, status: "cancelled" } : d
    );
    luuDonKhachHang(capNhat);
    setDonList(capNhat);
  }

  function nhanTrangThai(status) {
    if (status === "confirmed") return { text: "Đã xác nhận", cls: "qls-badge--active" };
    if (status === "cancelled") return { text: "Đã hủy", cls: "qls-badge--maintenance" };
    return { text: "Chờ thanh toán", cls: "kh-badge--pending" };
  }

  return (
    <div className="qls-wrap">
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
            {danhSachLoc.length === 0 ? (
              <tr>
                <td colSpan={6} className="qls-empty">Chưa có đơn đặt sân nào.</td>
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
                    <td>{Number(don.total_price || 0).toLocaleString("vi-VN")} đ</td>
                    <td>
                      <span className={`qls-badge ${st.cls}`}>{st.text}</span>
                    </td>
                    <td>
                      <div className="qls-actions">
                        {don.status === "pending_payment" && (
                          <button
                            type="button"
                            className="qls-btn-sm qls-btn-toggle"
                            onClick={() => onChuyenTab?.("Thanh toán QR")}
                          >
                            Thanh toán
                          </button>
                        )}
                        {don.status !== "cancelled" && (
                          <button
                            type="button"
                            className="qls-btn-sm qls-btn-delete"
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