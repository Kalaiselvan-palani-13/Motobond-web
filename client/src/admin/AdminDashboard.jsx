import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Boxes, Package, Warehouse, History, Users,
  AlertTriangle, CheckCircle2, Ruler, Menu, X, ChevronRight,
  Bell, Activity, Search, LogOut
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import AnimatedCounter from '../components/AnimatedCounter'
import overviewBg from '../../resources/Motobond Global Operations Overview.png'
import lowStockBg from '../../resources/Motobond Industrial Warehouse Dashboard.png'
import historyBg from '../../resources/Futuristic Warehouse History Dashboard.png'
import vendorsBg from '../../resources/Global Logistics Vendor Network.png'
import '../employee/EmployeeDashboard.css'
import './AdminDashboard.css'

const API_URL = `${(
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/$/, '')}/api`

const navItems = [
  { id: 'Overview', icon: LayoutDashboard },
  { id: 'Products', icon: Package },
  { id: 'Vendors', icon: Users },
  { id: 'Low Stock', icon: AlertTriangle },
  { id: 'History', icon: History }
]

function StatCard({ icon: Icon, label, value, note, numericValue, suffix = '' }) {
  return (
    <motion.div className="mb-stat-card" whileHover={{ y: -3 }} transition={{ duration: 0.2 }}>
      <div className="mb-stat-card-header">
        <div className="mb-stat-icon"><Icon size={25} strokeWidth={2} /></div>
        <span>{label}</span>
      </div>
      <div className="mb-stat-value">
        {numericValue !== undefined
          ? <AnimatedCounter value={numericValue} suffix={suffix} />
          : value}
      </div>
      <div className="mb-stat-note">{note}</div>
    </motion.div>
  )
}

// This dashboard reuses the existing Roll + History API rather than
// introducing a separate Product/Vendor backend (see ARCHITECTURE.md).
// "Products" and "Vendors" are derived client-side by grouping the roll
// records that already carry productId/productName/sku/vendor fields.
export default function AdminDashboard() {
  const navigate = useNavigate()
  const [activePage, setActivePage] = useState('Overview')
  const [rolls, setRolls] = useState([])
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [search, setSearch] = useState('')

  function handleLogout() {
    sessionStorage.removeItem('authRole')
    sessionStorage.removeItem('authUsername')
    navigate('/login', { replace: true })
  }

  // useCallback keeps loadData a stable reference across renders so the
  // mount effect below can safely declare it as a dependency (satisfies
  // react-hooks/exhaustive-deps without re-running on every render).
  const loadData = useCallback(async () => {
    try {
      const [rollsRes, historyRes] = await Promise.all([
        fetch(`${API_URL}/rolls`),
        fetch(`${API_URL}/history`)
      ])

      if (!rollsRes.ok || !historyRes.ok) {
        throw new Error('Unable to load inventory from the server')
      }

      setRolls(await rollsRes.json())
      setHistory(await historyRes.json())
    } catch (error) {
      console.error('Admin loading error:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  // This is the standard "fetch data when the component mounts" pattern.
  // The newer react-hooks/set-state-in-effect rule flags any effect whose
  // called function eventually calls setState, even though loadData is a
  // stable useCallback and this only runs once on mount — not a render
  // loop. Disabling intentionally rather than restructuring to a data
  // library (React Query, SWR) which is out of scope for this project.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
  }, [loadData])

  const totals = useMemo(() => {
    const totalRolls = rolls.length
    const available = rolls.filter(r => r.status === 'Available').length
    const lowStock = rolls.filter(r => r.status === 'Low Stock').length
    const damaged = rolls.filter(r => r.status === 'Damaged').length
    const finished = rolls.filter(r => r.status === 'Finished').length
    const totalLength = rolls.reduce((sum, r) => sum + Number(r.remainingLength || 0), 0)
    return { totalRolls, available, lowStock, damaged, finished, totalLength }
  }, [rolls])

  // Group rolls by product — this is the "product list" derived from
  // embedded product metadata on each roll (no separate Product model).
  const products = useMemo(() => {
    const map = new Map()

    for (const roll of rolls) {
      const key = roll.productId
      if (!map.has(key)) {
        map.set(key, {
          productId: roll.productId,
          name: roll.productName,
          sku: roll.sku,
          width: roll.width,
          total: 0,
          available: 0,
          lowStock: 0,
          damaged: 0,
          length: 0
        })
      }

      const entry = map.get(key)
      entry.total += 1
      entry.length += Number(roll.remainingLength || 0)
      if (roll.status === 'Available') entry.available += 1
      if (roll.status === 'Low Stock') entry.lowStock += 1
      if (roll.status === 'Damaged') entry.damaged += 1
    }

    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [rolls])

  const filteredProducts = products.filter(p =>
    `${p.name} ${p.sku} ${p.productId}`.toLowerCase().includes(search.toLowerCase())
  )

  // Group rolls by vendor.
  const vendors = useMemo(() => {
    const map = new Map()

    for (const roll of rolls) {
      const key = roll.vendor || 'Not specified'
      if (!map.has(key)) {
        map.set(key, { vendor: key, rollCount: 0, productIds: new Set(), length: 0 })
      }
      const entry = map.get(key)
      entry.rollCount += 1
      entry.productIds.add(roll.productId)
      entry.length += Number(roll.remainingLength || 0)
    }

    return [...map.values()]
      .map(v => ({ ...v, productCount: v.productIds.size }))
      .sort((a, b) => b.rollCount - a.rollCount)
  }, [rolls])

  const lowStockRolls = rolls.filter(r => r.status === 'Low Stock')

  function Overview() {
    return (
      <div
        className="mb-admin-image-page mb-admin-overview-page"
        style={{
          backgroundImage: `linear-gradient(rgba(6, 16, 30, 0.68), rgba(6, 16, 30, 0.74)), url(${overviewBg})`
        }}
      >
        <div className="mb-welcome-banner">
          <div>
            <span className="mb-eyebrow">MOTOBOND INDUSTRIES · ADMIN CONSOLE</span>
            <h2>Warehouse-wide overview</h2>
            <p>Products, vendors and stock health across the entire inventory.</p>
          </div>
          <div className="mb-banner-art"><Warehouse size={92} strokeWidth={1} /></div>
          <div className="mb-banner-orb" />
        </div>

        <div className="mb-stats-grid mb-modern-stats">
          <div className="mb-modern-stat blue">
            <StatCard icon={Boxes} label="Total Rolls" numericValue={totals.totalRolls} note="Across all products" />
          </div>
          <div className="mb-modern-stat teal">
            <StatCard icon={Package} label="Products" numericValue={products.length} note="Distinct catalogue items" />
          </div>
          <div className="mb-modern-stat orange">
            <StatCard icon={Ruler} label="Remaining Length" numericValue={Math.round(totals.totalLength)} suffix=" m" note="Total tape in stock" />
          </div>
          <div className="mb-modern-stat purple">
            <StatCard icon={AlertTriangle} label="Needs Attention" numericValue={totals.lowStock + totals.damaged} note={`${totals.lowStock} low stock, ${totals.damaged} damaged`} />
          </div>
        </div>

        <div className="mb-section-heading">
          <div><span className="mb-eyebrow">VENDORS</span><h2>Top vendors by stock supplied</h2></div>
          <button className="mb-outline-button" onClick={() => setActivePage('Vendors')}>
            View all vendors <ChevronRight size={16} />
          </button>
        </div>

        <div className="mb-admin-vendor-grid">
          {vendors.slice(0, 4).map(v => (
            <div className="mb-admin-vendor-card" key={v.vendor}>
              <Users size={20} />
              <strong>{v.vendor}</strong>
              <span>{v.rollCount} rolls, {v.productCount} products</span>
            </div>
          ))}
          {vendors.length === 0 && <div className="mb-empty">No vendor data yet.</div>}
        </div>

        <div className="mb-section-heading">
          <div><span className="mb-eyebrow">AUDIT TRAIL</span><h2>Recent activity</h2></div>
          <button className="mb-outline-button" onClick={() => setActivePage('History')}>
            View full history <ChevronRight size={16} />
          </button>
        </div>

        <div className="mb-history-list">
          {history.slice(0, 6).map(item => (
            <div className="mb-history-item" key={item._id || item.id}>
              <div className="mb-history-icon"><Activity size={18} /></div>
              <div>
                <strong>{item.action}</strong>
                <p>{item.details}</p>
                <small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</small>
              </div>
            </div>
          ))}
          {history.length === 0 && <div className="mb-empty">No activity recorded yet.</div>}
        </div>
      </div>
    )
  }

  function ProductsPage() {
    return (
      <div className="mb-admin-products-page">
        <div className="mb-admin-products-hero">
          <div>
            <span className="mb-eyebrow">CATALOGUE CONTROL</span>
            <h2>Products</h2>
            <p>Browse every tape product currently represented in the warehouse.</p>
          </div>
          <div className="mb-admin-products-count">
            <strong>{filteredProducts.length}</strong>
            <span>products</span>
          </div>
        </div>

        <div className="mb-filter-bar">
          <div className="mb-search">
            <Search size={18} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search product, SKU or ID..." />
          </div>
          <span className="mb-result-count">{filteredProducts.length} products</span>
        </div>

        <div className="mb-product-grid mb-admin-products-grid">
          {filteredProducts.map((p, index) => (
            <motion.div
              className="mb-product-card"
              key={p.productId}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: index * 0.08, ease: 'easeOut' }}
              whileHover={{ y: -6 }}
            >
              <div className="mb-product-card-top">
                <div className="mb-product-icon" style={{ background: '#1f6fb220', color: '#1f6fb2' }}>
                  <Package size={23} />
                </div>
                <span className="mb-product-code">{p.sku}</span>
              </div>
              <h3>{p.name}</h3>
              <p>{p.width} · {p.productId}</p>
              <div className="mb-product-quantity">{p.total}<small> rolls in stock</small></div>
              <div className="mb-product-details">
                <span><CheckCircle2 size={14} />{p.available} available</span>
                <span><AlertTriangle size={14} />{p.damaged} damaged</span>
              </div>
              <div className="mb-product-footer">
                <span>Total remaining length</span>
                <strong>{Math.round(p.length).toLocaleString()} m</strong>
              </div>
            </motion.div>
          ))}
          {filteredProducts.length === 0 && <div className="mb-empty">No products found.</div>}
        </div>
      </div>
    )
  }

  function VendorsPage() {
    return (
      <div
        className="mb-admin-image-page mb-admin-vendors-page"
        style={{
          backgroundImage: `linear-gradient(rgba(6, 16, 30, 0.68), rgba(6, 16, 30, 0.74)), url(${vendorsBg})`
        }}
      >
        <div className="mb-admin-reference-hero mb-admin-vendors-hero">
          <div>
            <span className="mb-eyebrow">SUPPLIER NETWORK</span>
            <h2>Vendors</h2>
            <p>Track the partners supplying tape products to the warehouse.</p>
          </div>
          <div className="mb-admin-reference-stat">
            <strong>{vendors.length}</strong>
            <span>vendors</span>
          </div>
        </div>

        <div className="mb-admin-vendor-list">
          {vendors.map((v, index) => (
            <motion.div
              className="mb-admin-vendor-row"
              key={v.vendor}
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: index * 0.07, ease: 'easeOut' }}
            >
              <div className="mb-admin-vendor-row-icon"><Users size={18} /></div>
              <div>
                <strong>{v.vendor}</strong>
                <small>{v.productCount} distinct products supplied</small>
              </div>
              <div className="mb-admin-vendor-row-stat">
                <strong>{v.rollCount}</strong>
                <small>rolls</small>
              </div>
              <div className="mb-admin-vendor-row-stat">
                <strong>{Math.round(v.length).toLocaleString()} m</strong>
                <small>remaining</small>
              </div>
            </motion.div>
          ))}
          {vendors.length === 0 && <div className="mb-empty">No vendor data yet.</div>}
        </div>
      </div>
    )
  }

  function LowStockPage() {
    return (
      <div
        className="mb-admin-image-page mb-admin-low-stock-page"
        style={{
          backgroundImage: `linear-gradient(rgba(6, 16, 30, 0.68), rgba(6, 16, 30, 0.74)), url(${lowStockBg})`
        }}
      >
        <div className="mb-admin-reference-hero mb-admin-low-stock-hero">
          <div>
            <span className="mb-eyebrow">INVENTORY ALERTS</span>
            <h2>Low Stock</h2>
            <p>Prioritise rolls that need replenishment before production is interrupted.</p>
          </div>
          <div className="mb-admin-reference-stat">
            <strong>{lowStockRolls.length}</strong>
            <span>rolls to review</span>
          </div>
        </div>

        <div className="mb-roll-list mb-admin-low-stock-list">
          {lowStockRolls.map((r, index) => (
          <motion.div
            className="mb-roll-row"
            key={r._id || r.rollId}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: index * 0.07, ease: 'easeOut' }}
          >
            <div className="mb-roll-id">
              <div className="mb-roll-symbol"><Package size={18} /></div>
              <div><strong>{r.rollId}</strong><small>{r.sku}</small></div>
            </div>
            <div className="mb-roll-product"><strong>{r.productName}</strong><small>{r.width}</small></div>
            <div className="mb-roll-length"><strong>{r.remainingLength} m</strong><small>of {r.originalLength} m</small></div>
            <div className="mb-roll-progress">
              <div className="mb-progress-track">
                <span style={{ width: `${(r.remainingLength / r.originalLength) * 100}%` }} />
              </div>
            </div>
            <div><span className="mb-status low-stock"><i />Low Stock</span></div>
            <div />
          </motion.div>
        ))}
          {lowStockRolls.length === 0 && <div className="mb-empty">No rolls are currently below the minimum stock level.</div>}
        </div>
      </div>
    )
  }

  function HistoryPage() {
    return (
      <div
        className="mb-admin-image-page mb-admin-history-page mb-history-page"
        style={{
          backgroundImage: `linear-gradient(rgba(6, 16, 30, 0.68), rgba(6, 16, 30, 0.74)), url(${historyBg})`
        }}
      >
        <div className="mb-admin-reference-hero mb-admin-history-hero">
          <div>
            <span className="mb-eyebrow">AUDIT TRAIL</span>
            <h2>History</h2>
            <p>Follow every stock movement and warehouse action in one timeline.</p>
          </div>
          <div className="mb-admin-history-pulse" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>

        <div className="mb-history-list">
        {history.map((item, index) => (
          <motion.div
            className="mb-history-item"
            key={item._id || item.id}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.38, delay: index * 0.06, ease: 'easeOut' }}
          >
            <div className="mb-history-icon"><Activity size={18} /></div>
            <div>
              <strong>{item.action}</strong>
              <p>{item.details}</p>
              <small>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</small>
            </div>
          </motion.div>
        ))}
        {history.length === 0 && <div className="mb-empty">No stock activity recorded yet.</div>}
        </div>
      </div>
    )
  }

  const pageContent = {
    Overview, Products: ProductsPage, Vendors: VendorsPage,
    'Low Stock': LowStockPage, History: HistoryPage
  }

  return (
    <div className="mb-dashboard mb-admin-shell">
      {mobileOpen && <div className="mb-mobile-overlay" onClick={() => setMobileOpen(false)} />}

      <aside className={`mb-sidebar ${mobileOpen ? 'mb-sidebar-open' : ''}`}>
        <div className="mb-brand">
          <div className="mb-brand-mark">M<span>.</span></div>
          <div><strong>MOTOBOND</strong><small>ADMIN CONSOLE</small></div>
          <button className="mb-close-sidebar" onClick={() => setMobileOpen(false)}><X size={20} /></button>
        </div>

        <div className="mb-sidebar-label">ADMINISTRATION</div>

        <nav className="mb-navigation">
          {navItems.map(item => {
            const Icon = item.icon
            return (
              <button key={item.id} className={activePage === item.id ? 'active' : ''}
                onClick={() => { setActivePage(item.id); setMobileOpen(false) }}>
                <Icon size={19} /><span>{item.id}</span>
                {activePage === item.id && <ChevronRight size={16} className="mb-nav-arrow" />}
              </button>
            )
          })}
        </nav>

        <div className="mb-sidebar-bottom">
          <div className="mb-warehouse-card"><Warehouse size={20} /><div><strong>Main Warehouse</strong><small>Full access</small></div></div>
          <div className="mb-user"><div className="mb-avatar">A</div><div><strong>Admin Console</strong><small>Full access</small></div></div>
        </div>
      </aside>

      <main className="mb-main">
        <header className="mb-topbar">
          <div className="mb-topbar-left">
            <button className="mb-menu-button" onClick={() => setMobileOpen(true)}><Menu size={22} /></button>
            <div><span className="mb-breadcrumb">Admin</span><ChevronRight size={13} /><strong>{activePage}</strong></div>
          </div>
          <div className="mb-topbar-right">
            <span className="mb-live"><i />System active</span>
            <button className="mb-bell" title="Notifications"><Bell size={19} /><i /></button>
            <div className="mb-top-user"><div className="mb-avatar">A</div><span>Admin</span></div>
            <button className="mb-logout-button" onClick={handleLogout} title="Log out">
              <LogOut size={17} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <div className="mb-content">
          {loading ? (
            <div className="mb-empty">Loading inventory from database...</div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activePage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                {pageContent[activePage]?.()}
              </motion.div>
            </AnimatePresence>
          )}
          <footer className="mb-footer">
            <span>© 2026 Motobond Industries</span>
            <span>Admin Console</span>
          </footer>
        </div>
      </main>
    </div>
  )
}
