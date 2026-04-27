import { Link } from 'react-router-dom'

const features = [
  { icon:'🩺', title:'Symptom Guidance', desc:'Human & pet triage with urgency routing — low, medium, or high severity — fully in-app.', color:'', to:'/guidance' },
  { icon:'💊', title:'Prescription Scan', desc:'Upload or describe a prescription. Extract medication schedule and sync reminders to Google Calendar.', color:'blue', to:'/prescription' },
  { icon:'🚨', title:'Offline First Aid', desc:'Step-by-step emergency protocols for humans and pets. Available even without internet.', color:'green', to:'/first-aid' },
]

const stats = [
  { val:'90%+', label:'Severity agreement rate' },
  { val:'97%+', label:'Emergency detection recall' },
  { val:'≤8%', label:'False emergency rate' },
  { val:'<2.5s', label:'Time to first safe action' },
]

export default function Home() {
  return (
    <div className="fade-in">
      {/* Hero */}
      <div className="hero">
        <div className="hero-eyebrow">GDGoC IST · Innovators Challenge 2026 · Browser App</div>
        <h1 className="hero-title">Health<em>line</em></h1>
        <p className="hero-sub">
          Website-based browser app for human and pet care — prescription reminders, Gmail + Calendar sync, and offline first aid in one place.
        </p>
        <div className="hero-actions">
          <Link to="/guidance" className="btn btn-primary btn-lg">🩺 Start Guidance</Link>
          <Link to="/first-aid" className="btn btn-secondary btn-lg">🚨 First Aid</Link>
        </div>
      </div>

      {/* Scope note */}
      <div className="note" style={{borderLeftColor:'var(--accent2)',marginBottom:28}}>
        <div style={{fontFamily:'var(--mono)',fontSize:10,fontWeight:700,textTransform:'uppercase',letterSpacing:1.5,color:'var(--accent2)',marginBottom:8}}>Scope Note</div>
        <div style={{display:'flex',flexDirection:'column',gap:6}}>
          {[
            'This is a website and browser app — not a native mobile app.',
            'Prescription reminders sync through Gmail + Google Calendar after secure sign-in.',
            'The offline first-aid module works even without internet access.',
            'All core flows stay in-app — only optional YouTube education links redirect.',
          ].map((s,i)=>(
            <div key={i} style={{display:'flex',gap:10,fontSize:13.5}}>
              <span style={{fontFamily:'var(--mono)',fontWeight:700,color:'var(--accent2)',minWidth:22,fontSize:11}}>0{i+1}</span>
              <span>{s}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Module cards */}
      <div className="section-label">
        <span className="section-number">modules</span>
        <span className="section-title">Core Modules</span>
      </div>
      <div className="section-divider" />
      <div className="feature-grid">
        {features.map(f=>(
          <Link key={f.to} to={f.to} style={{textDecoration:'none'}}>
            <div className={`card ${f.color}`} style={{cursor:'pointer',height:'100%'}}>
              <div style={{fontSize:32,marginBottom:12}}>{f.icon}</div>
              <h4>{f.title}</h4>
              <p style={{fontSize:13.5,color:'var(--ink)',lineHeight:1.5}}>{f.desc}</p>
              <div style={{marginTop:12}}>
                <span className="btn btn-secondary btn-sm" style={{pointerEvents:'none'}}>Open →</span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Target metrics */}
      <div className="section-label" style={{marginTop:36}}>
        <span className="section-number">metrics</span>
        <span className="section-title">Quality Targets</span>
      </div>
      <div className="section-divider" />
      <div className="grid-2" style={{marginBottom:32}}>
        {stats.map(s=>(
          <div key={s.label} className="card" style={{textAlign:'center',padding:'24px 16px'}}>
            <div style={{fontFamily:'var(--head)',fontSize:40,color:'var(--accent)',fontStyle:'italic'}}>{s.val}</div>
            <div style={{fontFamily:'var(--mono)',fontSize:11,color:'var(--muted)',textTransform:'uppercase',letterSpacing:1,marginTop:6}}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tech stack */}
      <div className="section-label">
        <span className="section-number">stack</span>
        <span className="section-title">Technical Stack</span>
      </div>
      <div className="section-divider" />
      <div style={{display:'flex',flexWrap:'wrap',gap:8,marginBottom:32}}>
        {['React + Vite','Vanilla CSS','Gemini 1.5 Flash','Google Calendar API','Gmail API','Google Maps JS API','PWA + Service Worker','OAuth 2.0 PKCE'].map(t=>(
          <span key={t} className="tag tag-blue">{t}</span>
        ))}
      </div>

      <div className="disclaimer">
        ⚠️ Healthline is <strong>not a medical diagnosis tool</strong>. All guidance is for informational purposes only. Always consult a qualified healthcare professional for medical decisions.
      </div>
    </div>
  )
}
