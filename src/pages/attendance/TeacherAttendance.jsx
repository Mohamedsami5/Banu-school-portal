import React, { useEffect, useState, useCallback, useMemo } from "react";
import { API_BASE } from "../../config/api";
import {
  ATTENDANCE_STATUSES,
  getTodayLocalDate,
  formatDisplayDate,
} from "./attendanceUtils";
import "./Attendance.css";

export default function TeacherAttendance() {
  const [teacher, setTeacher] = useState(null);
  const [authorizedClasses, setAuthorizedClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [today, setToday] = useState(getTodayLocalDate());
  const [selectedDate, setSelectedDate] = useState(getTodayLocalDate());

  const [students, setStudents] = useState([]);
  const [savedSnapshot, setSavedSnapshot] = useState({});
  const [draft, setDraft] = useState({});
  const [hasExisting, setHasExisting] = useState(false);
  const [existingCount, setExistingCount] = useState(0);

  const [loadingClasses, setLoadingClasses] = useState(true);
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showOverwriteModal, setShowOverwriteModal] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("user") || "null");
      if (stored && stored.role === "teacher") {
        setTeacher(stored);
      } else {
        setError("Please login as a teacher to mark attendance.");
        setLoadingClasses(false);
      }
    } catch {
      setError("Failed to read teacher session.");
      setLoadingClasses(false);
    }
  }, []);

  const teacherId = teacher?._id || teacher?.id || "";

  useEffect(() => {
    if (!teacherId) return;
    let cancelled = false;

    async function loadClasses() {
      setLoadingClasses(true);
      setError("");
      try {
        const res = await fetch(
          `${API_BASE}/attendance/teacher/classes?teacherId=${encodeURIComponent(teacherId)}`
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || "Failed to load assigned classes");
        if (cancelled) return;

        const list = Array.isArray(data.classes) ? data.classes : [];
        setAuthorizedClasses(list);
        if (data.today) {
          setToday(data.today);
          setSelectedDate(data.today);
        }
        if (list.length > 0) {
          setSelectedClass(list[0].className);
          setSelectedSection(list[0].sections?.[0] || "");
        }
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load assigned classes.");
      } finally {
        if (!cancelled) setLoadingClasses(false);
      }
    }

    loadClasses();
    return () => {
      cancelled = true;
    };
  }, [teacherId]);

  const sectionsForSelectedClass = useMemo(() => {
    const match = authorizedClasses.find((c) => c.className === selectedClass);
    return match?.sections || [];
  }, [authorizedClasses, selectedClass]);

  const loadSheet = useCallback(async () => {
    if (!teacherId || !selectedClass || !selectedSection || !selectedDate) {
      setStudents([]);
      setDraft({});
      setSavedSnapshot({});
      setHasExisting(false);
      setExistingCount(0);
      return;
    }

    setLoadingSheet(true);
    setError("");
    setSuccess("");
    try {
      const params = new URLSearchParams({
        className: selectedClass,
        section: selectedSection,
        date: selectedDate,
        requesterRole: "teacher",
        requesterId: teacherId,
      });
      const res = await fetch(`${API_BASE}/attendance/class-sheet?${params.toString()}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load student list");

      const rows = Array.isArray(data.rows) ? data.rows : [];
      const nextMap = {};
      rows.forEach((r) => {
        nextMap[String(r.studentId)] = {
          status: r.status || "",
          remarks: r.remarks || "",
        };
      });

      setStudents(rows);
      setDraft(nextMap);
      setSavedSnapshot(nextMap);
      setHasExisting(Boolean(data.hasExisting));
      setExistingCount(Number(data.existingCount || 0));
      if (data.today) setToday(data.today);
    } catch (err) {
      setError(err.message || "Failed to load student list.");
      setStudents([]);
      setDraft({});
      setSavedSnapshot({});
      setHasExisting(false);
      setExistingCount(0);
    } finally {
      setLoadingSheet(false);
    }
  }, [teacherId, selectedClass, selectedSection, selectedDate]);

  useEffect(() => {
    loadSheet();
  }, [loadSheet]);

  const isFutureDate = selectedDate > today;

  const isDirty = useMemo(() => {
    return students.some((s) => {
      const key = String(s.studentId);
      const cur = draft[key] || { status: "", remarks: "" };
      const orig = savedSnapshot[key] || { status: "", remarks: "" };
      return cur.status !== orig.status || cur.remarks !== orig.remarks;
    });
  }, [students, draft, savedSnapshot]);

  const liveCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let unmarked = 0;
    students.forEach((s) => {
      const st = draft[String(s.studentId)]?.status || "";
      if (st === "Present") present += 1;
      else if (st === "Absent") absent += 1;
      else if (st === "Late") late += 1;
      else unmarked += 1;
    });
    return { total: students.length, present, absent, late, unmarked };
  }, [students, draft]);

  const handleClassChange = (e) => {
    const nextClass = e.target.value;
    setSelectedClass(nextClass);
    const match = authorizedClasses.find((c) => c.className === nextClass);
    setSelectedSection(match?.sections?.[0] || "");
  };

  const setStudentStatus = (studentId, status) => {
    const key = String(studentId);
    setDraft((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || { remarks: "" }), status },
    }));
    if (success) setSuccess("");
  };

  const setStudentRemarks = (studentId, remarks) => {
    const key = String(studentId);
    setDraft((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || { status: "" }), remarks },
    }));
    if (success) setSuccess("");
  };

  const handleMarkAllPresent = () => {
    const next = {};
    students.forEach((s) => {
      const key = String(s.studentId);
      next[key] = {
        status: "Present",
        remarks: draft[key]?.remarks || "",
      };
    });
    setDraft(next);
    if (success) setSuccess("");
  };

  const handleResetChanges = () => {
    const copy = {};
    Object.keys(savedSnapshot).forEach((k) => {
      copy[k] = { ...savedSnapshot[k] };
    });
    setDraft(copy);
    setError("");
    setSuccess("");
  };

  const submitAttendance = async (overwriteConfirmed = false) => {
    if (isFutureDate) {
      setError("Attendance cannot be marked for future dates.");
      return;
    }

    const entries = students
      .map((s) => {
        const val = draft[String(s.studentId)] || {};
        return {
          studentId: s.studentId,
          status: val.status,
          remarks: val.remarks || "",
        };
      })
      .filter((e) => ATTENDANCE_STATUSES.includes(e.status));

    if (entries.length === 0) {
      setError("Please mark Present, Absent, or Late for at least one student.");
      return;
    }

    if (hasExisting && !overwriteConfirmed) {
      setShowOverwriteModal(true);
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`${API_BASE}/attendance/mark`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className: selectedClass,
          section: selectedSection,
          date: selectedDate,
          entries,
          requesterRole: "teacher",
          requesterId: teacherId,
          overwrite: overwriteConfirmed,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && data.requiresOverwrite) {
        setHasExisting(true);
        setExistingCount(data.existingCount || existingCount);
        setShowOverwriteModal(true);
        return;
      }

      if (!res.ok) throw new Error(data.message || "Failed to save attendance");

      setShowOverwriteModal(false);
      await loadSheet();
      setSuccess(data.message || "Attendance saved successfully.");
    } catch (err) {
      setError(err.message || "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="att-page">
      <div className="att-header">
        <div>
          <h2 className="att-title">Daily Attendance</h2>
          <p className="att-subtitle">
            Mark and update daily attendance for your assigned classes.
          </p>
        </div>
      </div>

      {error && <div className="att-alert att-alert--error">{error}</div>}
      {success && <div className="att-alert att-alert--success">{success}</div>}

      {/* Selectors */}
      <div className="att-panel">
        {loadingClasses ? (
          <div className="att-state">
            <p className="att-state-title">Loading assigned classes…</p>
          </div>
        ) : authorizedClasses.length === 0 ? (
          <div className="att-state">
            <p className="att-state-title">No assigned classes found</p>
            <p className="att-state-text">
              Ask the admin to assign classes to your profile before marking attendance.
            </p>
          </div>
        ) : (
          <div className="att-controls">
            <div className="att-field">
              <label htmlFor="t-att-class" className="att-label">
                Class
              </label>
              <select
                id="t-att-class"
                className="att-select"
                value={selectedClass}
                onChange={handleClassChange}
              >
                {authorizedClasses.map((c) => (
                  <option key={c.className} value={c.className}>
                    Class {c.className}
                  </option>
                ))}
              </select>
            </div>

            <div className="att-field">
              <label htmlFor="t-att-section" className="att-label">
                Section
              </label>
              <select
                id="t-att-section"
                className="att-select"
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
              >
                {sectionsForSelectedClass.map((sec) => (
                  <option key={sec} value={sec}>
                    Section {sec}
                  </option>
                ))}
              </select>
            </div>

            <div className="att-field">
              <label htmlFor="t-att-date" className="att-label">
                Date
              </label>
              <input
                id="t-att-date"
                type="date"
                className="att-input"
                value={selectedDate}
                max={today}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="att-btn att-btn--ghost"
              onClick={loadSheet}
              disabled={loadingSheet}
            >
              ↻ Reload
            </button>
          </div>
        )}
      </div>

      {/* Notices */}
      {!loadingClasses && authorizedClasses.length > 0 && isFutureDate && (
        <div className="att-alert att-alert--warning">
          Attendance cannot be marked for future dates ({formatDisplayDate(selectedDate)}). Please select today or an earlier date.
        </div>
      )}

      {!loadingClasses && authorizedClasses.length > 0 && !isFutureDate && hasExisting && (
        <div className="att-alert att-alert--info">
          Saved attendance already exists for <strong>{existingCount}</strong> student(s) in Class{" "}
          <strong>{selectedClass}-{selectedSection}</strong> on{" "}
          <strong>{formatDisplayDate(selectedDate)}</strong>. Saving changes will ask you to confirm before updating existing records.
        </div>
      )}

      {/* Summary Cards */}
      {students.length > 0 && (
        <div className="att-summary-grid">
          <div className="att-stat-card att-stat-card--navy">
            <span className="att-stat-label">Total Students</span>
            <span className="att-stat-value">{liveCounts.total}</span>
          </div>
          <div className="att-stat-card att-stat-card--green">
            <span className="att-stat-label">Present</span>
            <span className="att-stat-value">{liveCounts.present}</span>
          </div>
          <div className="att-stat-card att-stat-card--red">
            <span className="att-stat-label">Absent</span>
            <span className="att-stat-value">{liveCounts.absent}</span>
          </div>
          <div className="att-stat-card att-stat-card--amber">
            <span className="att-stat-label">Late</span>
            <span className="att-stat-value">{liveCounts.late}</span>
          </div>
          <div className="att-stat-card att-stat-card--sage">
            <span className="att-stat-label">Unmarked</span>
            <span className="att-stat-value">{liveCounts.unmarked}</span>
          </div>
        </div>
      )}

      {/* Student Marking Table */}
      {!loadingClasses && authorizedClasses.length > 0 && (
        <div className="att-panel">
          <div className="att-panel-header">
            <h3 className="att-panel-title">
              Class {selectedClass}-{selectedSection} · {formatDisplayDate(selectedDate)}
            </h3>

            {students.length > 0 && (
              <div className="att-actions-bar">
                <button
                  type="button"
                  className="att-btn att-btn--secondary"
                  disabled={isFutureDate || saving}
                  onClick={handleMarkAllPresent}
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  className="att-btn att-btn--ghost"
                  disabled={!isDirty || saving}
                  onClick={handleResetChanges}
                >
                  Reset Changes
                </button>
                <button
                  type="button"
                  className="att-btn att-btn--primary"
                  disabled={isFutureDate || saving || loadingSheet}
                  onClick={() => submitAttendance(false)}
                >
                  {saving ? "Saving…" : hasExisting ? "Update Attendance" : "Save Attendance"}
                </button>
              </div>
            )}
          </div>

          {loadingSheet ? (
            <div className="att-state">
              <p className="att-state-title">Loading student roster…</p>
            </div>
          ) : students.length === 0 ? (
            <div className="att-state">
              <p className="att-state-title">No students found</p>
              <p className="att-state-text">
                There are no students currently registered in Class {selectedClass} Section {selectedSection}.
              </p>
            </div>
          ) : (
            <div className="att-table-wrap">
              <table className="att-table">
                <thead>
                  <tr>
                    <th>Roll No</th>
                    <th>Student Name</th>
                    <th>Current Status</th>
                    <th>Mark Attendance</th>
                    <th>Remarks (Optional)</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => {
                    const key = String(s.studentId);
                    const val = draft[key] || { status: "", remarks: "" };
                    const statusBadgeClass =
                      val.status === "Present"
                        ? "att-badge att-badge--present"
                        : val.status === "Absent"
                        ? "att-badge att-badge--absent"
                        : val.status === "Late"
                        ? "att-badge att-badge--late"
                        : "att-badge att-badge--unmarked";

                    return (
                      <tr key={key}>
                        <td><strong>{s.rollNo}</strong></td>
                        <td>{s.studentName}</td>
                        <td>
                          <span className={statusBadgeClass}>
                            {val.status || "Not Marked"}
                          </span>
                        </td>
                        <td>
                          <div className="att-status-group" role="group" aria-label={`Attendance for ${s.studentName}`}>
                            {ATTENDANCE_STATUSES.map((st) => {
                              const active = val.status === st;
                              const activeClass = active
                                ? st === "Present"
                                  ? " is-present"
                                  : st === "Absent"
                                  ? " is-absent"
                                  : " is-late"
                                : "";
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  className={`att-status-pill${activeClass}`}
                                  disabled={isFutureDate || saving}
                                  onClick={() => setStudentStatus(s.studentId, st)}
                                  aria-pressed={active}
                                >
                                  {st}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td>
                          <input
                            type="text"
                            className="att-remark-input"
                            placeholder="Optional note…"
                            maxLength={250}
                            value={val.remarks}
                            disabled={isFutureDate || saving}
                            onChange={(e) => setStudentRemarks(s.studentId, e.target.value)}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Overwrite Warning Modal */}
      {showOverwriteModal && (
        <div
          className="att-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="overwrite-modal-title"
        >
          <div className="att-modal att-modal--sm">
            <div className="att-modal-header">
              <h3 id="overwrite-modal-title" className="att-modal-title">
                Confirm Attendance Update
              </h3>
              <button
                type="button"
                className="att-modal-close"
                onClick={() => setShowOverwriteModal(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 14, color: "#2c3a34", lineHeight: 1.55 }}>
              Attendance has already been saved for <strong>{existingCount}</strong> student(s) in Class{" "}
              <strong>{selectedClass}-{selectedSection}</strong> on{" "}
              <strong>{formatDisplayDate(selectedDate)}</strong>. Do you want to replace the existing records with your updated selections?
            </p>
            <div className="att-modal-footer">
              <button
                type="button"
                className="att-btn att-btn--ghost"
                disabled={saving}
                onClick={() => setShowOverwriteModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="att-btn att-btn--sage"
                disabled={saving}
                onClick={() => submitAttendance(true)}
              >
                {saving ? "Updating…" : "Yes, Update Records"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
