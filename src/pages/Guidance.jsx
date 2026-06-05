import { useState, useEffect, useRef } from 'react'
import { Send, User, Cat, AlertTriangle, AlertCircle, Info, Navigation, History, Mic, MicOff } from 'lucide-react'
import { LANGUAGE_OPTIONS, LANGUAGE_INSTRUCTIONS, t } from '../i18n/guidanceStrings'
import {
  isSpeechRecognitionSupported,
  createSpeechRecognition,
  startAudioRecording,
  transcribeWithGemini,
} from '../utils/guidanceVoice'

export default function Guidance({ user }) {
  const [mode, setMode] = useState('human')
  const [language, setLanguage] = useState(() => localStorage.getItem('healthline_guidance_lang') || 'en')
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
  const [isListening, setIsListening] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [voiceStatus, setVoiceStatus] = useState('')

  const recognitionRef = useRef(null)
  const recordingSessionRef = useRef(null)

  const strings = (key) => t(language, key)
  const isRtl = language === 'ur'

  useEffect(() => {
    localStorage.setItem('healthline_history', JSON.stringify(history))
  }, [history])

  useEffect(() => {
    localStorage.setItem('healthline_guidance_lang', language)
  }, [language])

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
      if (recordingSessionRef.current?.recorder?.state === 'recording') {
        recordingSessionRef.current.recorder.stop()
      }
    }
  }, [])

  const fetchWithTimeout = async (url, options = {}, timeoutMs = 8000) => {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
    try {
      return await fetch(url, { ...options, signal: controller.signal })
    } finally {
      clearTimeout(timeoutId)
    }
  }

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
            name: queryCity ? item.display_name.split(',')[0] : (item.tags?.name || 'Medical Facility'),
            vicinity: queryCity ? item.display_name.split(',').slice(1, 3).join(',') : (item.tags?.['addr:street'] || 'Local Area'),
            lat: item.lat,
            lon: item.lon
          }))
          setFacilities(formatted)
        }
      } catch (err) { console.error('Search Error:', err) }
      finally { setLocLoading(false) }
    }

    if (queryAddr) {
      getFacilities(0, 0, queryAddr)
      return
    }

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
      getFacilities(24.8607, 67.0011)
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

  const appendTranscript = (transcript) => {
    setInputText(prev => (prev ? `${prev} ${transcript}` : transcript))
  }

  const startGeminiRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(strings('voiceUnsupported'))
      return
    }

    try {
      const session = await startAudioRecording()
      recordingSessionRef.current = session
      setIsRecording(true)
      setVoiceStatus(strings('listening'))
    } catch (err) {
      console.error(err)
      setError(strings('voiceError'))
      setVoiceStatus('')
    }
  }

  const finishGeminiRecording = async () => {
    const session = recordingSessionRef.current
    if (!session) return

    setIsRecording(false)
    setVoiceStatus(strings('transcribing'))

    try {
      const blob = await session.stop()
      recordingSessionRef.current = null
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY
      const transcript = await transcribeWithGemini(blob, language, apiKey)
      appendTranscript(transcript)
    } catch (err) {
      console.error(err)
      setError(strings('voiceError'))
    } finally {
      setVoiceStatus('')
    }
  }

  const handleMicClick = async () => {
    if (loading) return

    if (isRecording) {
      await finishGeminiRecording()
      return
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop()
      return
    }

    if (isSpeechRecognitionSupported()) {
      setIsListening(true)
      setVoiceStatus(strings('listening'))

      const recognition = createSpeechRecognition(language, {
        onResult: (transcript) => {
          appendTranscript(transcript)
          setVoiceStatus('')
        },
        onError: async (speechError) => {
          console.warn('Speech recognition error:', speechError)
          setIsListening(false)
          recognitionRef.current = null
          if (speechError !== 'aborted') {
            await startGeminiRecording()
          } else {
            setVoiceStatus('')
          }
        },
        onEnd: () => {
          setIsListening(false)
          recognitionRef.current = null
          setVoiceStatus('')
        },
      })

      recognitionRef.current = recognition
      recognition.start()
    } else {
      await startGeminiRecording()
    }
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

        if (errorMsg.includes('Quota exceeded') || errorMsg.includes('quota')) {
          const retryMatch = errorMsg.match(/retry in ([\d.]+)s/)
          const retryDelay = retryMatch ? Math.ceil(parseFloat(retryMatch[1]) * 1000) : initialDelayMs * Math.pow(2, attempt)

          throw new Error(`QUOTA_EXCEEDED:${retryDelay}:${errorMsg}`)
        }

        if (res.status === 400 || res.status === 401 || res.status === 403) {
          throw lastError
        }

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

    if (!history.find(h => h.text === text && h.language === language)) {
      setHistory(prev => [{ text, date: new Date().toISOString(), language }, ...prev].slice(0, 10))
    }

    try {
      const langInstruction = LANGUAGE_INSTRUCTIONS[language] || LANGUAGE_INSTRUCTIONS.en

      const prompt = `
        ${langInstruction}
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
            continue
          }
          throw err
        }
      }

      if (!rawData && lastQuotaError) {
        const parts = lastQuotaError.message.split(':')
        const waitMs = parseInt(parts[1]) || 30000
        console.log(`All models exhausted. Waiting ${waitMs / 1000}s for cooldown...`)

        await new Promise(r => setTimeout(r, waitMs + 1000))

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

  const micActive = isListening || isRecording

  return (
    <div className={`reveal ${isRtl ? 'guidance-urdu' : ''}`}>
      <header className="page-header">
        <h1>{strings('title')}</h1>
        <p className="page-description">{strings('description')}</p>
      </header>

      <div className="language-selector slide-up stagger-1">
        <span className="language-selector-label">{strings('languageLabel')}</span>
        <div className="language-selector-btns">
          {LANGUAGE_OPTIONS.map(opt => (
            <button
              key={opt.id}
              type="button"
              className={`lang-btn ${language === opt.id ? 'active' : ''}`}
              onClick={() => setLanguage(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mode-selector slide-up stagger-1">
        <button type="button" className={`mode-btn ${mode === 'human' ? 'active' : ''}`} onClick={() => setMode('human')}>
          <User size={24} />
          <span>{strings('humanMode')}</span>
        </button>
        <button type="button" className={`mode-btn ${mode === 'pet' ? 'active' : ''}`} onClick={() => setMode('pet')}>
          <Cat size={24} />
          <span>{strings('petMode')}</span>
        </button>
      </div>

      <div className="chat-box slide-up stagger-2">
        <div className="chat-msg bot">
          <div className="chat-bubble">{strings('greeting')}</div>
        </div>

        {userText && (
          <div className="chat-msg user">
            <div className="chat-bubble">{userText}</div>
          </div>
        )}

        {loading && (
          <div className="chat-msg bot">
            <div className="chat-bubble" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div className="spinner dark" />
              {strings('analyzing')}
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
          <div className="input-area stagger-3" style={{ marginTop: 'auto' }}>
            {voiceStatus && <div className="voice-status">{voiceStatus}</div>}
            <div style={{ display: 'flex', gap: '12px' }}>
              <textarea
                className="form-textarea"
                placeholder={strings('placeholder')}
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                dir={isRtl ? 'rtl' : 'ltr'}
                style={{ flex: 1, resize: 'none' }}
              />
              <button
                type="button"
                className={`btn btn-secondary mic-btn ${micActive ? 'listening' : ''}`}
                onClick={handleMicClick}
                title={micActive ? strings('micStop') : strings('micStart')}
                aria-label={micActive ? strings('micStop') : strings('micStart')}
              >
                {micActive ? <MicOff size={20} /> : <Mic size={20} />}
              </button>
              <button className="btn btn-primary" onClick={handleSend} disabled={!inputText.trim()} style={{ width: '60px', padding: 0 }}>
                <Send size={20} />
              </button>
            </div>
          </div>
        )}
      </div>

      {history.length > 0 && !result && !loading && (
        <div className="prompt-history stagger-4" style={{ marginTop: '32px' }}>
          <div className="prompt-history-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '14px', color: 'var(--muted)' }}>
              <History size={16} /> {strings('promptHistory')}
            </div>
            <button type="button" onClick={clearHistory} style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>{strings('clear')}</button>
          </div>
          <div className="prompt-history-list">
            {history.map((h, i) => (
              <button
                key={i}
                type="button"
                className="prompt-history-item"
                onClick={() => {
                  setInputText(h.text)
                  if (h.language) setLanguage(h.language)
                }}
              >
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
                {strings('urgencyLevel')}: {result?.urgency || 'Low'}
              </div>
              <div style={{ fontSize: '18px' }}>{result?.explanation || strings('noExplanation')}</div>
            </div>
          </div>

          <div className="grid-2" style={{ marginTop: '24px' }}>
            <div className="card">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                <Info size={20} /> {strings('immediateAction')}
              </h3>
              <ul style={{ paddingLeft: isRtl ? 0 : '20px', paddingRight: isRtl ? '20px' : 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {result?.immediateAction?.map((step, i) => (
                  <li key={i}>{step}</li>
                )) || <li>{strings('monitorRest')}</li>}
              </ul>

              {result?.videos && result.videos.length > 0 && (
                <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid var(--rule)' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '12px', color: 'var(--accent)' }}>{strings('recommendedEducation')}</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {result.videos.map((vid, i) => (
                      <a key={i} href={vid.url} target="_blank" rel="noopener" style={{ fontSize: '13px', color: 'var(--ink)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '8px', height: '8px', background: 'var(--red, #e74c3c)', borderRadius: '50%' }} />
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
                  <Navigation size={20} /> {locLoading ? strings('findingFacilities') : strings('nearestFacilities')}
                </h3>
                <div style={{ marginBottom: '16px' }}>
                  <label style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', marginBottom: '6px', display: 'block' }}>
                    {strings('addressLabel')}
                  </label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder={strings('addressPlaceholder')}
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      onKeyDown={handleManualSearch}
                      dir={isRtl ? 'rtl' : 'ltr'}
                      style={{ padding: '8px 12px', fontSize: '13px', minWidth: '260px', flex: 1 }}
                    />
                    <button type="button" className="btn btn-secondary" onClick={handleAddressSearchClick} disabled={!address.trim() || locLoading}>
                      {strings('searchAddress')}
                    </button>
                    <button type="button" className="btn btn-secondary" onClick={handleUseMyLocation} disabled={locLoading}>
                      {strings('useMyLocation')}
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
                        <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>{f.vicinity}</div>
                        <a
                          href={`https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lon}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: '12px', color: 'var(--accent)', textDecoration: 'none', fontWeight: 600, marginTop: '8px', display: 'inline-block' }}
                        >
                          {strings('getDirections')}
                        </a>
                      </div>
                    ))
                  ) : (
                    <div style={{ color: 'var(--muted)', fontSize: '14px' }}>
                      {strings('noFacilities')}
                      <a href={`https://www.google.com/maps/search/${result?.destination || 'hospital'}+near+me`} target="_blank" rel="noopener" style={{ color: 'var(--accent)', display: 'block', marginTop: '12px', fontWeight: 600, textDecoration: 'none', fontSize: '12px' }}>
                        {strings('openMaps')}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <button type="button" className="btn btn-secondary" style={{ marginTop: '32px' }} onClick={() => {
            setResult(null)
            setUserText('')
            setInputText('')
            setFacilities([])
            setAddress('')
          }}>
            {strings('newAssessment')}
          </button>
        </div>
      )}
    </div>
  )
}
