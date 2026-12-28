import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        flore: {
          // rgb(var(...-rgb) / <alpha-value>) lets every /opacity modifier
          // (bg-flore-bg/85, border-flore-border/70, …) compile; the channel
          // variables are swapped by [data-theme="dark"] in globals.css.
          primary: 'rgb(var(--flore-primary-rgb) / <alpha-value>)',
          'primary-dark': 'rgb(var(--flore-primary-dark-rgb) / <alpha-value>)',
          gold: 'rgb(var(--flore-gold-rgb) / <alpha-value>)',
          'gold-dark': 'rgb(var(--flore-gold-dark-rgb) / <alpha-value>)',
          'gold-ink': 'rgb(var(--flore-gold-ink-rgb) / <alpha-value>)',
          rose: 'rgb(var(--flore-rose-rgb) / <alpha-value>)',
          'rose-deep': 'rgb(var(--flore-rose-deep-rgb) / <alpha-value>)',
          'rose-soft': 'rgb(var(--flore-rose-soft-rgb) / <alpha-value>)',
          'rose-badge': 'rgb(var(--flore-rose-badge-rgb) / <alpha-value>)',
          'rose-ink': 'rgb(var(--flore-rose-ink-rgb) / <alpha-value>)',
          bg: 'rgb(var(--flore-bg-rgb) / <alpha-value>)',
          'bg-alt': 'rgb(var(--flore-bg-alt-rgb) / <alpha-value>)',
          card: 'rgb(var(--flore-card-rgb) / <alpha-value>)',
          subtle: 'rgb(var(--flore-subtle-rgb) / <alpha-value>)',
          sage: 'rgb(var(--flore-sage-rgb) / <alpha-value>)',
          blush: 'rgb(var(--flore-blush-rgb) / <alpha-value>)',
          'blush-deep': 'rgb(var(--flore-blush-deep-rgb) / <alpha-value>)',
          'text-primary': 'rgb(var(--flore-text-primary-rgb) / <alpha-value>)',
          'text-secondary': 'rgb(var(--flore-text-secondary-rgb) / <alpha-value>)',
          border: 'rgb(var(--flore-border-rgb) / <alpha-value>)',
          success: 'rgb(var(--flore-success-rgb) / <alpha-value>)',
          error: 'rgb(var(--flore-error-rgb) / <alpha-value>)',
          warning: 'rgb(var(--flore-warning-rgb) / <alpha-value>)',
        },
      },
      fontFamily: {
        amiri: ['var(--font-amiri)', 'serif'],
        noto: ['var(--font-noto)', 'sans-serif'],
        display: ['var(--font-display)', 'Georgia', 'serif'],
      },
      boxShadow: {
        luxury: 'var(--flore-shadow)',
        'luxury-hover': 'var(--flore-shadow-hover)',
        'luxury-soft': 'var(--flore-shadow-soft)',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.25rem',
        '4xl': '1.75rem',
      },
      transitionTimingFunction: {
        flore: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      },
      animation: {
        'fade-up': 'fade-up 280ms cubic-bezier(0.22, 0.61, 0.36, 1) both',
        'fade-in': 'fade-in 300ms ease-out both',
        shimmer: 'shimmer 2.2s linear infinite',
      },
      keyframes: {
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '200% 0' },
          '100%': { backgroundPosition: '-200% 0' },
        },
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
}

export default config
