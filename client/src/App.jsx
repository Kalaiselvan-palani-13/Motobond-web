
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight, ArrowUpRight, Menu, X, ShieldCheck,
  Layers3, Factory, Settings2, Phone, Mail, MapPin,
  CheckCircle2
} from 'lucide-react'
import { useState } from 'react'
import Login from './Login'
import EmployeeDashboard from './employee/EmployeeDashboard'
import AdminDashboard from './admin/AdminDashboard'
import heroReference from '../resources/motobond-square.png'
import './App.css'

const products = [
  {
    number: '01',
    title: 'Automotive Masking Tapes',
    description: 'Reliable masking solutions for precision painting and surface protection.',
    image: 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=900&q=85',
  },
  {
    number: '02',
    title: 'Double Sided Tapes',
    description: 'Strong bonding solutions designed for demanding industrial applications.',
    image: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=900&q=85',
  },
  {
    number: '03',
    title: 'Specialty Adhesive Tapes',
    description: 'Application-focused adhesive products for modern manufacturing.',
    image: 'https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=900&q=85',
  },
]

const capabilities = [
  { icon: Layers3, title: 'Precision Converting', text: 'Accurate tape slitting and customised roll lengths.' },
  { icon: ShieldCheck, title: 'Quality Assurance', text: 'Consistent materials and dependable performance.' },
  { icon: Settings2, title: 'Custom Solutions', text: 'Products tailored to your application requirements.' },
  { icon: Factory, title: 'Industrial Expertise', text: 'Solutions built around manufacturing needs.' },
]

function HomePage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <div className="site-shell">
      <div className="top-strip">
        <span>ENGINEERED FOR INDUSTRY. BUILT ON PRECISION.</span>
        <span className="top-contact">Industrial Adhesive Tape Solutions <ArrowUpRight size={13} /></span>
      </div>

      <header className="navbar">
        <a href="#home" className="brand" onClick={closeMenu}>
          <span className="brand-mark">M</span>
          <span className="brand-name">MOTOBOND<span>INDUSTRIES</span></span>
        </a>

        <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
          {menuOpen ? <X /> : <Menu />}
        </button>

        <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
          <a href="#home" onClick={closeMenu}>Home</a>
          <a href="#about" onClick={closeMenu}>About Us</a>
          <a href="#products" onClick={closeMenu}>Products</a>
          <a href="#capabilities" onClick={closeMenu}>Capabilities</a>
          <a href="#contact" onClick={closeMenu}>Contact</a>
          <Link className="nav-mobile-cta" to="/login" onClick={closeMenu}>
            Employee / Admin Login <ArrowUpRight size={14} />
          </Link>
        </nav>

        <Link className="nav-cta" to="/login">
          Employee / Admin Login <ArrowUpRight size={16} />
        </Link>
      </header>

      <main>
        <section className="hero" id="home">
          <motion.div
            className="hero-image"
            style={{ backgroundImage: `url("${heroReference}")` }}
            initial={{ scale: 1.08, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
          />
          <div className="hero-overlay" />
          <div className="hero-image-glow" aria-hidden="true" />

          <motion.div
            className="hero-visual"
            initial={{ opacity: 0, x: 80, rotate: 5, scale: .86 }}
            animate={{ opacity: 1, x: 0, rotate: -3, scale: 1 }}
            transition={{ duration: 1.2, delay: .25, ease: [0.16, 1, 0.3, 1] }}
          >
            <motion.div
              className="hero-visual-frame"
              animate={{ y: [0, -14, 0], rotate: [-3, -1, -3] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
            >
              <img src={heroReference} alt="Motobond industrial adhesive application" />
              <span className="hero-visual-shine" aria-hidden="true" />
            </motion.div>
            <span className="hero-visual-ring ring-one" aria-hidden="true" />
            <span className="hero-visual-ring ring-two" aria-hidden="true" />
            <span className="hero-visual-tag">Built for performance</span>
          </motion.div>

          <div className="hero-content">
            <motion.div className="eyebrow light" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
              <span /> INDUSTRIAL ADHESIVE SOLUTIONS
            </motion.div>

            <motion.h1 initial={{ opacity: 0, y: 35 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.1 }}>
              Precision that<br />
              <span>holds everything</span><br />
              together.
            </motion.h1>

            <motion.p initial={{ opacity: 0, y: 25 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.25 }}>
              Delivering dependable adhesive tape solutions for automotive
              and industrial applications.
            </motion.p>

            <motion.div className="hero-actions" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.4 }}>
              <a href="#products" className="button-primary">Explore Products <ArrowRight size={17} /></a>
              <a href="#about" className="button-outline">Discover Motobond</a>
            </motion.div>
          </div>

          <motion.div
            className="hero-image-caption"
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.7, delay: 0.65 }}
          >
            <span className="hero-caption-line" />
            <span>Precision in motion</span>
          </motion.div>

          <div className="hero-bottom">
            <span>01 / INDUSTRIAL SOLUTIONS</span>
            <span>BUILT FOR PERFORMANCE <ArrowUpRight size={14} /></span>
          </div>
        </section>

        <section className="intro-section section-pad" id="about">
          <div className="intro-label">
            <span className="section-number">01</span>
            <span>WHO WE ARE</span>
          </div>
          <div className="intro-content">
            <h2>Adhesive solutions.<br /><span>Industrial confidence.</span></h2>
            <div className="intro-description">
              <p>At Motobond Industries, we focus on dependable adhesive tape solutions that support the needs of modern industries.</p>
              <p>From automotive applications to specialised industrial requirements, our approach is built around precision, consistency and customer needs.</p>
              <a href="#contact" className="text-link">Get to know us <ArrowUpRight size={17} /></a>
            </div>
          </div>
        </section>

        <section className="products-section section-pad" id="products">
          <div className="section-heading">
            <div>
              <div className="eyebrow dark"><span /> WHAT WE OFFER</div>
              <h2>Solutions for every<br /><span>strong connection.</span></h2>
            </div>
            <p>Purpose-driven adhesive products designed to support quality, efficiency and performance.</p>
          </div>

          <div className="product-grid">
            {products.map((product, index) => (
              <motion.article className="product-card" key={product.number} initial={{ opacity: 0, y: 35 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.6, delay: index * 0.15 }}>
                <div className="product-image">
                  <img src={product.image} alt={product.title} />
                  <span className="product-number">{product.number}</span>
                  <a href="#contact" className="product-arrow" aria-label={`Enquire about ${product.title}`}><ArrowUpRight /></a>
                </div>
                <div className="product-info">
                  <h3>{product.title}</h3>
                  <p>{product.description}</p>
                  <a href="#contact" className="text-link">Enquire now <ArrowRight size={15} /></a>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="capabilities-section section-pad" id="capabilities">
          <div className="capabilities-heading">
            <div className="eyebrow light"><span /> WHY MOTOBOND</div>
            <h2>More than a product.<br /><span>A dependable partner.</span></h2>
            <p>We bring together product knowledge, practical expertise and a commitment to reliable industrial solutions.</p>
          </div>
          <div className="capability-grid">
            {capabilities.map((item, index) => {
              const Icon = item.icon
              return (
                <motion.div className="capability-card" key={item.title} initial={{ opacity: 0, y: 25 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: index * 0.1 }}>
                  <Icon size={27} strokeWidth={1.5} />
                  <span className="capability-index">0{index + 1}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </motion.div>
              )
            })}
          </div>
        </section>

        <section className="industries-section section-pad">
          <div className="industries-image" />
          <div className="industries-content">
            <div className="eyebrow dark"><span /> INDUSTRIES WE SUPPORT</div>
            <h2>Made for the<br /><span>demands of industry.</span></h2>
            <p>Supporting manufacturers and businesses with adhesive solutions for demanding work environments.</p>
            <ul>
              <li><CheckCircle2 /> Automotive manufacturing</li>
              <li><CheckCircle2 /> Industrial production</li>
              <li><CheckCircle2 /> Surface protection and finishing</li>
              <li><CheckCircle2 /> General engineering applications</li>
            </ul>
            <a href="#contact" className="button-dark">Discuss your requirements <ArrowRight size={16} /></a>
          </div>
        </section>

        <section className="contact-section section-pad" id="contact">
          <div className="contact-main">
            <div className="eyebrow light"><span /> LET'S WORK TOGETHER</div>
            <h2>Have a requirement?<br /><span>Let's make it happen.</span></h2>
            <p>Tell us what your application needs. Our team is ready to discuss the right adhesive solution.</p>
            <a href="mailto:info@motobondindustries.com" className="button-primary">Send an enquiry <ArrowUpRight size={17} /></a>
          </div>
          <div className="contact-details">
            <div><Mail /><span><small>EMAIL</small>info@motobondindustries.com</span></div>
            <div><Phone /><span><small>PHONE</small>Contact our team</span></div>
            <div><MapPin /><span><small>LOCATION</small>India</span></div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <a href="#home" className="brand footer-brand">
          <span className="brand-mark">M</span>
          <span className="brand-name">MOTOBOND<span>INDUSTRIES</span></span>
        </a>
        <p>Precision in every connection.</p>
        <span>© {new Date().getFullYear()} Motobond Industries. All rights reserved.</span>
      </footer>
    </div>
  )
}

function ProtectedDashboard() {
  const role = sessionStorage.getItem('authRole')
  return role === 'employee' ? <EmployeeDashboard /> : <Navigate to="/login" replace />
}

function ProtectedAdmin() {
  // Admin and Employee now authenticate against independent credential
  // pairs (server/server.js POST /api/login, role-aware). The role
  // returned at login time is stored in sessionStorage and checked here
  // so an employee session cannot be used to view the Admin Console.
  const role = sessionStorage.getItem('authRole')
  return role === 'admin' ? <AdminDashboard /> : <Navigate to="/login" replace />
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/employee" element={<ProtectedDashboard />} />
        <Route path="/admin" element={<ProtectedAdmin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
