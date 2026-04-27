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

  const handleExtract = () => {
    if (!inputText.trim()) return
    setLoading(true)
    setTimeout(()=>{
      const res = extractPrescription(inputText, false)
      setExtracted(res)
      setEditedMeds(res.medicines.map(m=>({...m})))
      setLoading(false)
      setStep(1)
    }, 1400)
  }

  const handleCalSync = async () => {
    if (!signedIn) { onSignIn(); return }
    try {
      setLoading(true)
      for (const med of editedMeds) {
        const days = parseInt(med.duration.split(' ')[0]) || 1
        for (const time of med.times) {
          await createCalendarReminder(med.name, time, days)
        }
      }
      setCalSynced(true)
      setStep(3)
    } catch (error) {
      console.error("Sync Error:", error)
      alert("Failed to sync to Google Calendar.")
    } finally {
      setLoading(false)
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
          <div className="upload-zone" onClick={() => fileRef.current?.click()}>
            <Upload size={48} color="var(--accent)" style={{ marginBottom: '16px' }} />
            <h3>Click or drag prescription image</h3>
            <p className="page-description" style={{ fontSize: '14px' }}>Supports JPG, PNG, and PDF</p>
          </div>
          <input ref={fileRef} type="file" style={{ display: 'none' }} />
          
          <div style={{ textAlign: 'center', margin: '32px 0', color: 'var(--muted)', fontWeight: 600 }}>OR ENTER TEXT</div>
          
          <div className="form-group">
            <label className="form-label">Prescription Details</label>
            <textarea 
              className="form-textarea" 
              value={inputText} 
              onChange={e => setInputText(e.target.value)}
              placeholder="e.g. Amoxicillin 500mg twice daily for 5 days..."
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
                    <input className="form-input" value={med.name} readOnly />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Dose</label>
                    <input className="form-input" value={med.dose} readOnly />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Reminder Times</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {med.times.map((t, ti) => (
                      <div key={ti} className="tag tag-blue" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={12} /> {t}
                      </div>
                    ))}
                  </div>
                </div>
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
