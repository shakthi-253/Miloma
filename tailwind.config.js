/** Miloma brand colours (blue / purple / marigold from the Miloma logo) on the CattleCare layout system. */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef5ff', 100: '#dbe9ff', 200: '#bcd5ff', 300: '#8db9ff', 400: '#4f93ff',
          500: '#0d6efd', 600: '#0b5ed7', 700: '#0b4fc4', 800: '#143f9c', 900: '#1e3a8a',
        },
        violet: { 50: '#f5f0ff', 100: '#ece4fd', 500: '#7c3aed', 600: '#6d28d9', 700: '#5b21b6' },
        marigold: { 50: '#fff8e6', 100: '#fff1cf', 500: '#f6b02a', 600: '#c98408' },
      },
      fontFamily: {
        display: ['"Baloo Thambi 2"', '"Noto Sans Tamil"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', '"Segoe UI"', '"Noto Sans Tamil"', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
