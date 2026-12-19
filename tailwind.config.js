module.exports = {
  content: ['./docs/**/*.html', './src/assets/app.js'],
  theme: {
    extend: {
      colors: {
        cream: '#fbf6ef',
        ink: '#2b2a28',
        coral: { DEFAULT: '#e0674b', dark: '#c4513a' },
        pine: { DEFAULT: '#2f5d50', light: '#e4efe9' },
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
        display: ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
      },
    },
  },
  plugins: [],
};
