import type { Config } from "tailwindcss";

export default {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#0a0e1a",
        surface: "#131826",
        "surface-2": "#1a2032",
        border: "#252b3d",
        text: "#e8eaf0",
        muted: "#8b91a8",
        accent: "#fbbf24",
        "accent-2": "#f59e0b",
        success: "#10b981",
        warning: "#f59e0b",
        danger: "#ef4444",
        fb: "#ffe000",
        "fb-dark": "#003e7e",
        gs: "#ffa500",
        "gs-dark": "#a90432",
        bjk: "#000000",
        "bjk-light": "#ffffff",
        ts: "#7b1838",
        "ts-dark": "#0f4d92",
      },
    },
  },
  plugins: [],
} satisfies Config;
