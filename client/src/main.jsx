
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import EmployeeDashboard from './employee/EmployeeDashboard.jsx'

const currentPage = window.location.pathname

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {currentPage === '/employee' ? <EmployeeDashboard /> : <App />}
  </StrictMode>,
)
