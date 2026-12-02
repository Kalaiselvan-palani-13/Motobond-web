
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Package, PackagePlus, Scissors, History,
  Archive, Search, Bell, Menu, X, ArrowUpRight, AlertTriangle,
  Boxes, Ruler, ChevronRight, Plus, Activity, Warehouse,
  CheckCircle2, LogOut
} from 'lucide-react'
import addStockBg from '../../resources/addstock.png'
import tapeCutBg from '../../resources/tapecut.png'
import stockHistoryBg from '../../resources/stockhis.png'
import damagedStockBg from '../../resources/damstock.png'
import archivedRecordsBg from '../../resources/arch.png'
import { motion, AnimatePresence } from 'framer-motion'
import AnimatedCounter from '../components/AnimatedCounter'
import './EmployeeDashboard.css'

const API_URL = `${(
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/$/, '')}/api`

const products = [
  { id: 'MB-1001', sku: 'AMT-001', name: 'Automotive Masking Tape', width: '24 mm', color: '#e9a23b' },
  { id: 'MB-1002', sku: 'DS-002', name: 'Double Sided Adhesive Tape', width: '12 mm', color: '#5489c7' },
  { id: 'MB-1003', sku: 'SPT-003', name: 'Surface Protection Tape', width: '48 mm', color: '#45a58b' },
  { id: 'MB-1004', sku: 'IFT-004', name: 'Industrial Foam Tape', width: '18 mm', color: '#9875c9' }
]

const navItems = [
  { id: 'Overview', icon: LayoutDashboard },
  { id: 'Inventory', icon: Package },
  { id: 'Add Stock', icon: PackagePlus },
  { id: 'Tape Cutting', icon: Scissors },
  { id: 'Damaged Stock', icon: AlertTriangle },
  { id: 'Stock History', icon: History },
  { id: 'Archived Records', icon: Archive }
]

function StatCard({ icon: Icon, label, value, note, numericValue, suffix = '' }) {
  return (
    <motion.div
      className="mb-stat-card"
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2 }}
    >
      <div className="mb-stat-card-header">
        <div className="mb-stat-icon">
          <Icon size={25} strokeWidth={2} />
        </div>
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

export default function EmployeeDashboard() {
  const navigate = useNavigate()
  const [activePage, setActivePage] = useState('Overview')
  const [rolls, setRolls] = useState([])
  const [history, setHistory] = useState([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [rollPage, setRollPage] = useState(1)
  const [selectedRolls, setSelectedRolls] = useState([])
  const [archivedRolls, setArchivedRolls] = useState([])
  const [archivePage, setArchivePage] = useState(1)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)

  function handleLogout() {
    sessionStorage.removeItem('authRole')
    sessionStorage.removeItem('authUsername')
    navigate('/login', { replace: true })
  }

  const [stockForm, setStockForm] = useState({
    productId: products[0].id,
    quantity: 1,
    length: 60,
    vendor: '',
    purchaseRef: ''
  })

  const [cutForm, setCutForm] = useState({
    rollId: '',
    length: ''
  })

  function notify(message) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2800)
  }

  // Load active rolls, archived rolls and history.
  // useCallback keeps loadData a stable reference so the mount effect
  // below can list it as a dependency without re-running on every render
  // (satisfies react-hooks/exhaustive-deps).
  const loadData = useCallback(async () => {
    try {
      const [rollsResponse, historyResponse, archivedResponse] =
        await Promise.all([
          fetch(`${API_URL}/rolls`),
          fetch(`${API_URL}/history`),
          fetch(`${API_URL}/rolls/archived`)
        ])

      if (
        !rollsResponse.ok ||
        !historyResponse.ok ||
        !archivedResponse.ok
      ) {
        throw new Error('Unable to load inventory from the server')
      }

      const rollsData = await rollsResponse.json()
      const historyData = await historyResponse.json()
      const archivedData = await archivedResponse.json()

      setRolls(rollsData)
      setHistory(historyData)
      setArchivedRolls(archivedData)
    } catch (error) {
      console.error('Loading error:', error)
      notify(`${error.message}. Check that the backend is running.`)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const totalRolls = rolls.length

  const totalLength = rolls.reduce(
    (sum, r) => sum + Number(r.remainingLength || 0),
    0
  )

  const availableRolls = rolls.filter(
    r => r.status === 'Available'
  ).length

  const lowRolls = rolls.filter(
    r => r.status === 'Low Stock'
  ).length

  const finishedRolls = rolls.filter(
    r => r.status === 'Finished'
  ).length

  const damagedRolls = rolls.filter(
    r => r.status === 'Damaged'
  ).length

  const inventory = useMemo(() => products.map(p => {
    const list = rolls.filter(r => r.productId === p.id)

    return {
      ...p,
      total: list.length,
      available: list.filter(r => r.status === 'Available').length,
      damaged: list.filter(r => r.status === 'Damaged').length,
      length: list.reduce(
        (sum, r) => sum + Number(r.remainingLength || 0),
        0
      )
    }
  }), [rolls])

  const filteredRolls = rolls.filter(r => {
    const product = products.find(p => p.id === r.productId)

    const matchesSearch = `${r.rollId} ${product?.name || r.productName || ''} ${r.productId}`
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesFilter = filter === 'All' || r.status === filter

    return matchesSearch && matchesFilter
  })

  // Archive selected rolls
  async function archiveSelected() {
    if (selectedRolls.length === 0) {
      notify('Select at least one roll')
      return
    }

    if (!window.confirm(`Archive ${selectedRolls.length} selected roll(s)?`)) {
      return
    }

    try {
      const response = await fetch(`${API_URL}/rolls/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rollIds: selectedRolls })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Archive failed')
      }

      setSelectedRolls([])
      await loadData()
      notify('Selected rolls archived successfully')
    } catch (error) {
      console.error(error)
      notify(error.message || 'Unable to archive rolls')
    }
  }

  // Permanently delete selected rolls
  async function deleteSelected() {
    if (selectedRolls.length === 0) {
      notify('Select at least one roll')
      return
    }

    if (!window.confirm(
      `Permanently delete ${selectedRolls.length} selected roll(s)? This cannot be undone.`
    )) {
      return
    }

    try {
      const response = await fetch(`${API_URL}/rolls/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rollIds: selectedRolls })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Delete failed')
      }

      setSelectedRolls([])
      await loadData()
      notify(result.message || 'Selected rolls deleted')
    } catch (error) {
      console.error(error)
      notify(error.message || 'Unable to delete rolls')
    }
  }

  // Restore archived rolls
  async function restoreSelected() {
    if (selectedRolls.length === 0) {
      notify('Select at least one archived roll')
      return
    }

    if (!window.confirm(`Restore ${selectedRolls.length} selected roll(s)?`)) {
      return
    }

    try {
      const response = await fetch(`${API_URL}/rolls/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rollIds: selectedRolls })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Restore failed')
      }

      setSelectedRolls([])
      await loadData()
      notify('Selected rolls restored successfully')
    } catch (error) {
      console.error(error)
      notify(error.message || 'Unable to restore rolls')
    }
  }

  async function loadHistory() {
    try {
      const response = await fetch(`${API_URL}/history`)

      if (!response.ok) {
        throw new Error('Could not refresh stock history')
      }

      const data = await response.json()
      setHistory(data)
    } catch (error) {
      notify(error.message)
    }
  }

  // Add stock
  async function addStock(e) {
    e.preventDefault()

    try {
      const response = await fetch(`${API_URL}/rolls/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: stockForm.productId,
          quantity: Number(stockForm.quantity),
          length: Number(stockForm.length),
          vendor: stockForm.vendor,
          purchaseRef: stockForm.purchaseRef
        })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Unable to add stock')
      }

      const addedQuantity = stockForm.quantity

      setStockForm(prev => ({
        ...prev,
        quantity: '',
        length: '',
        vendor: '',
        purchaseRef: ''
      }))

      await loadData()
      notify(`${addedQuantity} rolls added successfully`)
    } catch (error) {
      console.error('Add stock error:', error)
      notify(error.message || 'Unable to add stock')
    }
  }

  // Tape cutting
  async function cutTape(e) {
    e.preventDefault()

    const length = Number(cutForm.length)

    const roll = rolls.find(
      r => r.rollId === cutForm.rollId
    )

    if (!roll || !Number.isFinite(length) || length <= 0) {
      return notify('Select a roll and enter a valid length')
    }

    if (length > roll.remainingLength) {
      return notify('Cut length exceeds remaining stock')
    }

    try {
      const response = await fetch(
        `${API_URL}/rolls/${encodeURIComponent(roll.rollId)}/cut`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ length })
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Could not record tape cutting')
      }

      setRolls(prev =>
        prev.map(r => r.rollId === result.rollId ? result : r)
      )

      setCutForm({ rollId: '', length: '' })

      await loadHistory()
      notify('Tape cutting saved to MongoDB')
    } catch (error) {
      notify(error.message)
    }
  }

  // Mark a roll as damaged
  async function markDamaged(roll) {
    if (!window.confirm(`Mark ${roll.rollId} as damaged?`)) {
      return
    }

    try {
      const response = await fetch(
        `${API_URL}/rolls/${encodeURIComponent(roll.rollId)}/damage`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason: 'Marked as damaged by employee'
          })
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.message || 'Could not update damaged stock')
      }

      setRolls(prev =>
        prev.map(r => r.rollId === result.rollId ? result : r)
      )

      await loadHistory()
      notify('Damaged roll saved to MongoDB')
    } catch (error) {
      notify(error.message)
    }
  }

  function Status({ status }) {
    const cls = status.toLowerCase().replaceAll(' ', '-')

    return (
      <span className={`mb-status ${cls}`}>
        <i />
        {status}
      </span>
    )
  }

  // Roll records list
  function RollList({ limit }) {
    const totalPages = Math.max(
      1,
      Math.ceil(filteredRolls.length / 10)
    )

    const currentPage = Math.min(rollPage, totalPages)

    const list = limit
      ? filteredRolls.slice(0, limit)
      : filteredRolls.slice(
          (currentPage - 1) * 10,
          currentPage * 10
        )

    return (
      <>
        <div className="mb-roll-list">
          {list.map(roll => {
            const product = products.find(p => p.id === roll.productId)
            const productName = product?.name || roll.productName
            const sku = product?.sku || roll.sku
            const width = product?.width || roll.width

            const percent = roll.originalLength > 0
              ? Math.max(
                  0,
                  Math.min(
                    100,
                    roll.remainingLength / roll.originalLength * 100
                  )
                )
              : 0

            return (
              <div
                className="mb-roll-row"
                key={roll._id || roll.rollId}
              >
                {!limit && (
                  <input
                    type="checkbox"
                    checked={selectedRolls.includes(roll.rollId)}
                    onChange={e => {
                      setSelectedRolls(prev =>
                        e.target.checked
                          ? [...prev, roll.rollId]
                          : prev.filter(id => id !== roll.rollId)
                      )
                    }}
                  />
                )}

                <div className="mb-roll-id">
                  <div className="mb-roll-symbol">
                    <Package size={18} />
                  </div>
                  <div>
                    <strong>{roll.rollId}</strong>
                    <small>{sku}</small>
                  </div>
                </div>

                <div className="mb-roll-product">
                  <strong>{productName}</strong>
                  <small>{width} width</small>
                </div>

                <div className="mb-roll-length">
                  <strong>{roll.remainingLength} m</strong>
                  <small>of {roll.originalLength} m</small>
                </div>

                <div className="mb-roll-progress">
                  <div className="mb-progress-track">
                    <span style={{ width: `${percent}%` }} />
                  </div>
                  <small>{Math.round(percent)}% remaining</small>
                </div>

                <div>
                  <Status status={roll.status} />
                </div>

                <div className="mb-roll-action">
                  {roll.status !== 'Damaged' &&
                    roll.status !== 'Finished' && (
                      <button
                        title="Mark damaged"
                        onClick={() => markDamaged(roll)}
                      >
                        <AlertTriangle size={16} />
                      </button>
                    )}
                </div>
              </div>
            )
          })}

          {list.length === 0 && (
            <div className="mb-empty">No roll records found.</div>
          )}
        </div>

        {!limit && filteredRolls.length > 0 && (
          <div className="mb-pagination">
            <span>
              Showing {(currentPage - 1) * 10 + 1}–
              {Math.min(currentPage * 10, filteredRolls.length)} of {filteredRolls.length} rolls
            </span>

            <div>
              <button
                disabled={currentPage === 1}
                onClick={() => setRollPage(currentPage - 1)}
              >
                Previous
              </button>

              <strong>{currentPage} / {totalPages}</strong>

              <button
                disabled={currentPage === totalPages}
                onClick={() => setRollPage(currentPage + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </>
    )
  }

  function InventoryCards() {
    return (
      <div className="mb-product-grid">
        {inventory.map(product => (
          <motion.div
            className="mb-product-card"
            key={product.id}
            whileHover={{ y: -3 }}
          >
            <div className="mb-product-card-top">
              <div
                className="mb-product-icon"
                style={{
                  background: `${product.color}20`,
                  color: product.color
                }}
              >
                <Package size={23} />
              </div>

              <span className="mb-product-code">{product.sku}</span>
            </div>

            <h3>{product.name}</h3>

            <p>{product.width} · {product.id}</p>

            <div className="mb-product-quantity">
              {product.total}
              <small> rolls in stock</small>
            </div>

            <div className="mb-product-details">
              <span>
                <CheckCircle2 size={14} />
                {product.available} available
              </span>

              <span>
                <AlertTriangle size={14} />
                {product.damaged} damaged
              </span>
            </div>

            <div className="mb-product-footer">
              <span>Total remaining length</span>
              <strong>{product.length.toLocaleString()} m</strong>
            </div>

            <button
              className="mb-text-button"
              onClick={() => {
                setActivePage('Inventory')
                setSearch(product.sku)
              }}
            >
              View roll records
              <ArrowUpRight size={15} />
            </button>
          </motion.div>
        ))}
      </div>
    )
  }

  function StockDistribution() {
    const stockData = [
      { label: 'Available', count: availableRolls, color: '#16a36a' },
      { label: 'Low Stock', count: lowRolls, color: '#e5a12b' },
      { label: 'Damaged', count: damagedRolls, color: '#df6255' },
      { label: 'Finished', count: finishedRolls, color: '#8290a5' }
    ]

    const total = stockData.reduce(
      (sum, item) => sum + item.count,
      0
    )

    let offset = 0

    return (
      <motion.div
        className="mb-stock-chart-card"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <div className="mb-stock-chart-heading">
          <div>
            <span className="mb-eyebrow">WAREHOUSE ANALYTICS</span>
            <h2>Stock Distribution</h2>
            <p>Live breakdown of individual roll conditions</p>
          </div>
          <span className="mb-chart-live"><i /> Live inventory</span>
        </div>

        <div className="mb-stock-chart-content">
          <div className="mb-donut-wrap">
            <svg viewBox="0 0 160 160" className="mb-donut">
              <circle
                cx="80"
                cy="80"
                r="62"
                fill="none"
                stroke="#e9edf2"
                strokeWidth="19"
              />

              {total > 0 && stockData.map(item => {
                const percentage = item.count / total * 100
                const currentOffset = offset
                offset += percentage

                if (!item.count) return null

                return (
                  <motion.circle
                    key={item.label}
                    cx="80"
                    cy="80"
                    r="62"
                    fill="none"
                    stroke={item.color}
                    strokeWidth="19"
                    pathLength="100"
                    strokeDasharray={`${percentage} ${100 - percentage}`}
                    strokeDashoffset={-currentOffset}
                    transform="rotate(-90 80 80)"
                    initial={{ strokeDasharray: '0 100', opacity: 0 }}
                    animate={{
                      strokeDasharray: `${percentage} ${100 - percentage}`,
                      opacity: 1
                    }}
                    transition={{
                      strokeDasharray: {
                        duration: 1.2,
                        ease: 'easeOut'
                      },
                      opacity: { duration: 0.4 }
                    }}
                  />
                )
              })}

              <text x="80" y="76" textAnchor="middle" className="mb-donut-total">
                {total}
              </text>
              <text x="80" y="94" textAnchor="middle" className="mb-donut-label">
                TOTAL ROLLS
              </text>
            </svg>
          </div>

          <div className="mb-chart-legend">
            {stockData.map(item => (
              <div className="mb-chart-legend-item" key={item.label}>
                <span
                  className="mb-chart-dot"
                  style={{ background: item.color }}
                />
                <div className="mb-chart-legend-name">
                  <strong>{item.label}</strong>
                  <small>
                    {total ? Math.round(item.count / total * 100) : 0}% of inventory
                  </small>
                </div>
                <strong className="mb-chart-count">{item.count}</strong>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    )
  }

  function Overview() {
    return (
      <>
        <div className="mb-welcome-banner">
          <div>
            <span className="mb-eyebrow">
              MOTOBOND INDUSTRIES · INVENTORY CONTROL
            </span>
            <h2>Good day. Welcome back.</h2>
            <p>Here's what's happening in your warehouse today.</p>
          </div>

          <div className="mb-banner-art">
            <Warehouse size={92} strokeWidth={1} />
          </div>

          <div className="mb-banner-orb" />
        </div>

        <div className="mb-stats-grid mb-modern-stats">
          <div className="mb-modern-stat blue">
            <StatCard
              icon={Boxes}
              label="Total Rolls"
              numericValue={totalRolls}
              note="Across all products"
            />
          </div>

          <div className="mb-modern-stat teal">
            <StatCard
              icon={CheckCircle2}
              label="Available Rolls"
              numericValue={availableRolls}
              note="Ready for use"
            />
          </div>

          <div className="mb-modern-stat orange">
            <StatCard
              icon={Ruler}
              label="Remaining Length"
              numericValue={totalLength}
              suffix=" m"
              note="Total tape length"
            />
          </div>

          <div className="mb-modern-stat purple">
            <StatCard
              icon={AlertTriangle}
              label="Low / Damaged"
              numericValue={lowRolls + damagedRolls}
              note={`${lowRolls} low stock, ${damagedRolls} damaged`}
            />
          </div>
        </div>

        <div className="mb-section-heading">
          <div>
            <span className="mb-eyebrow">STOCK OVERVIEW</span>
            <h2>Product inventory</h2>
          </div>

          <button
            className="mb-outline-button"
            onClick={() => setActivePage('Inventory')}
          >
            View all inventory
            <ChevronRight size={16} />
          </button>
        </div>

        <InventoryCards />

        <div className="mb-section-heading">
          <div>
            <span className="mb-eyebrow">WAREHOUSE ANALYTICS</span>
            <h2>Stock distribution</h2>
          </div>
        </div>

        <StockDistribution />

        <div className="mb-section-heading">
          <div>
            <span className="mb-eyebrow">WORKSPACE</span>
            <h2>Quick Actions</h2>
          </div>
        </div>

        <div className="mb-quick-actions">
          <button
            className="mb-quick-action blue"
            onClick={() => setActivePage('Add Stock')}
          >
            <PackagePlus size={29} />
            <span>Add Stock</span>
            <ArrowUpRight size={17} />
          </button>

          <button
            className="mb-quick-action teal"
            onClick={() => setActivePage('Tape Cutting')}
          >
            <Scissors size={29} />
            <span>Tape Cutting</span>
            <ArrowUpRight size={17} />
          </button>

          <button
            className="mb-quick-action orange"
            onClick={() => setActivePage('Damaged Stock')}
          >
            <AlertTriangle size={29} />
            <span>Mark Damaged</span>
            <ArrowUpRight size={17} />
          </button>

          <button
            className="mb-quick-action purple"
            onClick={() => setActivePage('Stock History')}
          >
            <History size={29} />
            <span>View History</span>
            <ArrowUpRight size={17} />
          </button>
        </div>

        <div className="mb-warehouse-banner">
          <div className="mb-warehouse-banner-content">
            <span>MOTOBOND INDUSTRIES</span>
            <h2>Premium Adhesive Solutions</h2>
            <p>For a Stronger Tomorrow</p>
            <button onClick={() => setActivePage('Inventory')}>
              Explore Products <ArrowUpRight size={16} />
            </button>
          </div>
        </div>

        <div className="mb-section-heading">
          <div>
            <span className="mb-eyebrow">LATEST RECORDS</span>
            <h2>Recent roll activity</h2>
          </div>

          <button
            className="mb-outline-button"
            onClick={() => setActivePage('Inventory')}
          >
            View all rolls
            <ChevronRight size={16} />
          </button>
        </div>

        <RollList limit={6} />
      </>
    )
  }

  // Inventory page
  function InventoryPage() {
    return (
      <>
        <div className="mb-filter-bar">
          <div className="mb-search">
            <Search size={18} />
            <input
              id="inventorySearch"
              name="inventorySearch"
              value={search}
              onChange={e => {
                setSearch(e.target.value)
                setRollPage(1)
              }}
              placeholder="Search roll ID, product or code..."
              aria-label="Search roll ID, product or code"
              autoComplete="off"
            />
          </div>

          <select
            id="inventoryStatusFilter"
            name="inventoryStatusFilter"
            value={filter}
            onChange={e => {
              setFilter(e.target.value)
              setRollPage(1)
            }}
            aria-label="Filter rolls by status"
          >
            <option>All</option>
            <option>Available</option>
            <option>Low Stock</option>
            <option>Finished</option>
            <option>Damaged</option>
          </select>

          <span className="mb-result-count">
            {filteredRolls.length} records
          </span>
        </div>

        <div className="mb-archive-toolbar mb-combined-toolbar">
          <div className="mb-toolbar-selection">
            <label>
              <input
                type="checkbox"
                checked={
                  filteredRolls.length > 0 &&
                  filteredRolls.every(roll =>
                    selectedRolls.includes(roll.rollId)
                  )
                }
                onChange={e => {
                  setSelectedRolls(
                    e.target.checked
                      ? filteredRolls.map(roll => roll.rollId)
                      : []
                  )
                }}
              />
              Select all
            </label>

            <span>{selectedRolls.length} selected</span>
          </div>

          <div className="mb-toolbar-actions">
            <button
              type="button"
              disabled={selectedRolls.length === 0}
              onClick={archiveSelected}
            >
              Archive Selected
            </button>

            <button
              type="button"
              disabled={selectedRolls.length === 0}
              onClick={deleteSelected}
              className="mb-delete-button"
            >
              Delete Selected
            </button>
          </div>
        </div>

        {/* One combined heading and roll records block */}
        <div className="mb-inventory-record-card">
          <div className="mb-section-heading mb-roll-heading">
            <div>
              <span className="mb-eyebrow">
                INDIVIDUAL STOCK TRACKING
              </span>

              <h2>All Roll Records</h2>

              <p>
                Track individual tape rolls and their current stock status.
              </p>
            </div>
          </div>

          <div className="mb-roll-table-head">
            <span>ROLL IDENTIFICATION</span>
            <span>PRODUCT</span>
            <span>REMAINING LENGTH</span>
            <span>STOCK LEVEL</span>
            <span>STATUS</span>
            <span>ACTION</span>
          </div>

          <RollList />
        </div>
      </>
    )
  }

  // Add Stock page
  function AddStockPage() {
    return (
      <div
        className="mb-form-page mb-image-page add-stock-page"
        style={{
          backgroundImage: `linear-gradient(rgba(8, 20, 38, 0.62), rgba(8, 20, 38, 0.68)), url(${addStockBg})`
        }}
      >
        <div className="mb-page-heading">
          <div>
            <span className="mb-eyebrow">INVENTORY ENTRY</span>
            <h2>Add New Stock</h2>
            <p>Register incoming tape rolls into the warehouse.</p>
          </div>
        </div>

        <form className="mb-form-card" onSubmit={addStock}>
          <h3>
            <PackagePlus size={20} />
            Stock details
          </h3>

          <div className="mb-form-grid">
            <label>
              Product
              <select
                id="addStockProductId"
                name="productId"
                value={stockForm.productId}
                onChange={e =>
                  setStockForm({
                    ...stockForm,
                    productId: e.target.value
                  })
                }
              >
                {products.map(p => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Number of rolls
              <input
                id="addStockQuantity"
                name="quantity"
                type="number"
                min="1"
                value={stockForm.quantity}
                onChange={e =>
                  setStockForm({
                    ...stockForm,
                    quantity: e.target.value
                  })
                }
                required
              />
            </label>

            <label>
              Length per roll (metres)
              <input
                id="addStockLength"
                name="length"
                type="number"
                min="1"
                step="0.01"
                value={stockForm.length}
                onChange={e =>
                  setStockForm({
                    ...stockForm,
                    length: e.target.value
                  })
                }
                required
              />
            </label>

            <label>
              Vendor name
              <input
                id="addStockVendor"
                name="vendor"
                value={stockForm.vendor}
                onChange={e =>
                  setStockForm({
                    ...stockForm,
                    vendor: e.target.value
                  })
                }
                placeholder="Enter vendor name"
                autoComplete="off"
              />
            </label>

            <label>
              Purchase reference
              <input
                id="addStockPurchaseRef"
                name="purchaseRef"
                value={stockForm.purchaseRef}
                onChange={e =>
                  setStockForm({
                    ...stockForm,
                    purchaseRef: e.target.value
                  })
                }
                placeholder="Enter PO number"
                autoComplete="off"
              />
            </label>
          </div>

          <button className="mb-primary-button" type="submit">
            <Plus size={17} />
            Add stock to inventory
          </button>
        </form>
      </div>
    )
  }

function CuttingPage() {
  return (
    <div
      className="mb-form-page mb-image-page tape-cutting-page"
      style={{
        backgroundImage: `linear-gradient(rgba(8, 20, 38, 0.55), rgba(8, 20, 38, 0.65)), url(${tapeCutBg})`
      }}
    >
      <div className="mb-page-heading">
        <div>
          <span className="mb-eyebrow">MATERIAL ISSUE</span>
          <h2>Tape Cutting</h2>
          <p>Record tape usage against an individual roll.</p>
        </div>
      </div>

      <form className="mb-form-card" onSubmit={cutTape}>
        <h3>
          <Scissors size={20} />
          Cutting details
        </h3>

        <div className="mb-form-grid">
          <label className="mb-full-field">
            Select roll
            <select
              id="cutRollId"
              name="rollId"
              value={cutForm.rollId}
              onChange={e =>
                setCutForm({
                  ...cutForm,
                  rollId: e.target.value
                })
              }
              required
            >
              <option value="">Choose a roll</option>
              {rolls
                .filter(r =>
                  r.status === 'Available' ||
                  r.status === 'Low Stock'
                )
                .map(r => (
                  <option key={r.rollId} value={r.rollId}>
                    {r.rollId} — {r.remainingLength} m remaining
                  </option>
                ))}
            </select>
          </label>

          <label>
            Cut length (metres)
            <input
              id="cutLength"
              name="cutLength"
              type="number"
              min="0.01"
              step="0.01"
              value={cutForm.length}
              onChange={e =>
                setCutForm({
                  ...cutForm,
                  length: e.target.value
                })
              }
              required
            />
          </label>
        </div>

        <button className="mb-primary-button" type="submit">
          <Scissors size={17} />
          Record tape cutting
        </button>
      </form>
    </div>
  )
}

  // Damaged Stock page
  function DamagedPage() {
    const damaged = rolls.filter(r => r.status === 'Damaged')

    return (
      <div
        className="mb-image-page damaged-stock-page"
        style={{
          backgroundImage: `linear-gradient(rgba(8, 20, 38, 0.62), rgba(8, 20, 38, 0.68)), url(${damagedStockBg})`
        }}
      >
        <div className="mb-page-heading">
          <div>
            <span className="mb-eyebrow">QUALITY CONTROL</span>
            <h2>Damaged Stock</h2>
            <p>Review rolls marked as damaged.</p>
          </div>
        </div>

        <div className="mb-stats-grid mb-stats-single">
          <StatCard
            icon={AlertTriangle}
            label="Damaged Rolls"
            value={damaged.length}
            note="Requires inspection"
          />
        </div>

        <div className="mb-roll-table-head">
          <span>ROLL IDENTIFICATION</span>
          <span>PRODUCT</span>
          <span>REMAINING LENGTH</span>
          <span>STOCK LEVEL</span>
          <span>STATUS</span>
          <span>ACTION</span>
        </div>

        <RollListDamaged />
      </div>
    )
  }

  function RollListDamaged() {
    const damaged = rolls.filter(r => r.status === 'Damaged')

    return (
      <div className="mb-roll-list">
        {damaged.map(r => {
          const p = products.find(x => x.id === r.productId)

          const percent = r.originalLength > 0
            ? Math.max(0, r.remainingLength / r.originalLength * 100)
            : 0

          return (
            <div className="mb-roll-row" key={r._id || r.rollId}>
              <div className="mb-roll-id">
                <div className="mb-roll-symbol">
                  <Package size={18} />
                </div>
                <div>
                  <strong>{r.rollId}</strong>
                  <small>{p?.sku || r.sku}</small>
                </div>
              </div>

              <div className="mb-roll-product">
                <strong>{p?.name || r.productName}</strong>
                <small>{p?.width || r.width}</small>
              </div>

              <div className="mb-roll-length">
                <strong>{r.remainingLength} m</strong>
                <small>of {r.originalLength} m</small>
              </div>

              <div className="mb-roll-progress">
                <div className="mb-progress-track">
                  <span style={{ width: `${percent}%` }} />
                </div>
              </div>

              <div>
                <Status status="Damaged" />
              </div>

              <div />
            </div>
          )
        })}

        {damaged.length === 0 && (
          <div className="mb-empty">
            No damaged rolls recorded.
          </div>
        )}
      </div>
    )
  }

  // Stock History page
  function HistoryPage() {
    return (
      <motion.div
        className="mb-history-page mb-image-page"
        style={{
          backgroundImage: `linear-gradient(rgba(8, 20, 38, 0.62), rgba(8, 20, 38, 0.68)), url(${stockHistoryBg})`
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.35 }}
      >
        <motion.div
          className="mb-page-heading mb-history-heading"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <div>
            <span className="mb-eyebrow">AUDIT TRAIL</span>
            <h2>Stock History</h2>
            <p>Recent inventory actions and stock movements.</p>
          </div>
          <div className="mb-history-signal" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </motion.div>

        <motion.div
          className="mb-history-list"
          initial={{ opacity: 0, y: 18, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.12, ease: 'easeOut' }}
        >
          {history.map((item, index) => (
            <motion.div
              className="mb-history-item"
              key={item._id || item.id}
              initial={{ opacity: 0, x: -18 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35, delay: 0.16 + index * 0.07 }}
            >
              <div className="mb-history-icon">
                <Activity size={18} />
              </div>

              <div className="mb-history-copy">
                <strong>{item.action}</strong>
                <p>{item.details}</p>
                <small>
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleString()
                    : item.date}
                </small>
              </div>
              <span className="mb-history-arrow" aria-hidden="true">↗</span>
            </motion.div>
          ))}

          {history.length === 0 && (
            <div className="mb-empty">
              No stock activity recorded yet. Your inventory actions will appear here.
            </div>
          )}
        </motion.div>
      </motion.div>
    )
  }

  // Archived Records page
  function ArchivedPage() {
    const totalPages = Math.max(
      1,
      Math.ceil(archivedRolls.length / 10)
    )

    const currentPage = Math.min(archivePage, totalPages)

    const list = archivedRolls.slice(
      (currentPage - 1) * 10,
      currentPage * 10
    )

    return (
      <div
        className="mb-image-page archived-records-page"
        style={{
          backgroundImage: `linear-gradient(rgba(8, 20, 38, 0.62), rgba(8, 20, 38, 0.68)), url(${archivedRecordsBg})`
        }}
      >
        <div className="mb-page-heading mb-archive-heading">
          <div>
            <span className="mb-eyebrow">RECORDS VAULT</span>
            <h2>Archived Records</h2>
            <p>Review stored rolls and restore them to active inventory when needed.</p>
          </div>
          <div className="mb-archive-title-mark" aria-hidden="true">
            <Archive size={34} strokeWidth={1.5} />
          </div>
        </div>

        <div className="mb-archive-toolbar">
          <label>
            <input
              type="checkbox"
              checked={
                list.length > 0 &&
                list.every(roll =>
                  selectedRolls.includes(roll.rollId)
                )
              }
              onChange={e => {
                setSelectedRolls(prev => {
                  const pageIds = list.map(roll => roll.rollId)

                  return e.target.checked
                    ? [...new Set([...prev, ...pageIds])]
                    : prev.filter(id => !pageIds.includes(id))
                })
              }}
            />
            Select all on this page
          </label>

          <span>{selectedRolls.length} selected</span>

          <button
            type="button"
            disabled={selectedRolls.length === 0}
            onClick={restoreSelected}
          >
            Restore Selected
          </button>
        </div>

        <div className="mb-roll-list">
          {list.map(roll => (
            <div className="mb-roll-row mb-archive-row" key={roll.rollId}>
              <input
                type="checkbox"
                checked={selectedRolls.includes(roll.rollId)}
                onChange={e => {
                  setSelectedRolls(prev =>
                    e.target.checked
                      ? [...prev, roll.rollId]
                      : prev.filter(id => id !== roll.rollId)
                  )
                }}
              />

              <div className="mb-archive-cell">
                <span>Roll ID</span>
                <strong>{roll.rollId}</strong>
                <small>{roll.sku}</small>
              </div>

              <div className="mb-archive-cell">
                <span>Product</span>
                <strong>{roll.productName}</strong>
                <small>{roll.productId}</small>
              </div>

              <div className="mb-archive-cell">
                <span>Remaining</span>
                <strong>{roll.remainingLength} m</strong>
                <small>Original: {roll.originalLength} m</small>
              </div>

              <div className="mb-archive-cell mb-archive-status-cell">
                <span>Status</span>
                <Status status={roll.status} />
              </div>
            </div>
          ))}

          {list.length === 0 && (
            <div className="mb-empty">
              No archived records found.
            </div>
          )}
        </div>

        {archivedRolls.length > 0 && (
          <div className="mb-pagination">
            <span>
              Page {currentPage} of {totalPages}
            </span>

            <div>
              <button
                disabled={currentPage === 1}
                onClick={() => setArchivePage(currentPage - 1)}
              >
                Previous
              </button>

              <button
                disabled={currentPage === totalPages}
                onClick={() => setArchivePage(currentPage + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  const pageContent = {
    Overview,
    Inventory: InventoryPage,
    'Add Stock': AddStockPage,
    'Tape Cutting': CuttingPage,
    'Damaged Stock': DamagedPage,
    'Stock History': HistoryPage,
    'Archived Records': ArchivedPage
  }

  return (
    <div className={`mb-dashboard ${activePage === 'Overview' ? 'mb-overview-bg' : ''}`}>
      {mobileOpen && (
        <div
          className="mb-mobile-overlay"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`mb-sidebar ${mobileOpen ? 'mb-sidebar-open' : ''}`}>
        <div className="mb-brand">
          <div className="mb-brand-mark">
            M<span>.</span>
          </div>

          <div>
            <strong>MOTOBOND</strong>
            <small>INDUSTRIES</small>
          </div>

          <button
            className="mb-close-sidebar"
            onClick={() => setMobileOpen(false)}
          >
            <X size={20} />
          </button>
        </div>

        <div className="mb-sidebar-label">WORKSPACE</div>

        <nav className="mb-navigation">
          {navItems.map(item => {
            const Icon = item.icon

            return (
              <button
                key={item.id}
                className={activePage === item.id ? 'active' : ''}
                onClick={() => {
                  setActivePage(item.id)
                  setMobileOpen(false)
                }}
              >
                <Icon size={19} />
                <span>{item.id}</span>

                {activePage === item.id && (
                  <ChevronRight size={16} className="mb-nav-arrow" />
                )}
              </button>
            )
          })}
        </nav>

        <div className="mb-sidebar-bottom">
          <div className="mb-warehouse-card">
            <Warehouse size={20} />
            <div>
              <strong>Main Warehouse</strong>
              <small>Inventory control</small>
            </div>
          </div>

          <div className="mb-user">
            <div className="mb-avatar">E</div>
            <div>
              <strong>Employee Portal</strong>
              <small>Warehouse staff</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="mb-main">
        <header className="mb-topbar">
          <div className="mb-topbar-left">
            <button
              className="mb-menu-button"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={22} />
            </button>

            <div>
              <span className="mb-breadcrumb">Workspace</span>
              <ChevronRight size={13} />
              <strong>{activePage}</strong>
            </div>
          </div>

          <div className="mb-topbar-right">
            <span className="mb-live">
              <i />
              System active
            </span>

            <button className="mb-bell" title="Notifications">
              <Bell size={19} />
              <i />
            </button>

            <div className="mb-top-user">
              <div className="mb-avatar">E</div>
              <span>Employee</span>
            </div>

            <button className="mb-logout-button" onClick={handleLogout} title="Log out">
              <LogOut size={17} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <div className="mb-content">
          {loading ? (
            <div className="mb-empty">
              Loading inventory from database...
            </div>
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
            <span>Inventory Management System</span>
          </footer>
        </div>
      </main>

      <AnimatePresence>
        {notice && (
          <motion.div
            className="mb-toast"
            initial={{ opacity: 0, y: 15, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
          >
            <CheckCircle2 size={18} />
            {notice}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
