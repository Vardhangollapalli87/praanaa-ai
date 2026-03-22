import React, { useState } from 'react'

const API = 'http://localhost:8000/api'

export default function SOSPanel({ vitals, triage }) {
  const [sosData,    setSOS]       = useState(null)
  const [loading,    setLoading]   = useState(false)
  const [broadcasting, setBroadcast] = useState(false)

  async function generateSOS() {
    setLoading(true)
    try {
      const res = await fetch(`${API}/sos/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hr:           vitals.hr,
          breathing:    vitals.breathing,
          triage_level: triage?.level || 'UNKNOWN',
          lat:          17.3850,
          lng:          78.4867,
        }),
      })
      setSOS(await res.json())
    } catch (e) {
      console.error('SOS generation failed', e)
    }
    setLoading(false)
  }

  async function broadcastAudio() {
    if (!sosData?.audio_tones) return
    setBroadcast(true)
    try {
      const ctx = new AudioContext()
      let t     = ctx.currentTime + 0.1

      for (const freq of sosData.audio_tones) {
        if (freq < 300) { t += 0.3; continue }   // pause for newline chars
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.frequency.value = freq
        osc.type = 'sine'
        gain.gain.setValueAtTime(0.3, t)
        gain.gain.setValueAtTime(0, t + 0.1)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.12)
        t += 0.15
      }

      // Wait for broadcast to finish then reset
      setTimeout(() => { setBroadcast(false); ctx.close() }, (t + 0.5) * 1000)
    } catch (e) {
      setBroadcast(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Generate button */}
      <button onClick={generateSOS} disabled={loading}
              className="py-2.5 rounded font-bold text-sm tracking-widest
                         transition-all active:scale-95"
              style={{
                background: '#0d1a08',
                color:      loading ? '#2a4060' : '#1d9e75',
                border:     `1px solid ${loading ? '#0f2035' : '#1d9e75'}`,
              }}>
        {loading ? 'GENERATING...' : 'GENERATE SOS QR CODE'}
      </button>

      {sosData && (
        <div className="flex flex-col gap-2 slide-up">
          {/* QR Code */}
          <div className="flex flex-col items-center p-3 rounded border"
               style={{ background:'#080f1e', borderColor:'#0f2035' }}>
            <div className="text-[9px] tracking-widest mb-2" style={{ color:'#2a4060' }}>
              SCAN TO SHARE EMERGENCY DATA
            </div>
            <img
              src={
                sosData.qr_lib
                  ? `data:image/png;base64,${sosData.qr_base64}`
                  : sosData.qr_api_url
              }
              alt="SOS QR Code"
              className="w-40 h-40 rounded"
              style={{ imageRendering:'pixelated' }}
              onError={e => { e.target.src = sosData.qr_api_url }}
            />
            {!sosData.qr_lib && (
              <div className="text-[9px] mt-1" style={{color:'#ef9f27'}}>
                Requires internet to load QR image
              </div>
            )}
            <div className="text-[9px] mt-2 text-center font-mono"
                 style={{ color:'#2a4060' }}>
              {sosData.short_msg}
            </div>
          </div>

          {/* Audio broadcast */}
          <button onClick={broadcastAudio} disabled={broadcasting}
                  className="py-2 rounded text-xs font-bold tracking-widest
                             transition-all active:scale-95"
                  style={{
                    background: broadcasting ? '#1a1808' : '#0a1408',
                    color:      broadcasting ? '#ef9f27' : '#ef9f27',
                    border:     `1px solid ${broadcasting ? '#ef9f27' : '#2a2008'}`,
                    animation:  broadcasting ? 'pulse 1s ease-in-out infinite' : 'none',
                  }}>
            {broadcasting
              ? 'BROADCASTING SOS TONES...'
              : 'BROADCAST AUDIO SOS'}
          </button>

          <div className="text-[9px] text-center" style={{ color:'#1a3040' }}>
            Nearby PRAANA devices will decode the audio signal
          </div>
        </div>
      )}
    </div>
  )
}
