/** Design tokens live here: CSS variables power seamless light and dark modes. */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: 'rgb(var(--color-paper) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        ink: 'rgb(var(--color-ink) / <alpha-value>)',
        muted: 'rgb(var(--color-muted) / <alpha-value>)',
        line: 'rgb(var(--color-line) / <alpha-value>)',
        pine: {
          DEFAULT: 'rgb(var(--color-pine) / <alpha-value>)',
          hover: 'rgb(var(--color-pine-hover) / <alpha-value>)',
          dark: 'rgb(var(--color-pine-ink) / <alpha-value>)',
          soft: 'rgb(var(--color-pine-soft) / <alpha-value>)',
        },
        live: {
          DEFAULT: 'rgb(var(--color-live) / <alpha-value>)',
          solid: 'rgb(var(--color-live-solid) / <alpha-value>)',
        },
        amber: {
          DEFAULT: 'rgb(var(--color-amber) / <alpha-value>)',
          soft: 'rgb(var(--color-amber-soft) / <alpha-value>)',
        },
        cf: 'rgb(var(--color-cf) / <alpha-value>)',
        lc: 'rgb(var(--color-lc) / <alpha-value>)',
        cc: 'rgb(var(--color-cc) / <alpha-value>)',
        ac: 'rgb(var(--color-ac) / <alpha-value>)',
      },
      fontFamily: { sans: ['"Schibsted Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: { card: 'var(--shadow-card)' },
    },
  },
  plugins: [],
};
