import React from 'react'

const TRIAGE_CONFIG = {
  RED:    { bg:'#2a0808', border:'#e24b4a', text:'#e24b4a', label:'Immediate — life-threatening' },
  ORANGE: { bg:'#2a1208', border:'#d85a30', text:'#d85a30', label:'Urgent — serious condition'    },
  YELLOW: { bg:'#2a1e08', border:'#ef9f27', text:'#ef9f27', label:'Needs attention soon'          },
  GREEN:  { bg:'#082a18', border:'#1d9e75', text:'#1d9e75', label:'Stable — monitor patient'      },
}

export default function TriageCard({ triage }) {
  if (!triage) return null

  const cfg = TRIAGE_CONFIG[triage.level] || TRIAGE_CONFIG.GREEN

  return (
    <div className="rounded border p-3 slide-up"
         style={{ background: cfg.bg, borderColor: cfg.border,
                  boxShadow: `0 0 20px ${cfg.border}25` }}>

      {/* Header */}
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full"
               style={{ background: cfg.text,
                        animation: triage.level === 'RED' ? 'pulse 1s ease-in-out infinite' : 'none' }} />
          <span className="text-[9px] tracking-widest" style={{ color:'#2a4060' }}>
            TRIAGE LEVEL
          </span>
        </div>
        <span className="text-[9px] tracking-widest" style={{ color:'#2a4060' }}>
          CONF {triage.confidence}%
        </span>
      </div>

      {/* Level */}
      <div className="text-2xl font-bold tracking-widest mb-1"
           style={{ color: cfg.text }}>
        {triage.level}
      </div>
      <div className="text-[11px]" style={{ color: cfg.text }}>
        {cfg.label}
      </div>

      {/* Signals used */}
      {triage.signals_used?.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {triage.signals_used.map(s => (
            <span key={s} className="text-[8px] px-1.5 py-0.5 rounded"
                  style={{ background:'#0a1425', color:'#2a4060',
                           border:'0.5px solid #0f2035' }}>
              {s.replace(/_/g,' ')}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
