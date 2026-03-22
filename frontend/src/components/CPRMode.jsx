import React, { useState } from 'react'
import { useCPR } from '../hooks/useCPR'

const FEEDBACK_COLOR = {
  'Push faster':        '#e24b4a',
  'Slow down slightly': '#ef9f27',
  'Perfect rhythm!':    '#1d9e75',
  'Start compressions...': '#4a6080',
  'Microphone not available': '#e24b4a',
}

export default function CPRMode({ onExit }) {
  const [active, setActive] = useState(false)
  const { bpm, feedback, compressions } = useCPR(active)

  const fbColor = FEEDBACK_COLOR[feedback] || '#4a6080'
  const rateOk  = bpm >= 100 && bpm <= 120

  return (
    <div className="flex flex-col gap-3 p-3 rounded border"
         style={{ background:'#0a0808', borderColor:'#2a0f0f' }}>

      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-[10px] tracking-widest font-bold"
              style={{ color:'#e24b4a' }}>
          CPR MODE
        </span>
        <button onClick={onExit}
                className="text-[9px] px-2 py-0.5 rounded"
                style={{ color:'#4a6080', border:'0.5px solid #0f2035' }}>
          EXIT
        </button>
      </div>

      {/* Compression counter */}
      <div className="text-center py-2">
        <div className="text-5xl font-bold count-in" key={compressions}
             style={{ color:'#e24b4a' }}>
          {compressions}
        </div>
        <div className="text-[9px] tracking-widest mt-1" style={{ color:'#2a4060' }}>
          COMPRESSIONS
        </div>
      </div>

      {/* BPM rate */}
      <div className="flex items-center justify-center gap-3">
        <div className="text-center">
          <div className="text-xl font-bold"
               style={{ color: rateOk ? '#1d9e75' : '#ef9f27' }}>
            {bpm || '--'}
          </div>
          <div className="text-[9px] tracking-widest" style={{ color:'#2a4060' }}>
            /MIN
          </div>
        </div>
        <div className="text-[10px]" style={{ color:'#2a4060' }}>
          TARGET: 100-120
        </div>
      </div>

      {/* Rate bar */}
      <div className="h-1.5 rounded-full overflow-hidden"
           style={{ background:'#0f2035' }}>
        <div className="h-full rounded-full transition-all duration-300"
             style={{
               width: `${Math.min((bpm / 120) * 100, 100)}%`,
               background: rateOk ? '#1d9e75' : bpm < 100 ? '#e24b4a' : '#ef9f27',
             }} />
      </div>

      {/* Feedback */}
      <div className="text-center text-sm font-bold tracking-wide"
           style={{ color: fbColor }}>
        {feedback || 'Tap mic or table to detect'}
      </div>

      {/* WHO guideline */}
      <div className="text-[9px] text-center" style={{ color:'#1a3040' }}>
        WHO BLS 2020 &nbsp;|&nbsp; 30 compressions : 2 breaths
        &nbsp;|&nbsp; Depth 5-6 cm
      </div>

      {/* Start/Stop */}
      <button
        onClick={() => setActive(a => !a)}
        className="py-2 rounded font-bold text-sm tracking-widest
                   transition-all active:scale-95"
        style={{
          background: active ? '#1a0808' : '#2a0808',
          color:      active ? '#ef9f27' : '#e24b4a',
          border:     `1px solid ${active ? '#ef9f27' : '#e24b4a'}`,
        }}>
        {active ? 'STOP DETECTION' : 'START CPR DETECTION'}
      </button>
    </div>
  )
}
