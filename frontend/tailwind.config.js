/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { mono: ['"JetBrains Mono"', 'monospace'] },
      colors: {
        hud: {
          bg:     '#060d18',
          panel:  '#0a1425',
          border: '#0f2035',
          teal:   '#1d9e75',
          amber:  '#ef9f27',
          red:    '#e24b4a',
          blue:   '#378add',
          gray:   '#4a6080',
        }
      },
      animation: {
        'pulse-slow': 'pulse 2s cubic-bezier(0.4,0,0.6,1) infinite',
        'scan':       'scan 3s linear infinite',
        'fadein':     'fadein 0.4s ease both',
      },
      keyframes: {
        scan:   { '0%': {top:'0%'}, '100%': {top:'100%'} },
        fadein: { from: {opacity:'0',transform:'translateY(-4px)'}, to: {opacity:'1',transform:'translateY(0)'} },
      }
    }
  },
  plugins: []
}
