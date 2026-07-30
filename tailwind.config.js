/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Cards/panels: remaps Tailwind `white` so dark mode surfaces follow --color-surface
        white: "rgb(var(--color-surface) / <alpha-value>)",
        cream: "rgb(var(--color-cream) / <alpha-value>)",
        rose: {
          DEFAULT: "rgb(var(--color-rose) / <alpha-value>)",
          dark: "rgb(var(--color-rose-dark) / <alpha-value>)",
          light: "rgb(var(--color-rose-light) / <alpha-value>)",
        },
        sage: {
          DEFAULT: "rgb(var(--color-sage) / <alpha-value>)",
          dark: "rgb(var(--color-sage-dark) / <alpha-value>)",
          light: "rgb(var(--color-sage-light) / <alpha-value>)",
        },
        charcoal: "rgb(var(--color-charcoal) / <alpha-value>)",
        muted: "rgb(var(--color-muted) / <alpha-value>)",
        gold: "rgb(var(--color-gold) / <alpha-value>)",
        surface: "rgb(var(--color-surface) / <alpha-value>)",
        // True white for icons/text on rose/sage buttons
        inverse: "rgb(var(--color-inverse) / <alpha-value>)",
      },
      fontFamily: {
        display: ["var(--font-playfair)", "Georgia", "serif"],
        nav: ["var(--font-cormorant)", "var(--font-playfair)", "Georgia", "serif"],
        sans: ["var(--font-dm-sans)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "16px",
      },
      backdropBlur: {
        '3xl': '64px',
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      animation: {
        'fade-up': 'fade-up 0.5s ease-out both',
        'blob': 'blob-drift 12s ease-in-out infinite',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'blob-drift': {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(18px, -22px) scale(1.06)' },
          '66%': { transform: 'translate(-14px, 14px) scale(0.95)' },
        },
      },
    },
  },
  plugins: [],
};
