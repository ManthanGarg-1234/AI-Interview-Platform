/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--cp-font-sans)'],
        display: ['var(--cp-font-display)'],
        mono: ['var(--cp-font-mono)'],
      },
      colors: {
        brand: {
          50:  '#FFF9EF',
          100: '#F7EBD6',
          200: '#EED7B1',
          300: '#E8BD7B',
          400: '#DFA747',
          500: '#D99A32',
          600: '#C58522',
          700: '#A96A1C',
          800: '#79502A',
          900: '#4F362A',
          950: '#292321',
        },
        accent: {
          50:  '#F9EEE8',
          100: '#F2DDD0',
          200: '#E8BCA2',
          300: '#D99674',
          400: '#C87950',
          500: '#A75E3B',
          600: '#80462F',
        },
        surface: {
          DEFAULT: 'rgb(var(--cp-canvas) / <alpha-value>)',
          card: 'rgb(var(--cp-surface) / <alpha-value>)',
          elevated: 'rgb(var(--cp-surface-elevated) / <alpha-value>)',
          border: 'rgb(var(--cp-border) / <alpha-value>)',
          hover: 'rgb(var(--cp-hover) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'var(--cp-text)',
          muted: 'var(--cp-text-muted)',
          subtle: 'var(--cp-text-subtle)',
        },
      },
      boxShadow: {
        card: 'var(--cp-shadow-sm)',
        elevated: 'var(--cp-shadow-md)',
        dialog: 'var(--cp-shadow-lg)',
      },
      animation: {
        'fade-in': 'cpFadeIn 0.25s ease-out',
      },
      keyframes: {
        cpFadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
      },
    },
  },
  plugins: [],
};
