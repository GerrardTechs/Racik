/** @type {import('tailwindcss').Config} */
export default {
    content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
    theme: {
      extend: {
        colors: {
          racik: {
            green: '#1A7F4B',
            'green-dark': '#13633A',
            yellow: '#FFB800',
            cream: '#FFF9F0',
          },
        },
        fontFamily: {
          sans: ['"Plus Jakarta Sans"', 'Poppins', 'sans-serif'],
        },
      },
    },
    plugins: [],
  };