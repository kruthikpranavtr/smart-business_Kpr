/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eff6ff',
          100: '#dbebfe',
          200: '#bfdcfe',
          300: '#93c4fd',
          400: '#60a8fa',
          500: '#3b92f6', // Bright Blue
          600: '#2581eb', // Primary Royal Blue
          700: '#1d74d8',
          800: '#1e62af',
          900: '#1e508a',
          950: '#0f1c2a',
        },
        accent: {
          50: '#f0f7ff',
          100: '#e0eefe',
          200: '#bad9fd',
          300: '#fcb07d',
          400: '#f88538',
          500: '#e9660e', // Sky Blue
          600: '#025ec7',
          700: '#034da1',
        },
        dark: {
          bg: '#0a131d',
          surface: '#0f1c2a',
          card: '#1e2c3b',
          border: '#334155',
          hover: '#1e2c3b'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 4s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        }
      }
    },
  },
  plugins: [],
};
