import React from "react";

const defaultStudentIcons = {
  overview: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  ),
  marks: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  ),
  attendance: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="m9 16 2 2 4-4" />
    </svg>
  ),
  homework: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 5h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z" />
      <path d="M7 9H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2" />
      <path d="M11 12h6M11 16h6" />
    </svg>
  ),
  events: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  ),
  announcements: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11v2a2 2 0 0 0 2 2h2l5 4V5L7 9H5a2 2 0 0 0-2 2z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    </svg>
  ),
  leave: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h6" />
    </svg>
  ),
  "change-password": (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  ),
  logout: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
};

const studentMenuItems = [
  { id: "overview", label: "Dashboard", color: "#121c33" },
  { id: "marks", label: "Marks", color: "#121c33" },
  { id: "attendance", label: "My Attendance", color: "#121c33" },
  { id: "homework", label: "Homework", color: "#121c33" },
  { id: "events", label: "Events & Achievements", color: "#121c33" },
  { id: "announcements", label: "Announcements", color: "#121c33" },
  { id: "leave", label: "Leave Application", color: "#121c33" },
  { id: "change-password", label: "Change Password", color: "#121c33" },
  { id: "logout", label: "Logout", color: "#b91c1c" },
];

export default function StudentSidebar({
  items = studentMenuItems,
  active,
  onNavigate,
  isCollapsed = false,
  isMobile = false,
  isOpen = false,
  onClose,
  mobileTitle = "Menu",
}) {
  const showLabels = isMobile || !isCollapsed;

  return (
    <>
      {isMobile && (
        <div
          className={`portal-sidebar-backdrop${isOpen ? " portal-sidebar-backdrop--open" : ""}`}
          onClick={onClose}
          aria-hidden="true"
        />
      )}
      <aside
        className={`portal-sidebar${isMobile && isOpen ? " portal-sidebar--open" : ""}`}
        style={{
          ...styles.card,
          width: isMobile ? undefined : (isCollapsed ? 76 : 244),
        }}
        aria-label={mobileTitle}
      >
        <div className="portal-sidebar-mobile-header">
          <span className="portal-sidebar-mobile-title">{mobileTitle}</span>
          <button
            type="button"
            className="portal-sidebar-close"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            ×
          </button>
        </div>

        <nav style={styles.nav}>
          {items.map((it) => {
            const isActive = active === it.id;
            const isLogout = it.id === "logout";
            const iconNode =
              it.icon ||
              defaultStudentIcons[it.id] ||
              (typeof it.label === "string" && it.label.trim()
                ? it.label.trim().slice(0, 1).toUpperCase()
                : "•");

            return (
              <div
                key={it.id}
                className={`sidebar-item portal-nav-item${isActive ? " is-active" : ""}${isLogout ? " is-logout" : ""}`}
                role="button"
                tabIndex={0}
                style={{
                  ...styles.item,
                  padding: showLabels ? "11px 12px" : "11px",
                  justifyContent: showLabels ? "flex-start" : "center",
                }}
                onClick={() => {
                  onNavigate(it.id);
                  if (isMobile && typeof onClose === "function") onClose();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onNavigate(it.id);
                    if (isMobile && typeof onClose === "function") onClose();
                  }
                }}
                title={!showLabels ? it.label : ""}
              >
                <span className="portal-nav-icon" aria-hidden="true">
                  {iconNode}
                </span>

                {showLabels && <span className="portal-nav-label">{it.label}</span>}
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

const styles = {
  card: {
    display: "flex",
    flexDirection: "column",
    flexShrink: 0,
  },
  nav: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  item: {
    display: "flex",
    alignItems: "center",
    gap: 11,
  },
};
