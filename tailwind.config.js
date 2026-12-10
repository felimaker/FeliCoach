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
    './cursos/**/*.{html,js,jsx}',
    './talleres/**/*.{html,js,jsx}',
    './js/**/*.{js,jsx}',
    './src/**/*.{js,jsx,ts,tsx,css}'
  ],
  theme: {
    extend: {
      colors: {
        background: '#FAFAFA',
        foreground: '#09090B',
        card: '#FFFFFF',
        muted: '#F4F4F5',
        border: '#E4E4E7',
        alabaster: '#FAFAFA',
        paper: '#F4F4F5',
        obsidian: '#09090B',
        charcoal: '#18181B',
        vermilion: {
          DEFAULT: '#E63926',
          dark: '#C52817'
        },
        champagne: {
          DEFAULT: '#C59B27',
          light: '#DFBA52'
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
