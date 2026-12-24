import React, { useEffect, useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import { API_BASE } from "../config/api";
import useIsMobile from "../hooks/useIsMobile";

export default function TeacherLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const [teacher, setTeacher] = useState(null);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMobileMenuOpen || !isMobile) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobileMenuOpen, isMobile]);

  useEffect(() => {
    const s = localStorage.getItem("user");
    if (!s) {
      navigate("/login");
      return;
    }
    try {
      const u = JSON.parse(s);
      if (u.role !== "teacher") {
        // send non-teachers to admin or login
        navigate("/login");
        return;
      }
      setTeacher(u);
      
      // Fetch latest teacher data to check profileCompleted status
      const teacherId = u._id || u.id;
      if (teacherId) {
        fetch(`${API_BASE}/teacher/profile/${teacherId}`)
          .then(res => res.json().catch(() => null))
          .then(data => {
            if (data && data.profileCompleted !== undefined) {
              const updatedUser = { ...u, profileCompleted: data.profileCompleted };
              setTeacher(updatedUser);
              localStorage.setItem("user", JSON.stringify(updatedUser));
            }
          })
          .catch(err => console.error("Failed to fetch profile status:", err));
      }
    } catch (err) {
      console.error(err);
      navigate("/login");
    }
  }, [navigate]);

  function handleLogout() {
    localStorage.removeItem("user");
    navigate("/login");
  }

  // Build menu items - Profile appears before Logout
  const menuItems = [
    { id: "dashboard", label: "Dashboard", color: "#667eea" },
    { id: "feedback", label: "Feedback & Remarks", color: "#6b7280" },
    { id: "classes", label: "Assign Classes", color: "#4facfe" },
    { id: "marks", label: "Student Marks", color: "#43e97b" },
    { id: "attendance", label: "Attendance", color: "#2d5a3f" },
    { id: "homework", label: "Homework", color: "#fa709a" },
    { id: "homework-submissions", label: "Homework Submissions", color: "#f59e0b" },
    { id: "leave-requests", label: "Leave Requests", color: "#0ea5e9" },
    { id: "profile", label: "Profile", color: "#22c55e" },
    { id: "change-password", label: "Change Password", color: "#2563eb" },
    { id: "logout", label: "Logout", color: "#ef5350" },
  ];

  const getActive = () => {
    const p = location.pathname.replace(/\/$/, "");
    if (p.endsWith("/teacher") || p.endsWith("/teacher/dashboard") || p === "/teacher") return "dashboard";
    if (p.includes("/teacher/feedback")) return "feedback";
    if (p.includes("/teacher/assign-classes")) return "classes";
    if (p.includes("/teacher/marks") || p.includes("/teacher/enter-marks")) return "marks";
    if (p.includes("/teacher/attendance")) return "attendance";
    if (p.includes("/teacher/homework-submissions")) return "homework-submissions";
    if (p.includes("/teacher/homework")) return "homework";
    if (p.includes("/teacher/leave-requests")) return "leave-requests";
    if (p.includes("/teacher/profile")) return "profile";
    if (p.includes("/teacher/change-password")) return "change-password";
    return "dashboard";
  };

  const handleNavigate = (id) => {
    if (id === "logout") return handleLogout();
    if (id === "dashboard") return navigate("/teacher/dashboard");
    if (id === "feedback") return navigate("/teacher/feedback");
    if (id === "classes") return navigate("/teacher/assign-classes");
    if (id === "marks") return navigate("/teacher/marks");
    if (id === "attendance") return navigate("/teacher/attendance");
    if (id === "homework") return navigate("/teacher/homework");
    if (id === "homework-submissions") return navigate("/teacher/homework-submissions");
    if (id === "leave-requests") return navigate("/teacher/leave-requests");
    if (id === "profile") return navigate("/teacher/profile");
    if (id === "change-password") return navigate("/teacher/change-password");
  };

  return (
    <div className="portal-shell" style={styles.appRoot}>
      <Header
        title="Teacher Portal"
        onLogout={handleLogout}
        admin={teacher}
        onToggleSidebar={() => {
          if (isMobile) setIsMobileMenuOpen((prev) => !prev);
          else setIsCollapsed((prev) => !prev);
        }}
      />
      <div className="portal-body portal-body--teacher">
        <Sidebar
          items={menuItems}
          active={getActive()}
          isCollapsed={isCollapsed}
          isMobile={isMobile}
          isOpen={isMobile && isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          mobileTitle="Teacher Menu"
          onNavigate={handleNavigate}
        />
        <main className="portal-main portal-main--teacher">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

const styles = {
  appRoot: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    background: "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)",
  },
  container: {
    display: "flex",
    flex: 1,
    height: "calc(100vh - 64px)",
    overflow: "hidden",
  },
  main: {
    flex: 1,
    padding: 32,
    overflow: "auto",
    background: "#f8f9ff",
  },
};
