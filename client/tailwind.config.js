/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: '#5B5BF0',
        'sidebar-bg': '#0F1330',
        'sidebar-end': '#2A2F6B',
        'app-bg': '#F4F6FB',
        'app-bg-dark': '#0F172A',
        success: '#22A55B',
        warning: '#F5B400',
        danger: '#EF4444',
        'card-bg': '#FFFFFF',
        'card-bg-dark': '#1E293B',
        'text-primary': '#1E293B',
        'text-primary-dark': '#F1F5F9',
        'text-secondary': '#64748B',
        'text-secondary-dark': '#94A3B8',
        'border-color': '#E2E8F0',
        'border-color-dark': '#334155',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        handwritten: ['Caveat', 'cursive'],
      },
      boxShadow: {
        card: '0 4px 20px rgba(20,20,60,0.06)',
      },
      borderRadius: {
        card: '16px',
      },
    },
  },
  plugins: [],
}
