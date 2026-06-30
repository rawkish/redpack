import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        void:     "#0a0a0a",
        abyss:    "#0d0d0d",
        depth:    "#111111",
        surface:  "#161616",
        card:     "#1c1c1c",
        elevated: "#222222",
        // Primary accent: emerald green (matching screenshots)
        brand: {
          50:  "#ecfdf5",
          100: "#d1fae5",
          200: "#a7f3d0",
          300: "#6ee7b7",
          400: "#34d399",
          500: "#10b981",
          600: "#059669",
          700: "#047857",
          800: "#065f46",
          900: "#064e3b",
        },
        // Secondary accent: electric blue
        accent: {
          400: "#38bdf8",
          500: "#0ea5e9",
          600: "#0284c7",
        },
        // Status / severity
        severity: {
          critical: "#ef4444",
          high:     "#f97316",
          medium:   "#f59e0b",
          low:      "#3b82f6",
          info:     "#6366f1",
        },
        neon: {
          green: "#10b981",
          amber: "#f59e0b",
          red:   "#ef4444",
          blue:  "#3b82f6",
          orange:"#f97316",
        },
      },
      fontFamily: {
        sans:    ["var(--font-inter)", "system-ui", "sans-serif"],
        mono:    ["var(--font-mono)", "monospace"],
        display: ["var(--font-outfit)", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "grid-pattern":  "linear-gradient(rgba(16,185,129,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(16,185,129,0.03) 1px, transparent 1px)",
        "mesh-gradient": "radial-gradient(at 40% 20%, rgba(16,185,129,0.08) 0px, transparent 50%), radial-gradient(at 80% 0%, rgba(14,165,233,0.05) 0px, transparent 50%)",
        "hero-glow":     "radial-gradient(ellipse 80% 50% at 50% -20%, rgba(16,185,129,0.2), transparent)",
      },
      boxShadow: {
        "glow-brand":  "0 0 30px rgba(16,185,129,0.25), 0 0 60px rgba(16,185,129,0.08)",
        "glow-sm":     "0 0 15px rgba(16,185,129,0.2)",
        "glow-red":    "0 0 20px rgba(239,68,68,0.3)",
        "glow-orange": "0 0 20px rgba(249,115,22,0.3)",
        "card":        "0 1px 3px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.03)",
        "card-hover":  "0 8px 24px rgba(0,0,0,0.4), 0 0 0 1px rgba(16,185,129,0.15)",
      },
      animation: {
        "pulse-slow":  "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "spin-slow":   "spin 4s linear infinite",
        "float":       "float 6s ease-in-out infinite",
        "glow-pulse":  "glowPulse 2s ease-in-out infinite",
        "scan-line":   "scanLine 2.5s linear infinite",
        "shimmer":     "shimmer 2s linear infinite",
        "radar":       "radar 2s linear infinite",
        "slide-in-right": "slideInRight 0.35s cubic-bezier(0.16,1,0.3,1) forwards",
        "slide-in-up":    "slideInUp 0.3s cubic-bezier(0.16,1,0.3,1) forwards",
        "fade-in":        "fadeIn 0.25s ease forwards",
      },
      keyframes: {
        float:       { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-8px)" } },
        glowPulse:   { "0%,100%": { opacity: "1" }, "50%": { opacity: "0.5" } },
        scanLine:    { "0%": { top: "0%", opacity:"0.8" }, "100%": { top: "100%", opacity:"0" } },
        shimmer:     { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
        radar:       { from: { transform: "rotate(0deg)" }, to: { transform: "rotate(360deg)" } },
        slideInRight:{ from: { opacity:"0", transform:"translateX(20px)" }, to: { opacity:"1", transform:"translateX(0)" } },
        slideInUp:   { from: { opacity:"0", transform:"translateY(12px)" }, to: { opacity:"1", transform:"translateY(0)" } },
        fadeIn:      { from: { opacity:"0" }, to: { opacity:"1" } },
      },
    },
  },
  plugins: [],
};
export default config;
