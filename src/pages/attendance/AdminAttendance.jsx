import React, { useEffect, useState, useCallback, useMemo } from "react";
import { API_BASE } from "../../config/api";
import AttendanceCalendar from "./AttendanceCalendar";
import {
  ATTENDANCE_STATUSES,
  getTodayLocalDate,
  getCurrentMonth,
  formatDisplayDate,
  formatMonthLabel,
  formatPercentage,
  exportRowsToCSV,
  exportAttendancePDF,
} from "./attendanceUtils";
import "./Attendance.css";

function badgeClass(status) {
  if (status === "Present") return "att-badge att-badge--present";
  if (status === "Absent") return "att-badge att-badge--absent";
  if (status === "Late") return "att-badge att-badge--late";
  return "att-badge att-badge--unmarked";
}

function pctColor(pct) {
  if (pct === null || pct === undefined) return "#9aa69f";
  if (pct >= 85) return "#2d5a3f";
  if (pct >= 70) return "#d97706";
  return "#dc2626";
}

export default function AdminAttendance({ admin }) {
  const adminId = admin?._id || admin?.id || "";

  const [tab, setTab] = useState("daily");
  const [classes, setClasses] = useState([]);
  const [today, setToday] = useState(getTodayLocalDate());

  // Shared filters
  const [selectedDate, setSelectedDate] = useState(getTodayLocalDate());
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [filterClass, setFilterClass] = useState("");
  const [filterSection, setFilterSection] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Summary & daily records
  const [summary, setSummary] = useState({
    totalStudents: 0,
    present: 0,
    absent: 0,
    late: 0,
    unmarked: 0,
    percentage: null,
    classBreakdown: [],
    isFutureDate: false,
  });
  const [records, setRecords] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 15;

  // Monthly report
  const [monthlyReport, setMonthlyReport] = useState({
    month: getCurrentMonth(),
    recordedSchoolDays: 0,
    totals: { totalStudents: 0, present: 0, absent: 0, late: 0, recorded: 0, percentage: null },
    rows: [],
  });

  // Student history modal/tab
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [historyMonth, setHistoryMonth] = useState(getCurrentMonth());
  const [studentHistory, setStudentHistory] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Edit record modal
  const [editingRecord, setEditingRecord] = useState(null);
  const [editStatus, setEditStatus] = useState("Present");
  const [editRemarks, setEditRemarks] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // UI feedback
  const [loadingDaily, setLoadingDaily] = useState(true);
  const [loadingMonthly, setLoadingMonthly] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load class list once
  useEffect(() => {
    let cancelled = false;
    async function loadClasses() {
      try {
        const res = await fetch(`${API_BASE}/attendance/classes`);
        const data = await res.json().catch(() => ({}));
        if (!cancelled && res.ok) {
          setClasses(Array.isArray(data.classes) ? data.classes : []);
          if (data.today) {
            setToday(data.today);
            setSelectedDate(data.today);
            setSelectedMonth(data.today.slice(0, 7));
            setHistoryMonth(data.today.slice(0, 7));
          }
        }
      } catch {
        // non-fatal
      }
    }
    loadClasses();
    return () => {
      cancelled = true;
    };
  }, []);

  const availableSections = useMemo(() => {
    if (!filterClass) return ["A", "B", "C"];
    const found = classes.find((c) => c.className === filterClass);
    return found?.sections || ["A", "B", "C"];
  }, [classes, filterClass]);

  // Fetch summary + daily records
  const fetchDailyData = useCallback(async () => {
    setLoadingDaily(true);
    setError("");
    try {
      const summaryParams = new URLSearchParams({
        date: selectedDate,
        requesterRole: "admin",
      });
      if (adminId) summaryParams.set("requesterId", adminId);
      if (filterClass) summaryParams.set("className", filterClass);
      if (filterSection) summaryParams.set("section", filterSection);

      const recParams = new URLSearchParams({
        date: selectedDate,
        page: String(page),
        limit: String(limit),
        requesterRole: "admin",
      });
      if (adminId) recParams.set("requesterId", adminId);
      if (filterClass) recParams.set("className", filterClass);
      if (filterSection) recParams.set("section", filterSection);
      if (filterStatus) recParams.set("status", filterStatus);
      if (searchTerm.trim()) recParams.set("search", searchTerm.trim());

      const [sumRes, recRes] = await Promise.all([
        fetch(`${API_BASE}/attendance/admin/summary?${summaryParams.toString()}`),
        fetch(`${API_BASE}/attendance/admin/records?${recParams.toString()}`),
      ]);

      const [sumData, recData] = await Promise.all([
        sumRes.json().catch(() => ({})),
        recRes.json().catch(() => ({})),
      ]);

      if (!sumRes.ok) throw new Error(sumData.message || "Failed to load summary");
      if (!recRes.ok) throw new Error(recData.message || "Failed to load records");

      setSummary(sumData);
      setRecords(Array.isArray(recData.records) ? recData.records : []);
      setTotalRecords(Number(recData.total || 0));
      setTotalPages(Number(recData.totalPages || 1));
    } catch (err) {
      setError(err.message || "Failed to load attendance data.");
    } finally {
      setLoadingDaily(false);
    }
  }, [adminId, selectedDate, filterClass, filterSection, filterStatus, searchTerm, page]);

  // Fetch monthly report
  const fetchMonthlyData = useCallback(async () => {
    setLoadingMonthly(true);
    setError("");
    try {
      const params = new URLSearchParams({
        month: selectedMonth,
        requesterRole: "admin",
      });
      if (adminId) params.set("requesterId", adminId);
      if (filterClass) params.set("className", filterClass);
      if (filterSection) params.set("section", filterSection);
      if (searchTerm.trim()) params.set("search", searchTerm.trim());

      const res = await fetch(`${API_BASE}/attendance/admin/monthly?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load monthly report");
      setMonthlyReport(data);
    } catch (err) {
      setError(err.message || "Failed to load monthly report.");
    } finally {
      setLoadingMonthly(false);
    }
  }, [adminId, selectedMonth, filterClass, filterSection, searchTerm]);

  useEffect(() => {
    fetchDailyData();
  }, [fetchDailyData]);

  useEffect(() => {
    if (tab === "monthly" || tab === "student") {
      fetchMonthlyData();
    }
  }, [tab, fetchMonthlyData]);

  // Fetch individual student history
  const fetchStudentHistory = useCallback(async (studentId, month) => {
    if (!studentId) {
      setStudentHistory(null);
      return;
    }
    setLoadingHistory(true);
    setError("");
    try {
      const params = new URLSearchParams({
        month,
        requesterRole: "admin",
      });
      if (adminId) params.set("requesterId", adminId);

      const res = await fetch(`${API_BASE}/attendance/student/${encodeURIComponent(studentId)}?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load student attendance history");
      setStudentHistory(data);
    } catch (err) {
      setError(err.message || "Failed to load student attendance history.");
      setStudentHistory(null);
    } finally {
      setLoadingHistory(false);
    }
  }, [adminId]);

  useEffect(() => {
    if (tab === "student" && selectedStudentId) {
      fetchStudentHistory(selectedStudentId, historyMonth);
    }
  }, [tab, selectedStudentId, historyMonth, fetchStudentHistory]);

  const openStudentHistory = (studentId) => {
    setSelectedStudentId(String(studentId));
    setHistoryMonth(selectedMonth);
    setTab("student");
  };

  const openEditModal = (record) => {
    setEditingRecord(record);
    setEditStatus(record.status);
    setEditRemarks(record.remarks || "");
  };

  const handleSaveEdit = async () => {
    if (!editingRecord) return;
    setSavingEdit(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`${API_BASE}/attendance/${editingRecord._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          remarks: editRemarks,
          requesterRole: "admin",
          requesterId: adminId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to update record");

      setEditingRecord(null);
      setSuccess("Attendance record updated successfully.");
      setTimeout(() => setSuccess(""), 3000);
      await fetchDailyData();
      if (tab === "monthly") await fetchMonthlyData();
      if (tab === "student" && selectedStudentId) {
        await fetchStudentHistory(selectedStudentId, historyMonth);
      }
    } catch (err) {
      setError(err.message || "Failed to update record.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteRecord = async (record) => {
    if (
      !window.confirm(
        `Delete attendance record for ${record.studentName} on ${formatDisplayDate(record.date)}?`
      )
    ) {
      return;
    }
    setError("");
    setSuccess("");
    try {
      const params = new URLSearchParams({ requesterRole: "admin" });
      if (adminId) params.set("requesterId", adminId);

      const res = await fetch(
        `${API_BASE}/attendance/${record._id}?${params.toString()}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to delete record");

      setSuccess("Attendance record deleted successfully.");
      setTimeout(() => setSuccess(""), 3000);
      await fetchDailyData();
    } catch (err) {
      setError(err.message || "Failed to delete record.");
    }
  };

  // Exports
  const exportDailyCSV = async () => {
    try {
      const recParams = new URLSearchParams({
        date: selectedDate,
        page: "1",
        limit: "200",
        requesterRole: "admin",
      });
      if (adminId) recParams.set("requesterId", adminId);
      if (filterClass) recParams.set("className", filterClass);
      if (filterSection) recParams.set("section", filterSection);
      if (filterStatus) recParams.set("status", filterStatus);
      if (searchTerm.trim()) recParams.set("search", searchTerm.trim());

      const res = await fetch(`${API_BASE}/attendance/admin/records?${recParams.toString()}`);
      const data = await res.json().catch(() => ({}));
      const list = Array.isArray(data.records) ? data.records : records;

      exportRowsToCSV({
        filename: `attendance-daily-${selectedDate}.csv`,
        headers: ["Date", "Student Name", "Roll No", "Class", "Section", "Status", "Remarks", "Marked By"],
        rows: list.map((r) => [
          r.date,
          r.studentName,
          r.rollNo,
          r.className,
          r.section,
          r.status,
          r.remarks || "",
          r.markedByName || r.markedByRole || "",
        ]),
      });
    } catch {
      setError("Failed to export CSV.");
    }
  };

  const exportDailyPDF = async () => {
    try {
      const recParams = new URLSearchParams({
        date: selectedDate,
        page: "1",
        limit: "200",
        requesterRole: "admin",
      });
      if (adminId) recParams.set("requesterId", adminId);
      if (filterClass) recParams.set("className", filterClass);
      if (filterSection) recParams.set("section", filterSection);
      if (filterStatus) recParams.set("status", filterStatus);
      if (searchTerm.trim()) recParams.set("search", searchTerm.trim());

      const res = await fetch(`${API_BASE}/attendance/admin/records?${recParams.toString()}`);
      const data = await res.json().catch(() => ({}));
      const list = Array.isArray(data.records) ? data.records : records;

      exportAttendancePDF({
        title: "BANU School Portal — Daily Attendance Report",
        subtitle: `Date: ${formatDisplayDate(selectedDate)}  |  Class: ${filterClass || "All"}  |  Section: ${filterSection || "All"}`,
        headers: ["Date", "Student Name", "Roll", "Class", "Sec", "Status", "Remarks"],
        rows: list.map((r) => [
          r.date,
          r.studentName,
          r.rollNo,
          r.className,
          r.section,
          r.status,
          r.remarks || "—",
        ]),
        filename: `attendance-daily-${selectedDate}.pdf`,
      });
    } catch {
      setError("Failed to export PDF.");
    }
  };

  const exportMonthlyCSV = () => {
    exportRowsToCSV({
      filename: `attendance-monthly-${selectedMonth}.csv`,
      headers: ["Student Name", "Roll No", "Class", "Section", "Present", "Absent", "Late", "Recorded Days", "Percentage"],
      rows: (monthlyReport.rows || []).map((r) => [
        r.studentName,
        r.rollNo,
        r.className,
        r.section,
        r.present,
        r.absent,
        r.late,
        r.recordedDays,
        r.percentage === null ? "—" : `${r.percentage}%`,
      ]),
    });
  };

  const exportMonthlyPDF = () => {
    exportAttendancePDF({
      title: "BANU School Portal — Monthly Attendance Report",
      subtitle: `Month: ${formatMonthLabel(selectedMonth)}  |  Class: ${filterClass || "All"}  |  Section: ${filterSection || "All"}`,
      headers: ["Student Name", "Roll", "Class", "Sec", "Present", "Absent", "Late", "Recorded", "%"],
      rows: (monthlyReport.rows || []).map((r) => [
        r.studentName,
        r.rollNo,
        r.className,
        r.section,
        r.present,
        r.absent,
        r.late,
        r.recordedDays,
        formatPercentage(r.percentage),
      ]),
      filename: `attendance-monthly-${selectedMonth}.pdf`,
    });
  };

  return (
    <div className="att-page">
      <div className="att-header">
        <div>
          <h2 className="att-title">Attendance Management</h2>
          <p className="att-subtitle">
            Monitor daily attendance, review monthly reports, and inspect student history.
          </p>
        </div>

        <div className="att-tabs" role="tablist" aria-label="Attendance views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "daily"}
            className={`att-tab${tab === "daily" ? " is-active" : ""}`}
            onClick={() => setTab("daily")}
          >
            Daily Records
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "monthly"}
            className={`att-tab${tab === "monthly" ? " is-active" : ""}`}
            onClick={() => setTab("monthly")}
          >
            Monthly Report
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "student"}
            className={`att-tab${tab === "student" ? " is-active" : ""}`}
            onClick={() => setTab("student")}
          >
            Student History
          </button>
        </div>
      </div>

      {error && <div className="att-alert att-alert--error">{error}</div>}
      {success && <div className="att-alert att-alert--success">{success}</div>}

      {/* Top 5 Summary Cards */}
      <div className="att-summary-grid">
        <div className="att-stat-card att-stat-card--navy">
          <span className="att-stat-label">Total Students</span>
          <span className="att-stat-value">{loadingDaily ? "—" : summary.totalStudents}</span>
          <span className="att-stat-note">
            {summary.unmarked > 0 ? `${summary.unmarked} unmarked` : "All marked"}
          </span>
        </div>
        <div className="att-stat-card att-stat-card--green">
          <span className="att-stat-label">Present</span>
          <span className="att-stat-value">{loadingDaily ? "—" : summary.present}</span>
          <span className="att-stat-note">{formatDisplayDate(selectedDate)}</span>
        </div>
        <div className="att-stat-card att-stat-card--red">
          <span className="att-stat-label">Absent</span>
          <span className="att-stat-value">{loadingDaily ? "—" : summary.absent}</span>
          <span className="att-stat-note">Recorded absent</span>
        </div>
        <div className="att-stat-card att-stat-card--amber">
          <span className="att-stat-label">Late</span>
          <span className="att-stat-value">{loadingDaily ? "—" : summary.late}</span>
          <span className="att-stat-note">Recorded late</span>
        </div>
        <div className="att-stat-card att-stat-card--sage">
          <span className="att-stat-label">Attendance %</span>
          <span className="att-stat-value">
            {loadingDaily ? "—" : formatPercentage(summary.percentage)}
          </span>
          <span className="att-stat-note">Present + Late / Recorded</span>
        </div>
      </div>

      {/* Filters Panel */}
      <div className="att-panel">
        <div className="att-controls">
          {tab === "daily" ? (
            <div className="att-field">
              <label htmlFor="a-att-date" className="att-label">
                Date
              </label>
              <input
                id="a-att-date"
                type="date"
                className="att-input"
                value={selectedDate}
                max={today}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          ) : (
            <div className="att-field">
              <label htmlFor="a-att-month" className="att-label">
                Month
              </label>
              <input
                id="a-att-month"
                type="month"
                className="att-input"
                value={tab === "monthly" ? selectedMonth : historyMonth}
                max={today.slice(0, 7)}
                onChange={(e) => {
                  if (tab === "monthly") setSelectedMonth(e.target.value);
                  else setHistoryMonth(e.target.value);
                }}
              />
            </div>
          )}

          <div className="att-field">
            <label htmlFor="a-att-class" className="att-label">
              Class
            </label>
            <select
              id="a-att-class"
              className="att-select"
              value={filterClass}
              onChange={(e) => {
                setFilterClass(e.target.value);
                setFilterSection("");
                setPage(1);
              }}
            >
              <option value="">All Classes</option>
              {classes.map((c) => (
                <option key={c.className} value={c.className}>
                  Class {c.className}
                </option>
              ))}
            </select>
          </div>

          <div className="att-field">
            <label htmlFor="a-att-section" className="att-label">
              Section
            </label>
            <select
              id="a-att-section"
              className="att-select"
              value={filterSection}
              onChange={(e) => {
                setFilterSection(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Sections</option>
              {availableSections.map((sec) => (
                <option key={sec} value={sec}>
                  Section {sec}
                </option>
              ))}
            </select>
          </div>

          {tab === "daily" && (
            <div className="att-field">
              <label htmlFor="a-att-status" className="att-label">
                Status
              </label>
              <select
                id="a-att-status"
                className="att-select"
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                {ATTENDANCE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="att-field att-field--grow">
            <label htmlFor="a-att-search" className="att-label">
              Student Search
            </label>
            <input
              id="a-att-search"
              type="text"
              className="att-input"
              placeholder="Search by student name or roll no…"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <button
            type="button"
            className="att-btn att-btn--ghost"
            onClick={() => {
              fetchDailyData();
              if (tab === "monthly") fetchMonthlyData();
            }}
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* TAB 1: DAILY RECORDS */}
      {tab === "daily" && (
        <>
          <div className="att-panel">
            <div className="att-panel-header">
              <h3 className="att-panel-title">
                Daily Records — {formatDisplayDate(selectedDate)}
              </h3>
              <div className="att-actions-bar">
                <button
                  type="button"
                  className="att-btn att-btn--secondary att-btn--sm"
                  disabled={records.length === 0}
                  onClick={exportDailyCSV}
                >
                  Export Excel (CSV)
                </button>
                <button
                  type="button"
                  className="att-btn att-btn--primary att-btn--sm"
                  disabled={records.length === 0}
                  onClick={exportDailyPDF}
                >
                  Export PDF
                </button>
              </div>
            </div>

            {loadingDaily ? (
              <div className="att-state">
                <p className="att-state-title">Loading attendance records…</p>
              </div>
            ) : records.length === 0 ? (
              <div className="att-state">
                <p className="att-state-title">No attendance records found</p>
                <p className="att-state-text">
                  No saved records match {formatDisplayDate(selectedDate)} and the selected filters. Missing records are not counted as absent.
                </p>
              </div>
            ) : (
              <>
                <div className="att-table-wrap">
                  <table className="att-table">
                    <thead>
                      <tr>
                        <th>Student Name</th>
                        <th>Roll No</th>
                        <th>Class</th>
                        <th>Section</th>
                        <th>Date</th>
                        <th>Status</th>
                        <th>Remarks</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((r) => (
                        <tr key={r._id}>
                          <td>
                            <button
                              type="button"
                              style={{
                                background: "none",
                                border: "none",
                                color: "#1f3347",
                                fontWeight: 700,
                                cursor: "pointer",
                                padding: 0,
                                textDecoration: "underline",
                                textUnderlineOffset: 2,
                              }}
                              onClick={() => openStudentHistory(r.studentId)}
                            >
                              {r.studentName}
                            </button>
                          </td>
                          <td>{r.rollNo}</td>
                          <td>{r.className}</td>
                          <td>{r.section}</td>
                          <td>{formatDisplayDate(r.date)}</td>
                          <td>
                            <span className={badgeClass(r.status)}>{r.status}</span>
                          </td>
                          <td>{r.remarks || "—"}</td>
                          <td>
                            <div style={{ display: "flex", gap: 6 }}>
                              <button
                                type="button"
                                className="att-btn att-btn--secondary att-btn--sm"
                                onClick={() => openEditModal(r)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="att-btn att-btn--danger att-btn--sm"
                                onClick={() => handleDeleteRecord(r)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="att-pagination">
                  <span>
                    Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalRecords} records)
                  </span>
                  <div className="att-pagination-btns">
                    <button
                      type="button"
                      className="att-btn att-btn--ghost att-btn--sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      className="att-btn att-btn--ghost att-btn--sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Class-wise Daily Summary */}
          {Array.isArray(summary.classBreakdown) && summary.classBreakdown.length > 0 && (
            <div className="att-panel">
              <div className="att-panel-header">
                <h3 className="att-panel-title">
                  Class-Wise Summary — {formatDisplayDate(selectedDate)}
                </h3>
              </div>
              <div className="att-table-wrap">
                <table className="att-table">
                  <thead>
                    <tr>
                      <th>Class</th>
                      <th>Section</th>
                      <th>Total Students</th>
                      <th>Present</th>
                      <th>Absent</th>
                      <th>Late</th>
                      <th>Unmarked</th>
                      <th>Attendance %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.classBreakdown.map((item) => (
                      <tr key={`${item.className}-${item.section}`}>
                        <td><strong>Class {item.className}</strong></td>
                        <td>{item.section}</td>
                        <td>{item.totalStudents}</td>
                        <td>{item.present}</td>
                        <td>{item.absent}</td>
                        <td>{item.late}</td>
                        <td>{item.unmarked}</td>
                        <td>
                          <div className="att-pct-wrap">
                            <div className="att-pct-bar">
                              <div
                                className="att-pct-fill"
                                style={{
                                  width: `${item.percentage ?? 0}%`,
                                  background: pctColor(item.percentage),
                                }}
                              />
                            </div>
                            <strong>{formatPercentage(item.percentage)}</strong>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: MONTHLY REPORT */}
      {tab === "monthly" && (
        <div className="att-panel">
          <div className="att-panel-header">
            <div>
              <h3 className="att-panel-title">
                Monthly Report — {formatMonthLabel(selectedMonth)}
              </h3>
              <span style={{ fontSize: 12.5, color: "#52665a" }}>
                {monthlyReport.recordedSchoolDays || 0} school day(s) recorded · Future dates excluded
              </span>
            </div>
            <div className="att-actions-bar">
              <button
                type="button"
                className="att-btn att-btn--secondary att-btn--sm"
                disabled={(monthlyReport.rows || []).length === 0}
                onClick={exportMonthlyCSV}
              >
                Export Excel (CSV)
              </button>
              <button
                type="button"
                className="att-btn att-btn--primary att-btn--sm"
                disabled={(monthlyReport.rows || []).length === 0}
                onClick={exportMonthlyPDF}
              >
                Export PDF
              </button>
            </div>
          </div>

          {loadingMonthly ? (
            <div className="att-state">
              <p className="att-state-title">Building monthly report…</p>
            </div>
          ) : (monthlyReport.rows || []).length === 0 ? (
            <div className="att-state">
              <p className="att-state-title">No students found</p>
              <p className="att-state-text">Try adjusting the class, section, or search filter.</p>
            </div>
          ) : (
            <div className="att-table-wrap">
              <table className="att-table">
                <thead>
                  <tr>
                    <th>Student Name</th>
                    <th>Roll No</th>
                    <th>Class</th>
                    <th>Section</th>
                    <th>Present</th>
                    <th>Absent</th>
                    <th>Late</th>
                    <th>Recorded Days</th>
                    <th>Attendance %</th>
                    <th>History</th>
                  </tr>
                </thead>
                <tbody>
                  {monthlyReport.rows.map((row) => (
                    <tr key={row.studentId}>
                      <td><strong>{row.studentName}</strong></td>
                      <td>{row.rollNo}</td>
                      <td>{row.className}</td>
                      <td>{row.section}</td>
                      <td>{row.present}</td>
                      <td>{row.absent}</td>
                      <td>{row.late}</td>
                      <td>{row.recordedDays}</td>
                      <td>
                        <div className="att-pct-wrap">
                          <div className="att-pct-bar">
                            <div
                              className="att-pct-fill"
                              style={{
                                width: `${row.percentage ?? 0}%`,
                                background: pctColor(row.percentage),
                              }}
                            />
                          </div>
                          <strong>{formatPercentage(row.percentage)}</strong>
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="att-btn att-btn--secondary att-btn--sm"
                          onClick={() => openStudentHistory(row.studentId)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INDIVIDUAL STUDENT HISTORY */}
      {tab === "student" && (
        <div className="att-panel">
          <div className="att-panel-header">
            <h3 className="att-panel-title">Individual Student Attendance History</h3>
            <div style={{ minWidth: 240, maxWidth: 360, width: "100%" }}>
              <select
                className="att-select"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                aria-label="Select student"
              >
                <option value="">Select a student…</option>
                {(monthlyReport.rows || []).map((r) => (
                  <option key={r.studentId} value={r.studentId}>
                    {r.studentName} (Roll {r.rollNo} · {r.className}-{r.section})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!selectedStudentId ? (
            <div className="att-state">
              <p className="att-state-title">Select a student</p>
              <p className="att-state-text">
                Choose a student above, or click a student name from Daily Records / Monthly Report.
              </p>
            </div>
          ) : loadingHistory ? (
            <div className="att-state">
              <p className="att-state-title">Loading student attendance…</p>
            </div>
          ) : !studentHistory ? (
            <div className="att-state">
              <p className="att-state-title">Unable to load attendance history</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div className="att-summary-grid att-summary-grid--4">
                <div className="att-stat-card att-stat-card--navy">
                  <span className="att-stat-label">Overall %</span>
                  <span className="att-stat-value">
                    {formatPercentage(studentHistory.overall?.percentage)}
                  </span>
                  <span className="att-stat-note">
                    {studentHistory.overall?.recordedDays || 0} recorded day(s)
                  </span>
                </div>
                <div className="att-stat-card att-stat-card--green">
                  <span className="att-stat-label">Present Days</span>
                  <span className="att-stat-value">{studentHistory.overall?.present || 0}</span>
                </div>
                <div className="att-stat-card att-stat-card--red">
                  <span className="att-stat-label">Absent Days</span>
                  <span className="att-stat-value">{studentHistory.overall?.absent || 0}</span>
                </div>
                <div className="att-stat-card att-stat-card--amber">
                  <span className="att-stat-label">Late Days</span>
                  <span className="att-stat-value">{studentHistory.overall?.late || 0}</span>
                </div>
              </div>

              <AttendanceCalendar
                month={historyMonth}
                today={studentHistory.today || today}
                records={studentHistory.monthRecords || []}
                onChangeMonth={setHistoryMonth}
              />

              <div>
                <h4 className="att-cal-title" style={{ marginBottom: 10 }}>
                  Daily History — {studentHistory.student?.name} (Roll {studentHistory.student?.rollNo})
                </h4>
                {(studentHistory.history || []).length === 0 ? (
                  <div className="att-state">
                    <p className="att-state-title">No attendance recorded yet</p>
                  </div>
                ) : (
                  <div className="att-table-wrap">
                    <table className="att-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Status</th>
                          <th>Remarks</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentHistory.history.map((r) => (
                          <tr key={r._id}>
                            <td>{formatDisplayDate(r.date)}</td>
                            <td>
                              <span className={badgeClass(r.status)}>{r.status}</span>
                            </td>
                            <td>{r.remarks || "—"}</td>
                            <td>
                              <button
                                type="button"
                                className="att-btn att-btn--secondary att-btn--sm"
                                onClick={() => openEditModal(r)}
                              >
                                Correct
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Edit Attendance Modal */}
      {editingRecord && (
        <div
          className="att-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-att-title"
        >
          <div className="att-modal att-modal--sm">
            <div className="att-modal-header">
              <h3 id="edit-att-title" className="att-modal-title">
                Correct Attendance Record
              </h3>
              <button
                type="button"
                className="att-modal-close"
                onClick={() => setEditingRecord(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: "#4b5d54" }}>
              <strong>{editingRecord.studentName}</strong> (Roll {editingRecord.rollNo}) ·{" "}
              Class {editingRecord.className}-{editingRecord.section} ·{" "}
              {formatDisplayDate(editingRecord.date)}
            </p>
            <div className="att-field" style={{ flex: "none", width: "100%" }}>
              <label className="att-label">Status</label>
              <div className="att-status-group">
                {ATTENDANCE_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`att-status-pill${
                      editStatus === st
                        ? st === "Present"
                          ? " is-present"
                          : st === "Absent"
                          ? " is-absent"
                          : " is-late"
                        : ""
                    }`}
                    onClick={() => setEditStatus(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <div className="att-field" style={{ flex: "none", width: "100%" }}>
              <label htmlFor="edit-att-remarks" className="att-label">
                Remarks
              </label>
              <input
                id="edit-att-remarks"
                type="text"
                className="att-input"
                maxLength={250}
                placeholder="Reason for correction (optional)"
                value={editRemarks}
                onChange={(e) => setEditRemarks(e.target.value)}
              />
            </div>
            <div className="att-modal-footer">
              <button
                type="button"
                className="att-btn att-btn--ghost"
                onClick={() => setEditingRecord(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="att-btn att-btn--sage"
                disabled={savingEdit}
                onClick={handleSaveEdit}
              >
                {savingEdit ? "Saving…" : "Save Correction"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
