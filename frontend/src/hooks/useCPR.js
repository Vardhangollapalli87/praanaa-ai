import { useState, useEffect, useRef, useCallback } from 'react'

export function useCPR(active) {
  const [count, setBpm]      = useState(0)
  const [feedback, setFB]    = useState('')
  const [compressions, setC] = useState(0)

  const ctxRef       = useRef(null)
  const analyserRef  = useRef(null)
  const streamRef    = useRef(null)
  const lastPeakRef  = useRef(0)
  const compRef      = useRef(0)
  const rafRef       = useRef(null)

  const THRESHOLD = 160  // tweak based on mic sensitivity

  const stop = useCallback(() => {
    if (rafRef.current)   cancelAnimationFrame(rafRef.current)
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
    if (ctxRef.current)   ctxRef.current.close()
    ctxRef.current = null
  }, [])

  useEffect(() => {
    if (!active) { stop(); return }

    async function startCPR() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        streamRef.current = stream

        const ctx      = new AudioContext()
        ctxRef.current = ctx
        const src      = ctx.createMediaStreamSource(stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        analyserRef.current = analyser
        src.connect(analyser)

        const data = new Uint8Array(analyser.frequencyBinCount)

        function detect() {
          analyser.getByteTimeDomainData(data)
          const peak = Math.max(...data)
          const now  = Date.now()

          if (peak > THRESHOLD && now - lastPeakRef.current > 300) {
            const interval = now - lastPeakRef.current
            const bpm      = interval > 0 ? Math.round(60000 / interval) : 0

            if (bpm > 40 && bpm < 200) {
              setBpm(bpm)
              compRef.current += 1
              setC(compRef.current)

              if (bpm < 100)       setFB('Push faster')
              else if (bpm > 120)  setFB('Slow down slightly')
              else                 setFB('Perfect rhythm!')
            }
            lastPeakRef.current = now
          }
          rafRef.current = requestAnimationFrame(detect)
        }
        detect()
      } catch (e) {
        setFB('Microphone not available')
      }
    }

    compRef.current = 0
    setC(0)
    setBpm(0)
    setFB('Start compressions...')
    startCPR()

    return stop
  }, [active, stop])

  return { bpm: count, feedback, compressions }
}
