const {
  default: flattenColorPalette,
} = require("tailwindcss/lib/util/flattenColorPalette");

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
      backgroundImage: {
        "brand-gradient": "var(--gradient-brand)",
        hero: "var(--gradient-hero)",
      },
      boxShadow: {
        soft: "var(--shadow-soft)",
        elevated: "var(--shadow-elevated)",
        glow: "var(--shadow-glow)",
      },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up":   { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
        fadeUp:   { "0%": { opacity:"0", transform:"translateY(16px)" }, "100%": { opacity:"1", transform:"translateY(0)" } },
        blink:    { "0%,50%": { opacity:"1" }, "51%,100%": { opacity:"0" } },
        marquee:  { "0%": { transform:"translateX(0)" }, "100%": { transform:"translateX(-50%)" } },
        marqueeReverse: { "0%": { transform: "translateX(-50%)" }, "100%": { transform: "translateX(0)" } },
        aurora: {
          from: {
            backgroundPosition: "50% 50%, 50% 50%",
          },
          to: {
            backgroundPosition: "350% 50%, 350% 50%",
          },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up":   "accordion-up 0.2s ease-out",
        fadeUp:  "fadeUp 0.5s ease both",
        blink:   "blink 1s infinite",
        marquee: "marquee 28s linear infinite",
        "marquee-reverse": "marqueeReverse 28s linear infinite",
        aurora: "aurora 60s linear infinite",
      },
    },
  },
  plugins: [
    require("tailwindcss-animate"),
    addVariablesForColors,
  ],
};

function addVariablesForColors({ addBase, theme }) {
  let allColors = flattenColorPalette(theme("colors"));
  let newVars = Object.fromEntries(
    Object.entries(allColors).map(([key, val]) => [`--${key}`, val])
  );

  addBase({
    ":root": newVars,
  });
}
