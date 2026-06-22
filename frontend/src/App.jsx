import axios from 'axios'
import {
  BadgeCheck,
  Banknote,
  Bell,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Sparkles,
  UserPlus,
  XCircle,
} from 'lucide-react'
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

// Axios client: request kasta wuxuu ku darayaa JWT token haddii user login yahay.
const api = axios.create({ baseURL: API_URL })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('loan_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

const AuthContext = createContext(null)

// Helper-kan wuxuu lacagta u qaabeeyaa dollar format.
const money = (value = 0) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)

const statusLabels = {
  pending: 'Pending',
  under_review: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
  disbursed: 'Disbursed',
  closed: 'Closed',
  defaulted: 'Defaulted',
  partial: 'Partial',
  paid: 'Paid',
  overdue: 'Overdue',
  verified: 'Verified',
}

const demoCredentials = [
  ['Admin', 'admin@loanapp.com'],
  ['Officer', 'ahmed@loanapp.com'],
  ['Borrower', 'hodan@example.com'],
]

// Error helper: backend validation errors ayuu u beddelaa fariin user-ku fahmi karo.
function getApiErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const response = err.response?.data
  const fieldErrors = response?.errors

  if (fieldErrors) {
    const messages = Object.entries(fieldErrors)
      .flatMap(([field, errors]) => errors.map((message) => `${field}: ${message}`))
      .join(' ')

    return messages || response.message || fallback
  }

  return response?.message || fallback
}


// AuthProvider: wuxuu hayaa login, register, logout, iyo user session-ka.
function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('loan_user')
    return saved ? JSON.parse(saved) : null
  })
  const [loading, setLoading] = useState(false)

  const login = async (email, password) => {
    setLoading(true)
    try {
      const { data } = await api.post('/auth/login', { email, password })
      localStorage.setItem('loan_token', data.token)
      localStorage.setItem('loan_user', JSON.stringify(data.user))
      setUser(data.user)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  const register = async (payload) => {
    setLoading(true)
    try {
      const { data } = await api.post('/auth/register', payload)
      localStorage.setItem('loan_token', data.token)
      localStorage.setItem('loan_user', JSON.stringify(data.user))
      setUser(data.user)
      return data.user
    } finally {
      setLoading(false)
    }
  }

  const logout = () => {
    localStorage.removeItem('loan_token')
    localStorage.removeItem('loan_user')
    setUser(null)
  }

  const value = useMemo(() => ({ user, loading, login, logout, register }), [user, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

const useAuth = () => useContext(AuthContext)

// ProtectedRoute: wuxuu ilaalinayaa pages-ka u baahan login ama role gaar ah.
function ProtectedRoute({ children, roles }) {
  const { user } = useAuth()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />
  }

  return children
}

// Shell: layout-ka guud ee app-ka, sidebar-ka, header-ka, iyo navigation-ka.
function Shell({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const links =
    user?.role === 'borrower'
      ? [
          ['Dashboard', '/dashboard', LayoutDashboard],
          ['Apply', '/apply', ClipboardList],
          ['Repayments', '/repayments', CreditCard],
        ]
      : [
          ['Dashboard', '/dashboard', LayoutDashboard],
          ['Applications', '/admin/loans', ClipboardList],
          ['Repayments', '/admin/repayments', CreditCard],
        ]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to="/">
          <span className="brand-mark">
            <Banknote size={24} />
          </span>
          <span>
            <strong>LoanFlow</strong>
            <small>Bank loan management</small>
          </span>
        </Link>

        {user && (
          <nav>
            {links.map(([label, to, Icon]) => (
              <Link key={to} to={to} className="nav-link">
                <Icon size={18} />
                {label}
              </Link>
            ))}
          </nav>
        )}

        {user && (
          <button
            className="ghost-button logout"
            onClick={() => {
              logout()
              navigate('/')
            }}
          >
            <LogOut size={18} />
            Sign out
          </button>
        )}
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <p className="eyebrow">Secure digital lending</p>
            <h1>{user ? `Welcome, ${user.fullName}` : 'Modern loan approval system'}</h1>
          </div>
          {user && (
            <div className="user-pill">
              <ShieldCheck size={18} />
              <span>{user.role}</span>
            </div>
          )}
        </header>
        {children}
      </main>
    </div>
  )
}

// Landing page: bogga hore ee sharaxa system-ka.
function Landing() {
  const { user } = useAuth()

  return (
    <Shell>
      <section className="hero-section">
        <div className="hero-copy">
          <span className="badge">
            <Sparkles size={16} />
            Built for banking institutions
          </span>
          <h2>Approve, track, and recover loans from one beautiful workspace.</h2>
          <p>
            LoanFlow digitizes borrower onboarding, loan applications, officer review,
            repayments, notifications, and audit trails using React, Node.js, and MongoDB.
          </p>
          <div className="hero-actions">
            <Link className="primary-button" to={user ? '/dashboard' : '/register'}>
              {user ? 'Open dashboard' : 'Create borrower account'}
            </Link>
            <Link className="secondary-button" to="/login">
              Staff login
            </Link>
          </div>
        </div>

        <div className="hero-card">
          <div className="approval-ring">
            <BadgeCheck size={48} />
            <strong>92%</strong>
            <span>faster review cycles</span>
          </div>
          <div className="mini-stat">
            <span>Pending review</span>
            <strong>24</strong>
          </div>
          <div className="mini-stat accent">
            <span>Recovered this month</span>
            <strong>$84k</strong>
          </div>
        </div>
      </section>

      <section className="feature-grid">
        {[
          ['Online Applications', 'Clients submit complete loan requests with validation and document metadata.', ClipboardList],
          ['Admin Decisions', 'Officers approve, reject, or move applications under review with remarks.', CheckCircle2],
          ['Repayment Control', 'Track schedules, record payments, and monitor overdue accounts.', CreditCard],
          ['Audit Trail', 'Sensitive actions are linked to users with timestamps for accountability.', ShieldCheck],
        ].map(([title, text, Icon]) => (
          <article className="feature-card" key={title}>
            <Icon size={28} />
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>
    </Shell>
  )
}

// AuthPage: login iyo registration hal component ayay wadaagaan.
function AuthPage({ mode }) {
  const { login, register, loading } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ fullName: '', phone: '', email: '', password: '' })
  const [error, setError] = useState('')

  const isRegister = mode === 'register'

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    try {
      const user = isRegister
        ? await register(form)
        : await login(form.email, form.password)
      navigate(user.role === 'borrower' ? '/dashboard' : '/admin/loans')
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to continue. Check your API connection.')
    }
  }

  return (
    <Shell>
      <div className="auth-layout">
        <form className="panel auth-card" onSubmit={submit}>
          <span className="badge">
            <UserPlus size={16} />
            {isRegister ? 'Borrower registration' : 'Secure login'}
          </span>
          <h2>{isRegister ? 'Open your borrower account' : 'Welcome back'}</h2>
          <p className="muted">
            {isRegister
              ? 'Create an account to apply for a loan and track every stage.'
              : 'Use your seeded demo account or registered borrower credentials.'}
          </p>

          {isRegister && (
            <>
              <label>
                Full name
                <input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required />
              </label>
              <label>
                Phone
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
              </label>
            </>
          )}

          <label>
            Email
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </label>
          <label>
            Password
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              minLength={6}
              required
            />
          </label>

          {error && <div className="error-box">{error}</div>}
          <button className="primary-button full" disabled={loading}>
            {loading ? 'Please wait...' : isRegister ? 'Create account' : 'Sign in'}
          </button>
          <p className="muted center">
            {isRegister ? 'Already registered?' : 'Need a borrower account?'}{' '}
            <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Register'}</Link>
          </p>
        </form>

        <aside className="panel demo-card">
          <h3>Demo access</h3>
          <p className="muted">Seeded accounts are created automatically when the API starts.</p>
          {demoCredentials.map(([role, email]) => (
            <button
              className="demo-login"
              key={email}
              onClick={() => setForm({ ...form, email, password: 'password123' })}
            >
              <span>{role}</span>
              <strong>{email}</strong>
            </button>
          ))}
          <small>Password for all demo accounts: <b>password123</b></small>
        </aside>
      </div>
    </Shell>
  )
}

// MetricCard: dashboard cards-ka tirakoobka kooban.
function MetricCard({ icon: Icon, label, value, tone = '' }) {
  return (
    <article className={`metric-card ${tone}`}>
      <Icon size={26} />
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  )
}

// StatusBadge: status kasta wuxuu helaa badge midab leh.
function StatusBadge({ status }) {
  return <span className={`status ${status}`}>{statusLabels[status] || status}</span>
}

// Loan type name helper: wuxuu muujinayaa magaca loan type-ka halkii code kaliya.
function getLoanTypeName(loan) {
  return loan.loanTypeDetails?.name || statusLabels[loan.loanType] || loan.loanType
}

// Notifications hook: wuxuu soo qaadaa fariimaha user-ka login-gareysan.
function useNotifications() {
  const [notifications, setNotifications] = useState([])

  useEffect(() => {
    api.get('/notifications').then(({ data }) => setNotifications(data.notifications)).catch(() => setNotifications([]))
  }, [])

  return notifications
}

// BorrowerDashboard: borrower-ku wuxuu ka arkaa applications, repayments, iyo notifications.
function BorrowerDashboard() {
  const [loans, setLoans] = useState([])
  const [repayments, setRepayments] = useState([])
  const notifications = useNotifications()

  useEffect(() => {
    Promise.all([api.get('/loans/my'), api.get('/repayments/my')]).then(([loanRes, repaymentRes]) => {
      setLoans(loanRes.data.loans)
      setRepayments(repaymentRes.data.repayments)
    })
  }, [])

  const approvedTotal = loans
    .filter((loan) => ['approved', 'disbursed', 'closed'].includes(loan.status))
    .reduce((sum, loan) => sum + (loan.amountApproved || loan.amountRequested), 0)
  const outstanding = repayments.reduce((sum, repayment) => sum + Math.max(repayment.amountDue - repayment.amountPaid, 0), 0)

  return (
    <Shell>
      <section className="metrics">
        <MetricCard icon={ClipboardList} label="Applications" value={loans.length} />
        <MetricCard icon={CheckCircle2} label="Approved value" value={money(approvedTotal)} tone="green" />
        <MetricCard icon={CreditCard} label="Outstanding" value={money(outstanding)} tone="gold" />
        <MetricCard icon={Bell} label="Notifications" value={notifications.filter((item) => !item.isRead).length} tone="purple" />
      </section>

      <section className="content-grid">
        <div className="panel span-2">
          <div className="section-title">
            <h2>My loan applications</h2>
            <Link className="secondary-button small" to="/apply">New application</Link>
          </div>
          <LoanTable loans={loans} />
        </div>
        <NotificationsPanel notifications={notifications} />
      </section>
    </Shell>
  )
}

// DashboardHome: staff-ka wuxuu u leexiyaa admin queue, borrower-kana dashboard-kiisa.
function DashboardHome() {
  const { user } = useAuth()

  if (user.role !== 'borrower') {
    return <Navigate to="/admin/loans" replace />
  }

  return <BorrowerDashboard />
}

// LoanTable: table-ka applications-ka borrower-ka.
function LoanTable({ loans }) {
  if (!loans.length) {
    return <EmptyState title="No loan applications yet" text="Submit your first request and track its progress here." />
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Type</th>
            <th>Amount</th>
            <th>Term</th>
            <th>Documents</th>
            <th>Status</th>
            <th>Date</th>
          </tr>
        </thead>
        <tbody>
          {loans.map((loan) => (
            <tr key={loan._id}>
              <td className="capitalize">{getLoanTypeName(loan)}</td>
              <td>{money(loan.amountApproved || loan.amountRequested)}</td>
              <td>{loan.termMonths} months</td>
              <td>{loan.documents?.length || 0}</td>
              <td><StatusBadge status={loan.status} /></td>
              <td>{new Date(loan.createdAt).toLocaleDateString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// LoanApplicationForm: borrower-ku wuxuu ku gudbiyaa codsi loan cusub.
function LoanApplicationForm() {
  const navigate = useNavigate()
  const [loanTypes, setLoanTypes] = useState([])
  const [form, setForm] = useState({
    loanType: 'personal',
    amountRequested: 2500,
    termMonths: 12,
    monthlyIncome: 1200,
    purpose: '',
    documentName: '',
  })
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/loan-types').then(({ data }) => {
      setLoanTypes(data.loanTypes)
      if (data.loanTypes.length) {
        setForm((current) => ({ ...current, loanType: data.loanTypes[0].code }))
      }
    })
  }, [])

  const selectedLoanType = loanTypes.find((loanType) => loanType.code === form.loanType)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    try {
      const documentName = form.documentName.trim()
      await api.post('/loans', {
        loanType: form.loanType,
        amountRequested: Number(form.amountRequested),
        termMonths: Number(form.termMonths),
        monthlyIncome: Number(form.monthlyIncome || 0),
        purpose: form.purpose.trim(),
        documents: documentName ? [{ name: documentName, type: 'supporting_document' }] : [],
      })
      navigate('/dashboard')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not submit the application.'))
    }
  }

  return (
    <Shell>
      <form className="panel wide-form" onSubmit={submit}>
        <span className="badge">
          <ClipboardList size={16} />
          Loan application
        </span>
        <h2>Tell us about your loan request</h2>
        <div className="form-grid">
          <label>
            Loan type
            <select value={form.loanType} onChange={(e) => setForm({ ...form, loanType: e.target.value })}>
              {loanTypes.map((loanType) => (
                <option key={loanType._id} value={loanType.code}>
                  {loanType.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Amount requested
            <input
              type="number"
              min="100"
              value={form.amountRequested}
              onChange={(e) => setForm({ ...form, amountRequested: e.target.value })}
              required
            />
          </label>
          <label>
            Duration in months
            <input
              type="number"
              min="1"
              value={form.termMonths}
              onChange={(e) => setForm({ ...form, termMonths: e.target.value })}
              required
            />
          </label>
          <label>
            Monthly income
            <input
              type="number"
              min="0"
              value={form.monthlyIncome}
              onChange={(e) => setForm({ ...form, monthlyIncome: e.target.value })}
            />
          </label>
        </div>
        {selectedLoanType && (
          <div className="info-strip">
            <strong>{selectedLoanType.name}</strong>
            <span>
              {money(selectedLoanType.minAmount)} to {money(selectedLoanType.maxAmount)} | {selectedLoanType.minTermMonths}-
              {selectedLoanType.maxTermMonths} months
            </span>
          </div>
        )}
        <label>
          Purpose
          <textarea
            rows="5"
            value={form.purpose}
            onChange={(e) => setForm({ ...form, purpose: e.target.value })}
            placeholder="Explain how the loan will be used..."
            required
          />
        </label>
        <label>
          Supporting document name
          <input
            value={form.documentName}
            onChange={(e) => setForm({ ...form, documentName: e.target.value })}
            placeholder="National ID, salary slip, bank statement..."
          />
        </label>
        {error && <div className="error-box">{error}</div>}
        <button className="primary-button">Submit application</button>
      </form>
    </Shell>
  )
}

// AdminLoans: officer/admin wuxuu review, approve, reject, disburse, iyo document verification ka sameeyaa.
function AdminLoans() {
  const [loans, setLoans] = useState([])
  const [error, setError] = useState('')

  const loadLoans = () => {
    api.get('/admin/loans').then(({ data }) => setLoans(data.loans)).catch(() => setError('Unable to load applications.'))
  }

  useEffect(loadLoans, [])

  const updateStatus = async (loan, status) => {
    const notes = window.prompt(status === 'rejected' ? 'Enter rejection reason' : 'Decision note', '')
    if (status === 'rejected' && !notes) return

    await api.patch(`/admin/loans/${loan._id}/status`, {
      status,
      amountApproved: loan.amountRequested,
      interestRate: loan.interestRate || 12,
      notes,
      rejectionReason: status === 'rejected' ? notes : '',
    })
    loadLoans()
  }

  const disburse = async (loan) => {
    await api.patch(`/admin/loans/${loan._id}/disburse`)
    loadLoans()
  }

  const verifyDocument = async (document, verificationStatus) => {
    const remarks = window.prompt('Document remarks', '')
    await api.patch(`/admin/loan-documents/${document._id}/verify`, { verificationStatus, remarks })
    loadLoans()
  }

  return (
    <Shell>
      <section className="metrics">
        <MetricCard icon={ClipboardList} label="Total applications" value={loans.length} />
        <MetricCard icon={CheckCircle2} label="Approved" value={loans.filter((loan) => loan.status === 'approved').length} tone="green" />
        <MetricCard icon={XCircle} label="Rejected" value={loans.filter((loan) => loan.status === 'rejected').length} tone="red" />
        <MetricCard icon={Banknote} label="Disbursed" value={loans.filter((loan) => loan.status === 'disbursed').length} tone="purple" />
      </section>

      <div className="panel">
        <div className="section-title">
          <h2>Application queue</h2>
          <span className="muted">Review borrower requests and record decisions.</span>
        </div>
        {error && <div className="error-box">{error}</div>}
        <div className="loan-cards">
          {loans.map((loan) => (
            <article className="review-card" key={loan._id}>
              <div>
                <strong>{loan.borrower?.fullName || 'Borrower'}</strong>
                <span className="muted">{loan.borrower?.email}</span>
              </div>
              <div className="review-main">
                <span className="capitalize">{getLoanTypeName(loan)}</span>
                <strong>{money(loan.amountRequested)}</strong>
                <StatusBadge status={loan.status} />
              </div>
              <div className="workflow-meta">
                <span>{loan.documents?.length || 0} document(s)</span>
                <span>{loan.reviews?.length || 0} review(s)</span>
                <span>{loan.approvals?.length || 0} decision record(s)</span>
                <span>{loan.statusHistory?.length || 0} status update(s)</span>
              </div>
              <p>{loan.purpose}</p>
              {!!loan.documents?.length && (
                <div className="document-list">
                  {loan.documents.map((document) => (
                    <div key={document._id} className="document-chip">
                      <span>{document.name}</span>
                      <StatusBadge status={document.verificationStatus} />
                      {document.verificationStatus === 'pending' && (
                        <>
                          <button className="success-button small" onClick={() => verifyDocument(document, 'verified')}>Verify</button>
                          <button className="danger-button small" onClick={() => verifyDocument(document, 'rejected')}>Reject Doc</button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {!!loan.statusHistory?.length && (
                <div className="status-timeline">
                  {loan.statusHistory.slice(-3).map((history) => (
                    <span key={history._id}>
                      <StatusBadge status={history.status} /> {history.remarks || 'Status updated'}
                    </span>
                  ))}
                </div>
              )}
              <div className="card-actions">
                <button className="secondary-button small" onClick={() => updateStatus(loan, 'under_review')}>Review</button>
                <button className="success-button small" onClick={() => updateStatus(loan, 'approved')}>Approve</button>
                <button className="danger-button small" onClick={() => updateStatus(loan, 'rejected')}>Reject</button>
                {loan.status === 'approved' && (
                  <button className="primary-button small" onClick={() => disburse(loan)}>Disburse</button>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </Shell>
  )
}

// Repayments: borrower wuxuu arkaa schedule, staff-kuna payment ayuu record-gareeyaa.
function Repayments({ admin = false }) {
  const [repayments, setRepayments] = useState([])
  const [error, setError] = useState('')

  const loadRepayments = () => {
    api.get(admin ? '/admin/repayments' : '/repayments/my').then(({ data }) => setRepayments(data.repayments))
  }

  useEffect(loadRepayments, [admin])

  const recordPayment = async (repayment) => {
    setError('')
    const remainingBalance = Math.max(repayment.amountDue + repayment.penaltyAmount - repayment.amountPaid, 0)
    const amountPaid = window.prompt('Payment amount', remainingBalance)
    if (!amountPaid) return

    try {
      await api.post(`/admin/repayments/${repayment._id}/payment`, {
        amountPaid,
        paymentMethod: 'bank_transfer',
        referenceNo: `REF-${repayment._id.slice(-8).toUpperCase()}`,
      })
      loadRepayments()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Payment was rejected.'))
    }
  }

  return (
    <Shell>
      <div className="panel">
        <div className="section-title">
          <h2>{admin ? 'Repayment management' : 'My repayment schedule'}</h2>
          <span className="muted">Monitor due dates, payments, balances, and overdue records.</span>
        </div>
        {error && <div className="error-box">{error}</div>}
        {!repayments.length ? (
          <EmptyState title="No repayment records" text="Schedules are created after an approved loan is disbursed." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {admin && <th>Borrower</th>}
                  <th>Due date</th>
                  <th>Amount due</th>
                  <th>Paid</th>
                  <th>Status</th>
                  {admin && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {repayments.map((repayment) => (
                  <tr key={repayment._id}>
                    {admin && <td>{repayment.borrower?.fullName}</td>}
                    <td>{new Date(repayment.dueDate).toLocaleDateString()}</td>
                    <td>{money(repayment.amountDue)}</td>
                    <td>{money(repayment.amountPaid)}</td>
                    <td><StatusBadge status={repayment.status} /></td>
                    {admin && (
                      <td>
                        <button className="secondary-button small" onClick={() => recordPayment(repayment)}>
                          Record payment
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Shell>
  )
}

// NotificationsPanel: dashboard-ka wuxuu ku muujinayaa fariimaha ugu dambeeyay.
function NotificationsPanel({ notifications }) {
  return (
    <aside className="panel">
      <div className="section-title compact">
        <h2>Notifications</h2>
        <Bell size={20} />
      </div>
      {!notifications.length ? (
        <p className="muted">No notifications yet.</p>
      ) : (
        <div className="notification-list">
          {notifications.slice(0, 6).map((item) => (
            <article key={item._id} className={item.isRead ? 'notification' : 'notification unread'}>
              <strong>{item.title}</strong>
              <p>{item.message}</p>
            </article>
          ))}
        </div>
      )}
    </aside>
  )
}

// EmptyState: marka data aysan jirin, fariin nadiif ah ayuu muujinayaa.
function EmptyState({ title, text }) {
  return (
    <div className="empty-state">
      <Sparkles size={32} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  )
}

// App routes: dhammaan pages-ka frontend-ka ayaa halkan lagu qeexaa.
function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="/apply"
          element={
            <ProtectedRoute roles={['borrower']}>
              <LoanApplicationForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/repayments"
          element={
            <ProtectedRoute roles={['borrower']}>
              <Repayments />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/loans"
          element={
            <ProtectedRoute roles={['officer', 'admin']}>
              <AdminLoans />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/repayments"
          element={
            <ProtectedRoute roles={['officer', 'admin']}>
              <Repayments admin />
            </ProtectedRoute>
          }
        />
      </Routes>
    </AuthProvider>
  )
}

export default App
