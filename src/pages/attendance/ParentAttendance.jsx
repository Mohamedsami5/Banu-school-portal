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

export default function ParentAttendance({ child, allChildren = [], parentUser }) {
  const childrenList = Array.isArray(allChildren) && allChildren.length > 0
    ? allChildren
    : child?._id
    ? [child]
    : [];

  const [activeChildId, setActiveChildId] = useState(child?._id || childrenList[0]?._id || "");
  const [month, setMonth] = useState(getCurrentMonth());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (child?._id) setActiveChildId(String(child._id));
  }, [child?._id]);

  const activeChild =
    childrenList.find((c) => String(c._id) === String(activeChildId)) ||
    child ||
    childrenList[0] ||
    null;

  const parentId = parentUser?.parent?._id || parentUser?._id || "";
  const parentEmail = parentUser?.email || "";

  useEffect(() => {
    if (!activeChild?._id) {
      setData(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    async function loadChildAttendance() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          month,
          requesterRole: "parent",
        });
        if (parentId) params.set("requesterId", parentId);
        if (parentEmail) params.set("parentEmail", parentEmail);

        const res = await fetch(
          `${API_BASE}/attendance/student/${encodeURIComponent(activeChild._id)}?${params.toString()}`
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.message || "Failed to load child attendance");
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load child attendance.");
          setData(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadChildAttendance();
    return () => {
      cancelled = true;
    };
  }, [activeChild?._id, month, parentId, parentEmail]);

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
          <h2 className="att-title">Child Attendance</h2>
          <p className="att-subtitle">
            {activeChild?.name
              ? `${activeChild.name}${activeChild.className ? ` · Class ${activeChild.className}${activeChild.section ? `-${activeChild.section}` : ""}` : ""}`
              : "View attendance for your linked children."}
          </p>
        </div>

        {childrenList.length > 1 && (
          <div className="att-child-pills" role="tablist" aria-label="Select child">
            {childrenList.map((c) => {
              const active = String(c._id) === String(activeChild?._id);
              return (
                <button
                  key={c._id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`att-child-pill${active ? " is-active" : ""}`}
                  onClick={() => setActiveChildId(String(c._id))}
                >
                  {c.name || "Student"}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && <div className="att-alert att-alert--error">{error}</div>}

      {!activeChild?._id ? (
        <div className="att-state">
          <p className="att-state-title">No linked child found</p>
          <p className="att-state-text">
            Please contact the school administration to link your child’s account.
          </p>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="att-summary-grid att-summary-grid--4">
            <div className="att-stat-card att-stat-card--navy">
              <span className="att-stat-label">Attendance %</span>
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

          {/* Monthly Calendar */}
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
                  Attendance records for {activeChild.name || "your child"} will appear here once saved by the teacher.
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
        </>
      )}
    </div>
  );
}
