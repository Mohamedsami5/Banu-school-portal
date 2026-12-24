import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import DashboardOverview from "./DashboardOverview";
import ManageTeachers from "./ManageTeachers";
import ManageStudents from "./ManageStudents";
import ManageParents from "./ManageParents";
import Announcements from "./Announcements";
import EventsAchievements from "./EventsAchievements";
import AdminMarksApproval from "./AdminMarksApproval"; 
import AdminAttendance from "./attendance/AdminAttendance";
import LeaveRequests from "./LeaveRequests";
import ChangePasswordCard from "../components/ChangePasswordCard";
import useIsMobile from "../hooks/useIsMobile";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [page, setPage] = useState("overview");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isMobileMenuOpen || !isMobile) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMobileMenuOpen, isMobile]);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (!storedUser) {
      navigate("/login");
      return;
    }

    try {
      const user = JSON.parse(storedUser);
      if (user.role !== "admin") {
        navigate("/teacher/dashboard");
        return;
      }
      setAdmin(user);
    } catch (err) {
      navigate("/login");
    }
    setLoading(false);
  }, [navigate]);

  function handleLogout() {
    localStorage.removeItem("user");
    navigate("/login");
  }

  if (loading) {
    return <div style={styles.loading}>Loading...</div>;
  }

  function renderMain() {
    switch (page) {
      case "teachers":
        return <ManageTeachers />;
      case "students":
        return <ManageStudents />;
      case "parents":
        return <ManageParents />;
      case "announcements":
        return <Announcements />;
      case "events":
        return <EventsAchievements />;
      case "leave-requests":
        return <LeaveRequests />;
      case "marks":                        
        return <AdminMarksApproval />;
      case "attendance":
        return <AdminAttendance admin={admin} />;
      case "change-password":
        return (
          <ChangePasswordCard
            user={admin}
            title="Change Password"
            subtitle="Use your current admin password to create a new one."
          />
        );
      default:
        return <DashboardOverview onNavigate={(id) => setPage(id)} />;
    }
  }

  return (
    <div className="portal-shell" style={styles.appRoot}>
      <Header
        title="Admin Dashboard"
        onLogout={handleLogout}
        admin={admin}
        onToggleSidebar={() => {
          if (isMobile) setIsMobileMenuOpen((prev) => !prev);
          else setIsSidebarCollapsed((prev) => !prev);
        }}
      />

      <div className="portal-body" style={styles.container}>
        <Sidebar
          active={page}
          isCollapsed={isSidebarCollapsed}
          isMobile={isMobile}
          isOpen={isMobile && isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
          mobileTitle="Admin Menu"
          onNavigate={(id) => {
            if (id === "logout") {
              handleLogout();
              return;
            }
            setPage(id);
          }}
        />

        <main className="portal-main">{renderMain()}</main>
      </div>
    </div>
  );
}

const styles = {
  appRoot: {
    display: "flex",
    flexDirection: "column",
    width: "100%",
    minHeight: "100vh",
    backgroundColor: "#f5f7fa",
  },
  container: {
    display: "flex",
    flex: 1,
  },
  main: {
    flex: 1,
    padding: "20px",
    overflowY: "auto",
  },
  loading: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100vh",
    fontSize: "18px",
    color: "#6b7280",
  },
};
