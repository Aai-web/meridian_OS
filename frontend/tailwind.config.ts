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
        canvas: "#F9F8F6",
        surface: "#FFFFFF",
        ink: "#141413",
        muted: "#6B6A66",
        hairline: "#E6E4DF",
        emerald: {
          DEFAULT: "#0F766E",
          50: "#F0FDF9",
          100: "#CCFBF1",
          700: "#0F766E",
          800: "#115E59",
        },
        amber: {
          DEFAULT: "#D97706",
          50: "#FFFBEB",
          700: "#B45309",
        },
        crimson: {
          DEFAULT: "#DC2626",
          50: "#FEF2F2",
          700: "#B91C1C",
        },
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        panel: "8px",
        pill: "6px",
      },
      boxShadow: {
        instrument: "0 1px 2px rgba(20, 20, 19, 0.04)",
      },
    },
  },
  plugins: [],
};

export default config;
