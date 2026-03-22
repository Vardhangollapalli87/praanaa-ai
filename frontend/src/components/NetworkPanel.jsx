import React, { useState, useEffect, useCallback } from 'react'

const API = 'http://localhost:8000/api'

const Row = ({ label, value, color }) => (
  <div className="flex items-center justify-between py-1.5 border-b"
       style={{ borderColor: '#0f2035' }}>
    <span className="text-[10px] tracking-widest" style={{ color: '#2a4060' }}>
      {label}
    </span>
    <span className="text-[11px] font-bold font-mono"
          style={{ color: color || '#c8d8e8' }}>
      {value || '--'}
    </span>
  </div>
)

const Badge = ({ ok, label }) => (
  <span className="text-[9px] px-2 py-0.5 rounded tracking-widest font-bold"
        style={{
          background: ok ? '#082a18' : '#1a0808',
          color:      ok ? '#1d9e75' : '#e24b4a',
          border:     `0.5px solid ${ok ? '#1d9e75' : '#e24b4a'}`,
        }}>
    {label}
  </span>
)

export default function NetworkPanel() {
  const [status,   setStatus]   = useState(null)
  const [loading,  setLoading]  = useState(false)
  const [hsLoading, setHSLoad]  = useState(false)
  const [ssid,     setSSID]     = useState('PRAANA-DEMO')
  const [pass,     setPass]     = useState('praana2025')
  const [msg,      setMsg]      = useState('')
  const [copied,   setCopied]   = useState(false)

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`${API}/network/status`)
      setStatus(await res.json())
    } catch {
      setStatus(null)
    }
  }, [])

  useEffect(() => {
    fetchStatus()
    const id = setInterval(fetchStatus, 5000)
    return () => clearInterval(id)
  }, [fetchStatus])

  async function startHotspot() {
    setHSLoad(true)
    setMsg('')
    try {
      const res = await fetch(`${API}/network/hotspot/start`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ssid, password: pass }),
      })
      const data = await res.json()
      if (data.success) {
        setMsg(`Hotspot started — connect to "${ssid}"`)
        fetchStatus()
      } else {
        setMsg(`Failed: ${data.error}`)
      }
    } catch {
      setMsg('Could not reach backend')
    }
    setHSLoad(false)
  }

  async function stopHotspot() {
    setHSLoad(true)
    try {
      await fetch(`${API}/network/hotspot/stop`, { method: 'POST' })
      setMsg('Hotspot stopped')
      fetchStatus()
    } catch {
      setMsg('Could not reach backend')
    }
    setHSLoad(false)
  }

  function copyURL() {
    if (!status?.frontend_url) return
    navigator.clipboard.writeText(status.frontend_url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const url = status?.frontend_url

  return (
    <div className="flex flex-col gap-3">

      {/* Live status */}
      <div className="p-3 rounded border" style={{ background: '#080f1e', borderColor: '#0f2035' }}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[9px] tracking-widest" style={{ color: '#2a4060' }}>
            NETWORK STATUS
          </span>
          <div className="flex gap-1">
            <Badge ok={!!status?.lan_ip} label="LAN" />
            <Badge ok={status?.hotspot_active} label="HOTSPOT" />
            <Badge ok={status?.qr_available} label="QR" />
          </div>
        </div>

        <Row label="LAN IP"       value={status?.lan_ip}      color="#1d9e75" />
        <Row label="HOTSPOT IP"   value={status?.hotspot_ip}  color="#ef9f27" />
        <Row label="WIFI IFACE"   value={status?.wifi_iface}  />
        <Row label="FRONTEND"     value={`port ${status?.frontend_port}`} />
        <Row label="BACKEND"      value={`port ${status?.backend_port}`} />
      </div>

      {/* Access URL + copy */}
      {url && (
        <div className="p-3 rounded border" style={{ background: '#060e1a', borderColor: '#0f3020' }}>
          <div className="text-[9px] tracking-widest mb-2" style={{ color: '#2a4060' }}>
            SHARE THIS URL — anyone on same network
          </div>
          <div className="flex items-center gap-2">
            <span className="flex-1 text-sm font-bold font-mono"
                  style={{ color: '#1d9e75', wordBreak: 'break-all' }}>
              {url}
            </span>
            <button onClick={copyURL}
                    className="px-3 py-1 rounded text-[10px] font-bold tracking-widest flex-shrink-0 transition-all active:scale-95"
                    style={{
                      background: copied ? '#082a18' : '#0a1a10',
                      color:      copied ? '#1d9e75' : '#4a8060',
                      border:     `0.5px solid ${copied ? '#1d9e75' : '#0f3020'}`,
                    }}>
              {copied ? 'COPIED' : 'COPY'}
            </button>
          </div>
        </div>
      )}

      {/* QR Code */}
      {status?.qr_base64 && (
        <div className="flex flex-col items-center p-3 rounded border"
             style={{ background: '#060d18', borderColor: '#0f2035' }}>
          <div className="text-[9px] tracking-widest mb-2" style={{ color: '#2a4060' }}>
            SCAN TO OPEN PRAANA ON ANY PHONE
          </div>
          <img
            src={`data:image/png;base64,${status.qr_base64}`}
            alt="Access QR"
            className="rounded"
            style={{ width: 160, height: 160, imageRendering: 'pixelated' }}
          />
          <div className="text-[9px] mt-2" style={{ color: '#1a3040' }}>
            Phone must be on same WiFi network
          </div>
        </div>
      )}

      {/* Hotspot control */}
      <div className="p-3 rounded border" style={{ background: '#080f1e', borderColor: '#0f2035' }}>
        <div className="text-[9px] tracking-widest mb-3" style={{ color: '#2a4060' }}>
          WIFI HOTSPOT — share without venue WiFi
        </div>

        {!status?.hotspot_capable && (
          <div className="text-[10px] mb-2 p-2 rounded"
               style={{ background: '#1a1008', color: '#ef9f27',
                        border: '0.5px solid #2a2008' }}>
            nmcli not available. Install: sudo apt install network-manager
          </div>
        )}

        <div className="flex flex-col gap-2 mb-3">
          <div className="flex flex-col gap-1">
            <span className="text-[9px] tracking-widest" style={{ color: '#2a4060' }}>
              NETWORK NAME (SSID)
            </span>
            <input
              value={ssid}
              onChange={e => setSSID(e.target.value)}
              className="px-2 py-1.5 rounded text-xs font-mono"
              style={{ background: '#060d18', color: '#c8d8e8',
                       border: '0.5px solid #0f2035' }}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[9px] tracking-widest" style={{ color: '#2a4060' }}>
              PASSWORD
            </span>
            <input
              value={pass}
              onChange={e => setPass(e.target.value)}
              className="px-2 py-1.5 rounded text-xs font-mono"
              style={{ background: '#060d18', color: '#c8d8e8',
                       border: '0.5px solid #0f2035' }}
            />
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={startHotspot}
            disabled={hsLoading || !status?.hotspot_capable || status?.hotspot_active}
            className="flex-1 py-2 rounded text-[11px] font-bold tracking-widest transition-all active:scale-95"
            style={{
              background: status?.hotspot_active ? '#0a1a10' : '#082a18',
              color:      status?.hotspot_active ? '#2a4060'  : '#1d9e75',
              border:     `0.5px solid ${status?.hotspot_active ? '#0f2035' : '#1d9e75'}`,
              opacity:    (!status?.hotspot_capable || status?.hotspot_active) ? 0.5 : 1,
            }}>
            {hsLoading ? 'STARTING...' : 'START HOTSPOT'}
          </button>

          <button
            onClick={stopHotspot}
            disabled={hsLoading || !status?.hotspot_active}
            className="flex-1 py-2 rounded text-[11px] font-bold tracking-widest transition-all active:scale-95"
            style={{
              background: '#1a0808',
              color:      '#e24b4a',
              border:     '0.5px solid #e24b4a',
              opacity:    (!status?.hotspot_active) ? 0.5 : 1,
            }}>
            {hsLoading ? 'STOPPING...' : 'STOP HOTSPOT'}
          </button>
        </div>

        {status?.hotspot_active && (
          <div className="mt-3 p-2 rounded slide-up"
               style={{ background: '#082a18', border: '0.5px solid #1d9e75' }}>
            <div className="text-[10px] font-bold mb-1" style={{ color: '#1d9e75' }}>
              HOTSPOT ACTIVE
            </div>
            <div className="text-[10px]" style={{ color: '#4a8060' }}>
              Network: <span style={{ color: '#1d9e75' }}>{status.hotspot_ssid}</span>
            </div>
            <div className="text-[10px]" style={{ color: '#4a8060' }}>
              Password: <span style={{ color: '#1d9e75' }}>{status.hotspot_password}</span>
            </div>
            <div className="text-[10px] mt-1" style={{ color: '#4a8060' }}>
              Tell everyone to connect to this network, then open the URL above
            </div>
          </div>
        )}

        {msg && (
          <div className="mt-2 text-[10px] p-1.5 rounded"
               style={{ background: '#0a1020', color: '#4a6080',
                        border: '0.5px solid #0f2035' }}>
            {msg}
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="p-3 rounded border" style={{ background: '#060d18', borderColor: '#0a1828' }}>
        <div className="text-[9px] tracking-widest mb-2" style={{ color: '#1a3040' }}>
          HOW TO ACCESS ON PHONE
        </div>
        {[
          ['If venue has WiFi', 'Connect phone + laptop to same network. Open URL above in Chrome.'],
          ['If no venue WiFi', 'Start hotspot above. Phone connects to PRAANA-DEMO. Open URL.'],
          ['Install as app',   'In Chrome tap menu → Add to Home Screen. Opens fullscreen like native app.'],
          ['Camera on phone',  'For camera/mic on LAN, run: npx serve dist -l 3000 --ssl-cert cert.pem'],
        ].map(([title, desc]) => (
          <div key={title} className="mb-2">
            <div className="text-[10px] font-bold" style={{ color: '#2a4060' }}>{title}</div>
            <div className="text-[9px]" style={{ color: '#1a3040' }}>{desc}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
