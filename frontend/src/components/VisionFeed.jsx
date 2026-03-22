import React from 'react'

export default function VisionFeed({ emergency }) {
  return (
    <div className="relative bg-hud-panel rounded border border-hud-border overflow-hidden">
      {/* Live annotated MJPEG stream from Python backend */}
      <img
        src="http://localhost:8000/api/vitals/stream"
        alt="PRAANA Vision"
        className="w-full block"
        style={{ minHeight: 240 }}
      />

      {/* OFFLINE badge */}
      <div className="absolute top-2 right-2 px-2 py-0.5 rounded text-[10px]
                      font-mono tracking-widest border"
           style={{ background:'rgba(6,13,24,0.85)',
                    color:'#1d9e75', borderColor:'#1d9e75' }}>
        OFFLINE
      </div>

      {/* Emergency pulse overlay */}
      {emergency && (
        <div className="absolute inset-0 pointer-events-none rounded"
             style={{ border:'2px solid #e24b4a',
                      animation:'pulse-ring 1.5s ease-out infinite' }} />
      )}
    </div>
  )
}
