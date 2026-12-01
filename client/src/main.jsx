
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// App.jsx owns all routing via react-router-dom's BrowserRouter, including
// the /employee route guarded by ProtectedDashboard (sessionStorage check).
// Rendering App directly here (instead of branching on window.location.pathname)
// ensures that guard is actually applied — previously this file bypassed it.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
