import React, { useState } from "react";
import { Link } from "react-router-dom";
import "./Navbar.css";
import BanuLogo from "./BanuLogo";

export default function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleMobileMenu = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };

  return (
    <nav className="navbar">
      <div className="navbar-container">
        {/* Logo and portal name */}
        <Link to="/" className="navbar-brand">
          <div className="navbar-logo">
            <BanuLogo size={38} tone="light" />
          </div>
          <span className="school-name">BANU School Portal</span>
        </Link>

        {/* Mobile Menu Toggle */}
        <button
          className={`mobile-menu-toggle ${mobileMenuOpen ? "active" : ""}`}
          onClick={toggleMobileMenu}
          aria-label="Toggle mobile menu"
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        {/* Navigation Menu */}
        <div className={`navbar-menu ${mobileMenuOpen ? "active" : ""}`}>
          <ul className="navbar-items">
            <li>
              <Link to="/" className="nav-link">
                Home
              </Link>
            </li>
            <li>
              <a href="#academics" className="nav-link">
                Academics
              </a>
            </li>
            <li>
              <a href="#achievements" className="nav-link">
                Achievements
              </a>
            </li>
            <li>
              <a href="#admissions" className="nav-link">
                Admissions
              </a>
            </li>
            <li>
              <a href="#campus-life" className="nav-link">
                Campus Life
              </a>
            </li>
            <li>
              <a href="#contact" className="nav-link">
                Contact
              </a>
            </li>
          </ul>

          {/* Login Button */}
          <Link to="/login" className="login-button">
            Login
          </Link>
        </div>
      </div>
    </nav>
  );
}
