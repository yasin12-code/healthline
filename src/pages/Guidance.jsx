import { useState, useRef, useEffect } from 'react'
import { User, Cat, Send, AlertCircle, Info, Phone, Navigation, Star, Clock } from 'lucide-react'
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../firebase.js'

const PROMPT_HISTORY_KEY = 'healthline_prompt_history'
const HISTORY_LIMIT = 12

const getHistoryStorageKey = (uid) => (uid ? `${PROMPT_HISTORY_KEY}_${uid}` : PROMPT_HISTORY_KEY)

export default function Guidance({ user }) {
  const [mode, setMode] = useState('human')
  const [inputText, setInputText] = useState('')
  const [messages, setMessages] = useState([
    { role: 'bot', text: 'Hello! I can help you triage symptoms for yourself or your pet. Please describe what you are experiencing.' }
  ])
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [promptHistory, setPromptHistory] = useState([])
  const chatBoxRef = useRef(null)

  const scrollToBottom = () => {
    if (!chatBoxRef.current) return
    chatBoxRef.current.scrollTo({
      top: chatBoxRef.current.scrollHeight,
      behavior: 'smooth'
    })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    const loadPromptHistory = async () => {
      const storageKey = getHistoryStorageKey(user?.uid)
      let localHistory = []

      try {
        const stored = JSON.parse(localStorage.getItem(storageKey) || '[]')
        localHistory = Array.isArray(stored) ? stored : []
      } catch {
        localHistory = []
      }

      if (!user?.uid || !db) {
        setPromptHistory(localHistory)
        return
      }

      try {
        const ref = doc(db, 'promptHistory', user.uid)
        const snap = await getDoc(ref)

        if (snap.exists() && Array.isArray(snap.data().prompts)) {
          const cloudHistory = snap.data().prompts.slice(0, HISTORY_LIMIT)
          setPromptHistory(cloudHistory)
          localStorage.setItem(storageKey, JSON.stringify(cloudHistory))
        } else {
          setPromptHistory(localHistory)
          if (localHistory.length) {
            await setDoc(ref, {
              prompts: localHistory.slice(0, HISTORY_LIMIT),
              updatedAt: serverTimestamp(),
              email: user.email || null
            }, { merge: true })
          }
        }
      } catch {
        setPromptHistory(localHistory)
      }
    }

    loadPromptHistory()
  }, [user?.uid, user?.email])

  const persistPromptHistory = async (nextHistory) => {
    const storageKey = getHistoryStorageKey(user?.uid)
    localStorage.setItem(storageKey, JSON.stringify(nextHistory))

    if (!user?.uid || !db) return

    try {
      await setDoc(doc(db, 'promptHistory', user.uid), {
        prompts: nextHistory,
        updatedAt: serverTimestamp(),
        email: user.email || null
      }, { merge: true })
    } catch {
      // Keep local cache as fallback if network/firestore write fails.
    }
  }

  const addPromptToHistory = (prompt) => {
    const trimmed = prompt.trim()
    if (!trimmed) return

    setPromptHistory(prev => {
      const next = [trimmed, ...prev.filter(item => item !== trimmed)].slice(0, HISTORY_LIMIT)
      persistPromptHistory(next)
      return next
    })
  }

  const clearPromptHistory = async () => {
    await persistPromptHistory([])
    setPromptHistory([])
  }

  const handleSend = async () => {
    if (!inputText.trim()) return
    const userText = inputText.trim()
    addPromptToHistory(userText)
    setInputText('')
    setMessages(prev => [...prev, { role: 'user', text: userText }])
    setLoading(true)

    try {
      let data = null;
      let apiError = false;

      // 1. Try the serverless backend first
      try {
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ symptoms: userText, mode })
        });

        if (response.ok) {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            data = await response.json();
          } else {
            apiError = true;
          }
        } else {
          apiError = true;
        }
      } catch (err) {
        apiError = true;
      }

      // 2. Fallback to direct client-side call if backend fails or is missing
      if (apiError || !data) {
        const clientApiKey = import.meta.env.VITE_GEMINI_API_KEY;
        if (!clientApiKey) {
          throw new Error('No Gemini API key found in environment variables.');
        }

        const prompt = `
          You are a medical triage assistant. The user is asking about a ${mode} (human or pet).
          Symptoms described: "${userText}"
          
          Respond STRICTLY in JSON format with exactly these keys:
          {
            "urgency": "low" | "medium" | "high",
            "explanation": "Brief explanation of what might be happening",
            "immediateAction": ["step 1", "step 2", "step 3"],
            "destination": "hospital" | "urgent_care" | "vet_clinic" | "emergency_vet" | null,
            "followUp": ["question 1", "question 2"]
          }
        `;

        const directRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${clientApiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { 
              response_mime_type: "application/json"
            }
          })
        });

        if (!directRes.ok) {
          const errorData = await directRes.json().catch(() => ({}));
          throw new Error(errorData.error?.message || 'Direct Gemini API call failed');
        }

        const directData = await directRes.json();
        const aiResponseText = directData.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!aiResponseText) throw new Error('Invalid response from Gemini API');
        
        data = JSON.parse(aiResponseText);
      }

      setResult(data);
      setMessages(prev => [...prev, { role: 'bot', text: data.explanation }]);
    } catch (err) {
      console.error("Analysis Error:", err);
      setMessages(prev => [...prev, { role: 'bot', text: `Analysis failed: ${err.message}. Please ensure your VITE_GEMINI_API_KEY is correct and restart your dev server.` }]);
      setResult({
        urgency: 'low',
        explanation: 'I am currently unable to reach the AI engine. Please monitor your symptoms closely and seek professional help if they worsen.',
        immediateAction: ['Check your internet connection', 'Ensure API keys are configured', 'Seek medical attention if symptoms are severe'],
        destination: null
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="reveal">
      <header className="page-header">
        <h1>Symptom Guidance</h1>
        <p className="page-description">AI-powered medical triage for humans and pets. Fast, private, and secure.</p>
      </header>

      <div className="mode-selector slide-up stagger-1">
        <button 
          className={`mode-btn ${mode === 'human' ? 'active' : ''}`} 
          onClick={() => setMode('human')}
        >
          <User size={32} />
          <span>Human Mode</span>
        </button>
        <button 
          className={`mode-btn ${mode === 'pet' ? 'active' : ''}`} 
          onClick={() => setMode('pet')}
        >
          <Cat size={32} />
          <span>Pet Mode</span>
        </button>
      </div>

      <div ref={chatBoxRef} className="chat-box slide-up stagger-2">
        {messages.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role}`}>
            <div className="chat-bubble">
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="chat-msg bot">
            <div className="chat-bubble" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div className="spinner dark" /> Analyzing...
            </div>
          </div>
        )}
      </div>

      <div className="chat-input-row slide-up stagger-3" style={{ marginTop: '16px' }}>
        <input 
          className="form-input" 
          value={inputText} 
          onChange={e => setInputText(e.target.value)}
          placeholder="Describe symptoms (e.g. sharp pain in left knee...)"
          onKeyDown={e => e.key === 'Enter' && handleSend()}
        />
        <button className="btn btn-primary" onClick={handleSend} disabled={loading}>
          <Send size={18} />
        </button>
      </div>

      <div className="prompt-history card slide-up stagger-3" style={{ marginTop: '16px' }}>
        <div className="prompt-history-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Clock size={18} /> Prompt History
          </h3>
          <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: '12px' }} onClick={clearPromptHistory}>
            Clear
          </button>
        </div>

        {promptHistory.length === 0 ? (
          <p className="page-description" style={{ fontSize: '14px', maxWidth: '100%' }}>
            No saved prompts yet.
          </p>
        ) : (
          <div className="prompt-history-list">
            {promptHistory.map((prompt, index) => (
              <button key={`${prompt}-${index}`} className="prompt-history-item" onClick={() => setInputText(prompt)}>
                {prompt}
              </button>
            ))}
          </div>
        )}
      </div>

      {result && (
        <div className="reveal stagger-1" style={{ marginTop: '48px' }}>
          <div className={result.urgency === 'high' ? 'danger-box' : result.urgency === 'medium' ? 'warning-box' : 'success-box'}>
            <AlertCircle size={24} />
            <div>
              <div style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: '12px' }}>
                Urgency Level: {result.urgency}
              </div>
              <div style={{ fontSize: '18px' }}>{result.explanation}</div>
            </div>
          </div>

          <div className="grid-2" style={{ marginTop: '24px' }}>
            <div className="card">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                <Info size={20} /> Immediate Action
              </h3>
              <ul style={{ paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {result.immediateAction.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
            </div>

            {result.urgency === 'high' && (
              <div className="card amber">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <Navigation size={20} /> Nearest Facilities
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ padding: '12px', background: 'var(--page)', borderRadius: '8px', border: '1px solid var(--rule)' }}>
                    <div style={{ fontWeight: 700 }}>City General Hospital</div>
                    <div className="hospital-meta" style={{ fontSize: '12px', color: 'var(--muted)', display: 'flex', gap: '12px', marginTop: '4px' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Clock size={12} /> 12 mins</span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Star size={12} /> 4.8</span>
                    </div>
                    <button className="btn btn-secondary btn-sm" style={{ marginTop: '8px', width: '100%' }}>
                      <Phone size={14} /> Call Facility
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
