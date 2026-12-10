/** @type {import('tailwindcss').Config} */
// Material 3 "Workbench" theme. Every colour is a CSS variable holding an RGB triplet (defined in
// src/styles.css for light and .dark), so opacity modifiers such as bg-m3-primary/10 keep working.
// The legacy palette names (ink, gold, paper, cream) are mapped onto Material 3 roles there too.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (prefix, steps) => Object.fromEntries(steps.map((s) => [s, v(`${prefix}-${s}`)]));
const roles = [
  'primary', 'on-primary', 'primary-container', 'on-primary-container',
  'secondary', 'on-secondary', 'secondary-container', 'on-secondary-container',
  'tertiary', 'on-tertiary', 'tertiary-container', 'on-tertiary-container',
  'error', 'on-error', 'error-container', 'on-error-container',
  'surface', 'on-surface', 'on-surface-variant', 'surface-dim', 'surface-bright',
  'surface-container-lowest', 'surface-container-low', 'surface-container',
  'surface-container-high', 'surface-container-highest',
  'outline', 'outline-variant', 'inverse-surface', 'inverse-on-surface', 'inverse-primary',
  'success', 'success-container', 'on-success-container',
  'warning', 'warning-container', 'on-warning-container',
  'canvas', 'card', 'drawer',
];

module.exports = {
  // Tailwind scans these files for class names (including ones written inside JS strings).
  content: ['./index.html', './src/**/*.{js,css}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Google Sans Flex Variable"', '"Google Sans Flex"', 'system-ui', 'sans-serif'],
        mono: ['"Google Sans Flex Variable"', '"Google Sans Flex"', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: scale('ink', [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]),
        gold: scale('gold', [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]),
        paper: v('paper'),
        cream: v('cream'),
        m3: Object.fromEntries(roles.map((r) => [r, v(`m3-${r}`)])),
      },
    },
  },
  plugins: [],
};
