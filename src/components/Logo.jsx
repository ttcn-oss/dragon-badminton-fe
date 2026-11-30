import { useState } from "react";

// Ảnh nằm ở public/images/logo.png. Chưa có ảnh thì hiện chữ thay thế.
export default function Logo({ className = "", style = {} }) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`auth-logo ${className}`.trim()}
      style={{
        display: "inline-flex",
        alignItems: "center",
        height: 44,
        maxWidth: "100%",
      }}
    >
      {failed ? (
        <span
          className="auth-logo-text"
          style={{ fontWeight: 700, fontSize: 16, whiteSpace: "nowrap" }}
        >
          Dragon Badminton
        </span>
      ) : (
        <img
          src="/images/logo.png"
          alt="Dragon Badminton"
          onError={() => setFailed(true)}
          style={{
            height: 44,
            width: "auto",
            maxWidth: "100%",
            objectFit: "contain",
            display: "block",
            ...style,
          }}
        />
      )}
    </div>
  );
}