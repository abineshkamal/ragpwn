/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ['"JetBrains Mono"', 'monospace'],
        sans: ['"IBM Plex Sans"', 'sans-serif'],
      },
      colors: {
        terminal: {
          bg:      '#0d1117',
          surface: '#161b22',
          border:  '#30363d',
          text:    '#e6edf3',
          dim:     '#8b949e',
          red:     '#ff4444',
          green:   '#3fb950',
          yellow:  '#d29922',
          blue:    '#58a6ff',
          purple:  '#bc8cff',
        }
      }
    }
  },
  plugins: []
}
