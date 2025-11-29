import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./pages/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}", "./app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: "#0a0a0f",
          secondary: "#12121a",
          tertiary: "#1a1a24",
          elevated: "#22222e"
        },
        accent: {
          DEFAULT: "#ff6b4a",
          hover: "#ff8266",
          muted: "rgba(255, 107, 74, 0.15)"
        },
        cyan: {
          DEFAULT: "#00d4ff",
          muted: "rgba(0, 212, 255, 0.15)"
        },
        success: {
          DEFAULT: "#00e676",
          muted: "rgba(0, 230, 118, 0.15)"
        },
        warning: {
          DEFAULT: "#ffab00",
          muted: "rgba(255, 171, 0, 0.15)"
        },
        error: {
          DEFAULT: "#ff5252",
          muted: "rgba(255, 82, 82, 0.15)"
        },
        text: {
          primary: "#ffffff",
          secondary: "#a0a0b0",
          muted: "#6b6b7b"
        },
        border: {
          DEFAULT: "rgba(255, 255, 255, 0.08)",
          hover: "rgba(255, 255, 255, 0.15)"
        }
      },
      fontFamily: {
        sans: ["Outfit", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"]
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "10px",
        lg: "16px",
        xl: "24px"
      },
      boxShadow: {
        sm: "0 2px 8px rgba(0, 0, 0, 0.3)",
        DEFAULT: "0 4px 20px rgba(0, 0, 0, 0.4)",
        lg: "0 8px 40px rgba(0, 0, 0, 0.5)",
        glow: "0 0 40px rgba(255, 107, 74, 0.2)",
        "glow-cyan": "0 0 40px rgba(0, 212, 255, 0.2)"
      },
      animation: {
        "fade-in": "fadeIn 0.4s ease-out forwards",
        "fade-in-up": "fadeInUp 0.6s ease-out forwards",
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
        shimmer: "shimmer 1.5s infinite"
      },
      keyframes: {
        fadeIn: {
          from: {
            opacity: "0",
            transform: "translateY(12px)"
          },
          to: {
            opacity: "1",
            transform: "translateY(0)"
          }
        },
        fadeInUp: {
          from: {
            opacity: "0",
            transform: "translateY(30px)"
          },
          to: {
            opacity: "1",
            transform: "translateY(0)"
          }
        },
        "pulse-glow": {
          "0%, 100%": {
            boxShadow: "0 0 20px rgba(255, 107, 74, 0.3)"
          },
          "50%": {
            boxShadow: "0 0 40px rgba(255, 107, 74, 0.5)"
          }
        },
        shimmer: {
          "0%": {
            backgroundPosition: "-200% 0"
          },
          "100%": {
            backgroundPosition: "200% 0"
          }
        }
      }
    }
  },
  plugins: []
};
export default config;