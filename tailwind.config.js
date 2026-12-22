// The old violet, purple and indigo classes, and Tailwind's own blue, all point at the room's blue.
const roomBlue = {
  50: '#eef4ff', 100: '#dfe9ff', 200: '#c2d5ff', 300: '#9bbcff', 400: '#6f9bff', 500: '#2f6df0',
  600: '#0b4cc4', 700: '#093d9f', 800: '#062a78', 900: '#061f58', 950: '#06122f',
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        blue: roomBlue, indigo: roomBlue, violet: roomBlue, purple: roomBlue,
        // shadcn tokens — used by Card, Button, Badge etc.
        positive: 'var(--meter-green)',
        caution: 'var(--meter-amber)',
        negative: 'var(--meter-red)',
        'info-strong': 'var(--meter-blue)',
        border:      "hsl(var(--border))",
        input:       "hsl(var(--input))",
        ring:        "hsl(var(--ring))",
        background:  "hsl(var(--background))",
        foreground:  "hsl(var(--foreground))",
        primary: {
          DEFAULT:    "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT:    "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT:    "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT:    "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT:    "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT:    "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },

        // Landing page (seamless-sign-in) tokens
        brand: {
          DEFAULT: "hsl(var(--brand))",
          foreground: "hsl(var(--brand-foreground))",
          glow: "hsl(var(--brand-glow))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ['Archivo Variable', 'Arial', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        display: ['Archivo Variable', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        soft: "var(--shadow-soft)",
        elevated: "var(--shadow-elevated)",
        glow: "var(--shadow-glow)",
      },
    },
  },
  plugins: [
    require("tailwindcss-animate"),
  ],
};
