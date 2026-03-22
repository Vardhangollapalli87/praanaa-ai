/**
 * whoProtocols.js
 * Complete offline WHO first aid protocol lookup table.
 * No AI, no network, no latency. Always works.
 * Source: WHO Basic Life Support 2020 + Red Cross First Aid Guidelines
 */

const PROTOCOLS = {

  // ── RED: Immediate life threat ──────────────────────────────

  RED_fall: {
    emergency_type: "Possible spinal injury with unconsciousness",
    immediate_actions: [
      "DO NOT move the patient -- possible spinal injury",
      "Check airway -- tilt head back gently if no neck injury suspected",
      "Check breathing -- look, listen, feel for 10 seconds",
      "If not breathing -- start CPR: 30 compressions then 2 breaths at 100/min",
      "Send someone to call 108 immediately",
      "Keep patient warm -- cover with any available cloth",
      "Get professional medical help immediately",
    ],
    do_not_do: [
      "Do NOT move or lift the patient",
      "Do NOT give water or food",
      "Do NOT leave patient alone",
      "Do NOT remove helmet if wearing one",
    ],
    cpr_needed: true,
    confidence: 91,
  },

  RED_accident: {
    emergency_type: "Severe trauma -- possible life-threatening injuries",
    immediate_actions: [
      "Call 108 immediately -- this is life threatening",
      "Keep patient completely still -- do not move",
      "Control visible bleeding -- apply firm direct pressure with cloth",
      "Do not remove cloth once applied -- add more on top",
      "Keep patient warm and reassured",
      "Monitor breathing every 30 seconds",
      "Get professional medical help immediately",
    ],
    do_not_do: [
      "Do NOT remove objects stuck in wounds",
      "Do NOT give anything by mouth",
      "Do NOT move patient if spinal injury suspected",
      "Do NOT remove helmet",
    ],
    cpr_needed: false,
    confidence: 90,
  },

  RED_medical: {
    emergency_type: "Critical medical emergency -- unconscious patient",
    immediate_actions: [
      "Tap shoulders firmly and shout -- check responsiveness",
      "Call 108 immediately -- send someone if possible",
      "Open airway -- tilt head back, lift chin",
      "Check breathing for 10 seconds -- look, listen, feel",
      "If no normal breathing -- start CPR immediately",
      "30 hard fast compressions in center of chest",
      "2 rescue breaths -- then repeat",
      "Continue until help arrives or patient recovers",
    ],
    do_not_do: [
      "Do NOT give water or medication",
      "Do NOT leave patient alone",
      "Do NOT stop CPR until help arrives",
    ],
    cpr_needed: true,
    confidence: 93,
  },

  RED_unknown: {
    emergency_type: "Critical condition -- immediate action required",
    immediate_actions: [
      "Check if patient is conscious -- shout and tap shoulders",
      "Call 108 immediately",
      "Open airway -- tilt head back, lift chin",
      "If not breathing normally -- start CPR immediately",
      "30 chest compressions then 2 breaths -- repeat",
      "Keep patient warm until help arrives",
      "Get professional medical help immediately",
    ],
    do_not_do: [
      "Do NOT leave patient alone",
      "Do NOT give anything by mouth if unconscious",
      "Do NOT stop until help arrives",
    ],
    cpr_needed: true,
    confidence: 88,
  },

  // ── ORANGE: Urgent care needed ──────────────────────────────

  ORANGE_fall: {
    emergency_type: "Fall with injury -- urgent care needed",
    immediate_actions: [
      "Keep patient calm and still",
      "Ask where it hurts -- check for visible injuries",
      "If bleeding -- apply direct pressure with clean cloth for 10 minutes",
      "If possible back or neck pain -- do NOT let patient move",
      "If arm or leg injury -- support and immobilize the limb",
      "Keep patient warm -- treat for shock if pale and cold",
      "Call for medical help",
    ],
    do_not_do: [
      "Do NOT rush patient to stand up",
      "Do NOT move if neck or back pain reported",
      "Do NOT apply pressure to eye injuries",
    ],
    cpr_needed: false,
    confidence: 83,
  },

  ORANGE_accident: {
    emergency_type: "Road accident -- urgent medical attention needed",
    immediate_actions: [
      "Ensure scene is safe before approaching",
      "Call 108 immediately",
      "Control any bleeding -- apply firm direct pressure",
      "Keep patient still and reassured",
      "Loosen tight clothing -- belt, tie, collar",
      "Monitor consciousness -- keep talking to patient",
      "Keep patient warm -- treat for shock",
    ],
    do_not_do: [
      "Do NOT remove helmet unless airway is blocked",
      "Do NOT move patient unnecessarily",
      "Do NOT give food or water",
    ],
    cpr_needed: false,
    confidence: 82,
  },

  ORANGE_medical: {
    emergency_type: "Medical emergency -- needs urgent attention",
    immediate_actions: [
      "Keep patient calm -- sit or lie down comfortably",
      "Loosen tight clothing around neck and chest",
      "If chest pain -- sit upright, loosen all clothing",
      "If diabetic and conscious -- give sugar: juice, candy, or glucose",
      "If stroke signs (face droop, arm weak, speech) -- note exact time",
      "Do not give anything by mouth if drowsy",
      "Call for medical help immediately",
    ],
    do_not_do: [
      "Do NOT give medication unless already prescribed",
      "Do NOT leave patient alone",
      "Do NOT give food or drink if drowsy or unconscious",
    ],
    cpr_needed: false,
    confidence: 80,
  },

  ORANGE_unknown: {
    emergency_type: "Serious condition -- urgent care needed",
    immediate_actions: [
      "Keep patient calm and comfortable",
      "Check and monitor breathing",
      "Loosen any tight clothing",
      "Keep patient warm",
      "Call for medical help",
      "Stay with patient and monitor closely",
    ],
    do_not_do: [
      "Do NOT leave patient alone",
      "Do NOT give anything by mouth if drowsy",
    ],
    cpr_needed: false,
    confidence: 74,
  },

  // ── YELLOW: Needs attention ─────────────────────────────────

  YELLOW_fall: {
    emergency_type: "Minor fall -- monitor for complications",
    immediate_actions: [
      "Help patient to a safe comfortable position",
      "Check for cuts, bruises, or swelling",
      "Apply cold pack wrapped in cloth to swelling -- 20 minutes",
      "If wound bleeding -- apply clean cloth, gentle pressure",
      "Watch for dizziness, confusion, worsening pain",
      "If head was hit -- monitor closely for 24 hours",
      "Seek medical attention if pain is severe or worsening",
    ],
    do_not_do: [
      "Do NOT apply ice directly to skin",
      "Do NOT ignore head injuries -- watch for confusion or vomiting",
    ],
    cpr_needed: false,
    confidence: 78,
  },

  YELLOW_accident: {
    emergency_type: "Minor accident injury -- needs assessment",
    immediate_actions: [
      "Move patient to safe location if possible",
      "Check for injuries -- head to toe",
      "Clean minor wounds with clean water",
      "Apply bandage to cuts",
      "Monitor for pain, swelling, or breathing changes",
      "Seek medical attention to rule out hidden injuries",
    ],
    do_not_do: [
      "Do NOT assume minor accident means no serious injury",
    ],
    cpr_needed: false,
    confidence: 72,
  },

  YELLOW_medical: {
    emergency_type: "Medical concern -- needs attention soon",
    immediate_actions: [
      "Keep patient comfortable and resting",
      "Monitor symptoms closely -- note any changes",
      "Ensure patient is drinking water if fully conscious",
      "Seek medical attention within the hour",
      "Note all symptoms and when they started",
    ],
    do_not_do: [
      "Do NOT ignore symptoms that worsen",
      "Do NOT give unprescribed medication",
    ],
    cpr_needed: false,
    confidence: 68,
  },

  YELLOW_unknown: {
    emergency_type: "Mild concern -- monitor closely",
    immediate_actions: [
      "Keep patient calm and comfortable",
      "Monitor breathing and consciousness",
      "Offer water if fully alert and conscious",
      "Seek medical attention if unsure",
    ],
    do_not_do: ["Do NOT leave if symptoms worsen"],
    cpr_needed: false,
    confidence: 65,
  },

  // ── GREEN: Stable ────────────────────────────────────────────

  GREEN_unknown: {
    emergency_type: "Patient appears stable",
    immediate_actions: [
      "Keep patient comfortable",
      "Monitor for any changes in condition",
      "Offer water if fully conscious",
      "Seek medical attention if any concern",
    ],
    do_not_do: [],
    cpr_needed: false,
    confidence: 80,
  },
}

const DEFAULT_PROTOCOL = {
  emergency_type: "Emergency detected -- follow basic life support",
  immediate_actions: [
    "Check if patient is conscious -- call their name, tap shoulders",
    "If unresponsive -- call 108 immediately",
    "Check airway -- tilt head back, lift chin",
    "Check breathing -- look, listen, feel for 10 seconds",
    "If not breathing -- start CPR: 30 compressions, 2 breaths",
    "Keep patient warm and still",
    "Get professional medical help immediately",
  ],
  do_not_do: [
    "Do NOT leave patient alone",
    "Do NOT give anything by mouth if unconscious",
  ],
  cpr_needed: false,
  confidence: 70,
}

/**
 * Main lookup function.
 * @param {string} triageLevel - RED | ORANGE | YELLOW | GREEN
 * @param {string} injuryType  - fall | accident | medical | unknown
 * @param {boolean} fallen     - is the patient fallen/on ground
 */
export function getOfflineProtocol(triageLevel, injuryType = "unknown", fallen = false) {
  const level  = (triageLevel || "YELLOW").toUpperCase()
  const injury = (injuryType === "unknown" && fallen) ? "fall" : (injuryType || "unknown")
  const key    = `${level}_${injury}`

  const protocol = (
    PROTOCOLS[key] ||
    PROTOCOLS[`${level}_unknown`] ||
    DEFAULT_PROTOCOL
  )

  return {
    ...protocol,
    protocol_source: "WHO-BLS-2020-OFFLINE",
    offline: true,
  }
}

export const TRIAGE_CONFIG = {
  RED:    { color: "#e24b4a", bg: "#2a0808", label: "Immediate -- life-threatening" },
  ORANGE: { color: "#d85a30", bg: "#2a1208", label: "Urgent -- serious condition"   },
  YELLOW: { color: "#ef9f27", bg: "#2a1e08", label: "Needs attention soon"          },
  GREEN:  { color: "#1d9e75", bg: "#082a18", label: "Stable -- monitor patient"     },
}
