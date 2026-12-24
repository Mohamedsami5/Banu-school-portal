import React from "react";
import BanuLogo from "./BanuLogo";

export default function Header({ title, onLogout, admin, onToggleSidebar }) {
  return (
    <header className="portal-header">
      <div className="portal-header-left">
        {typeof onToggleSidebar === "function" && (
          <button
            type="button"
            className="hamburger-button"
            style={styles.hamburger}
            onClick={onToggleSidebar}
            aria-label="Toggle navigation menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
        )}
        <div className="portal-header-logo" aria-hidden="true">
          <BanuLogo size={32} tone="light" />
        </div>
        <h1 className="portal-header-title">{title}</h1>
      </div>
      <div className="portal-header-right">
        {admin?.email && (
          <div className="portal-header-email" title={admin.email}>
            {admin.email}
          </div>
        )}
        {typeof onLogout === "function" && (
          <button type="button" className="logout-button portal-header-logout" onClick={onLogout}>
            Logout
          </button>
        )}
      </div>
    </header>
  );
}

const styles = {
  hamburger: {
    background: "rgba(255, 255, 255, 0.14)",
    border: "1px solid rgba(255, 255, 255, 0.18)",
    borderRadius: 8,
    padding: 8,
    cursor: "pointer",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transition: "all 0.2s ease",
  },
};
