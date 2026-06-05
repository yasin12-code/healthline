import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom'
import { Sun, Moon, WifiOff, ChevronLeft, ChevronRight } from 'lucide-react'
import Landing from './pages/Landing.jsx'
import Guidance from './pages/Guidance.jsx'
import Prescription from './pages/Prescription.jsx'
import FirstAid from './pages/FirstAid.jsx'
import { logInWithGoogle, logOut, safeOnAuthStateChanged } from './firebase.js'

function ScrollToTopOnRouteChange() {
  const { pathname } = useLocation()

  useEffect(() => {
    const mainContent = document.querySelector('.main-content')
    if (mainContent) {
      mainContent.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [pathname])

  return null
}

export default function App() {
  const [signedIn, setSignedIn] = useState(false)
  const [user, setUser] = useState(null)
  const [isOffline, setIsOffline] = useState(!navigator.onLine)
  const [isDark, setIsDark] = useState(document.documentElement.classList.contains('dark'))
  const [isSidebarHidden, setIsSidebarHidden] = useState(false)
  const [showLanding, setShowLanding] = useState(true)

  useEffect(() => {
    localStorage.removeItem('healthline_landing_done')
  }, [])

  useEffect(() => {
    const unsubscribe = safeOnAuthStateChanged((currentUser) => {
      setUser(currentUser)
      setSignedIn(!!currentUser)
    })
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    if (localStorage.getItem('theme') === 'dark') {
      document.documentElement.classList.add('dark')
    }
  }, [])

  useEffect(() => {
    const on = () => setIsOffline(false)
    const off = () => setIsOffline(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  useEffect(() => {
    const googleMapsKey = import.meta.env.VITE_GOOGLE_MAPS_KEY
    if (googleMapsKey && !window.google) {
      const script = document.createElement('script')
      script.src = `https://maps.googleapis.com/maps/api/js?key=${googleMapsKey}&libraries=places`
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }
  }, [])

  const handleSignToggle = async () => {
    try {
      if (signedIn) {
        await logOut()
      } else {
        await logInWithGoogle()
      }
    } catch (error) {
      console.error('Auth error:', error)
      alert('Failed to authenticate.')
    }
  }

  const toggleTheme = () => {
    const newDark = document.documentElement.classList.toggle('dark')
    localStorage.setItem('theme', newDark ? 'dark' : 'light')
    setIsDark(newDark)
  }

  const scrollMainToTop = () => {
    const mainContent = document.querySelector('.main-content')
    if (mainContent) {
      mainContent.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }

  const completeLanding = () => {
    setShowLanding(false)
  }

  if (showLanding) {
    return <Landing onGo={completeLanding} />
  }

  return (
    <BrowserRouter>
      <ScrollToTopOnRouteChange />
      <div className={`app-shell ${isSidebarHidden ? 'sidebar-hidden' : ''}`}>
        {isOffline && (
          <div className="offline-badge">
            <WifiOff size={16} /> Offline Mode
          </div>
        )}

        <button
          className="sidebar-toggle"
          onClick={() => setIsSidebarHidden(prev => !prev)}
          aria-label={isSidebarHidden ? 'Show panel' : 'Hide panel'}
          title={isSidebarHidden ? 'Show panel' : 'Hide panel'}
        >
          {isSidebarHidden ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>

        <aside className="sidebar">
          <div className="sidebar-logo">
            Health<em>line</em>
          </div>

          <nav className="sidebar-nav">
            <NavLink to="/guidance" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} onClick={scrollMainToTop}>Guidance</NavLink>
            <NavLink to="/prescription" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} onClick={scrollMainToTop}>Scanner</NavLink>
            <NavLink to="/first-aid" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`} onClick={scrollMainToTop}>First Aid</NavLink>
          </nav>

          <div className="sidebar-footer">
            <button className="theme-toggle-btn" onClick={toggleTheme}>
              {isDark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button
              className={`btn ${signedIn ? 'btn-secondary' : 'btn-primary'}`}
              onClick={handleSignToggle}
              style={{ padding: '10px 24px', fontSize: '14px' }}
            >
              {signedIn ? 'Signed In' : 'Sign In'}
            </button>
          </div>
        </aside>

        <main className="main-content">
          <div className="content-container">
            <Routes>
              <Route path="/" element={<Navigate to="/guidance" replace />} />
              <Route path="/guidance" element={<Guidance user={user} />} />
              <Route path="/prescription" element={<Prescription signedIn={signedIn} onSignIn={() => setSignedIn(true)} />} />
              <Route path="/first-aid" element={<FirstAid />} />
            </Routes>
          </div>
        </main>
      </div>
    </BrowserRouter>
  )
}
