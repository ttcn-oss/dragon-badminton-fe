import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { AREAS } from "../config/menus";
import Logo from "../components/Logo";
import KhachHangDatSan from "../components/KhachHangDatSan";
import KhachHangCacTab from "../components/KhachHangCacTab";
import QuanLyNguoiDung from "../components/QuanLyNguoiDung";
import QuanLySan from "../components/QuanLySan";
import TongQuanAdmin from "../components/TongQuanAdmin";
import AdminCacTab from "../components/AdminCacTab";
import NhanVienDonDatSan from "../components/NhanVienDonDatSan";
import NhanVienCacTab from "../components/NhanVienCacTab";

export default function RoleHome({ area }) {
  const { user, logout } = useAuth();
  const { title, menu } = AREAS[area] || AREAS.customer;
  const [selectedMenu, setSelectedMenu] = useState(menu[0]);

  useEffect(() => {
    setSelectedMenu(menu[0]);
  }, [area, menu]);

  const tenTab = (selectedMenu || "").normalize("NFC").toLowerCase();
  const isFixedBookingTab = tenTab.includes("cố định");

  const isStaffBookingTab =
    area === "staff" &&
    !isFixedBookingTab &&
    (tenTab.includes("đơn") || tenTab.includes("tổng quan"));

  const isCustomerBookingTab =
    area === "customer" &&
    (selectedMenu === "Đặt sân" || selectedMenu === "Lịch sân trống");

  const isAdminOverviewTab =
    area === "admin" && tenTab.includes("tổng quan");

  const isAdminUsersTab =
    area === "admin" &&
    (tenTab.includes("người dùng") || tenTab.includes("tài khoản"));

  const isCourtManagementTab =
    area === "admin" && tenTab.includes("sân");

  const isAdminOtherTab =
    area === "admin" &&
    (tenTab.includes("cấu hình") ||
      tenTab.includes("giao dịch") ||
      tenTab.includes("thông báo"));

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f8fafc",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      {/* Thanh Header nằm ngang */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          padding: "8px 24px",
          background: "#141414",
          color: "#ffffff",
          borderBottom: "3px solid #b91c1c",
          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            overflowX: "auto",
            flex: 1,
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              flexShrink: 0,
              overflow: "hidden",
              borderRadius: 8,
            }}
          >
            <Logo />
          </div>

          <nav style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {menu.map((item) => {
              const active = selectedMenu === item;
              return (
                <button
                  type="button"
                  key={item}
                  onClick={() => setSelectedMenu(item)}
                  style={{
                    border: active ? "1px solid #ef4444" : "1px solid transparent",
                    background: active ? "#b91c1c" : "transparent",
                    color: active ? "#ffffff" : "#e5e7eb",
                    fontSize: 14,
                    fontWeight: active ? 600 : 500,
                    padding: "8px 14px",
                    borderRadius: 8,
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                  }}
                >
                  {item}
                </button>
              );
            })}
          </nav>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 600 }}>{user?.name}</span>
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              padding: "3px 10px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.12)",
              color: "#fca5a5",
            }}
          >
            {title}
          </span>
          <button
            type="button"
            onClick={logout}
            style={{
              border: "1px solid rgba(248, 113, 113, 0.55)",
              background: "rgba(185, 28, 28, 0.2)",
              color: "#fecaca",
              fontSize: 13,
              fontWeight: 600,
              padding: "7px 14px",
              borderRadius: 8,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            Đăng xuất
          </button>
        </div>
      </header>

      {/* Nội dung chính */}
      <main style={{ maxWidth: 1440, margin: "0 auto", padding: 24 }}>
        <h1
          style={{
            margin: "0 0 18px",
            fontSize: 28,
            fontWeight: 700,
            color: "#991b1b",
          }}
        >
          {selectedMenu}
        </h1>

        {isCustomerBookingTab ? (
          <KhachHangDatSan onChuyenTab={setSelectedMenu} />
        ) : area === "customer" ? (
          <KhachHangCacTab tabName={selectedMenu} onChuyenTab={setSelectedMenu} />
        ) : isStaffBookingTab ? (
          <NhanVienDonDatSan />
        ) : area === "staff" ? (
          <NhanVienCacTab tabName={selectedMenu} />
        ) : area === "owner" ? (
          <QuanLySan tabName={selectedMenu} onChuyenTab={setSelectedMenu} />
        ) : isAdminOverviewTab ? (
          <TongQuanAdmin onSelectMenu={setSelectedMenu} />
        ) : isAdminUsersTab ? (
          <QuanLyNguoiDung />
        ) : isCourtManagementTab ? (
          <QuanLySan />
        ) : isAdminOtherTab ? (
          <AdminCacTab tabName={selectedMenu} />
        ) : (
          <p>
            Vai trò: <b>{title}</b> ({user?.role}) — Màn hình đang xây dựng.
          </p>
        )}
      </main>
    </div>
  );
}