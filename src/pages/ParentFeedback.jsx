import React, { useEffect, useState } from "react";
import Header from "../components/Header";
import { API_BASE } from "../config/api";

export default function ParentFeedback() {
  const [parent, setParent] = useState(null);
  const [feedbacks, setFeedbacks] = useState([]);

  useEffect(() => {
    const s = localStorage.getItem("user");
    if (!s) return;
    try {
      const u = JSON.parse(s);
      if (u.role !== "parent") return;
      setParent(u);
      loadFeedback(u._id);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const loadFeedback = async (parentId) => {
    try {
      const res = await fetch(`${API_BASE}/feedback/parent/${parentId}`);
      const data = await res.json();
      setFeedbacks(data || []);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="portal-shell" style={{ background: "#f5f7fa" }}>
      <Header title="Parent Feedback" admin={parent} />
      <main className="portal-main">
        <div className="section-card" style={{ background: "#fff", borderRadius: 16, padding: 24, boxShadow: "0 4px 16px rgba(102, 126, 234, 0.08)", maxWidth: 960, margin: "0 auto" }}>
          <h2 className="page-title" style={{ marginBottom: 16, color: "#213547" }}>Teacher Feedback for Your Child</h2>
          {feedbacks.length === 0 ? (
            <div style={{ color: "#6b7280", fontSize: 14 }}>No feedback available.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {feedbacks.map((f) => (
                <div key={f._id} style={{ border: "1px solid #e5e7eb", borderRadius: 12, padding: 14, background: "#f9fafb", overflowWrap: "anywhere" }}>
                  <div><strong>Subject:</strong> {f.subject || "—"} — <strong>Class:</strong> {f.class} {f.section}</div>
                  <div style={{ marginTop: 6 }}><strong>Feedback:</strong> {f.feedback}</div>
                  {f.remarks ? <div style={{ marginTop: 6 }}><strong>Remarks:</strong> {f.remarks}</div> : null}
                  <div style={{ marginTop: 6, fontSize: 12, color: "#6b7280" }}>From teacher: {String(f.teacherId)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
