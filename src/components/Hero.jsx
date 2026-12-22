import React, { Suspense, lazy, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import "./Hero.css";

const CampusScene3D = lazy(() => import("./CampusScene3D"));

export default function Hero() {
  const scrollProgressRef = useRef(0);
  const heroRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      const el = heroRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = Math.max(rect.height, 1);
      const progressed = Math.min(1, Math.max(0, -rect.top / total));
      scrollProgressRef.current = progressed;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <section ref={heroRef} id="home" className="hero">
      <Suspense fallback={<div className="campus-3d-host" aria-hidden="true"><div className="campus-3d-fallback" /></div>}>
        <CampusScene3D variant="hero" scrollProgressRef={scrollProgressRef} />
      </Suspense>

      <div className="hero-container">
        <div className="hero-content">
          <div className="hero-eyebrow">01 — BANU MATRIC HIGHER SECONDARY SCHOOL</div>
          <h1 className="hero-title">
            Nurturing Young Minds
            <br />
            for a <span>Brighter Tomorrow.</span>
          </h1>
          <p className="hero-subtitle">
            “Experience disciplined, forward-looking education grounded in care, academic rigor, and a living campus community.”
          </p>
          <div className="hero-buttons">
            <a href="#about" className="btn btn-primary">Explore Our Campus</a>
            <Link to="/login" className="btn btn-secondary">Portal Login</Link>
          </div>
        </div>
      </div>

      <div className="hero-scroll-cue" aria-hidden="true">
        <span>SCROLL</span>
        <div className="hero-scroll-line" />
      </div>
    </section>
  );
}
