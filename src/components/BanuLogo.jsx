import React from "react";

export default function BanuLogo({ size = 38, tone = "navy" }) {
  const isLight = tone === "light";
  const bg = isLight ? "rgba(255, 255, 255, 0.14)" : "#1f3347";
  const border = isLight ? "rgba(255, 255, 255, 0.35)" : "#2d5a3f";
  const stroke = "#fdfcfa";
  const accent = isLight ? "#c6dfd0" : "#86b898";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "block" }}
    >
      <rect x="1" y="1" width="38" height="38" rx="10" fill={bg} stroke={border} strokeWidth="1.5" />
      <path d="M9 17.5L20 10.5L31 17.5" stroke={accent} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.5 17.5V28.5M20 15.5V28.5M27.5 17.5V28.5" stroke={stroke} strokeWidth="1.7" strokeLinecap="round" />
      <path d="M10 28.5H30" stroke={accent} strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="20" cy="13.9" r="1.4" fill={accent} />
    </svg>
  );
}
