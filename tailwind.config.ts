import type { Config } from "tailwindcss";

/** Kleuren staan als OKLCH-kanalen in index.css; hier krijgen ze alleen een naam. */
const c = (name: string) => `oklch(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: { center: true, padding: "1rem", screens: { "2xl": "1400px" } },
    extend: {
      fontFamily: {
        sans: ["Archivo Variable", "system-ui", "sans-serif"],
      },
      colors: {
        paper: c("paper"),
        sheet: c("sheet"),
        press: c("press"),
        ink: { DEFAULT: c("ink"), weak: c("ink-weak") },
        steel: c("steel"),
        hair: c("hair"),

        arancio: c("arancio"),
        blu: c("blu"),
        lilla: c("lilla"),
        giallo: c("giallo"),
        celeste: c("celeste"),
        bruno: c("bruno"),
        tramgroen: c("tramgroen"),

        goed: { DEFAULT: c("goed"), tint: c("goed-tint") },
        stempel: c("stempel"),
        fout: { DEFAULT: c("fout"), tint: c("fout-tint") },

        // Namen die de overgebleven shadcn-onderdelen (meldingen, tooltip) gebruiken.
        background: c("sheet"),
        foreground: c("ink"),
        border: c("hair"),
        input: c("hair"),
        ring: c("blu"),
        primary: { DEFAULT: c("ink"), foreground: c("sheet") },
        secondary: { DEFAULT: c("paper"), foreground: c("ink") },
        destructive: { DEFAULT: c("fout"), foreground: c("sheet") },
        muted: { DEFAULT: c("paper"), foreground: c("ink-weak") },
        accent: { DEFAULT: c("paper"), foreground: c("ink") },
        popover: { DEFAULT: c("sheet"), foreground: c("ink") },
        card: { DEFAULT: c("sheet"), foreground: c("ink") },
      },
      borderRadius: {
        // Borden hebben krappe hoeken. Alleen haltes en lijnbadges zijn rond.
        sign: "10px",
        key: "8px",
        bar: "4px",
        lg: "10px",
        md: "8px",
        sm: "4px",
      },
      fontSize: {
        // Vaste maten: een app wordt gebruikt op één afstand.
        xs: ["13px", "18px"],
        sm: ["14.5px", "20px"],
        base: ["16px", "24px"],
        lg: ["18px", "25px"],
        xl: ["21px", "27px"],
        "2xl": ["26px", "31px"],
        "3xl": ["33px", "37px"],
        "4xl": ["42px", "44px"],
      },
      transitionTimingFunction: { out: "cubic-bezier(0.22, 1, 0.36, 1)" },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
