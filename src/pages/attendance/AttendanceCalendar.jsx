import React, { useMemo } from "react";
import { formatMonthLabel, shiftMonth } from "./attendanceUtils";

const DOW_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function AttendanceCalendar({
  month,
  today,
  records = [],
  onChangeMonth,
}) {
  const recordByDate = useMemo(() => {
    const map = new Map();
    records.forEach((r) => {
      if (r?.date) map.set(r.date, r);
    });
    return map;
  }, [records]);

  const cells = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    if (!y || !m) return [];
    const firstDow = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();

    const list = [];
    for (let i = 0; i < firstDow; i += 1) {
      list.push({ type: "empty", key: `empty-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateStr = `${month}-${String(d).padStart(2, "0")}`;
      const rec = recordByDate.get(dateStr) || null;
      const isFuture = today ? dateStr > today : false;
      const isToday = today ? dateStr === today : false;
      list.push({ type: "day", key: dateStr, day: d, dateStr, rec, isFuture, isToday });
    }
    return list;
  }, [month, today, recordByDate]);

  const currentMonth = today ? today.slice(0, 7) : month;
  const canGoNext = month < currentMonth;

  return (
    <div className="att-cal-wrap">
      <div className="att-cal-header">
        <h4 className="att-cal-title">{formatMonthLabel(month)}</h4>
        {onChangeMonth && (
          <div className="att-cal-nav">
            <button
              type="button"
              className="att-btn att-btn--ghost att-btn--sm"
              onClick={() => onChangeMonth(shiftMonth(month, -1))}
              aria-label="Previous month"
            >
              ‹ Prev
            </button>
            <button
              type="button"
              className="att-btn att-btn--ghost att-btn--sm"
              disabled={!canGoNext}
              onClick={() => onChangeMonth(shiftMonth(month, 1))}
              aria-label="Next month"
            >
              Next ›
            </button>
          </div>
        )}
      </div>

      <div className="att-cal-grid" role="grid" aria-label={`Attendance calendar for ${formatMonthLabel(month)}`}>
        {DOW_LABELS.map((label) => (
          <div key={label} className="att-cal-dow">
            {label}
          </div>
        ))}

        {cells.map((cell) => {
          if (cell.type === "empty") {
            return <div key={cell.key} className="att-cal-cell att-cal-cell--empty" />;
          }

          const status = cell.rec?.status || "";
          const classes = ["att-cal-cell"];
          if (status === "Present") classes.push("att-cal-cell--present");
          else if (status === "Absent") classes.push("att-cal-cell--absent");
          else if (status === "Late") classes.push("att-cal-cell--late");
          else if (cell.isFuture) classes.push("att-cal-cell--future");
          if (cell.isToday) classes.push("att-cal-cell--today");

          const titleParts = [cell.dateStr];
          if (status) titleParts.push(status);
          else if (cell.isFuture) titleParts.push("Upcoming date");
          else titleParts.push("No record");
          if (cell.rec?.remarks) titleParts.push(`Note: ${cell.rec.remarks}`);

          return (
            <div
              key={cell.key}
              className={classes.join(" ")}
              title={titleParts.join(" · ")}
            >
              <span className="att-cal-day">{cell.day}</span>
              {status ? (
                <span className="att-cal-tag">{status}</span>
              ) : cell.isFuture ? (
                <span className="att-cal-tag">—</span>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="att-cal-legend">
        <span className="att-legend-item">
          <span className="att-legend-dot" style={{ background: "#86efac" }} />
          Present
        </span>
        <span className="att-legend-item">
          <span className="att-legend-dot" style={{ background: "#fca5a5" }} />
          Absent
        </span>
        <span className="att-legend-item">
          <span className="att-legend-dot" style={{ background: "#fcd34d" }} />
          Late
        </span>
        <span className="att-legend-item">
          <span className="att-legend-dot" style={{ background: "#ffffff", border: "1px solid #d4dcd6" }} />
          No Record
        </span>
        <span className="att-legend-item">
          <span className="att-legend-dot" style={{ background: "#f4f5f3", border: "1px dashed #b4beb8" }} />
          Future Date
        </span>
      </div>
    </div>
  );
}
