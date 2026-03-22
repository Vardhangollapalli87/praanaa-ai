import { useEffect, useRef } from 'react'

export function useVoiceActivation(onTrigger) {
  const recRef = useRef(null)

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return

    const rec = new SpeechRecognition()
    rec.continuous    = true
    rec.interimResults = true
    rec.lang          = 'en-IN'  // Indian English
    recRef.current    = rec

    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const said = e.results[i][0].transcript.toLowerCase()
        if (said.includes('praana') && said.includes('emergency')) {
          onTrigger()
          return
        }
        // Also accept "start emergency" as trigger
        if (said.includes('start emergency')) {
          onTrigger()
          return
        }
      }
    }

    rec.onerror = (e) => {
      if (e.error === 'no-speech') return
      // Restart on other errors
      setTimeout(() => { try { rec.start() } catch (_) {} }, 1000)
    }

    rec.onend = () => {
      // Keep alive — restart when it stops
      setTimeout(() => { try { rec.start() } catch (_) {} }, 200)
    }

    try { rec.start() } catch (_) {}

    return () => {
      try { rec.stop() } catch (_) {}
    }
  }, [onTrigger])
}
