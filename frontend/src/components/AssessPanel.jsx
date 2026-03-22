import React, { useState, useEffect } from 'react'
import { getAssessment, SOURCE_LABELS, preloadWebLLM, getWebLLMProgress, isWebLLMReady } from '../services/llm'

export default function AssessPanel({ vitals, triage }) {
  const [result,     setResult]     = useState(null)
  const [loading,    setLoading]    = useState(false)
  const [bleeding,   setBleeding]   = useState('unknown')
  const [responsive, setResponsive] = useState('unknown')
  const [injury,     setInjury]     = useState('unknown')
  const [webllmPct,  setWebllmPct]  = useState(0)
  const [webllmDone, setWebllmDone] = useState(false)
  const [isOnline,   setIsOnline]   = useState(navigator.onLine)

  useEffect(() => {
    const on  = () => setIsOnline(true)
    const off = () => setIsOnline(false)
    window.addEventListener('online',  on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  useEffect(() => {
    if (isWebLLMReady()) { setWebllmDone(true); return }
    preloadWebLLM((pct) => {
      setWebllmPct(pct)
      if (pct >= 100) setWebllmDone(true)
    })
  }, [])

  async function runAssessment() {
    setLoading(true)
    try {
      const res = await getAssessment(
        vitals,
        { bleeding, responsive, injury_type: injury },
        triage
      )
      setResult(res)
    } catch (e) {
      setResult({ error: 'Assessment failed.' })
    }
    setLoading(false)
  }

  const BtnGroup = ({ label, value, setter, options }) => (
    <div className="flex flex-col gap-1">
      <span className="text-[9px] tracking-widest" style={{ color:'#2a4060' }}>{label}</span>
      <div className="flex gap-1">
        {options.map(o => (
          <button key={o} onClick={() => setter(o)}
            className="flex-1 py-1 rounded text-[10px] transition-colors"
            style={{
              background: value===o ? '#0f2a40' : '#080f1e',
              color:      value===o ? '#378add'  : '#2a4060',
              border:     `0.5px solid ${value===o ? '#378add' : '#0f2035'}`,
            }}>
            {o}
          </button>
        ))}
      </div>
    </div>
  )

  const srcInfo = result?.source ? SOURCE_LABELS[result.source] : null

  return (
    <div className="flex flex-col gap-3">

      {/* WebLLM progress bar */}
      {!webllmDone && webllmPct > 0 && webllmPct < 100 && (
        <div className="p-2 rounded border" style={{ background:'#080f1e', borderColor:'#0f2035' }}>
          <div className="flex justify-between mb-1">
            <span className="text-[9px] tracking-widest" style={{ color:'#2a4060' }}>
              LOADING OFFLINE AI
            </span>
            <span className="text-[9px]" style={{ color:'#ef9f27' }}>{webllmPct}%</span>
          </div>
          <div className="h-1 rounded-full overflow-hidden" style={{ background:'#0f2035' }}>
            <div className="h-full rounded-full transition-all"
                 style={{ width:`${webllmPct}%`, background:'#ef9f27' }} />
          </div>
          <div className="text-[8px] mt-1" style={{ color:'#1a3040' }}>
            Downloads once -- works offline forever
          </div>
        </div>
      )}

      {/* Bystander inputs */}
      <div className="p-3 rounded border flex flex-col gap-2"
           style={{ background:'#080f1e', borderColor:'#0f2035' }}>
        <div className="text-[9px] tracking-widest mb-1" style={{ color:'#2a4060' }}>
          BYSTANDER INPUTS
        </div>
        <BtnGroup label="VISIBLE BLEEDING"   value={bleeding}   setter={setBleeding}
                  options={['yes','no','unknown']} />
        <BtnGroup label="PATIENT RESPONSIVE" value={responsive} setter={setResponsive}
                  options={['yes','no','unknown']} />
        <BtnGroup label="INJURY TYPE"        value={injury}     setter={setInjury}
                  options={['fall','accident','medical','unknown']} />
      </div>

      {/* Connection mode */}
      <div className="flex items-center gap-2 px-1">
        <div className="w-1.5 h-1.5 rounded-full"
             style={{ background: isOnline ? '#1d9e75' : '#ef9f27',
                      animation:'pulse 2s ease-in-out infinite' }} />
        <span className="text-[9px] tracking-widest" style={{ color:'#1a3040' }}>
          {isOnline
            ? 'ONLINE -- Groq AI active'
            : webllmDone
              ? 'OFFLINE -- browser AI active'
              : 'OFFLINE -- WHO protocol mode'}
        </span>
      </div>

      {/* Assess button */}
      <button onClick={runAssessment} disabled={loading}
              className="py-2.5 rounded text-sm font-bold tracking-widest transition-all active:scale-95"
              style={{
                background: loading ? '#0a1a2a' : '#0d2a40',
                color:      loading ? '#2a4060' : '#378add',
                border:     `1px solid ${loading ? '#0f2035' : '#378add'}`,
              }}>
        {loading ? 'ASSESSING...' : 'GET FIRST AID INSTRUCTIONS'}
      </button>

      {/* Result */}
      {result && !result.error && (
        <div className="flex flex-col gap-2 slide-up">
          <div className="p-2 rounded border" style={{ background:'#0a1220', borderColor:'#0f2a40' }}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] tracking-widest" style={{ color:'#2a4060' }}>ASSESSMENT</span>
              {srcInfo && (
                <span className="text-[8px] px-2 py-0.5 rounded font-bold tracking-widest"
                      style={{ color:srcInfo.color, background:`${srcInfo.color}15`,
                               border:`0.5px solid ${srcInfo.color}40` }}>
                  {srcInfo.label}
                </span>
              )}
            </div>
            <div className="text-sm font-bold" style={{ color:'#378add' }}>
              {result.emergency_type}
            </div>
            <div className="text-[10px] mt-0.5" style={{ color:'#2a4060' }}>
              confidence {result.confidence}% | {result.protocol_source}
            </div>
          </div>

          <div className="p-2 rounded border" style={{ background:'#081a10', borderColor:'#0f3020' }}>
            <div className="text-[9px] tracking-widest mb-2" style={{ color:'#2a4060' }}>DO THIS NOW</div>
            {result.immediate_actions?.map((a, i) => (
              <div key={i} className="flex gap-2 mb-1.5">
                <span className="text-[10px] font-bold min-w-[16px]" style={{ color:'#1d9e75' }}>{i+1}.</span>
                <span className="text-[11px]" style={{ color:'#9fcfb0' }}>{a}</span>
              </div>
            ))}
          </div>

          {result.do_not_do?.length > 0 && (
            <div className="p-2 rounded border" style={{ background:'#1a0808', borderColor:'#2a0f0f' }}>
              <div className="text-[9px] tracking-widest mb-2" style={{ color:'#2a4060' }}>DO NOT</div>
              {result.do_not_do.map((w, i) => (
                <div key={i} className="flex gap-2 mb-1">
                  <span style={{ color:'#e24b4a' }} className="text-[10px]">x</span>
                  <span className="text-[11px]" style={{ color:'#cf9f9f' }}>{w}</span>
                </div>
              ))}
            </div>
          )}

          {result.cpr_needed && (
            <div className="py-1.5 rounded text-center text-[11px] font-bold tracking-widest blink"
                 style={{ background:'#2a0808', color:'#e24b4a', border:'1px solid #e24b4a' }}>
              CPR REQUIRED -- ACTIVATE CPR MODE
            </div>
          )}
        </div>
      )}

      {result?.error && (
        <div className="text-[11px] p-2 rounded"
             style={{ background:'#1a1008', color:'#ef9f27', border:'0.5px solid #2a2008' }}>
          {result.error}
        </div>
      )}
    </div>
  )
}
