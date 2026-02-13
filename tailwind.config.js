/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './App.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './app/**/*.{js,jsx,ts,tsx}',
    './hooks/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        enel: {
          blue: '#0063F7',
          lightBlue: '#1EBCE5',
          green: '#008C5D',
          greenLight: '#53BD61',
          red: '#EC0000',
          gray50: '#F8FAFC',
          gray100: '#F1F5F9',
          gray200: '#E2E8F0',
          gray700: '#334155',
          gray900: '#0F172A',
        },
      },
      borderColor: {
        subtle: 'rgba(15,23,42,0.06)',
      },
      boxShadow: {
        soft: '0 4px 12px rgba(0,0,0,0.08)',
      },
    },
  },
  plugins: [],
};
