/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        red: { 50:'#FEF2F2',100:'#FEE2E2',500:'#D32F2F',600:'#B71C1C',700:'#7F1D1D' },
        slate: { 50:'#F8FAFC',100:'#F1F5F9',200:'#E2E8F0',300:'#CBD5E1',400:'#94A3B8',500:'#64748B',600:'#475569',700:'#334155',800:'#1E293B',900:'#0F172A' },
        green: { 50:'#ECFDF5',500:'#10B981',600:'#059669' },
        gold: { 50:'#FFFBEB',500:'#F59E0B',600:'#D97706' },
      },
      fontFamily: {
        sans: ['DM Sans', 'system-ui', 'sans-serif'],
        bn: ['Hind Siliguri', 'DM Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
