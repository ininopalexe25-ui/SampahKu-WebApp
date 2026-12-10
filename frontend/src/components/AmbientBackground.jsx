import React from 'react';

// Latar belakang animasi abstrak (aurora organik + gelombang kontur SVG + partikel bokeh halus).
// GPU-accelerated (transform/opacity), pointer-events: none, dan otomatis diam pada prefers-reduced-motion.
export default function AmbientBackground() {
  return (
    <div className="ambient-bg" aria-hidden="true">
      <div className="amb-blob b1" />
      <div className="amb-blob b2" />
      <div className="amb-blob b3" />

      <svg className="amb-waves" viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ambWave1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--amb-wave-a)" stopOpacity="0" />
            <stop offset="50%" stopColor="var(--amb-wave-a)" stopOpacity="1" />
            <stop offset="100%" stopColor="var(--amb-wave-a)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ambWave2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--amb-wave-b)" stopOpacity="0" />
            <stop offset="50%" stopColor="var(--amb-wave-b)" stopOpacity="1" />
            <stop offset="100%" stopColor="var(--amb-wave-b)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="amb-wave-path w1" d="M-120 260 C 240 160, 520 380, 900 240 C 1180 140, 1340 290, 1560 220" stroke="url(#ambWave1)" strokeWidth="1.8" fill="none" />
        <path className="amb-wave-path w2" d="M-120 540 C 300 440, 620 670, 1020 510 C 1260 410, 1380 560, 1560 490" stroke="url(#ambWave2)" strokeWidth="1.5" fill="none" />
        <path className="amb-wave-path w3" d="M-120 760 C 260 690, 580 840, 960 720 C 1220 640, 1380 770, 1560 700" stroke="url(#ambWave1)" strokeWidth="1.3" fill="none" />
      </svg>

      <div className="amb-grid" />
      <span className="amb-mote m1" />
      <span className="amb-mote m2" />
      <span className="amb-mote m3" />
      <span className="amb-mote m4" />
      <span className="amb-mote m5" />
      <span className="amb-mote m6" />
    </div>
  );
}
