/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#09090B',
        surface: '#121216',
        surfaceHover: '#1C1C22',
        textPrimary: '#FAFAFA',
        textSecondary: '#A1A1AA',
        sphere: {
          business: '#F59E0B',
          sport: '#10B981',
          university: '#06B6D4',
          personal: '#A855F7',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0, 0, 0, 0.45)',
        glow: '0 0 24px rgba(255, 255, 255, 0.06)',
      },
    },
  },
  plugins: [],
};
