export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-main)"],
        display: ["var(--font-display)"],
      },
      boxShadow: {
        line: "0 1px 0 rgba(15, 23, 42, 0.08)",
        panel: "0 22px 70px rgba(31, 41, 55, 0.12)",
      },
    },
  },
  plugins: [],
};
