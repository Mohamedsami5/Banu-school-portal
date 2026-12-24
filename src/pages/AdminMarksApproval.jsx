import React, { useState, useEffect, useMemo } from "react";
import { API_BASE } from "../config/api";
import "./AdminMarksApproval.css";

const EXAM_SECTIONS = [
  {
    key: "Annual",
    label: "Annual",
    accent: "#1f3347",
    gradient: "linear-gradient(135deg, #1f3347 0%, #2c4a63 100%)",
  },
  {
    key: "HalfYearly",
    label: "Half Yearly",
    accent: "#2d5a3f",
    gradient: "linear-gradient(135deg, #2d5a3f 0%, #3d7552 100%)",
  },
  {
    key: "MidTerm",
    label: "Midterm",
    accent: "#486581",
    gradient: "linear-gradient(135deg, #486581 0%, #5c7a94 100%)",
  },
  {
    key: "Quarterly",
    label: "Quarterly",
    accent: "#52675a",
    gradient: "linear-gradient(135deg, #52675a 0%, #687f70 100%)",
  },
];

const PAGE_SIZE_OPTIONS = [10, 15, 25];

function normalizeExamType(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}

function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push("...");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push("...");
  pages.push(totalPages);
  return pages;
}

function statusBadgeStyle(status) {
  const base = {
    display: "inline-block",
    padding: "4px 11px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: "0.2px",
    whiteSpace: "nowrap",
  };
  if (status === "Approved") {
    return { ...base, background: "#dcfce7", color: "#15803d", border: "1px solid #bbf7d0" };
  }
  if (status === "Rejected") {
    return { ...base, background: "#fee2e2", color: "#b91c1c", border: "1px solid #fecaca" };
  }
  return { ...base, background: "#fef9c3", color: "#854d0e", border: "1px solid #fde68a" };
}

export default function AdminMarksApproval() {
  const [admin, setAdmin] = useState(null);
  const [marks, setMarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedExam, setSelectedExam] = useState("Annual");
  const [statusFilter, setStatusFilter] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // ==============================
  // CHECK ADMIN LOGIN
  // ==============================
  useEffect(() => {
    const storedUser = localStorage.getItem("user");

    if (!storedUser) {
      setError("Please login as admin");
      setLoading(false);
      return;
    }

    const user = JSON.parse(storedUser);

    if (user.role !== "admin") {
      setError("Access denied. Admin only.");
      setLoading(false);
      return;
    }

    setAdmin(user);
  }, []);

  // ==============================
  // FETCH MARKS
  // ==============================
  const fetchMarks = async () => {
    try {
      setLoading(true);
      setError("");

      const res = await fetch(`${API_BASE}/marks`);
      if (!res.ok) throw new Error("Failed to fetch marks");

      const data = await res.json();
      setMarks(Array.isArray(data) ? data : []);
    } catch {
      setError("Failed to load marks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (admin) fetchMarks();
  }, [admin]);

  // ==============================
  // GROUP COUNTS PER EXAM SECTION
  // ==============================
  const examCounts = useMemo(() => {
    const counts = {};
    EXAM_SECTIONS.forEach((sec) => {
      counts[sec.key] = { total: 0, pending: 0, approved: 0, rejected: 0 };
    });

    marks.forEach((m) => {
      const normalized = normalizeExamType(m.examType);
      const match = EXAM_SECTIONS.find(
        (sec) => normalizeExamType(sec.key) === normalized
      );
      if (!match) return;
      counts[match.key].total += 1;
      if (m.status === "Pending") counts[match.key].pending += 1;
      else if (m.status === "Approved") counts[match.key].approved += 1;
      else if (m.status === "Rejected") counts[match.key].rejected += 1;
    });

    return counts;
  }, [marks]);

  const activeExamMeta =
    EXAM_SECTIONS.find((sec) => sec.key === selectedExam) || EXAM_SECTIONS[0];

  // ==============================
  // FILTER BY EXAM + STATUS + SEARCH
  // ==============================
  const examMarks = useMemo(() => {
    const target = normalizeExamType(selectedExam);
    return marks.filter((m) => normalizeExamType(m.examType) === target);
  }, [marks, selectedExam]);

  const filteredMarks = useMemo(() => {
    let data = examMarks;

    if (statusFilter) {
      data = data.filter((m) => m.status === statusFilter);
    }

    if (searchTerm.trim()) {
      const search = searchTerm.trim().toLowerCase();
      data = data.filter(
        (m) =>
          String(m.studentName || "").toLowerCase().includes(search) ||
          String(m.rollNo || "").toLowerCase().includes(search) ||
          String(m.subject || "").toLowerCase().includes(search) ||
          String(m.className || "").toLowerCase().includes(search)
      );
    }

    return data;
  }, [examMarks, statusFilter, searchTerm]);

  // ==============================
  // PAGINATION
  // ==============================
  const totalPages = Math.max(1, Math.ceil(filteredMarks.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedMarks = useMemo(() => {
    const startIndex = (safePage - 1) * pageSize;
    return filteredMarks.slice(startIndex, startIndex + pageSize);
  }, [filteredMarks, safePage, pageSize]);

  const startEntry = filteredMarks.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endEntry = Math.min(safePage * pageSize, filteredMarks.length);
  const pageNumbers = buildPageNumbers(safePage, totalPages);

  const handleSelectExam = (examKey) => {
    setSelectedExam(examKey);
    setCurrentPage(1);
  };

  const handleSearchChange = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
  };

  const handleStatusChange = (e) => {
    setStatusFilter(e.target.value);
    setCurrentPage(1);
  };

  const handlePageSizeChange = (e) => {
    setPageSize(Number(e.target.value));
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setSearchTerm("");
    setStatusFilter("");
    setCurrentPage(1);
  };

  // ==============================
  // UPDATE STATUS
  // ==============================
  const updateStatus = async (id, status) => {
    try {
      setUpdatingId(id);
      setError("");

      const res = await fetch(`${API_BASE}/marks/${id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      if (!res.ok) throw new Error("Failed to update status");

      const updatedMarks = marks.map((m) =>
        m._id === id ? { ...m, status } : m
      );

      setMarks(updatedMarks);
      setSuccess(`Mark ${status} successfully`);
      setTimeout(() => setSuccess(""), 3000);
    } catch {
      setError("Failed to update status");
    } finally {
      setUpdatingId(null);
    }
  };

  const deleteMark = async (id) => {
    if (!window.confirm("Delete this mark permanently?")) return;
    try {
      setDeletingId(id);
      setError("");

      const res = await fetch(`${API_BASE}/marks/${id}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to delete mark");

      const next = marks.filter((m) => m._id !== id);
      setMarks(next);
      setSuccess("Mark deleted successfully");
      setTimeout(() => setSuccess(""), 3000);
    } catch {
      setError("Failed to delete mark");
    } finally {
      setDeletingId(null);
    }
  };

  // ==============================
  // RENDER
  // ==============================
  const activeCounts = examCounts[activeExamMeta.key] || {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
  };

  return (
    <div className="section-card ama-container">
      <div className="ama-header">
        <h2 className="page-title ama-title">Marks Approval</h2>
        <span className="ama-total-meta">
          {loading ? "Loading…" : `${marks.length} total records across 4 exams`}
        </span>
      </div>

      {error && <div className="ama-alert ama-alert-error">{error}</div>}
      {success && <div className="ama-alert ama-alert-success">{success}</div>}

      {/* Exam Selection Cards */}
      <div
        className="ama-exam-grid"
        role="tablist"
        aria-label="Exam type sections"
      >
        {EXAM_SECTIONS.map((exam) => {
          const isActive = selectedExam === exam.key;
          const count = examCounts[exam.key] || {
            total: 0,
            pending: 0,
            approved: 0,
          };

          return (
            <button
              key={exam.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls="ama-marks-panel"
              className={`ama-exam-card${isActive ? " is-active" : ""}`}
              style={{
                "--exam-accent": exam.accent,
                "--exam-gradient": exam.gradient,
              }}
              onClick={() => handleSelectExam(exam.key)}
            >
              <div className="ama-exam-card-top">
                <span className="ama-exam-label">{exam.label}</span>
                <span className="ama-exam-dot" aria-hidden="true" />
              </div>
              <div className="ama-exam-count">
                {loading ? "—" : count.total}
              </div>
              <div className="ama-exam-sub">
                <span className={`ama-exam-chip${!isActive ? " is-pending" : ""}`}>
                  {loading ? "…" : `${count.pending} Pending`}
                </span>
                <span className={`ama-exam-chip${!isActive ? " is-approved" : ""}`}>
                  {loading ? "…" : `${count.approved} Approved`}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Exam Section */}
      <div
        id="ama-marks-panel"
        role="tabpanel"
        aria-label={`${activeExamMeta.label} exam marks`}
        className="ama-panel"
        style={{ "--exam-accent": activeExamMeta.accent }}
      >
        <div className="ama-section-heading">
          <div className="ama-section-title-wrap">
            <span className="ama-section-accent" aria-hidden="true" />
            <h3 className="ama-section-title">{activeExamMeta.label} Exam Marks</h3>
            <span className="ama-section-badge">
              {loading
                ? "Loading…"
                : `${filteredMarks.length} ${
                    filteredMarks.length === 1 ? "record" : "records"
                  }`}
            </span>
          </div>
          {!loading && activeCounts.total > 0 && (
            <span className="ama-section-summary">
              {activeCounts.pending} Pending · {activeCounts.approved} Approved ·{" "}
              {activeCounts.rejected} Rejected
            </span>
          )}
        </div>

        {/* Filter bar */}
        <div className="filter-bar ama-controls">
          <div className="ama-search-wrap">
            <span className="ama-search-icon" aria-hidden="true">
              🔍
            </span>
            <input
              className="ama-search-input"
              placeholder={`Search ${activeExamMeta.label} marks by name, roll, subject or class…`}
              value={searchTerm}
              onChange={handleSearchChange}
            />
          </div>

          <select
            className="ama-select"
            value={statusFilter}
            onChange={handleStatusChange}
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
          </select>

          <select
            className="ama-page-size-select"
            value={pageSize}
            onChange={handlePageSizeChange}
            aria-label="Records per page"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </select>

          <button type="button" onClick={fetchMarks} className="ama-refresh-btn">
            ↻ Refresh
          </button>
        </div>

        {/* Content */}
        {loading ? (
          <div className="ama-state-box">
            <p className="ama-state-title">Loading {activeExamMeta.label} marks…</p>
            <p className="ama-state-text" style={{ marginBottom: 0 }}>
              Fetching the latest records from the server.
            </p>
          </div>
        ) : examMarks.length === 0 ? (
          <div className="ama-state-box">
            <div className="ama-state-icon" aria-hidden="true">
              📋
            </div>
            <p className="ama-state-title">
              No marks found for the {activeExamMeta.label} exam
            </p>
            <p className="ama-state-text" style={{ marginBottom: 0 }}>
              Once teachers submit marks for {activeExamMeta.label}, they will appear here for review.
            </p>
          </div>
        ) : filteredMarks.length === 0 ? (
          <div className="ama-state-box">
            <div className="ama-state-icon" aria-hidden="true">
              🔎
            </div>
            <p className="ama-state-title">
              No {activeExamMeta.label} records match your filters
            </p>
            <p className="ama-state-text">
              Try changing your search term or selecting a different status.
            </p>
            <button
              type="button"
              className="ama-clear-btn"
              onClick={handleClearFilters}
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <>
            <div className="responsive-table-wrap ama-table-wrap">
              <table className="ama-table">
                <thead>
                  <tr>
                    <th>Student Name</th>
                    <th>Roll Number</th>
                    <th>Class</th>
                    <th>Section</th>
                    <th>Subject</th>
                    <th>Exam Type</th>
                    <th>Marks</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedMarks.map((m) => (
                    <tr key={m._id}>
                      <td>{m.studentName}</td>
                      <td>{m.rollNo}</td>
                      <td>{m.className}</td>
                      <td>{m.section}</td>
                      <td>{m.subject}</td>
                      <td>{m.examType || "—"}</td>
                      <td className="ama-marks-cell">{m.marks}</td>
                      <td>
                        <span style={statusBadgeStyle(m.status)}>{m.status}</span>
                      </td>
                      <td>
                        <div className="ama-action-group">
                          {m.status === "Pending" ? (
                            <>
                              <button
                                type="button"
                                className="ama-btn-approve"
                                disabled={updatingId === m._id || deletingId === m._id}
                                onClick={() => updateStatus(m._id, "Approved")}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="ama-btn-reject"
                                disabled={updatingId === m._id || deletingId === m._id}
                                onClick={() => updateStatus(m._id, "Rejected")}
                              >
                                Reject
                              </button>
                            </>
                          ) : (
                            <span className="ama-no-action">—</span>
                          )}
                          <button
                            type="button"
                            className="ama-btn-delete"
                            disabled={deletingId === m._id || updatingId === m._id}
                            onClick={() => deleteMark(m._id)}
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

            {/* Pagination */}
            <div className="ama-pagination">
              <span className="ama-pagination-info">
                Showing <strong>{startEntry}</strong>–<strong>{endEntry}</strong> of{" "}
                <strong>{filteredMarks.length}</strong> {activeExamMeta.label} records
              </span>

              {totalPages > 1 && (
                <div className="ama-pagination-controls" role="navigation" aria-label="Pagination">
                  <button
                    type="button"
                    className="ama-page-btn"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    Prev
                  </button>

                  {pageNumbers.map((page, index) =>
                    page === "..." ? (
                      <span key={`ellipsis-${index}`} className="ama-page-ellipsis">
                        …
                      </span>
                    ) : (
                      <button
                        key={page}
                        type="button"
                        className={`ama-page-btn${safePage === page ? " is-active" : ""}`}
                        aria-current={safePage === page ? "page" : undefined}
                        onClick={() => setCurrentPage(page)}
                      >
                        {page}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    className="ama-page-btn"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
