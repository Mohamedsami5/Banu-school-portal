import React from "react";
import { Link } from "react-router-dom";
import "./Hero.css";

export default function Hero() {
  return (
    <section id="home" className="hero">
      <div className="hero-bg-photo" aria-hidden="true" />
      <div className="hero-bg-overlay" aria-hidden="true" />

      <div className="hero-container">
        <div className="hero-content">
          <h1 className="hero-title">Nurturing Young Minds for a Better Tomorrow</h1>
          <p className="hero-subtitle">
            Experience quality education with dedicated teachers, modern facilities, and a supportive learning community.
          </p>
          <div className="hero-buttons">
            <a href="#about" className="btn btn-primary">Explore Our School</a>
            <Link to="/login" className="btn btn-secondary">Portal Login</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
