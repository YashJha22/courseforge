/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        serif: ['Newsreader', 'Georgia', 'Cambria', '"Times New Roman"', 'Times', 'serif'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Menlo', 'Monaco', 'Courier New', 'monospace'],
      },
      colors: {
        background: '#F6F2EA',
        surface: '#EFE9DD',
        surfaceHover: '#E7E0D2',
        surfaceElevated: '#E3DCD0',
        borderSubtle: '#E1DBD0',
        borderStrong: '#BCB7AE',
        parchment: {
          50: '#FAF8F4',
          100: '#F6F2EA',
          200: '#EFE9DD',
          300: '#E1DBD0',
          400: '#BCB7AE',
          500: '#948B83',
          600: '#6B655B',
          700: '#4A453E',
          800: '#262522',
          900: '#1B1A17',
        },
        oxblood: {
          DEFAULT: '#7A2E2A',
          hover: '#672623',
          light: '#F8ECEB',
        },
      },
      borderRadius: {
        'card': '0px',
        'subtle': '2px',
      }
    },
  },
  plugins: [],
}
