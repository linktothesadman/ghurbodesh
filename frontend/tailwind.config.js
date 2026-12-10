/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Arial', 'sans-serif'] },
      colors: {
        brand: { DEFAULT: '#166A4E', dark: '#115740', light: '#E6F2EC' },
        danger: { DEFAULT: '#BE3A3A', dark: '#A62F2F', light: '#FBECEC' },
        ink: '#1F2A26',
        surface: '#F7F7F7',
        line: '#E7E8E8',
      },
    },
  },
  plugins: [],
};
