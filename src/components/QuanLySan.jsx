import { useEffect, useMemo, useState } from "react";
import api, { getErrors } from "../api/client";
import KhachHangDatSan, { docDonKhachHang } from "./KhachHangDatSan";
import {
  BaoTriTheoKhungGio,
  DatCoDinhNoiBo,
  docBaoTriKhungGio,
  docPhieuPhuTro,
  luuBaoTriKhungGio,
} from "./NhanVienCacTab";
import "../dashboard.css";

const FORM_RONG = {
  name: "",
  description: "",
  image_url: "",
  status: "active",
};

const KHUNG_GIO_MAU = [
  "06:00 - 08:00",
  "08:00 - 10:00",
  "10:00 - 12:00",
  "14:00 - 16:00",
  "16:00 - 18:00",
  "18:00 - 20:00",
  "20:00 - 22:00",
];

const STORAGE_CONFIG = "dragon_admin_system_config_v1";
const STORAGE_BANG_GIA = "dragon_chu_san_pricing_v1";
const STORAGE_THONG_BAO = "dragon_chu_san_notices_v1";
const STORAGE_PHU_TRO_CATALOG = "dragon_phu_tro_catalog_v1";

const CAU_HINH_MAC_DINH = {
  brandName: "DRAGON BADMINTON",
  bankName: "BIDV",
  bankBin: "970418",
  accountNumber: "7601237546",
  accountHolder: "DRAGON BADMINTON",
  openHour: "06:00",
  closeHour: "23:30",
  slotMinutes: 30,
  autoConfirmQr: true,
};

const BANG_GIA_MAC_DINH = [
  { id: 1, label: "Khung sáng / trưa", timeRange: "06:00 - 16:00", unitPrice: 40000, note: "Mỗi khung 30 phút" },
  { id: 2, label: "Khung cao điểm chiều - tối", timeRange: "16:00 - 22:00", unitPrice: 55000, note: "Mỗi khung 30 phút" },
  { id: 3, label: "Khung đêm", timeRange: "22:00 - 23:30", unitPrice: 45000, note: "Mỗi khung 30 phút" },
];

const DANH_MUC_PHU_TRO_MAC_DINH = {
  nuoc: [
    { id: "revive", name: "Revive điện giải", price: 15000, unit: "chai" },
    { id: "nuoc-suoi", name: "Nước suối đóng chai", price: 10000, unit: "chai" },
    { id: "tra-dao", name: "Trà đào / Nước ngọt lon", price: 18000, unit: "lon" },
  ],
  vot: [
    { id: "vot-thuong", name: "Thuê vợt cầu lông (lượt)", price: 30000, unit: "lượt" },
    { id: "vot-cao-cap", name: "Thuê vợt cao cấp (lượt)", price: 50000, unit: "lượt" },
    { id: "ong-cau", name: "Bán ống cầu lông", price: 180000, unit: "ống" },
  ],
};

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
    window.dispatchEvent(new Event("dragon_config_updated"));
  } catch {
    // Bỏ qua lỗi lưu trữ trình duyệt
  }
}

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
    if (key === STORAGE_BANG_GIA) {
      window.dispatchEvent(new Event("dragon_pricing_updated"));
    }
  } catch {
    // Bỏ qua lỗi lưu trữ trình duyệt
  }
}

function docCatalogPhuTro() {
  try {
    const raw = localStorage.getItem(STORAGE_PHU_TRO_CATALOG);
    if (!raw) return DANH_MUC_PHU_TRO_MAC_DINH;
    const parsed = JSON.parse(raw);
    return {
      nuoc:
        Array.isArray(parsed?.nuoc) && parsed.nuoc.length > 0
          ? parsed.nuoc
          : DANH_MUC_PHU_TRO_MAC_DINH.nuoc,
      vot:
        Array.isArray(parsed?.vot) && parsed.vot.length > 0
          ? parsed.vot
          : DANH_MUC_PHU_TRO_MAC_DINH.vot,
    };
  } catch {
    return DANH_MUC_PHU_TRO_MAC_DINH;
  }
}

function ghiCatalogPhuTro(catalog) {
  try {
    localStorage.setItem(STORAGE_PHU_TRO_CATALOG, JSON.stringify(catalog));
    window.dispatchEvent(new Event("dragon_phu_tro_catalog_updated"));
  } catch {
    // Bỏ qua lỗi lưu trữ trình duyệt
  }
}

function layTienDon(don) {
  return Number(don?.total_price ?? don?.total_amount ?? 0) || 0;
}

function laDonChoThanhToan(status) {
  return status === "pending_payment" || status === "pending";
}

function laDonDaXacNhan(status) {
  return status === "confirmed" || status === "checked_in";
}

function formatTien(so) {
  return `${Number(so || 0).toLocaleString("vi-VN")} đ`;
}

export default function QuanLySan({ tabName = "Quản lý sân", onChuyenTab }) {
  // === STATE QUẢN LÝ SÂN ===
  const [danhSachSan, setDanhSachSan] = useState([]);
  const [dangTai, setDangTai] = useState(true);
  const [dangLuu, setDangLuu] = useState(false);
  const [idDangChuyenTrangThai, setIdDangChuyenTrangThai] = useState(null);
  const [loi, setLoi] = useState("");
  const [thongBao, setThongBao] = useState("");

  const [idDangSua, setIdDangSua] = useState(null);
  const [form, setForm] = useState(FORM_RONG);

  // === STATE BẢO TRÌ THEO KHUNG GIỜ (ĐỒNG BỘ STAFF) ===
  const [dsBaoTriKhungGio, setDsBaoTriKhungGio] = useState(() =>
    docBaoTriKhungGio()
  );
  const [sanDangMoKhungBaoTriId, setSanDangMoKhungBaoTriId] = useState(null);
  const [moKhungGioBaoTri, setMoKhungGioBaoTri] = useState(false);
  const [sanBaoTriId, setSanBaoTriId] = useState("");
  const [ngayBaoTriForm, setNgayBaoTriForm] = useState(layHomNayIso);
  const [gioBatDauForm, setGioBatDauForm] = useState("14:00");
  const [gioKetThucForm, setGioKetThucForm] = useState("16:00");
  const [danhSachKhungChon, setDanhSachKhungChon] = useState([]);
  const [lyDoBaoTriForm, setLyDoBaoTriForm] = useState("");
  const [locSanBaoTri, setLocSanBaoTri] = useState("all");
  const [locNgayBaoTri, setLocNgayBaoTri] = useState("");

  // === STATE CÁC TAB KHÁC CỦA CHỦ SÂN ===
  const [donList, setDonList] = useState(() => docDonKhachHang());
  const [locTrangThaiDon, setLocTrangThaiDon] = useState("all");
  const [thongBaoDon, setThongBaoDon] = useState("");

  const [config, setConfig] = useState(() => docConfig());
  const [thongBaoConfig, setThongBaoConfig] = useState("");

  const [bangGia, setBangGia] = useState(() =>
    docStorage(STORAGE_BANG_GIA, BANG_GIA_MAC_DINH)
  );
  const [tenKhung, setTenKhung] = useState("");
  const [khoangGio, setKhoangGio] = useState("18:00 - 20:00");
  const [donGia, setDonGia] = useState(50000);
  const [thongBaoGia, setThongBaoGia] = useState("");

  // === STATE GIÁ NƯỚC & THUÊ VỢT / CẦU ===
  const [catalogPhuTro, setCatalogPhuTro] = useState(() => docCatalogPhuTro());
  const [loaiPhuTroMoi, setLoaiPhuTroMoi] = useState("nuoc");
  const [tenPhuTroMoi, setTenPhuTroMoi] = useState("");
  const [donViPhuTroMoi, setDonViPhuTroMoi] = useState("chai");
  const [giaPhuTroMoi, setGiaPhuTroMoi] = useState(15000);

  const [dsThongBao, setDsThongBao] = useState(() =>
    docStorage(STORAGE_THONG_BAO, THONG_BAO_MAC_DINH)
  );

  // === STATE PHIẾU BÁN NƯỚC & THUÊ VỢT TỪ NHÂN VIÊN ===
  const [phieuPhuTro, setPhieuPhuTro] = useState(() => docPhieuPhuTro());

  async function taiDanhSachSan() {
    setDangTai(true);
    setLoi("");
    try {
      const res = await api.get("/courts");
      const duLieu = Array.isArray(res.data) ? res.data : res.data.data || [];
      setDanhSachSan(duLieu);
      if (duLieu.length > 0) {
        setSanBaoTriId((prev) => prev || String(duLieu[0].id));
      }
    } catch (err) {
      setLoi(getErrors(err).message);
    } finally {
      setDangTai(false);
    }
  }

  function taiDonTuApi() {
    api
      .get("/staff/bookings")
      .then((res) => {
        const apiDon = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setDonList(apiDon);
      })
      .catch(() => {
        setDonList(docDonKhachHang());
      });
  }

  useEffect(() => {
    taiDanhSachSan();
  }, []);

  useEffect(() => {
    const syncBaoTri = () => setDsBaoTriKhungGio(docBaoTriKhungGio());
    syncBaoTri();
    window.addEventListener("storage", syncBaoTri);
    window.addEventListener("dragon_maintenance_updated", syncBaoTri);
    return () => {
      window.removeEventListener("storage", syncBaoTri);
      window.removeEventListener("dragon_maintenance_updated", syncBaoTri);
    };
  }, [tabName]);

  useEffect(() => {
    taiDonTuApi();
    const onChanged = () => taiDonTuApi();
    window.addEventListener("dragon_bookings_updated", onChanged);
    return () => window.removeEventListener("dragon_bookings_updated", onChanged);
  }, [tabName]);

  useEffect(() => {
    const syncBangGia = () =>
      setBangGia(docStorage(STORAGE_BANG_GIA, BANG_GIA_MAC_DINH));
    const syncCatalog = () => setCatalogPhuTro(docCatalogPhuTro());
    const syncConfig = () => setConfig(docConfig());
    window.addEventListener("storage", syncBangGia);
    window.addEventListener("dragon_pricing_updated", syncBangGia);
    window.addEventListener("storage", syncCatalog);
    window.addEventListener("dragon_phu_tro_catalog_updated", syncCatalog);
    window.addEventListener("storage", syncConfig);
    window.addEventListener("dragon_config_updated", syncConfig);
    return () => {
      window.removeEventListener("storage", syncBangGia);
      window.removeEventListener("dragon_pricing_updated", syncBangGia);
      window.removeEventListener("storage", syncCatalog);
      window.removeEventListener("dragon_phu_tro_catalog_updated", syncCatalog);
      window.removeEventListener("storage", syncConfig);
      window.removeEventListener("dragon_config_updated", syncConfig);
    };
  }, []);

  useEffect(() => {
    const capNhatPhieu = () => setPhieuPhuTro(docPhieuPhuTro());
    capNhatPhieu();
    window.addEventListener("storage", capNhatPhieu);
    window.addEventListener("dragon_phu_tro_updated", capNhatPhieu);
    return () => {
      window.removeEventListener("storage", capNhatPhieu);
      window.removeEventListener("dragon_phu_tro_updated", capNhatPhieu);
    };
  }, [tabName]);

  // === HÀM XỬ LÝ CẤU HÌNH HỆ THỐNG ===
  function luuCauHinh(e) {
    e.preventDefault();
    ghiConfig(config);
    setThongBaoConfig("Đã lưu cấu hình hệ thống và tài khoản VietQR.");
  }

  function datLaiCauHinhMacDinh() {
    setConfig(CAU_HINH_MAC_DINH);
    ghiConfig(CAU_HINH_MAC_DINH);
    setThongBaoConfig("Đã khôi phục cấu hình mặc định.");
  }

  // === HÀM XỬ LÝ QUẢN LÝ SÂN & BẢO TRÌ THEO KHUNG GIỜ ===
  function luuDanhSachBaoTriMoi(listMoi) {
    luuBaoTriKhungGio(listMoi);
    setDsBaoTriKhungGio(listMoi);
  }

  function themKhungBaoTriTuForm(e) {
    e.preventDefault();
    setLoi("");
    setThongBao("");

    const targetCourtId = sanBaoTriId || sanDangMoKhungBaoTriId || danhSachSan[0]?.id;
    const sMin = doiGioSangPhut(gioBatDauForm);
    const eMin = doiGioSangPhut(gioKetThucForm);

    if (!targetCourtId) {
      setLoi("Vui lòng chọn sân cần bảo trì.");
      return;
    }
    if (!ngayBaoTriForm) {
      setLoi("Vui lòng chọn ngày bảo trì.");
      return;
    }

    const danhSachCanThem =
      danhSachKhungChon.length > 0
        ? danhSachKhungChon
        : sMin !== null && eMin !== null && eMin > sMin
        ? [{ start: gioBatDauForm, end: gioKetThucForm }]
        : [];

    if (danhSachCanThem.length === 0) {
      setLoi("Giờ kết thúc phải lớn hơn giờ bắt đầu hoặc chọn ít nhất 1 khung giờ.");
      return;
    }

    const courtObj = danhSachSan.find((c) => String(c.id) === String(targetCourtId));
    const hienTai = docBaoTriKhungGio();
    const banGhiMoiList = [];

    for (const [idx, k] of danhSachCanThem.entries()) {
      const ks = doiGioSangPhut(k.start);
      const ke = doiGioSangPhut(k.end);
      if (ks === null || ke === null || ke <= ks) continue;

      const trung = hienTai.some((item) => {
        if (
          (String(item.court_id) !== String(targetCourtId) &&
            item.court_name !== courtObj?.name) ||
          item.date !== ngayBaoTriForm
        ) {
          return false;
        }
        const s2 = doiGioSangPhut(item.start_time);
        const e2 = doiGioSangPhut(item.end_time);
        if (s2 === null || e2 === null) return false;
        return Math.max(ks, s2) < Math.min(ke, e2);
      });

      if (!trung) {
        banGhiMoiList.push({
          id: `MT-${Date.now().toString().slice(-6)}-${idx + 1}`,
          court_id: Number(targetCourtId) || targetCourtId,
          court_name: courtObj?.name || `Sân #${targetCourtId}`,
          date: ngayBaoTriForm,
          start_time: k.start,
          end_time: k.end,
          reason: lyDoBaoTriForm.trim() || "Bảo trì định kỳ",
          created_by: "Chủ sân",
          created_at: new Date().toLocaleString("vi-VN"),
        });
      }
    }

    if (banGhiMoiList.length === 0) {
      setLoi("Khung giờ này đã có lịch bảo trì trùng lặp trên sân đã chọn.");
      return;
    }

    const capNhat = [...banGhiMoiList, ...hienTai];
    luuDanhSachBaoTriMoi(capNhat);
    setDanhSachKhungChon([]);
    setLyDoBaoTriForm("");
    setThongBao(
      `Đã khóa ${banGhiMoiList.length} khung giờ bảo trì ngày ${ngayBaoTriForm} cho ${
        courtObj?.name || `Sân #${targetCourtId}`
      }.`
    );
  }

  function toggleKhungGioTrenLuoi(san, slotStr, ngayApDungOverride = "") {
    const [sRaw, eRaw] = slotStr.split(" - ");
    const s = (sRaw || "").trim();
    const e = (eRaw || "").trim();
    if (!s || !e) return;

    const ngayApDung = ngayApDungOverride || ngayBaoTriForm || layHomNayIso();
    const hienTai = docBaoTriKhungGio();
    const trung = hienTai.find(
      (item) =>
        (String(item.court_id) === String(san.id) ||
          item.court_name === san.name) &&
        item.date === ngayApDung &&
        item.start_time === s &&
        item.end_time === e
    );

    if (trung) {
      const capNhat = hienTai.filter((x) => x.id !== trung.id);
      luuDanhSachBaoTriMoi(capNhat);
      setThongBao(`Đã gỡ khung bảo trì ${s} - ${e} (${ngayApDung}) của ${san.name}.`);
      return;
    }

    const banGhiMoi = {
      id: `MT-${Date.now().toString().slice(-6)}`,
      court_id: Number(san.id) || san.id,
      court_name: san.name,
      date: ngayApDung,
      start_time: s,
      end_time: e,
      reason: lyDoBaoTriForm.trim() || "Bảo trì định kỳ",
      created_by: "Chủ sân",
      created_at: new Date().toLocaleString("vi-VN"),
    };
    luuDanhSachBaoTriMoi([banGhiMoi, ...hienTai]);
    setThongBao(
      `Đã thêm khung bảo trì ${s} - ${e} (${ngayApDung}) cho ${san.name}.`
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
    const capNhat = dsBaoTriKhungGio.filter((x) => x.id !== item.id);
    luuDanhSachBaoTriMoi(capNhat);
    setThongBao(`Đã gỡ lịch bảo trì #${item.id}.`);
  }

  function chonNhanhKhungGio(slotStr) {
    const [startRaw, endRaw] = slotStr.split(" - ");
    const start = (startRaw || "").trim();
    const end = (endRaw || "").trim();
    if (!start || !end) return;

    setGioBatDauForm(start);
    setGioKetThucForm(end);

    setDanhSachKhungChon((prev) => {
      const tonTai = prev.some((x) => x.start === start && x.end === end);
      if (tonTai) {
        return prev.filter((x) => !(x.start === start && x.end === end));
      }
      return [...prev, { start, end }];
    });
  }

  function themKhungGioTuyChinh() {
    if (!gioBatDauForm || !gioKetThucForm || gioKetThucForm <= gioBatDauForm) {
      setLoi("Giờ kết thúc phải lớn hơn giờ bắt đầu.");
      return;
    }
    setLoi("");
    setDanhSachKhungChon((prev) => {
      const tonTai = prev.some(
        (x) => x.start === gioBatDauForm && x.end === gioKetThucForm
      );
      if (tonTai) return prev;
      return [...prev, { start: gioBatDauForm, end: gioKetThucForm }];
    });
  }

  function xoaKhungGioChon(index) {
    setDanhSachKhungChon((prev) => prev.filter((_, idx) => idx !== index));
  }

  function batDauSua(san) {
    setIdDangSua(san.id);
    setSanBaoTriId(String(san.id));
    setForm({
      name: san.name || "",
      description: san.description || "",
      image_url: san.image_url || "",
      status: san.status || "active",
    });
    setMoKhungGioBaoTri(san.status === "maintenance");
    setThongBao("");
    setLoi("");
  }

  function huySua() {
    setIdDangSua(null);
    setForm(FORM_RONG);
    setMoKhungGioBaoTri(false);
    setDanhSachKhungChon([]);
    setLyDoBaoTriForm("");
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
        setMoKhungGioBaoTri(false);
        setDanhSachKhungChon([]);
        setLyDoBaoTriForm("");
      }
      window.dispatchEvent(new Event("dragon_bookings_updated"));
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
        ? `Bạn có chắc muốn chuyển "${san.name}" sang chế độ BẢO TRÌ toàn ngày?\nKhách sẽ không đặt được sân này.`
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
      window.dispatchEvent(new Event("dragon_bookings_updated"));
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
      if (sanDangMoKhungBaoTriId === san.id) setSanDangMoKhungBaoTriId(null);
      window.dispatchEvent(new Event("dragon_bookings_updated"));
      setThongBao(`Đã xóa "${san.name}".`);
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

  const danhSachBaoTriLoc = useMemo(() => {
    return dsBaoTriKhungGio.filter((item) => {
      const khopSan =
        locSanBaoTri === "all" || String(item.court_id) === String(locSanBaoTri);
      const khopNgay = !locNgayBaoTri || item.date === locNgayBaoTri;
      return khopSan && khopNgay;
    });
  }, [dsBaoTriKhungGio, locSanBaoTri, locNgayBaoTri]);

  // === HÀM XỬ LÝ ĐƠN ĐẶT SÂN / BẢNG GIÁ / THÔNG BÁO ===
  const danhSachDonLoc = useMemo(() => {
    if (locTrangThaiDon === "all") return donList;
    if (locTrangThaiDon === "pending_payment") {
      return donList.filter((d) => laDonChoThanhToan(d.status));
    }
    if (locTrangThaiDon === "confirmed") {
      return donList.filter((d) => laDonDaXacNhan(d.status));
    }
    return donList.filter((d) => d.status === locTrangThaiDon);
  }, [donList, locTrangThaiDon]);

  async function capNhatTrangThaiDon(code, statusMoi) {
    setLoi("");
    setThongBaoDon("");
    try {
      if (statusMoi === "confirmed") {
        await api.post(`/bookings/${code}/confirm`);
      } else if (statusMoi === "cancelled") {
        await api.post(`/bookings/${code}/cancel`);
      }
      setThongBaoDon(
        statusMoi === "confirmed"
          ? `Đã xác nhận thanh toán cho đơn ${code}.`
          : `Đã hủy đơn ${code}.`
      );
      window.dispatchEvent(new Event("dragon_bookings_updated"));
      taiDonTuApi();
    } catch (err) {
      setLoi(getErrors(err).message);
    }
  }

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
    ghiStorage(STORAGE_BANG_GIA, capNhat);
    setTenKhung("");
    setThongBaoGia("Đã thêm khung giá sân mới.");
  }

  function capNhatGia(id, giaMoi) {
    const capNhat = bangGia.map((item) => {
      if (item.id !== id) return item;
      if (giaMoi === "") return { ...item, unitPrice: "" };
      const so = Number(giaMoi);
      return {
        ...item,
        unitPrice: Number.isNaN(so) ? item.unitPrice : Math.max(0, so),
      };
    });
    setBangGia(capNhat);
    const chuanHoaLuu = capNhat.map((item) => ({
      ...item,
      unitPrice: Math.max(0, Number(item.unitPrice) || 0),
    }));
    ghiStorage(STORAGE_BANG_GIA, chuanHoaLuu);
    setThongBaoGia("Đã cập nhật bảng giá sân.");
  }

  function xoaKhungGia(id) {
    const capNhat = bangGia.filter((item) => item.id !== id);
    setBangGia(capNhat);
    ghiStorage(STORAGE_BANG_GIA, capNhat);
    setThongBaoGia("Đã xóa khung giá sân.");
  }

  function doiLoaiPhuTroMoi(loai) {
    setLoaiPhuTroMoi(loai);
    if (loai === "nuoc") {
      setDonViPhuTroMoi("chai");
      setGiaPhuTroMoi(15000);
    } else {
      setDonViPhuTroMoi("lượt");
      setGiaPhuTroMoi(30000);
    }
  }

  function themPhuTro(e) {
    e.preventDefault();
    if (!tenPhuTroMoi.trim()) return;
    const itemMoi = {
      id: `${loaiPhuTroMoi}-${Date.now()}`,
      name: tenPhuTroMoi.trim(),
      unit: donViPhuTroMoi.trim() || (loaiPhuTroMoi === "nuoc" ? "chai" : "lượt"),
      price: Math.max(0, Number(giaPhuTroMoi) || 0),
    };
    const capNhat = {
      ...catalogPhuTro,
      [loaiPhuTroMoi]: [...catalogPhuTro[loaiPhuTroMoi], itemMoi],
    };
    setCatalogPhuTro(capNhat);
    ghiCatalogPhuTro(capNhat);
    setTenPhuTroMoi("");
    setThongBaoGia(
      `Đã thêm ${loaiPhuTroMoi === "nuoc" ? "nước uống" : "mặt hàng thuê vợt / cầu"}.`
    );
  }

  function capNhatGiaPhuTro(loai, id, giaMoi) {
    const capNhat = {
      ...catalogPhuTro,
      [loai]: catalogPhuTro[loai].map((item) => {
        if (item.id !== id) return item;
        if (giaMoi === "") return { ...item, price: "" };
        const so = Number(giaMoi);
        return {
          ...item,
          price: Number.isNaN(so) ? item.price : Math.max(0, so),
        };
      }),
    };
    setCatalogPhuTro(capNhat);
    const chuanHoaLuu = {
      nuoc: capNhat.nuoc.map((x) => ({
        ...x,
        price: Math.max(0, Number(x.price) || 0),
      })),
      vot: capNhat.vot.map((x) => ({
        ...x,
        price: Math.max(0, Number(x.price) || 0),
      })),
    };
    ghiCatalogPhuTro(chuanHoaLuu);
    setThongBaoGia(
      `Đã cập nhật giá ${loai === "nuoc" ? "nước uống" : "thuê vợt / cầu"}.`
    );
  }

  function xoaPhuTro(loai, id) {
    const capNhat = {
      ...catalogPhuTro,
      [loai]: catalogPhuTro[loai].filter((item) => item.id !== id),
    };
    setCatalogPhuTro(capNhat);
    ghiCatalogPhuTro(capNhat);
    setThongBaoGia("Đã xóa mặt hàng khỏi bảng giá.");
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
  const donDaXacNhan = donList.filter((d) => laDonDaXacNhan(d.status));
  const donChoThanhToan = donList.filter((d) => laDonChoThanhToan(d.status));
  const tongDoanhThu = donDaXacNhan.reduce(
    (sum, d) => sum + layTienDon(d),
    0
  );
  const doanhThuCho = donChoThanhToan.reduce(
    (sum, d) => sum + layTienDon(d),
    0
  );

  const doanhThuNuoc = phieuPhuTro
    .filter((p) => p.type === "nuoc")
    .reduce((sum, p) => sum + Number(p.total_amount || 0), 0);

  const doanhThuVot = phieuPhuTro
    .filter((p) => p.type === "vot")
    .reduce((sum, p) => sum + Number(p.total_amount || 0), 0);

  const tongDoanhThuGop = tongDoanhThu + doanhThuNuoc + doanhThuVot;

  const tenTabChuan = (tabName || "").normalize("NFC").toLowerCase().trim();
  if (tenTabChuan.includes("bảo trì")) {
    return <BaoTriTheoKhungGio roleLabel="Chủ sân" />;
  }
  if (tenTabChuan.includes("cố định")) {
    return <DatCoDinhNoiBo />;
  }

  if (tenTabChuan.includes("cấu hình")) {
    return (
      <div className="qls-wrap">
        {thongBaoConfig && (
          <div className="qls-alert qls-alert--success">{thongBaoConfig}</div>
        )}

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
            <button
              type="button"
              className="qls-btn-secondary"
              onClick={datLaiCauHinhMacDinh}
            >
              Khôi phục mặc định
            </button>
          </div>
        </form>
      </div>
    );
  }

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
            <span className="qls-stat-label">Doanh thu sân đã thu</span>
            <strong className="qls-stat-value qls-stat-value--active">
              {formatTien(tongDoanhThu)}
            </strong>
          </div>
          <div className="qls-stat-card">
            <span className="qls-stat-label">Nước & Thuê vợt</span>
            <strong className="qls-stat-value">
              {formatTien(doanhThuNuoc + doanhThuVot)}
            </strong>
          </div>
        </div>

        <div className="qls-form">
          <div className="qls-form__actions">
            <button
              type="button"
              className="qls-btn-secondary"
              onClick={() => onChuyenTab?.("Đơn đặt sân")}
            >
              Đơn đặt sân ({donList.length})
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
              Doanh thu ({formatTien(tongDoanhThuGop)})
            </button>
          </div>
        </div>

        <KhachHangDatSan nhanVien onChuyenTab={onChuyenTab} />
      </div>
    );
  }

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

        {loi && <div className="qls-alert qls-alert--error">{loi}</div>}
        {thongBaoDon && (
          <div className="qls-alert qls-alert--success">{thongBaoDon}</div>
        )}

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
                className={
                  locTrangThaiDon === key ? "qls-btn-primary" : "qls-btn-secondary"
                }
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
                    <td>{formatTien(layTienDon(don))}</td>
                    <td>
                      <span
                        className={`qls-badge ${
                          laDonDaXacNhan(don.status)
                            ? "qls-badge--active"
                            : "qls-badge--maintenance"
                        }`}
                      >
                        {laDonDaXacNhan(don.status)
                          ? "Đã xác nhận"
                          : don.status === "cancelled"
                          ? "Đã hủy"
                          : "Chờ thanh toán"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <div className="qls-actions">
                        {!laDonDaXacNhan(don.status) && don.status !== "cancelled" && (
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

  if (tabName === "Bảng giá") {
    return (
      <div className="qls-wrap">
        {thongBaoGia && (
          <div className="qls-alert qls-alert--success">{thongBaoGia}</div>
        )}

        <form className="qls-form" onSubmit={themKhungGia}>
          <div className="qls-form__head">
            <h2 className="qls-form__title">Thêm khung giờ bảng giá sân</h2>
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
                <th>Khung giá sân</th>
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
                      onBlur={(e) => {
                        if (e.target.value === "") capNhatGia(item.id, 0);
                      }}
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

        <form className="qls-form" onSubmit={themPhuTro}>
          <div className="qls-form__head">
            <h2 className="qls-form__title">Bảng giá bán nước & thuê vợt — Thêm mặt hàng</h2>
          </div>

          <div className="qls-form__grid">
            <div>
              <label className="qls-label">Loại dịch vụ</label>
              <select
                className="qls-input"
                value={loaiPhuTroMoi}
                onChange={(e) => doiLoaiPhuTroMoi(e.target.value)}
              >
                <option value="nuoc">Bán nước</option>
                <option value="vot">Thuê vợt / cầu</option>
              </select>
            </div>

            <div>
              <label className="qls-label">Tên mặt hàng / gói thuê *</label>
              <input
                type="text"
                className="qls-input"
                placeholder={
                  loaiPhuTroMoi === "nuoc"
                    ? "Ví dụ: Pocari Sweat chai"
                    : "Ví dụ: Thuê vợt Yonex (lượt)"
                }
                value={tenPhuTroMoi}
                onChange={(e) => setTenPhuTroMoi(e.target.value)}
              />
            </div>

            <div>
              <label className="qls-label">Đơn vị</label>
              <input
                type="text"
                className="qls-input"
                value={donViPhuTroMoi}
                onChange={(e) => setDonViPhuTroMoi(e.target.value)}
              />
            </div>

            <div>
              <label className="qls-label">Đơn giá (đ)</label>
              <input
                type="number"
                min={0}
                step={1000}
                className="qls-input"
                value={giaPhuTroMoi}
                onChange={(e) => setGiaPhuTroMoi(e.target.value)}
              />
            </div>
          </div>

          <div className="qls-form__actions">
            <button type="submit" className="qls-btn-primary">
              + Thêm mặt hàng
            </button>
          </div>
        </form>

        <div className="qls-table-box">
          <table className="qls-table">
            <thead>
              <tr>
                <th>Loại</th>
                <th>Mặt hàng / gói thuê</th>
                <th>Đơn vị</th>
                <th>Đơn giá</th>
                <th style={{ textAlign: "right" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {catalogPhuTro.nuoc.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span className="qls-badge qls-badge--active">Bán nước</span>
                  </td>
                  <td style={{ fontWeight: 600 }}>{item.name}</td>
                  <td>{item.unit}</td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      className="qls-input"
                      style={{ width: 130, display: "inline-block", marginRight: 8 }}
                      value={item.price}
                      onChange={(e) => capNhatGiaPhuTro("nuoc", item.id, e.target.value)}
                      onBlur={(e) => {
                        if (e.target.value === "") capNhatGiaPhuTro("nuoc", item.id, 0);
                      }}
                    />
                    <b>{formatTien(item.price)}</b>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      className="qls-btn-danger"
                      onClick={() => xoaPhuTro("nuoc", item.id)}
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}

              {catalogPhuTro.vot.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span className="qls-badge qls-badge--maintenance">Thuê vợt / cầu</span>
                  </td>
                  <td style={{ fontWeight: 600 }}>{item.name}</td>
                  <td>{item.unit}</td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      className="qls-input"
                      style={{ width: 130, display: "inline-block", marginRight: 8 }}
                      value={item.price}
                      onChange={(e) => capNhatGiaPhuTro("vot", item.id, e.target.value)}
                      onBlur={(e) => {
                        if (e.target.value === "") capNhatGiaPhuTro("vot", item.id, 0);
                      }}
                    />
                    <b>{formatTien(item.price)}</b>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      type="button"
                      className="qls-btn-danger"
                      onClick={() => xoaPhuTro("vot", item.id)}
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

  if (tabName === "Doanh thu") {
    return (
      <div className="qls-wrap">
        <div className="qls-stats">
          <div className="qls-stat-card qls-stat-card--active">
            <span className="qls-stat-label">Tổng doanh thu gộp</span>
            <strong className="qls-stat-value qls-stat-value--active">
              {formatTien(tongDoanhThuGop)}
            </strong>
          </div>
          <div className="qls-stat-card">
            <span className="qls-stat-label">Doanh thu đặt sân</span>
            <strong className="qls-stat-value">{formatTien(tongDoanhThu)}</strong>
          </div>
          <div className="qls-stat-card">
            <span className="qls-stat-label">Doanh thu bán nước</span>
            <strong className="qls-stat-value">{formatTien(doanhThuNuoc)}</strong>
          </div>
          <div className="qls-stat-card">
            <span className="qls-stat-label">Doanh thu thuê vợt / cầu</span>
            <strong className="qls-stat-value">{formatTien(doanhThuVot)}</strong>
          </div>
          <div className="qls-stat-card qls-stat-card--maintenance">
            <span className="qls-stat-label">Đang chờ thanh toán QR</span>
            <strong className="qls-stat-value qls-stat-value--maintenance">
              {formatTien(doanhThuCho)}
            </strong>
          </div>
        </div>

        <div className="qls-table-box">
          <table className="qls-table">
            <thead>
              <tr>
                <th>Mã đơn sân</th>
                <th>Ngày chơi</th>
                <th>Thời điểm đối soát</th>
                <th style={{ textAlign: "right" }}>Số tiền</th>
              </tr>
            </thead>
            <tbody>
              {donDaXacNhan.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", color: "#64748b" }}>
                    Chưa có giao dịch đặt sân đã xác nhận.
                  </td>
                </tr>
              ) : (
                donDaXacNhan.map((don) => (
                  <tr key={don.code}>
                    <td style={{ fontWeight: 600 }}>{don.code}</td>
                    <td>{don.date || "—"}</td>
                    <td>{don.paid_at || "Đã đối soát"}</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>
                      {formatTien(layTienDon(don))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="qls-table-box">
          <table className="qls-table">
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Loại</th>
                <th>Mặt hàng</th>
                <th>SL</th>
                <th>Thời gian</th>
                <th>Ghi chú</th>
                <th style={{ textAlign: "right" }}>Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {phieuPhuTro.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", color: "#64748b" }}>
                    Chưa có phiếu bán nước hoặc thuê vợt nào.
                  </td>
                </tr>
              ) : (
                phieuPhuTro.map((p) => (
                  <tr key={p.id}>
                    <td style={{ fontWeight: 600 }}>{p.id}</td>
                    <td>{p.type === "nuoc" ? "Bán nước" : "Thuê vợt"}</td>
                    <td>{p.item_name}</td>
                    <td>{p.quantity}</td>
                    <td>{p.created_at || "—"}</td>
                    <td>{p.note || "—"}</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>
                      {formatTien(p.total_amount)}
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
          <span className="qls-stat-label">Bảo trì toàn ngày / Khung</span>
          <strong className="qls-stat-value qls-stat-value--maintenance">
            {soSanBaoTri} sân · {dsBaoTriKhungGio.length} khung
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
              onChange={(e) => {
                const val = e.target.value;
                setForm({ ...form, status: val });
                if (val === "maintenance") {
                  setMoKhungGioBaoTri(true);
                }
              }}
              className="qls-input"
            >
              <option value="active">Hoạt động</option>
              <option value="maintenance">Bảo trì toàn ngày</option>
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
                  const khungCuaSan = dsBaoTriKhungGio.filter(
                    (m) =>
                      String(m.court_id) === String(san.id) ||
                      m.court_name === san.name
                  );
                  const dangMoLuoi = sanDangMoKhungBaoTriId === san.id;
                  const ngayXem = ngayBaoTriForm || layHomNayIso();

                  return (
                    <>
                      <tr key={san.id}>
                        <td>{san.id}</td>
                        <td style={{ fontWeight: 600, color: "#0f172a" }}>
                          {san.name}
                        </td>
                        <td style={{ color: "#475569" }}>
                          {san.description || "—"}
                        </td>
                        <td>
                          <span
                            className={`qls-badge ${
                              dangHoatDong
                                ? "qls-badge--active"
                                : "qls-badge--maintenance"
                            }`}
                          >
                            {dangHoatDong ? "Hoạt động" : "Bảo trì toàn ngày"}
                          </span>

                          {khungCuaSan.length > 0 && (
                            <div
                              style={{
                                marginTop: 6,
                                display: "flex",
                                flexWrap: "wrap",
                                gap: 4,
                              }}
                            >
                              {khungCuaSan.map((m) => (
                                <span
                                  key={m.id}
                                  className="qls-badge qls-badge--maintenance"
                                >
                                  {m.date}: {m.start_time} - {m.end_time}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                          <div className="qls-actions">
                            <button
                              type="button"
                              className="qls-btn-secondary"
                              onClick={() => {
                                setSanBaoTriId(String(san.id));
                                if (khungCuaSan.length > 0) {
                                  const ngayCoSan = khungCuaSan.some(
                                    (m) => m.date === ngayBaoTriForm
                                  );
                                  if (!ngayCoSan && khungCuaSan[0]?.date) {
                                    setNgayBaoTriForm(khungCuaSan[0].date);
                                  }
                                }
                                setSanDangMoKhungBaoTriId((prev) =>
                                  prev === san.id ? null : san.id
                                );
                              }}
                            >
                              {dangMoLuoi ? "Đóng lưới giờ" : "Bảo trì theo giờ"}
                            </button>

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

                      {dangMoLuoi && (
                        <tr key={`${san.id}-grid`}>
                          <td colSpan={5} style={{ background: "#f8fafc", padding: 14 }}>
                            <div
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 10,
                                marginBottom: 10,
                              }}
                            >
                              <div style={{ fontWeight: 600, color: "#0f172a" }}>
                                Lưới bảo trì theo khung giờ — {san.name} ({ngayXem})
                              </div>
                              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                <input
                                  type="date"
                                  className="qls-input"
                                  style={{ width: 165 }}
                                  value={ngayXem}
                                  onChange={(e) => setNgayBaoTriForm(e.target.value)}
                                />
                                <input
                                  type="text"
                                  className="qls-input"
                                  style={{ width: 220 }}
                                  placeholder="Lý do bảo trì (tùy chọn)..."
                                  value={lyDoBaoTriForm}
                                  onChange={(e) => setLyDoBaoTriForm(e.target.value)}
                                />
                              </div>
                            </div>

                            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                              {KHUNG_GIO_MAU.map((slot) => {
                                const [s, e] = slot
                                  .split(" - ")
                                  .map((x) => x.trim());
                                const daKhoa = dsBaoTriKhungGio.some(
                                  (m) =>
                                    (String(m.court_id) === String(san.id) ||
                                      m.court_name === san.name) &&
                                    m.date === ngayXem &&
                                    m.start_time === s &&
                                    m.end_time === e
                                );
                                return (
                                  <button
                                    key={slot}
                                    type="button"
                                    className={
                                      daKhoa
                                        ? "qls-btn-danger"
                                        : "qls-btn-secondary"
                                    }
                                    onClick={() => toggleKhungGioTrenLuoi(san, slot, ngayXem)}
                                  >
                                    {slot} {daKhoa ? "(Đang bảo trì · Gỡ)" : "(Mở)"}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>

      {(moKhungGioBaoTri || true) && (
        <>
          <form className="qls-form" onSubmit={themKhungBaoTriTuForm}>
            <div className="qls-form__head">
              <h2 className="qls-form__title">Đặt lịch bảo trì sân theo khung giờ</h2>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginBottom: 12,
              }}
            >
              {KHUNG_GIO_MAU.map((slot) => {
                const [s, e] = slot.split(" - ").map((x) => x.trim());
                const active = danhSachKhungChon.some(
                  (k) => k.start === s && k.end === e
                );
                return (
                  <button
                    key={slot}
                    type="button"
                    className={active ? "qls-btn-primary" : "qls-btn-secondary"}
                    onClick={() => chonNhanhKhungGio(slot)}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>

            <div className="qls-form__grid">
              <div>
                <label className="qls-label">Sân *</label>
                <select
                  className="qls-input"
                  value={sanBaoTriId}
                  onChange={(e) => setSanBaoTriId(e.target.value)}
                >
                  {danhSachSan.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}{" "}
                      {c.status !== "active" ? "(Đang bảo trì toàn ngày)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="qls-label">Ngày bảo trì *</label>
                <input
                  type="date"
                  className="qls-input"
                  value={ngayBaoTriForm}
                  onChange={(e) => setNgayBaoTriForm(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="qls-label">Từ giờ *</label>
                <input
                  type="time"
                  step={1800}
                  className="qls-input"
                  value={gioBatDauForm}
                  onChange={(e) => setGioBatDauForm(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="qls-label">Đến giờ *</label>
                <input
                  type="time"
                  step={1800}
                  className="qls-input"
                  value={gioKetThucForm}
                  onChange={(e) => setGioKetThucForm(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="qls-label">Lý do bảo trì</label>
                <input
                  type="text"
                  className="qls-input"
                  placeholder="Ví dụ: Thay lưới, sửa đèn, lau thảm..."
                  value={lyDoBaoTriForm}
                  onChange={(e) => setLyDoBaoTriForm(e.target.value)}
                />
              </div>
            </div>

            {danhSachKhungChon.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  marginTop: 10,
                }}
              >
                {danhSachKhungChon.map((k, idx) => (
                  <span
                    key={`${k.start}-${k.end}-${idx}`}
                    className="qls-badge qls-badge--maintenance"
                  >
                    {k.start} - {k.end}{" "}
                    <button
                      type="button"
                      onClick={() => xoaKhungGioChon(idx)}
                      style={{
                        marginLeft: 6,
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        fontWeight: 700,
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="qls-form__actions">
              <button type="submit" className="qls-btn-primary">
                + Thêm khung bảo trì
              </button>
              <button
                type="button"
                className="qls-btn-secondary"
                onClick={themKhungGioTuyChinh}
              >
                + Thêm vào danh sách chọn
              </button>
            </div>
          </form>

          <div className="qlnd-filter-bar">
            <select
              className="qls-input qlnd-role-filter"
              value={locSanBaoTri}
              onChange={(e) => setLocSanBaoTri(e.target.value)}
            >
              <option value="all">Tất cả sân</option>
              {danhSachSan.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              className="qls-input qlnd-role-filter"
              value={locNgayBaoTri}
              onChange={(e) => setLocNgayBaoTri(e.target.value)}
            />

            {locNgayBaoTri && (
              <button
                type="button"
                className="qls-btn-secondary"
                onClick={() => setLocNgayBaoTri("")}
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
                {danhSachBaoTriLoc.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="qls-empty">
                      Chưa có lịch bảo trì theo khung giờ nào.
                    </td>
                  </tr>
                ) : (
                  danhSachBaoTriLoc.map((item) => (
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
                      <td>{item.created_by || "Chủ sân"}</td>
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
        </>
      )}
    </div>
  );
}