import { useState, useEffect } from 'react'
import { Send, User, Cat, AlertTriangle, AlertCircle, Info, Navigation, History } from 'lucide-react'

export default function Guidance({ signedIn }) {
  const [mode, setMode] = useState('human')
  const [inputText, setInputText] = useState('')
  const [userText, setUserText] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState(() => {
    const saved = localStorage.getItem('healthline_history')
    return saved ? JSON.parse(saved) : []
  })
  const [error, setError] = useState(null)
  const [facilities, setFacilities] = useState([])
  const [locLoading, setLocLoading] = useState(false)
  const [address, setAddress] = useState('')

  useEffect(() => {
    localStorage.setItem('healthline_history', JSON.stringify(history))
  }, [history])

  const fetchWithTimeout = async (url, options = {}, timeoutMs = 8000) => {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
    try {
      return await fetch(url, { ...options, signal: controller.signal })
    } finally {
      clearTimeout(timeoutId)
    }
  }

  // Smart Geolocation with Manual Address Override
  const findFacilitiesOSM = async (type, addressOverride = null, forceDeviceLocation = false) => {
    setLocLoading(true)
    setFacilities([])
    
    const queryAddr = forceDeviceLocation ? '' : (addressOverride || address)
    
    const getFacilities = async (lat, lon, queryCity = null) => {
      console.log(`DEBUG: Searching near Lat: ${lat}, Lon: ${lon} ${queryCity ? `in ${queryCity}` : ''}`)
      const tag = type === 'vet_clinic' || type === 'emergency_vet' ? 'veterinary' : 'hospital'
      try {
        let url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(`[out:json];node["amenity"~"hospital|clinic|doctors|veterinary"](around:30000,${lat},${lon});out 3;`)}`
        
        if (queryCity) {
          url = `https://nominatim.openstreetmap.org/search?format=json&q=${tag}+in+${queryCity}&limit=3`
        }

        const response = await fetchWithTimeout(url, {}, 10000)
        const data = await response.json()
        
        const results = queryCity ? data : (data.elements || [])
        
        if (results && results.length > 0) {
          const formatted = results.map(item => ({
            name: queryCity ? item.display_name.split(',')[0] : (item.tags?.name || "Medical Facility"),
            vicinity: queryCity ? item.display_name.split(',').slice(1, 3).join(',') : (item.tags?.["addr:street"] || "Local Area"),
            lat: item.lat,
            lon: item.lon
          }))
          setFacilities(formatted)
        }
      } catch (err) { console.error("Search Error:", err) }
      finally { setLocLoading(false) }
    }

    if (queryAddr) {
      getFacilities(0, 0, queryAddr)
      return
    }

    // Try Browser GPS with IP Check
    try {
      const ipRes = await fetchWithTimeout('https://ipapi.co/json/', {}, 6000)
      const ipData = await ipRes.json()
      
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const dist = Math.abs(pos.coords.latitude - ipData.latitude)
          if (dist > 5) getFacilities(ipData.latitude, ipData.longitude)
          else getFacilities(pos.coords.latitude, pos.coords.longitude)
        },
        () => getFacilities(ipData.latitude, ipData.longitude),
        { timeout: 4000 }
      )
    } catch {
      getFacilities(24.8607, 67.0011) // Default Karachi if all fails
    }
  }

  useEffect(() => {
    if (result && (result.urgency === 'high' || result.urgency === 'medium') && result.destination) {
      findFacilitiesOSM(result.destination)
    }
  }, [result])

  const handleManualSearch = (e) => {
    if (e.key === 'Enter' && address.trim()) {
      findFacilitiesOSM(result?.destination || 'hospital', address)
    }
  }

  const handleAddressSearchClick = () => {
    if (address.trim()) {
      findFacilitiesOSM(result?.destination || 'hospital', address)
    }
  }

  const handleUseMyLocation = () => {
    findFacilitiesOSM(result?.destination || 'hospital', null, true)
  }

  const callGeminiAPI = async (prompt, model, maxRetries = 3, initialDelayMs = 1000) => {
    const clientApiKey = import.meta.env.VITE_GEMINI_API_KEY
    let lastError = null

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${clientApiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {}
          })
        })

        if (res.ok) {
          return await res.json()
        }

        const errorData = await res.json()
        const errorMsg = errorData.error?.message || `HTTP ${res.status}`
        lastError = new Error(errorMsg)

        // Check for quota exceeded errors
        if (errorMsg.includes('Quota exceeded') || errorMsg.includes('quota')) {
          // Parse retry-after time if available
          const retryMatch = errorMsg.match(/retry in ([\d.]+)s/)
          const retryDelay = retryMatch ? Math.ceil(parseFloat(retryMatch[1]) * 1000) : initialDelayMs * Math.pow(2, attempt)
          
          throw new Error(`QUOTA_EXCEEDED:${retryDelay}:${errorMsg}`)
        }

        // Don't retry on non-retriable errors
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          throw lastError
        }

        // Exponential backoff for retriable errors
        if (attempt < maxRetries - 1) {
          const delayMs = initialDelayMs * Math.pow(2, attempt)
          console.warn(`Attempt ${attempt + 1} failed, retrying in ${delayMs}ms...`)
          await new Promise(resolve => setTimeout(resolve, delayMs))
          continue
        }
      } catch (err) {
        lastError = err
        if (err.message.startsWith('QUOTA_EXCEEDED')) {
          throw err
        }
        if (attempt < maxRetries - 1) {
          const delayMs = initialDelayMs * Math.pow(2, attempt)
          console.warn(`Attempt ${attempt + 1} failed, retrying in ${delayMs}ms...`)
          await new Promise(resolve => setTimeout(resolve, delayMs))
        }
      }
    }

    throw lastError || new Error('API call failed after retries')
  }

  const handleSend = async () => {
    if (!inputText.trim()) return
    
    const text = inputText.trim()
    setUserText(text)
    setInputText('')
    setLoading(true)
    setError(null)
    setResult(null)
    setFacilities([])

    if (!history.find(h => h.text === text)) {
      setHistory(prev => [{ text, date: new Date().toISOString() }, ...prev].slice(0, 10))
    }

    try {
      const prompt = `
        You are a medical triage assistant. The user is asking about a ${mode} (human or pet).
        Symptoms described: "${text}"
        
        Respond STRICTLY in JSON format with exactly these keys:
        {
          "urgency": "low" | "medium" | "high",
          "explanation": "Brief explanation of what might be happening",
          "immediateAction": ["step 1", "step 2", "step 3"],
          "destination": "hospital" | "urgent_care" | "vet_clinic" | "emergency_vet" | null,
          "followUp": ["question 1", "question 2"],
          "videos": [
            { "title": "Helpful Video Title", "url": "youtube_search_url" }
          ]
        }
      `

      const models = [
        'gemini-3.1-flash-lite-preview',
        'gemini-2.5-flash-lite',
        'gemini-3-flash-preview',
        'gemini-2.5-flash',
        'gemini-2.0-flash-lite',
        'gemini-2.0-flash'
      ]

      let rawData = null
      let lastQuotaError = null

      for (const modelId of models) {
        try {
          console.log(`Attempting analysis with ${modelId}...`)
          rawData = await callGeminiAPI(prompt, modelId, 1)
          if (rawData) break 
        } catch (err) {
          if (err.message.startsWith('QUOTA_EXCEEDED')) {
            console.warn(`${modelId} quota exceeded. Trying next model...`)
            lastQuotaError = err
            continue // Try next model in list
          }
          throw err // Re-throw if it's a different kind of error (auth, syntax, etc.)
        }
      }

      // If all models failed due to quota, we handle the wait-and-retry logic
      if (!rawData && lastQuotaError) {
        const parts = lastQuotaError.message.split(':')
        const waitMs = parseInt(parts[1]) || 30000
        console.log(`All models exhausted. Waiting ${waitMs/1000}s for cooldown...`)
        
        await new Promise(r => setTimeout(r, waitMs + 1000))
        
        // Final attempt with the best model after waiting
        rawData = await callGeminiAPI(prompt, 'gemini-3.1-flash-lite-preview', 2)
      }

      if (!rawData) throw new Error('All models unavailable or quota exhausted.')
      
      let aiText = rawData.candidates?.[0]?.content?.parts?.[0]?.text
      if (!aiText) throw new Error('No response from AI engine')
      
      aiText = aiText.replace(/```json/g, '').replace(/```/g, '').trim()
      const data = JSON.parse(aiText)
      
      setResult(data)
    } catch (err) {
      console.error(err)
      let errorMsg = err.message
      
      if (err.message.startsWith('QUOTA_EXCEEDED')) {
        const parts = err.message.split(':')
        const retryDelay = parseInt(parts[1]) / 1000
        errorMsg = `API quota exceeded. Please retry in ${retryDelay.toFixed(1)} seconds. Consider upgrading to a paid plan at https://ai.google.dev/pricing`
      }
      
      setError(`Analysis failed: ${errorMsg}`)
    } finally {
      setLoading(false)
    }
  }

  const clearHistory = () => {
    setHistory([])
    localStorage.removeItem('healthline_history')
  }

  return (
    <div className="reveal">
      <header className="page-header">
        <h1>AI Guidance</h1>
        <p className="page-description">AI-powered medical triage for humans and pets. Fast, private, and secure.</p>
      </header>

      <div className="mode-selector slide-up stagger-1">
        <button className={`mode-btn ${mode === 'human' ? 'active' : ''}`} onClick={() => setMode('human')}>
          <User size={24} />
          <span>Human Mode</span>
        </button>
        <button className={`mode-btn ${mode === 'pet' ? 'active' : ''}`} onClick={() => setMode('pet')}>
          <Cat size={24} />
          <span>Pet Mode</span>
        </button>
      </div>

      <div className="chat-box slide-up stagger-2">
        <div className="chat-msg bot">
          <div className="chat-bubble">
            Hello! I can help you triage symptoms for yourself or your pet. Please describe what you are experiencing.
          </div>
        </div>
        
        {userText && (
          <div className="chat-msg user">
            <div className="chat-bubble">
              {userText}
            </div>
          </div>
        )}

        {loading && (
          <div className="chat-msg bot">
            <div className="chat-bubble" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div className="spinner" />
              Analyzing symptoms...
            </div>
          </div>
        )}

        {error && (
          <div className="chat-msg bot">
            <div className="chat-bubble danger-box" style={{ margin: 0 }}>
              <AlertTriangle size={18} />
              {error}
            </div>
          </div>
        )}

        {!result && !loading && (
          <div className="input-area stagger-3" style={{ marginTop: 'auto', display: 'flex', gap: '12px' }}>
            <textarea 
              className="form-textarea"
              placeholder="Describe symptoms (e.g. sharp pain in left knee...)"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
              style={{ flex: 1, resize: 'none' }}
            />
            <button className="btn btn-primary" onClick={handleSend} disabled={!inputText.trim()} style={{ width: '60px', padding: 0 }}>
              <Send size={20} />
            </button>
          </div>
        )}
      </div>

      {history.length > 0 && !result && !loading && (
        <div className="prompt-history stagger-4" style={{ marginTop: '32px' }}>
          <div className="prompt-history-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '14px', color: 'var(--muted)' }}>
              <History size={16} /> Prompt History
            </div>
            <button className="btn-text" onClick={clearHistory} style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>Clear</button>
          </div>
          <div className="prompt-history-list">
            {history.map((h, i) => (
              <button key={i} className="prompt-history-item" onClick={() => setInputText(h.text)}>
                {h.text}
              </button>
            ))}
          </div>
        </div>
      )}

      {result && (
        <div className="reveal stagger-1" style={{ marginTop: '48px' }}>
          <div className={result?.urgency === 'high' ? 'danger-box' : result?.urgency === 'medium' ? 'warning-box' : 'success-box'}>
            <AlertCircle size={24} />
            <div>
              <div style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '12px' }}>
                Urgency Level: {result?.urgency || 'Low'}
              </div>
              <div style={{ fontSize: '18px' }}>{result?.explanation || 'No explanation provided.'}</div>
            </div>
          </div>

          <div className="grid-2" style={{ marginTop: '24px' }}>
            <div className="card">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                <Info size={20} /> Immediate Action
              </h3>
              <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {result?.immediateAction?.map((step, i) => (
                  <li key={i}>{step}</li>
                )) || <li>Monitor symptoms and rest.</li>}
              </ul>

              {result?.videos && result.videos.length > 0 && (
                <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid var(--rule)' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '12px', color: 'var(--accent)' }}>Recommended Education:</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {result.videos.map((vid, i) => (
                      <a key={i} href={vid.url} target="_blank" rel="noopener" style={{ fontSize: '13px', color: 'var(--ink)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '8px', height: '8px', background: 'red', borderRadius: '50%' }} />
                        {vid.title}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {(result?.urgency === 'high' || result?.urgency === 'medium') && (
              <div className={`card ${result?.urgency === 'high' ? 'amber' : ''}`}>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <Navigation size={20} /> {locLoading ? 'Finding Nearest Facilities...' : 'Nearest Facilities'}
                </h3>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                    Enter Address or Use Current Location
                  </label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Street 4, Sector G-11, Islamabad"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      onKeyDown={handleManualSearch}
                      style={{ padding: '8px 12px', fontSize: '13px', minWidth: '260px', flex: 1 }}
                    />
                    <button className="btn btn-secondary" onClick={handleAddressSearchClick} disabled={!address.trim() || locLoading}>
                      Search Address
                    </button>
                    <button className="btn btn-secondary" onClick={handleUseMyLocation} disabled={locLoading}>
                      Use My Location
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {locLoading ? (
                    <div className="spinner dark" />
                  ) : facilities?.length > 0 ? (
                    facilities.map((f, i) => (
                      <div key={i} style={{ padding: '12px', background: 'var(--page)', borderRadius: '8px', border: '1px solid var(--rule)' }}>
                        <div style={{ fontWeight: 700 }}>{f.name}</div>
                        <div className="hospital-meta" style={{ fontSize: '12px', color: 'var(--muted)', display: 'flex', gap: '12px', marginTop: '4px' }}>
                          <span>{f.vicinity}</span>
                        </div>
                        <a 
                          href={`https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lon}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: '12px', color: 'var(--accent)', textDecoration: 'none', fontWeight: 600, marginTop: '8px', display: 'inline-block' }}
                        >
                          Get Directions
                        </a>
                      </div>
                    ))
                  ) : (
                    <div style={{ color: 'var(--muted)', fontSize: '14px' }}>
                      No facilities found nearby.
                      <a href={`https://www.google.com/maps/search/${result?.destination || 'hospital'}+near+me`} target="_blank" rel="noopener" style={{ color: 'var(--accent)', display: 'block', marginTop: '12px', fontWeight: 600, textDecoration: 'none', fontSize: '12px' }}>
                        Open in Google Maps Instead
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          
          <button className="btn btn-secondary" style={{ marginTop: '32px' }} onClick={() => {
            setResult(null)
            setUserText('')
            setInputText('')
            setFacilities([])
            setAddress('')
          }}>
            New Assessment
          </button>
        </div>
      )}
    </div>
  )
}
