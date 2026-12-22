import React from "react";

export default function BanuLogo({ size = 36, tone = "dark" }) {
  const stroke = tone === "light" ? "#f5f2eb" : "#f5f2eb";
  const accent = "#dfa455";
  const bg = tone === "light" ? "rgba(255,255,255,0.12)" : "#121c33";
  const border = tone === "light" ? "rgba(223,164,85,0.45)" : "rgba(223,164,85,0.5)";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "block" }}
    >
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10" fill={bg} stroke={border} strokeWidth="1.5" />
      <path d="M9 17.5L20 10.5L31 17.5" stroke={accent} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12.5 17.5V28.5M20 15.5V28.5M27.5 17.5V28.5" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M10 28.5H30" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="20" cy="13.8" r="1.4" fill={accent} />
    </svg>
  );
}
