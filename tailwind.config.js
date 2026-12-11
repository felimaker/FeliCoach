/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './en/index.html',
    './portal.html',
    './admin.html',
    './classroom.html',
    './taller.html',
    './tienda.html',
    './verificar.html',
    './404.html',
    './instagram/**/*.{html,js,jsx}',
    './lp/**/*.{html,js,jsx}',
    './talleres/**/*.{html,js,jsx}',
    './cursos/**/*.{html,js,jsx}',
    './src/**/*.{js,jsx,ts,tsx}',
    './js/**/*.js'
  ],
  theme: {
    extend: {
      colors: {
        background: 'rgb(var(--fc-alabaster-rgb) / <alpha-value>)',
        foreground: 'rgb(var(--fc-obsidian-rgb) / <alpha-value>)',
        card: 'rgb(var(--fc-card-rgb) / <alpha-value>)',
        'card-foreground': 'rgb(var(--fc-obsidian-rgb) / <alpha-value>)',
        muted: 'rgb(var(--fc-paper-rgb) / <alpha-value>)',
        'muted-foreground': 'rgb(var(--fc-muted-rgb) / <alpha-value>)',
        border: 'rgb(var(--fc-border-rgb) / <alpha-value>)',
        alabaster: 'rgb(var(--fc-alabaster-rgb) / <alpha-value>)',
        paper: 'rgb(var(--fc-paper-rgb) / <alpha-value>)',
        obsidian: 'rgb(var(--fc-obsidian-rgb) / <alpha-value>)',
        charcoal: 'rgb(var(--fc-charcoal-rgb) / <alpha-value>)',
        vermilion: {
          DEFAULT: 'rgb(var(--fc-vermilion-rgb) / <alpha-value>)',
          dark: 'rgb(var(--fc-vermilion-dark-rgb) / <alpha-value>)'
        },
        champagne: {
          DEFAULT: 'rgb(var(--fc-champagne-rgb) / <alpha-value>)',
          light: 'rgb(var(--fc-champagne-light-rgb) / <alpha-value>)'
        }
      },
      fontFamily: {
        serif: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace']
      },
      borderRadius: {
        lg: '0.75rem',
        xl: '1rem',
        '2xl': '1.25rem',
        '3xl': '1.5rem'
      }
    }
  },
  plugins: []
};
