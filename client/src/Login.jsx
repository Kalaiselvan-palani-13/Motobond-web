
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LockKeyhole, User, ArrowRight, ShieldCheck, Eye, EyeOff,
  LayoutDashboard, UserCog
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import './Login.css'

const roles = [
  {
    id: 'employee',
    label: 'Employee',
    icon: LayoutDashboard,
    eyebrow: 'EMPLOYEE PORTAL',
    heading: 'Welcome back.',
    subheading: 'Sign in to access your warehouse dashboard.',
    redirectTo: '/employee'
  },
  {
    id: 'admin',
    label: 'Admin',
    icon: UserCog,
    eyebrow: 'ADMIN CONSOLE',
    heading: 'Admin access.',
    subheading: 'Sign in to manage products, vendors and stock health.',
    redirectTo: '/admin'
  }
]

export default function Login() {
  const [activeRole, setActiveRole] = useState('employee')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [shake, setShake] = useState(false)
  const navigate = useNavigate()

  const role = roles.find(r => r.id === activeRole)

  function switchRole(id) {
    setActiveRole(id)
    setError('')
    setPassword('')
    setShowPassword(false)
  }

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
        body: JSON.stringify({ username, password, role: activeRole })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Invalid login details')
      }

      sessionStorage.setItem('authRole', data.role || activeRole)
      sessionStorage.setItem('authUsername', username)
      navigate(role.redirectTo)
    } catch (err) {
      setError(err.message || 'Unable to connect to server')
      setShake(true)
      window.setTimeout(() => setShake(false), 420)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <motion.div
        className="login-card"
        initial={{ opacity: 0, y: 25 }}
        animate={{ opacity: 1, y: 0, x: shake ? [0, -10, 10, -8, 8, -4, 0] : 0 }}
        transition={shake ? { duration: 0.42, ease: 'easeInOut' } : { duration: 0.5 }}
      >
        <div className="login-brand">
          <div className="login-logo">M.</div>
          <div>
            <strong>MOTOBOND</strong>
            <span>INDUSTRIES</span>
          </div>
        </div>

        <div className="login-role-switch" role="tablist" aria-label="Choose login type">
          {roles.map(r => {
            const Icon = r.icon
            return (
              <button
                key={r.id}
                type="button"
                role="tab"
                aria-selected={activeRole === r.id}
                className={activeRole === r.id ? 'active' : ''}
                onClick={() => switchRole(r.id)}
              >
                <Icon size={16} />
                {r.label}
              </button>
            )
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeRole}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
          >
            <div className="login-heading">
              <span className="login-eyebrow">{role.eyebrow}</span>
              <h1>{role.heading}</h1>
              <p>{role.subheading}</p>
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
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="login-toggle-password"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  tabIndex={0}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <AnimatePresence>
                {error && (
                  <motion.div
                    className="login-error"
                    initial={{ opacity: 0, height: 0, marginTop: 0 }}
                    animate={{ opacity: 1, height: 'auto', marginTop: 15 }}
                    exit={{ opacity: 0, height: 0, marginTop: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    {error}
                  </motion.div>
                )}
              </AnimatePresence>

              <button type="submit" disabled={loading} className="login-submit">
                {loading ? 'Verifying...' : `Sign in as ${role.label}`}
                <ArrowRight size={18} />
              </button>
            </form>
          </motion.div>
        </AnimatePresence>

        <div className="login-security">
          <ShieldCheck size={17} />
          Secure {role.label.toLowerCase()} access
        </div>

        <a href="/" className="login-back">
          Back to Motobond website
        </a>
      </motion.div>
    </div>
  )
}
