import { useState, useRef } from 'react'
import { Upload, Search, FileText, Calendar, AlertTriangle, Check, Plus, Clock } from 'lucide-react'
import { createCalendarReminder } from '../googleApi.js'

function extractPrescription(text, isPet) {
  const lower = text.toLowerCase()
  const meds = []
  if (lower.includes('amoxicillin')) {
    meds.push({ name:'Amoxicillin', dose:'500 mg', freq:'Twice daily', route:'Oral', duration:'5 days', times:['08:00','20:00'], warning: isPet ? 'Can be used in pets only under vet supervision.' : null })
  }
  if (meds.length === 0) {
    meds.push({ name:'Extracted Medicine', dose:'As prescribed', freq:'As prescribed', route:'Oral', duration:'As directed', times:['08:00'], warning: null })
  }
  return { medicines: meds, confidence: meds[0].name === 'Extracted Medicine' ? 0.55 : 0.92 }
}

export default function Prescription({ signedIn, onSignIn }) {
  const [step, setStep] = useState(0)
  const [inputText, setInputText] = useState('')
  const [loading, setLoading] = useState(false)
  const [extracted, setExtracted] = useState(null)
  const [editedMeds, setEditedMeds] = useState([])
  const [calSynced, setCalSynced] = useState(false)
  const fileRef = useRef()

  const callGeminiAPI = async (prompt, inlineData = null, model = 'gemini-3-flash', maxRetries = 3) => {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY
    let lastError = null

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const parts = inlineData ? [
          { text: prompt },
          { inline_data: inlineData }
        ] : [
          { text: prompt }
        ]

        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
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
          const retryMatch = errorMsg.match(/retry in ([\d.]+)s/)
          const retryDelay = retryMatch ? Math.ceil(parseFloat(retryMatch[1]) * 1000) : 1000 * Math.pow(2, attempt)
          throw new Error(`QUOTA_EXCEEDED:${retryDelay}:${errorMsg}`)
        }

        // Don't retry on non-retriable errors
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          throw lastError
        }

        // Exponential backoff for retriable errors
        if (attempt < maxRetries - 1) {
          const delayMs = 1000 * Math.pow(2, attempt)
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
          const delayMs = 1000 * Math.pow(2, attempt)
          console.warn(`Attempt ${attempt + 1} failed, retrying in ${delayMs}ms...`)
          await new Promise(resolve => setTimeout(resolve, delayMs))
        }
      }
    }

    throw lastError || new Error('API call failed after retries')
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    setLoading(true)
    try {
      const reader = new FileReader()
      const base64Promise = new Promise((resolve) => {
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.readAsDataURL(file)
      })
      const base64Data = await base64Promise

      const apiKey = import.meta.env.VITE_GEMINI_API_KEY
      if (!apiKey) throw new Error('API key missing')

      const prompt = `
        Analyze this prescription image. Extract all medicines.
        For each medicine, provide a brief 'analysis' (what it is for and critical warnings).
        Respond STRICTLY in JSON format:
        {
          "medicines": [
            { "name": "string", "dose": "string", "freq": "string", "route": "string", "duration": "string", "times": ["HH:mm"], "analysis": "brief info" }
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
          console.log(`Attempting prescription scan with ${modelId}...`)
          rawData = await callGeminiAPI(prompt, { mime_type: file.type, data: base64Data }, modelId, 1)
          if (rawData) break 
        } catch (err) {
          if (err.message.startsWith('QUOTA_EXCEEDED')) {
            console.warn(`${modelId} quota exceeded. Trying next...`)
            lastQuotaError = err
            continue
          }
          throw err
        }
      }

      if (!rawData && lastQuotaError) {
        const parts = lastQuotaError.message.split(':')
        const waitMs = parseInt(parts[1]) || 30000
        console.log(`Waiting ${waitMs/1000}s for quota cooldown...`)
        await new Promise(r => setTimeout(r, waitMs + 1000))
        rawData = await callGeminiAPI(prompt, { mime_type: file.type, data: base64Data }, 'gemini-3.1-flash-lite-preview', 2)
      }

      if (!rawData) throw new Error('Quota exceeded on all models. Please wait a minute and try again.')

      let aiText = rawData.candidates?.[0]?.content?.parts?.[0]?.text
      if (!aiText) throw new Error('No AI response')
      
      aiText = aiText.replace(/```json/g, '').replace(/```/g, '').trim()
      const result = JSON.parse(aiText)
      
      setEditedMeds(result.medicines || [])
      setStep(1)
    } catch (error) {
      console.error("Upload error:", error)
      let errorMsg = error.message
      if (error.message.startsWith('QUOTA_EXCEEDED')) {
        const parts = error.message.split(':')
        const retryDelay = parseInt(parts[1]) / 1000
        errorMsg = `API quota exceeded. Please retry in ${retryDelay.toFixed(1)} seconds. Upgrade at https://ai.google.dev/pricing`
      }
      alert("Failed to analyze image. Error: " + errorMsg)
    } finally {
      setLoading(false)
    }
  }

  const handleExtract = async () => {
    if (!inputText.trim()) return
    setLoading(true)
    try {
      const apiKey = import.meta.env.VITE_GEMINI_API_KEY
      if (!apiKey) throw new Error('API key missing')

      const prompt = `Extract medicines from this text: "${inputText}". For each, add a brief 'analysis' (purpose/warnings). Respond in JSON format with a "medicines" array.`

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
          console.log(`Attempting text extraction with ${modelId}...`)
          rawData = await callGeminiAPI(prompt, null, modelId, 1)
          if (rawData) break 
        } catch (err) {
          if (err.message.startsWith('QUOTA_EXCEEDED')) {
            console.warn(`${modelId} quota exceeded. Trying next...`)
            lastQuotaError = err
            continue
          }
          throw err
        }
      }

      if (!rawData && lastQuotaError) {
        const parts = lastQuotaError.message.split(':')
        const waitMs = parseInt(parts[1]) || 30000
        console.log(`Waiting ${waitMs/1000}s for quota cooldown...`)
        await new Promise(r => setTimeout(r, waitMs + 1000))
        rawData = await callGeminiAPI(prompt, null, 'gemini-3.1-flash-lite-preview', 2)
      }

      if (!rawData) throw new Error('Quota exceeded on all models. Please try again in a moment.')

      let aiText = rawData.candidates?.[0]?.content?.parts?.[0]?.text
      if (!aiText) throw new Error('No AI response')
      
      aiText = aiText.replace(/```json/g, '').replace(/```/g, '').trim()
      const result = JSON.parse(aiText)
      
      setEditedMeds(result.medicines || [])
      setStep(1)
    } catch (error) {
      console.error("Extract error:", error)
      let errorMsg = error.message
      if (error.message.startsWith('QUOTA_EXCEEDED')) {
        const parts = error.message.split(':')
        const retryDelay = parseInt(parts[1]) / 1000
        errorMsg = `API quota exceeded. Please retry in ${retryDelay.toFixed(1)} seconds. Upgrade at https://ai.google.dev/pricing`
      }
      alert("Failed to analyze text. Error: " + errorMsg)
    } finally {
      setLoading(false)
    }
  }

  const handleCalSync = async () => {
    if (!signedIn) {
      alert("Please sign in with Google to sync reminders to your calendar.");
      if (onSignIn) onSignIn();
      return;
    }
    
    const token = localStorage.getItem('google_access_token');
    if (!token) {
      alert("Google Calendar access token not found. Please sign out and sign back in.");
      return;
    }

    setLoading(true);
    try {
      if (!editedMeds || editedMeds.length === 0) {
        throw new Error('No medicines to sync');
      }

      let synced = 0;
      for (const med of editedMeds) {
        const days = med.daysDuration || parseInt(med.duration) || 5;
        for (const time of (med.times || [])) {
          if (time) {
            try {
              await createCalendarReminder(med.name, time, days);
              synced++;
            } catch (medErr) {
              console.error(`Failed to sync ${med.name} at ${time}:`, medErr);
            }
          }
        }
      }

      if (synced === 0) {
        throw new Error('Failed to sync any reminders. Check console for details.');
      }

      setCalSynced(true);
      setStep(3);
    } catch (err) {
      console.error("Calendar sync error:", err);
      alert("Failed to sync to calendar: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="reveal">
      <header className="page-header">
        <h1>Prescription Scanner</h1>
        <p className="page-description">Automate your medication schedule. Scan, review, and sync to your calendar.</p>
      </header>

      <div className="indicator-row slide-up stagger-1">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className={`indicator-step ${step >= i ? 'active' : ''} ${step > i ? 'done' : ''}`} />
        ))}
      </div>

      {step === 0 && (
        <div className="slide-up stagger-2">
          <div className={`upload-zone ${loading ? 'loading' : ''}`} onClick={() => !loading && fileRef.current?.click()}>
            {loading ? (
              <div className="spinner dark" style={{ width: '48px', height: '48px' }} />
            ) : (
              <Upload size={48} color="var(--accent)" style={{ marginBottom: '16px' }} />
            )}
            <h3>{loading ? 'Analyzing Prescription...' : 'Click or drag prescription image'}</h3>
            <p className="page-description" style={{ fontSize: '14px' }}>Supports JPG, PNG, and PDF</p>
          </div>
          <input 
            ref={fileRef} 
            type="file" 
            style={{ display: 'none' }} 
            onChange={handleFileUpload}
            accept="image/*"
          />
          
          <div style={{ textAlign: 'center', margin: '32px 0', color: 'var(--muted)', fontWeight: 600 }}>OR ENTER TEXT</div>
          
          <div className="form-group">
            <label className="form-label">Prescription Details</label>
            <textarea 
              className="form-textarea" 
              value={inputText} 
              onChange={e => setInputText(e.target.value)}
              placeholder="e.g. Amoxicillin 500mg twice daily for 5 days..."
              disabled={loading}
            />
          </div>
          <button className="btn btn-primary" onClick={handleExtract} disabled={loading || !inputText.trim()}>
            {loading ? <div className="spinner" /> : <Search size={18} />}
            <span>Analyze Prescription</span>
          </button>
        </div>
      )}

      {step === 1 && (
        <div className="reveal">
          <div className="card" style={{ marginBottom: '24px' }}>
            <h3 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText size={20} /> Review Extraction
            </h3>
            {editedMeds.map((med, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Medicine</label>
                    <input 
                      className="form-input" 
                      value={med.name} 
                      onChange={e => {
                        const newMeds = [...editedMeds];
                        newMeds[i].name = e.target.value;
                        setEditedMeds(newMeds);
                      }} 
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Dose</label>
                    <input 
                      className="form-input" 
                      value={med.dose} 
                      onChange={e => {
                        const newMeds = [...editedMeds];
                        newMeds[i].dose = e.target.value;
                        setEditedMeds(newMeds);
                      }} 
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Reminder Duration (Days)</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    value={med.daysDuration || parseInt(med.duration) || 5} 
                    min="1"
                    onChange={e => {
                      const newMeds = [...editedMeds];
                      newMeds[i].daysDuration = parseInt(e.target.value, 10) || 1;
                      setEditedMeds(newMeds);
                    }} 
                  />
                  <p style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '4px' }}>
                    Reminders will sync to Google Calendar for this many days.
                  </p>
                </div>
                <div className="form-group" style={{ background: 'var(--page)', padding: '12px', borderRadius: '8px', border: '1px solid var(--rule)' }}>
                  <label className="form-label" style={{ fontSize: '10px', color: 'var(--accent)' }}>AI Analysis & Purpose</label>
                  <div style={{ fontSize: '13px', color: 'var(--ink)', fontStyle: 'italic' }}>
                    {med?.analysis || "Analyzing pharmacological properties..."}
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Reminder Times</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {med?.times?.map((t, ti) => (
                      <div key={ti} className="tag tag-blue" style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'var(--accent)', color: 'white', padding: '4px 10px', borderRadius: '99px', fontSize: '12px' }}>
                        <Clock size={12} /> {t}
                      </div>
                    )) || <span style={{ color: 'var(--muted)', fontSize: '12px' }}>No times detected</span>}
                  </div>
                </div>
                {i < editedMeds.length - 1 && <hr style={{ border: 'none', borderBottom: '1px solid var(--rule)', margin: '16px 0' }} />}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '16px' }}>
            <button className="btn btn-secondary" onClick={() => setStep(0)}>Back</button>
            <button className="btn btn-primary" onClick={() => setStep(2)}>Save Schedule</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="reveal">
          <div className="success-box">
            <Check size={24} />
            <span>Schedule saved to local storage. Ready to sync.</span>
          </div>
          <button className="btn btn-primary" onClick={handleCalSync} disabled={loading}>
            <Calendar size={18} />
            <span>Sync to Google Calendar</span>
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="reveal">
          <div className="success-box">
            <Check size={24} />
            <span>Successfully synced with Google Calendar!</span>
          </div>
          <button className="btn btn-secondary" onClick={() => setStep(0)}>Scan Another</button>
        </div>
      )}
    </div>
  )
}
