import { useEffect, useState } from "react";
import api, { getErrors } from "../api/client";

// Tạo danh sách khung giờ 30 phút từ 06:00 đến 22:00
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

export default function CustomerBookingPanel() {
  const [courts, setCourts] = useState([]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selected, setSelected] = useState([]); // [{ courtId, courtName, slot }]
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api
      .get("/courts")
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data.data || [];
        setCourts(list);
      })
      .catch((err) => {
        setError(getErrors(err).message);
      })
      .finally(() => setLoading(false));
  }, []);

  function toggleSlot(court, slot) {
    if (court.status !== "active") return;
    const key = `${court.id}_${slot}`;
    setSelected((prev) =>
      prev.some((item) => item.key === key)
        ? prev.filter((item) => item.key !== key)
        : [...prev, { key, courtId: court.id, courtName: court.name, slot }]
    );
  }

  if (loading) return <p>Đang tải danh sách sân từ máy chủ...</p>;
  if (error) return <p style={{ color: "red" }}>Lỗi tải sân: {error}</p>;

  return (
    <div>
      <div style={{ marginBottom: 16, display: "flex", gap: 16, alignItems: "center" }}>
        <label>
          <b>Ngày đặt sân: </b>
          <input
            type="date"
            value={date}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(e) => {
              setDate(e.target.value);
              setSelected([]);
            }}
          />
        </label>
        <span>Tổng số sân: <b>{courts.length}</b></span>
      </div>

      <div style={{ overflowX: "auto", border: "1px solid #ddd", borderRadius: 8 }}>
        <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#f4f6f8" }}>
              <th style={{ padding: 8, border: "1px solid #ddd", minWidth: 120, position: "sticky", left: 0, background: "#f4f6f8" }}>
                Sân / Khung giờ
              </th>
              {TIME_SLOTS.map((slot) => (
                <th key={slot} style={{ padding: 6, border: "1px solid #ddd", whiteSpace: "nowrap" }}>
                  {slot}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {courts.map((court) => {
              const isMaintenance = court.status !== "active";
              return (
                <tr key={court.id}>
                  <td style={{ padding: 8, border: "1px solid #ddd", fontWeight: 600, position: "sticky", left: 0, background: "#fff" }}>
                    {court.name}
                    {isMaintenance && (
                      <span style={{ display: "block", fontSize: 11, color: "#d97706" }}>
                        (Bảo trì)
                      </span>
                    )}
                  </td>
                  {TIME_SLOTS.map((slot) => {
                    const key = `${court.id}_${slot}`;
                    const isPicked = selected.some((item) => item.key === key);
                    return (
                      <td
                        key={slot}
                        onClick={() => toggleSlot(court, slot)}
                        style={{
                          padding: 6,
                          border: "1px solid #ddd",
                          textAlign: "center",
                          cursor: isMaintenance ? "not-allowed" : "pointer",
                          background: isMaintenance
                            ? "#f3f4f6"
                            : isPicked
                            ? "#b00b0b"
                            : "#ecfdf5",
                          color: isPicked ? "#fff" : "#111",
                        }}
                      >
                        {isMaintenance ? "—" : isPicked ? "" : ""}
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
        <div style={{ marginTop: 16, padding: 12, background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 8 }}>
          <p style={{ margin: "0 0 8px" }}>
            <b>Đã chọn {selected.length} khung giờ ({selected.length * 30} phút)</b> ngày <b>{date}</b>:
          </p>
          <ul style={{ margin: "0 0 12px", paddingLeft: 20 }}>
            {selected.map((s) => (
              <li key={s.key}>
                {s.courtName} — {s.slot}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => alert("Bước tiếp theo sẽ nối POST /api/bookings để tạo đơn giữ chỗ 5 phút!")}
            style={{ padding: "8px 16px", background: "#16a34a", color: "#fff", border: "none", borderRadius: 6, cursor: "pointer" }}
          >
            Tiếp tục đặt sân
          </button>
        </div>
      )}
    </div>
  );
}