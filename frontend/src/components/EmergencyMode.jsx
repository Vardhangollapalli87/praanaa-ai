import React, { useEffect } from 'react'

export default function EmergencyMode({ vitals, triage, onExit }) {
  const level = triage?.level || 'RED'
  const cols  = { RED:'#e24b4a', ORANGE:'#d85a30', YELLOW:'#ef9f27', GREEN:'#1d9e75' }
  const col   = cols[level] || '#e24b4a'

  // Keep screen awake via Wake Lock API
  useEffect(() => {
    let lock = null
    async function acquireLock() {
      try {
        if ('wakeLock' in navigator) {
          lock = await navigator.wakeLock.request('screen')
        }
      } catch (_) {}
    }
    acquireLock()
    return () => { if (lock) lock.release() }
  }, [])

  const actions = [
    !vitals.fallen && 'Check if patient is responsive — tap shoulders',
    vitals.fallen  && 'DO NOT move the patient',
    vitals.eyes_closed && 'Check airway — tilt head back gently',
    vitals.breathing !== 'normal' && 'Monitor breathing closely',
    'Call for help — shout for anyone nearby',
    'Get professional medical help immediately',
  ].filter(Boolean)

  return (
    <div className="fixed inset-0 z-50 flex flex-col"
         style={{ background:'#030508' }}>

      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3"
           style={{ borderBottom:`1px solid ${col}30` }}>
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full"
               style={{ background: col,
                        animation:'pulse 1s ease-in-out infinite' }} />
          <span className="text-sm font-bold tracking-widest" style={{ color: col }}>
            EMERGENCY MODE
          </span>
        </div>
        <button onClick={onExit}
                className="text-[10px] px-3 py-1 rounded"
                style={{ color:'#4a6080', border:'0.5px solid #0f2035' }}>
          EXIT
        </button>
      </div>

      {/* Triage level — BIG */}
      <div className="flex flex-col items-center justify-center py-6"
           style={{ borderBottom:`1px solid ${col}20` }}>
        <div className="text-[9px] tracking-widest mb-1" style={{ color:'#2a4060' }}>
          TRIAGE LEVEL
        </div>
        <div className="text-6xl font-bold" style={{ color: col }}>
          {level}
        </div>
        <div className="text-sm mt-1" style={{ color: col }}>
          {triage?.label || 'Emergency detected'}
        </div>
      </div>

      {/* Vitals strip */}
      <div className="grid grid-cols-3 gap-px"
           style={{ borderBottom:`1px solid #0f2035`, background:'#0f2035' }}>
        {[
          ['HEART RATE', vitals.hr > 0 ? `${vitals.hr} BPM` : '--',
           vitals.hr_critical ? '#e24b4a' : '#1d9e75'],
          ['BREATHING', vitals.breathing.toUpperCase(),
           vitals.breathing !== 'normal' ? '#e24b4a' : '#1d9e75'],
          ['POSTURE', vitals.fallen ? 'FALLEN' : vitals.posture.toUpperCase(),
           vitals.fallen ? '#e24b4a' : '#1d9e75'],
        ].map(([label, val, vc]) => (
          <div key={label} className="py-3 text-center"
               style={{ background:'#060d18' }}>
            <div className="text-[8px] tracking-widest mb-1" style={{ color:'#1a3040' }}>
              {label}
            </div>
            <div className="text-base font-bold" style={{ color: vc }}>
              {val}
            </div>
          </div>
        ))}
      </div>

      {/* Action steps — large + readable */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        <div className="text-[9px] tracking-widest mb-3" style={{ color:'#2a4060' }}>
          DO THIS NOW
        </div>
        {actions.map((a, i) => (
          <div key={i} className="flex gap-3 mb-4">
            <div className="w-7 h-7 rounded-full flex items-center justify-center
                            flex-shrink-0 font-bold text-sm"
                 style={{ background:`${col}20`, color: col, border:`1px solid ${col}40` }}>
              {i + 1}
            </div>
            <div className="text-base leading-relaxed pt-0.5"
                 style={{ color:'#c8d8e8' }}>
              {a}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom hint */}
      <div className="px-4 py-3 text-center text-[10px]"
           style={{ color:'#1a3040', borderTop:`1px solid #0f2035` }}>
        Screen will stay on &nbsp;|&nbsp; Voice guidance active
      </div>
    </div>
  )
}
