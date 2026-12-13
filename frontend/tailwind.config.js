/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'ice-silver': {
          50: '#F8FAFC',
          100: '#EEF1F6',
          200: '#E2E7EF',
          300: '#CBD5E1',
        },
        aubergine: {
          50: '#F5F0FA',
          100: '#E8DCF2',
          200: '#CBB2E0',
          600: '#4A2069',
          700: '#3B1854',
          800: '#2E1042',
          900: '#1F0B2E',
        },
        marigold: {
          50: '#FFF9EC',
          100: '#FEF0CE',
          200: '#FDE09B',
          400: '#F5B942',
          500: '#E5A124',
          600: '#D98F14',
          700: '#B5730D',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 12px -2px rgba(46, 16, 66, 0.06), 0 1px 4px -1px rgba(46, 16, 66, 0.04)',
        elevated: '0 10px 30px -5px rgba(46, 16, 66, 0.12), 0 4px 10px -2px rgba(46, 16, 66, 0.05)',
      },
    },
  },
  plugins: [],
};
