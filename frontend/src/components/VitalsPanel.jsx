import React from 'react'
import { LineChart, Line, ResponsiveContainer, Tooltip } from 'recharts'

const STATUS_COLOR = {
  normal:    '#1d9e75',
  irregular: '#e24b4a',
  absent:    '#e24b4a',
  unknown:   '#4a6080',
}

function Signal({ label, value, status, sub }) {
  const col = STATUS_COLOR[status] || '#4a6080'
  return (
    <div className="flex flex-col gap-0.5 p-3 rounded border"
         style={{ background:'#080f1e', borderColor:'#0f2035' }}>
      <span className="text-[9px] tracking-widest" style={{ color:'#2a4060' }}>
        {label}
      </span>
      <span className="text-sm font-bold tracking-wide" style={{ color: col }}>
        {value}
      </span>
      {sub && (
        <span className="text-[9px]" style={{ color:'#2a4060' }}>{sub}</span>
      )}
    </div>
  )
}

export default function VitalsPanel({ vitals, hrHistory }) {
  const { hr, hr_critical, hr_confidence, breathing, posture, fallen, eyes_closed } = vitals

  const hrColor     = hr_critical ? '#e24b4a' : hr > 0 ? '#1d9e75' : '#4a6080'
  const hrStatus    = hr_critical ? 'irregular' : hr > 0 ? 'normal' : 'unknown'
  const breathColor = STATUS_COLOR[breathing] || '#4a6080'

  return (
    <div className="flex flex-col gap-2">
      {/* HR big display */}
      <div className="p-3 rounded border"
           style={{ background:'#080f1e', borderColor: hrColor,
                    boxShadow: hr_critical ? `0 0 12px ${hrColor}30` : 'none' }}>
        <div className="text-[9px] tracking-widest mb-1" style={{ color:'#2a4060' }}>
          HEART RATE  (rPPG)
        </div>
        <div className="flex items-end gap-2">
          <span className="text-3xl font-bold" style={{ color: hrColor }}>
            {hr > 0 ? hr : '--'}
          </span>
          <span className="text-xs mb-1" style={{ color:'#2a4060' }}>BPM</span>
          {hr_confidence > 0 && (
            <span className="text-[9px] mb-1 ml-auto"
                  style={{ color:'#2a4060' }}>
              conf {Math.round(hr_confidence * 100)}%
            </span>
          )}
        </div>
        {hr_critical && (
          <div className="text-[10px] mt-1 blink" style={{ color:'#e24b4a' }}>
            CRITICAL HEART RATE
          </div>
        )}

        {/* Sparkline */}
        {hrHistory.length > 2 && (
          <div className="h-8 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={hrHistory}>
                <Line
                  type="monotone" dataKey="hr"
                  stroke={hrColor} strokeWidth={1.5}
                  dot={false} isAnimationActive={false}
                />
                <Tooltip
                  contentStyle={{ background:'#080f1e', border:'none',
                                   fontSize:10, color:'#c8d8e8' }}
                  formatter={v => [`${v} BPM`]}
                  labelFormatter={() => ''}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* 4-signal grid */}
      <div className="grid grid-cols-2 gap-2">
        <Signal
          label="BREATHING"
          value={breathing.toUpperCase()}
          status={breathing}
          sub={breathing === 'absent' ? 'CHECK AIRWAY NOW' :
               breathing === 'irregular' ? 'Monitor closely' : null}
        />
        <Signal
          label="POSTURE"
          value={posture.toUpperCase()}
          status={fallen ? 'irregular' : 'normal'}
          sub={fallen ? 'FALL DETECTED' : null}
        />
        <Signal
          label="CONSCIOUSNESS"
          value={eyes_closed ? 'UNRESPONSIVE' : 'RESPONSIVE'}
          status={eyes_closed ? 'irregular' : 'normal'}
        />
        <Signal
          label="FALL DETECT"
          value={fallen ? 'DETECTED' : 'CLEAR'}
          status={fallen ? 'irregular' : 'normal'}
        />
      </div>
    </div>
  )
}
