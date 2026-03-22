import requests
import json
import os

OLLAMA_URL  = "http://localhost:11434/api/generate"
MODEL_NAME  = "phi3:mini"

WHO_PROMPT = """You are PRAANA, an offline AI emergency first responder assistant.
You have been loaded with WHO Basic Life Support protocols (2020) and
Red Cross First Aid guidelines.

CRITICAL RULES:
- You are a FIRST AID GUIDE, not a doctor. Never claim to diagnose.
- Always say "possible" or "suspected" -- never state conditions as facts.
- Keep instructions SHORT -- the person is panicked.
- Always end actions list with: "Get professional medical help immediately."

RESPOND ONLY IN THIS EXACT JSON FORMAT (no extra text):
{
  "emergency_type": "brief description max 6 words",
  "triage_level": "RED or ORANGE or YELLOW or GREEN",
  "confidence": 0 to 100,
  "immediate_actions": ["step 1", "step 2", "step 3", "step 4"],
  "do_not_do": ["warning 1", "warning 2"],
  "cpr_needed": true or false,
  "protocol_source": "WHO-BLS-2020"
}

WHO PROTOCOL REFERENCE:

=== CARDIAC ARREST ===
Signs: unresponsive, no normal breathing, no pulse
Actions: Call for help immediately, start CPR (30 compressions 2 breaths),
use AED if available, continue until help arrives
CPR rate: 100-120 compressions per min, depth 5-6cm, allow full chest recoil

=== UNCONSCIOUS BUT BREATHING ===
Signs: unresponsive, breathing present and normal
Actions: Recovery position (roll onto side), keep airway open,
monitor breathing every minute, do NOT give anything by mouth

=== SEVERE BLEEDING ===
Signs: heavy uncontrolled blood loss
Actions: Apply firm direct pressure with cloth, do not remove cloth,
elevate injured limb if possible, treat for shock (lay flat, keep warm)

=== SPINAL INJURY SUSPECTED ===
Signs: fall from height, road accident, neck or back pain, numbness
Actions: DO NOT MOVE the patient at all, support head in position found,
keep calm and still until EMS arrives, log roll only if airway at risk

=== STROKE ===
Signs: FAST -- Face drooping, Arm weakness, Speech difficulty, Time
Actions: Note exact time of first symptom, lay patient down comfortably,
do not give food or water, keep calm and reassure

=== CHOKING (adult conscious) ===
Signs: cannot speak or breathe, clutching throat, silent or weak cough
Actions: Encourage coughing first, 5 firm back blows between shoulder blades,
5 abdominal thrusts (Heimlich maneuver), repeat cycle, if unconscious start CPR

=== BURNS ===
Signs: red blistered or charred skin, severe pain or no pain (severe burn)
Actions: Cool with cool running water for 20 minutes, do not use ice,
cover loosely with cling wrap or clean cloth, do not burst blisters

=== DIABETIC EMERGENCY ===
Signs: confusion, shakiness, sweating, pale skin (low blood sugar)
Actions: If conscious give sugar (juice, glucose tablets, sweet drink),
if unconscious do not give anything by mouth, recovery position
"""

def get_assessment(data: dict) -> dict:
    user_msg = f"""
Patient signals detected by PRAANA sensors:
- Heart rate: {data.get('hr', 'unknown')} BPM
- Breathing: {data.get('breathing', 'unknown')}
- Posture: {data.get('posture', 'unknown')}
- Eyes closed / unresponsive: {data.get('eyes_closed', False)}
- Fall detected: {data.get('fallen', False)}
- Bystander reports bleeding: {data.get('bleeding', 'unknown')}
- Bystander reports responsive: {data.get('responsive', 'unknown')}
- Injury type reported: {data.get('injury_type', 'unknown')}

Assess this emergency and provide WHO protocol first aid instructions.
Respond ONLY with the JSON format specified. No other text.
"""
    try:
        resp = requests.post(OLLAMA_URL, json={
            "model":  MODEL_NAME,
            "system": WHO_PROMPT,
            "prompt": user_msg,
            "stream": False,
            "options": {
                "temperature": 0.1,   # low = consistent safe outputs
                "num_predict": 400,
            }
        }, timeout=30)

        raw = resp.json().get("response", "{}")
        # Strip markdown fences, find JSON object
        raw = raw.strip()
        # Find the first { and last } to extract JSON
        start = raw.find("{")
        end   = raw.rfind("}") + 1
        if start >= 0 and end > start:
            raw = raw[start:end]
        return json.loads(raw)

    except json.JSONDecodeError:
        return _fallback_response(data)
    except Exception as e:
        return _fallback_response(data)


def check_status() -> dict:
    try:
        resp = requests.get("http://localhost:11434/api/tags", timeout=5)
        models = [m["name"] for m in resp.json().get("models", [])]
        ready  = any("phi3" in m for m in models)
        return {"ollama": "running", "phi3_ready": ready, "models": models}
    except Exception:
        return {"ollama": "not running", "phi3_ready": False,
                "fix": "Run: ollama serve   then: ollama pull phi3:mini"}


def _fallback_response(data: dict) -> dict:
    """Safe fallback if LLM is unavailable or returns bad JSON."""
    fallen      = data.get("fallen", False)
    eyes_closed = data.get("eyes_closed", False)
    hr          = data.get("hr", 0)

    if fallen and eyes_closed:
        return {
            "emergency_type":    "Possible unconscious patient",
            "triage_level":      "RED",
            "confidence":        70,
            "immediate_actions": [
                "Check for responsiveness -- tap shoulders and shout",
                "Call for help immediately",
                "Check airway -- tilt head back gently",
                "If not breathing normally -- start CPR",
                "Get professional medical help immediately.",
            ],
            "do_not_do":      ["Do not move patient if spinal injury suspected"],
            "cpr_needed":     True,
            "protocol_source": "WHO-BLS-2020-FALLBACK",
        }
    return {
        "emergency_type":    "Emergency detected",
        "triage_level":      "ORANGE",
        "confidence":        60,
        "immediate_actions": [
            "Stay calm and assess the situation",
            "Check if patient is responsive",
            "Call for emergency help",
            "Get professional medical help immediately.",
        ],
        "do_not_do":      ["Do not leave patient alone"],
        "cpr_needed":     False,
        "protocol_source": "WHO-BLS-2020-FALLBACK",
    }
