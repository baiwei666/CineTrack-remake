/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                night: {
                    deep: 'var(--night-deep)',
                    DEFAULT: 'var(--night)',
                    steel: 'var(--night-steel)',
                },
                moon: {
                    steel: 'var(--moon-steel)',
                    light: 'var(--moonlight)',
                },
                champagne: 'var(--champagne)',
                ink: {
                    DEFAULT: 'var(--ink)',
                    soft: 'var(--ink-soft)',
                },
            },
            fontFamily: {
                sans: [
                    'Inter',
                    'SF Pro Display',
                    'ui-sans-serif',
                    'system-ui',
                    '-apple-system',
                    'Segoe UI Variable',
                    'Segoe UI',
                    'PingFang SC',
                    'Microsoft YaHei',
                    'sans-serif',
                ],
            },
            fontSize: {
                display: ['64px', { lineHeight: '1.05', letterSpacing: '-0.02em', fontWeight: '600' }],
                heading: ['40px', { lineHeight: '1.15', letterSpacing: '-0.01em', fontWeight: '600' }],
                subheading: ['24px', { lineHeight: '1.3', fontWeight: '500' }],
                'body-lg': ['16px', { lineHeight: '1.6', fontWeight: '400' }],
                body: ['14px', { lineHeight: '1.6', fontWeight: '400' }],
                label: ['12px', { lineHeight: '1.4', letterSpacing: '0.14em', fontWeight: '500' }],
            },
            borderRadius: {
                card: '24px',
                panel: '32px',
                btn: '16px',
                input: '14px',
            },
            boxShadow: {
                glass: 'var(--shadow-glass)',
                'glass-hover': 'var(--shadow-glass-hover)',
                soft: 'var(--shadow-soft)',
                glow: 'var(--shadow-glow)',
            },
            transitionTimingFunction: {
                glass: 'cubic-bezier(0.16, 1, 0.3, 1)',
            },
            transitionDuration: {
                glass: '500ms',
            },
            maxWidth: {
                page: '1280px',
            },
        },
    },
    plugins: [],
}
