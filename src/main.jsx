import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { loadGoogleMapsScript } from './loadGoogleMaps.js'

// Load Google Maps API before rendering
loadGoogleMapsScript()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
