import React, { useState, useEffect, useRef, useCallback } from 'react'
import VisionFeed     from './components/VisionFeed'
import VitalsPanel    from './components/VitalsPanel'
import TriageCard     from './components/TriageCard'
import AssessPanel    from './components/AssessPanel'
import CPRMode        from './components/CPRMode'
import NetworkPanel  from './components/NetworkPanel'
import SOSPanel       from './components/SOSPanel'
import EmergencyMode  from './components/EmergencyMode'
import { useVitals }  from './hooks/useVitals'
import { useVoiceActivation } from './hooks/useVoiceActivation'

const TABS = ['ASSESS', 'CPR', 'SOS', 'NETWORK']

export default function App() {
  const { vitals, triage, error } = useVitals()
  const [tab,       setTab]       = useState('ASSESS')
  const [emergency, setEmergency] = useState(false)
  const [hrHistory, setHrHistory] = useState([])
  const [voiceReady, setVoiceReady] = useState(false)
  const clockRef = useRef(null)
  const [time, setTime] = useState('')

  // Clock
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString('en-IN', { hour12: false }))
    tick()
    clockRef.current = setInterval(tick, 1000)
    return () => clearInterval(clockRef.current)
  }, [])

  // HR history for sparkline
  useEffect(() => {
    if (vitals.hr > 0) {
      setHrHistory(h => [...h.slice(-30), { hr: vitals.hr, t: Date.now() }])
    }
  }, [vitals.hr])

  // Voice activation trigger
  const triggerEmergency = useCallback(() => {
    setEmergency(true)
  }, [])
  useVoiceActivation(triggerEmergency)

  // Auto-trigger emergency on RED triage
  useEffect(() => {
    if (triage?.level === 'RED' && vitals.fallen && vitals.eyes_closed) {
      setEmergency(true)
    }
  }, [triage, vitals])

  const triageLevelColor = {
    RED:    '#e24b4a',
    ORANGE: '#d85a30',
    YELLOW: '#ef9f27',
    GREEN:  '#1d9e75',
  }
  const tc = triageLevelColor[triage?.level] || '#4a6080'

  // ── Emergency Mode overlay ────────────────────────────────
  if (emergency) {
    return (
      <EmergencyMode
        vitals={vitals}
        triage={triage}
        onExit={() => setEmergency(false)}
      />
    )
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ background:'#060d18' }}>

      {/* ── TOP NAV BAR ─────────────────────────────────── */}
      <header className="flex items-center justify-between px-3 py-2"
              style={{ background:'#080f1e', borderBottom:'1px solid #0f2035' }}>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full"
               style={{ background:'#1d9e75',
                        animation:'pulse 2s ease-in-out infinite' }} />
          <span className="text-sm font-bold tracking-widest"
                style={{ color:'#1d9e75' }}>
            PRAANA
          </span>
          <span className="text-[9px] tracking-widest hidden sm:block"
                style={{ color:'#1a3040' }}>
            OFFLINE AI EMERGENCY SYSTEM
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Connection status */}
          <span className="text-[9px] tracking-widest"
                style={{ color: error ? '#e24b4a' : '#1d9e75' }}>
            {error ? 'BACKEND OFFLINE' : 'ONLINE'}
          </span>

          {/* Triage pill */}
          {triage?.level && (
            <span className="text-[9px] px-2 py-0.5 rounded font-bold tracking-widest"
                  style={{ background:`${tc}15`, color: tc, border:`0.5px solid ${tc}40` }}>
              {triage.level}
            </span>
          )}

          {/* Clock */}
          <span className="text-[9px]" style={{ color:'#1a3040' }}>{time}</span>

          {/* Emergency button */}
          <button
            onClick={() => setEmergency(true)}
            className="px-3 py-1 rounded text-[10px] font-bold tracking-widest
                       transition-all active:scale-95 pulse-ring"
            style={{ background:'#2a0808', color:'#e24b4a',
                     border:'1px solid #e24b4a' }}>
            EMERGENCY
          </button>
        </div>
      </header>

      {/* ── VOICE HINT ───────────────────────────────────── */}
      <div className="px-3 py-1 text-center text-[9px] tracking-widest"
           style={{ background:'#070d1a', color:'#1a3040',
                    borderBottom:'1px solid #0a1428' }}>
        Say "PRAANA emergency" to activate hands-free emergency mode
      </div>

      {/* ── MAIN GRID ────────────────────────────────────── */}
      <main className="flex-1 p-3 grid gap-3"
            style={{ gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr)' }}>

        {/* LEFT column */}
        <div className="flex flex-col gap-3">
          <VisionFeed emergency={vitals.fallen && vitals.eyes_closed} />
          <TriageCard triage={triage} />
          <VitalsPanel vitals={vitals} hrHistory={hrHistory} />
        </div>

        {/* RIGHT column */}
        <div className="flex flex-col gap-3">
          {/* Tab bar */}
          <div className="flex gap-1">
            {TABS.map(t => (
              <button key={t} onClick={() => setTab(t)}
                      className="flex-1 py-1.5 rounded text-[10px] font-bold
                                 tracking-widest transition-colors"
                      style={{
                        background: tab === t ? '#0d2a40' : '#080f1e',
                        color:      tab === t ? '#378add' : '#1a3040',
                        border:     `0.5px solid ${tab === t ? '#378add' : '#0f2035'}`,
                      }}>
                {t}
              </button>
            ))}
          </div>

          {/* Tab content */}
          {tab === 'ASSESS' && (
            <AssessPanel vitals={vitals} />
          )}
          {tab === 'CPR' && (
            <CPRMode onExit={() => setTab('ASSESS')} />
          )}
          {tab === 'SOS' && (
            <SOSPanel vitals={vitals} triage={triage} />
          )}
          {tab === 'NETWORK' && (
            <NetworkPanel />
          )}
        </div>
      </main>

      {/* ── BOTTOM STATUS BAR ────────────────────────────── */}
      <footer className="px-3 py-1.5 flex items-center justify-between"
              style={{ background:'#080f1e', borderTop:'1px solid #0f2035' }}>
        <span className="text-[8px] tracking-widest" style={{ color:'#1a2a3a' }}>
          WHO BLS 2020 &nbsp;|&nbsp; Phi-3 Mini &nbsp;|&nbsp; rPPG v2
        </span>
        <span className="text-[8px] tracking-widest" style={{ color:'#1a2a3a' }}>
          v2.0 &nbsp;|&nbsp; ALL SYSTEMS OFFLINE-CAPABLE
        </span>
      </footer>
    </div>
  )
}
