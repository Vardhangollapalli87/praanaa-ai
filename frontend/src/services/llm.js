/**
 * llm.js — 3-layer LLM service
 *
 * Layer 1: Groq API  (online, Llama 3 70B, best quality, ~1 sec)
 * Layer 2: WebLLM    (offline, Phi-3 in browser via WebGPU, ~5 sec)
 * Layer 3: WHO table (always, instant, 100% reliable, offline)
 *
 * Falls through layers automatically. UI shows which source answered.
 */

import { getOfflineProtocol } from '../utils/whoProtocols'

const BACKEND = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

// ── WebLLM state ──────────────────────────────────────────────
let _webllmEngine   = null
let _webllmLoading  = false
let _webllmReady    = false
let _webllmProgress = 0

export function getWebLLMProgress() { return _webllmProgress }
export function isWebLLMReady()     { return _webllmReady }

/**
 * Pre-load WebLLM model in background after app starts.
 * Stores model in browser IndexedDB -- only downloads once.
 */
export async function preloadWebLLM(onProgress) {
  // Only works in browsers with WebGPU
  if (!('gpu' in navigator)) return false
  if (_webllmLoading || _webllmReady) return _webllmReady

  _webllmLoading = true
  try {
    const { CreateMLCEngine } = await import(
      'https://esm.run/@mlc-ai/web-llm'
    )
    _webllmEngine = await CreateMLCEngine(
      'Phi-3-mini-4k-instruct-q4f16_1-MLC',
      {
        initProgressCallback: (p) => {
          _webllmProgress = Math.round(p.progress * 100)
          onProgress?.(_webllmProgress)
        }
      }
    )
    _webllmReady   = true
    _webllmLoading = false
    console.log('[PRAANA] WebLLM ready -- offline AI active')
    return true
  } catch (e) {
    console.warn('[PRAANA] WebLLM failed to load:', e.message)
    _webllmLoading = false
    return false
  }
}

/**
 * Call WebLLM with the WHO system prompt.
 */
async function _webllmAssess(vitals, inputs) {
  if (!_webllmEngine) return null

  const WHO_PROMPT = `You are PRAANA, an offline AI emergency first responder.
You have WHO Basic Life Support 2020 protocols loaded.
CRITICAL: Respond ONLY with valid JSON. No other text.
Format: {"emergency_type":"...","triage_level":"RED|ORANGE|YELLOW|GREEN",
"confidence":0-100,"immediate_actions":["..."],"do_not_do":["..."],"cpr_needed":true|false,"protocol_source":"WHO-BLS-2020-WEBLLM"}`

  const userMsg = `Patient: HR=${vitals.hr} BPM, breathing=${vitals.breathing},
posture=${vitals.posture}, eyes_closed=${vitals.eyes_closed},
fallen=${vitals.fallen}, bleeding=${inputs.bleeding},
responsive=${inputs.responsive}, injury=${inputs.injury_type}.
Provide WHO first aid assessment in JSON only.`

  const reply = await _webllmEngine.chat.completions.create({
    messages: [
      { role: 'system', content: WHO_PROMPT },
      { role: 'user',   content: userMsg },
    ],
    temperature: 0.1,
    max_tokens:  400,
  })

  const raw = reply.choices[0].message.content
  const clean = raw.trim().replace(/```json|```/g, '').trim()
  return JSON.parse(clean)
}

/**
 * Main assessment function.
 * Tries all 3 layers, returns first successful result.
 *
 * @param {object} vitals  - { hr, breathing, posture, fallen, eyes_closed }
 * @param {object} inputs  - { bleeding, responsive, injury_type }
 * @param {object} triage  - { level } from triage engine
 * @returns {object}       - assessment with source field
 */
export async function getAssessment(vitals, inputs, triage) {

  // ── Layer 1: Groq API (needs internet) ───────────────────
  if (navigator.onLine) {
    try {
      const controller = new AbortController()
      const timeout    = setTimeout(() => controller.abort(), 8000)

      const res = await fetch(`${BACKEND}/llm/assess`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ...vitals, ...inputs }),
        signal:  controller.signal,
      })
      clearTimeout(timeout)

      if (res.ok) {
        const data = await res.json()
        return { ...data, source: 'groq', offline: false }
      }
    } catch (e) {
      if (e.name !== 'AbortError') {
        console.warn('[PRAANA] Groq unavailable:', e.message)
      }
    }
  }

  // ── Layer 2: WebLLM in browser (offline, needs WebGPU) ───
  if (_webllmReady && _webllmEngine) {
    try {
      const result = await _webllmAssess(vitals, inputs)
      if (result) {
        return { ...result, source: 'webllm', offline: true }
      }
    } catch (e) {
      console.warn('[PRAANA] WebLLM assessment failed:', e.message)
    }
  }

  // ── Layer 3: WHO protocol lookup (always works) ───────────
  console.log('[PRAANA] Using offline WHO protocol lookup')
  return {
    ...getOfflineProtocol(
      triage?.level,
      inputs?.injury_type,
      vitals?.fallen
    ),
    source: 'who_offline',
    offline: true,
  }
}

/**
 * Source labels shown in UI.
 */
export const SOURCE_LABELS = {
  groq:        { label: 'AI ONLINE',    color: '#1d9e75' },
  webllm:      { label: 'AI OFFLINE',   color: '#ef9f27' },
  who_offline: { label: 'WHO PROTOCOL', color: '#378add' },
}
