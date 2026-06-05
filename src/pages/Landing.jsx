export default function Landing({ onGo }) {
  return (
    <div className="landing">
      <div className="landing-pattern" aria-hidden="true">
        <div className="landing-pill landing-pill-1" />
        <div className="landing-pill landing-pill-2" />
        <div className="landing-pill landing-pill-3" />
        <div className="landing-pill landing-pill-4" />
        <div className="landing-pill landing-pill-5" />
        <div className="landing-pill landing-pill-6" />
      </div>

      <div className="landing-content">
        <div className="landing-logo-card">
          <div className="landing-logo">
            Health<em>line</em>
          </div>
        </div>
        <button type="button" className="landing-go-btn" onClick={onGo}>
          Go!
        </button>
      </div>
    </div>
  )
}
