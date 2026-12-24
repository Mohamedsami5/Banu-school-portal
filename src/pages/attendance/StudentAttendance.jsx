import React, { useEffect, useState } from "react";
import { API_BASE } from "../../config/api";
import AttendanceCalendar from "./AttendanceCalendar";
import {
  getCurrentMonth,
  getTodayLocalDate,
  formatDisplayDate,
  formatPercentage,
} from "./attendanceUtils";
import "./Attendance.css";

function badgeClass(status) {
  if (status === "Present") return "att-badge att-badge--present";
  if (status === "Absent") return "att-badge att-badge--absent";
  if (status === "Late") return "att-badge att-badge--late";
  return "att-badge att-badge--unmarked";
}

export default function StudentAttendance({ user }) {
  const studentId = user?._id || user?.userId || user?.id || "";
  const [month, setMonth] = useState(getCurrentMonth());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!studentId) {
      setError("Student account information is missing.");
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function loadAttendance() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          month,
          requesterRole: "student",
          requesterId: studentId,
        });
        const res = await fetch(
          `${API_BASE}/attendance/student/${encodeURIComponent(studentId)}?${params.toString()}`
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.message || "Failed to load attendance");
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load attendance.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadAttendance();
    return () => {
      cancelled = true;
    };
  }, [studentId, month]);

  const overall = data?.overall || {
    present: 0,
    absent: 0,
    late: 0,
    recordedDays: 0,
    percentage: null,
  };
  const history = Array.isArray(data?.history) ? data.history : [];
  const today = data?.today || getTodayLocalDate();

  return (
    <div className="att-page">
      <div className="att-header">
        <div>
          <h2 className="att-title">My Attendance</h2>
          <p className="att-subtitle">
            {user?.name ? `${user.name} · ` : ""}
            {user?.className ? `Class ${user.className}${user.section ? `-${user.section}` : ""}` : "Daily attendance summary and history"}
          </p>
        </div>
      </div>

      {error && <div className="att-alert att-alert--error">{error}</div>}

      {/* Overall Summary Cards */}
      <div className="att-summary-grid att-summary-grid--4">
        <div className="att-stat-card att-stat-card--navy">
          <span className="att-stat-label">Overall Attendance</span>
          <span className="att-stat-value">
            {loading ? "—" : formatPercentage(overall.percentage)}
          </span>
          <span className="att-stat-note">
            {loading ? "" : `${overall.recordedDays} recorded day(s)`}
          </span>
        </div>
        <div className="att-stat-card att-stat-card--green">
          <span className="att-stat-label">Present Days</span>
          <span className="att-stat-value">{loading ? "—" : overall.present}</span>
        </div>
        <div className="att-stat-card att-stat-card--red">
          <span className="att-stat-label">Absent Days</span>
          <span className="att-stat-value">{loading ? "—" : overall.absent}</span>
        </div>
        <div className="att-stat-card att-stat-card--amber">
          <span className="att-stat-label">Late Days</span>
          <span className="att-stat-value">{loading ? "—" : overall.late}</span>
        </div>
      </div>

      {/* Monthly Attendance Calendar */}
      <div className="att-panel">
        <div className="att-panel-header">
          <h3 className="att-panel-title">Monthly Attendance Calendar</h3>
          {!loading && data?.monthSummary && (
            <span style={{ fontSize: 13, fontWeight: 600, color: "#52665a" }}>
              Month: {formatPercentage(data.monthSummary.percentage)} ({data.monthSummary.present}P · {data.monthSummary.absent}A · {data.monthSummary.late}L)
            </span>
          )}
        </div>
        <AttendanceCalendar
          month={month}
          today={today}
          records={data?.monthRecords || []}
          onChangeMonth={setMonth}
        />
      </div>

      {/* Daily Attendance History */}
      <div className="att-panel">
        <div className="att-panel-header">
          <h3 className="att-panel-title">Daily Attendance History</h3>
        </div>

        {loading ? (
          <div className="att-state">
            <p className="att-state-title">Loading attendance history…</p>
          </div>
        ) : history.length === 0 ? (
          <div className="att-state">
            <p className="att-state-title">No attendance records yet</p>
            <p className="att-state-text">
              Your daily attendance records will appear here once marked by your teacher.
            </p>
          </div>
        ) : (
          <div className="att-table-wrap">
            <table className="att-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {history.map((r) => (
                  <tr key={r._id}>
                    <td><strong>{formatDisplayDate(r.date)}</strong></td>
                    <td>
                      <span className={badgeClass(r.status)}>{r.status}</span>
                    </td>
                    <td>{r.remarks || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
