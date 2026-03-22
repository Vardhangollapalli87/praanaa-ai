import { useState, useEffect, useRef } from 'react'

const API = 'http://localhost:8000/api'

export function useVitals() {
  const [vitals, setVitals] = useState({
    hr: 0, hr_critical: false, hr_confidence: 0,
    breathing: 'unknown', fallen: false,
    eyes_closed: false, posture: 'unknown',
    triage_level: null,
  })
  const [triage, setTriage] = useState(null)
  const [error,  setError]  = useState(null)

  useEffect(() => {
    let alive = true

    async function poll() {
      try {
        const [vRes, tRes] = await Promise.all([
          fetch(`${API}/vitals/data`),
          fetch(`${API}/triage/assess`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(vitals),
          })
        ])
        if (!alive) return
        const vData = await vRes.json()
        const tData = await tRes.json()
        setVitals(vData)
        setTriage(tData)
        setError(null)
      } catch (e) {
        if (alive) setError('Backend offline')
      }
    }

    poll()
    const id = setInterval(poll, 2000)
    return () => { alive = false; clearInterval(id) }
  }, [])

  return { vitals, triage, error }
}
