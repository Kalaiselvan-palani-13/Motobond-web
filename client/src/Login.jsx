
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LockKeyhole, User, ArrowRight, ShieldCheck } from 'lucide-react'
import { motion } from 'framer-motion'
import './Login.css'

export default function Login() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const apiUrl = `${(
      import.meta.env.VITE_API_URL || 'http://localhost:5000'
    ).replace(/\/$/, '')}/api`

    try {
      const response = await fetch(`${apiUrl}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Invalid login details')
      }

      sessionStorage.setItem('employeeLoggedIn', 'true')
      navigate('/employee')
    } catch (err) {
      setError(err.message || 'Unable to connect to server')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <motion.div
        className="login-card"
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="login-brand">
          <div className="login-logo">M.</div>
          <div>
            <strong>MOTOBOND</strong>
            <span>INDUSTRIES</span>
          </div>
        </div>

        <div className="login-heading">
          <span className="login-eyebrow">EMPLOYEE PORTAL</span>
          <h1>Welcome back.</h1>
          <p>Sign in to access your warehouse dashboard.</p>
        </div>

        <form onSubmit={handleLogin}>
          <label htmlFor="login-username">Username</label>
          <div className="login-input">
            <User size={19} />
            <input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              placeholder="Enter your username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              required
            />
          </div>

          <label htmlFor="login-password">Password</label>
          <div className="login-input">
            <LockKeyhole size={19} />
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
          </div>

          {error && <div className="login-error">{error}</div>}

          <button type="submit" disabled={loading}>
            {loading ? 'Verifying...' : 'Sign In'}
            <ArrowRight size={18} />
          </button>
        </form>

        <div className="login-security">
          <ShieldCheck size={17} />
          Secure employee access
        </div>

        <a href="/" className="login-back">
          Back to Motobond website
        </a>
      </motion.div>
    </div>
  )
}
