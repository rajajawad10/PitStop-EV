import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-orbitron)", "Segoe UI", "system-ui", "sans-serif"],
      },
      colors: {
        pit: {
          green: "#0A9D00",
          neon: "#39FF14",
          danger: "#E5001F",
          warn: "#FF8A00",
        },
      },
    },
  },
  plugins: [],
};
export default config;
