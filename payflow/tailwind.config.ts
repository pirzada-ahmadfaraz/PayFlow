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
      fontSize: {
        "display-xl": ["4.5rem", {
          lineHeight: "1.1",
          letterSpacing: "-0.03em"
        }],
        "display-lg": ["3.5rem", {
          lineHeight: "1.1",
          letterSpacing: "-0.02em"
        }],
        "display-md": ["2.5rem", {
          lineHeight: "1.2",
          letterSpacing: "-0.02em"
        }],
        "display-sm": ["2rem", {
          lineHeight: "1.2",
          letterSpacing: "-0.01em"
        }]
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "10px",
        lg: "16px",
        xl: "24px",
        "2xl": "32px"
      },
      boxShadow: {
        sm: "0 2px 8px rgba(0, 0, 0, 0.3)",
        DEFAULT: "0 4px 20px rgba(0, 0, 0, 0.4)",
        lg: "0 8px 40px rgba(0, 0, 0, 0.5)",
        glow: "0 0 40px rgba(255, 107, 74, 0.2)",
        "glow-cyan": "0 0 40px rgba(0, 212, 255, 0.2)",
        "glow-lg": "0 0 60px rgba(255, 107, 74, 0.3)"
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-accent": "linear-gradient(135deg, #ff6b4a 0%, #ff8a65 100%)",
        "gradient-dark": "linear-gradient(180deg, #12121a 0%, #0a0a0f 100%)",
        "grid-pattern": `linear-gradient(rgba(255, 255, 255, 0.02) 1px, transparent 1px),
                         linear-gradient(90deg, rgba(255, 255, 255, 0.02) 1px, transparent 1px)`
      },
      animation: {
        "fade-in": "fadeIn 0.4s ease-out forwards",
        "fade-in-up": "fadeInUp 0.6s ease-out forwards",
        "slide-in": "slideInRight 0.4s ease-out forwards",
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
        float: "float 4s ease-in-out infinite",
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
        slideInRight: {
          from: {
            opacity: "0",
            transform: "translateX(-20px)"
          },
          to: {
            opacity: "1",
            transform: "translateX(0)"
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
        float: {
          "0%, 100%": {
            transform: "translateY(0)"
          },
          "50%": {
            transform: "translateY(-10px)"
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
      },
      spacing: {
        "18": "4.5rem",
        "88": "22rem",
        "128": "32rem"
      }
    }
  },
  plugins: []
};
export default config;