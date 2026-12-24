import { jsPDF } from "jspdf";

export const ATTENDANCE_STATUSES = ["Present", "Absent", "Late"];

export function getTodayLocalDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getCurrentMonth() {
  return getTodayLocalDate().slice(0, 7);
}

export function formatDisplayDate(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return "—";
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatMonthLabel(monthStr) {
  if (!monthStr || typeof monthStr !== "string") return "";
  const [y, m] = monthStr.split("-").map(Number);
  if (!y || !m) return monthStr;
  const dt = new Date(y, m - 1, 1);
  return dt.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split("-").map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, "0");
  return `${ny}-${nm}`;
}

export function formatPercentage(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return `${Number(value).toFixed(1)}%`;
}

// Excel-compatible CSV export with UTF-8 BOM (no extra dependency required)
export function exportRowsToCSV({ filename, headers, rows }) {
  const escapeCell = (val) => {
    const str = String(val ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => row.map(escapeCell).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Clean PDF export using already-installed jspdf
export function exportAttendancePDF({ title, subtitle, headers, rows, filename }) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;
  const usableWidth = pageWidth - marginX * 2;
  const colWidth = usableWidth / Math.max(1, headers.length);

  let y = 44;

  const drawHeader = () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(31, 51, 71);
    doc.text(title || "Attendance Report", marginX, y);
    y += 18;

    if (subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(82, 102, 90);
      doc.text(subtitle, marginX, y);
      y += 16;
    }

    // Table header bar
    doc.setFillColor(31, 51, 71);
    doc.rect(marginX, y, usableWidth, 24, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(255, 255, 255);
    headers.forEach((h, i) => {
      doc.text(String(h), marginX + i * colWidth + 6, y + 15);
    });
    y += 24;
  };

  drawHeader();

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);

  rows.forEach((row, rIdx) => {
    if (y > pageHeight - 48) {
      doc.addPage();
      y = 44;
      drawHeader();
    }

    if (rIdx % 2 === 1) {
      doc.setFillColor(245, 243, 238);
      doc.rect(marginX, y, usableWidth, 20, "F");
    }

    doc.setTextColor(38, 51, 45);
    row.forEach((cell, i) => {
      const text = String(cell ?? "—").slice(0, 26);
      doc.text(text, marginX + i * colWidth + 6, y + 13);
    });

    doc.setDrawColor(222, 228, 222);
    doc.line(marginX, y + 20, marginX + usableWidth, y + 20);
    y += 20;
  });

  doc.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}
