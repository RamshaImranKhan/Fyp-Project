import React, { useState, useEffect, useRef } from 'react'
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Dna,
  Download,
  FileCheck,
  FileText,
  FlaskConical,
  Info,
  Layers,
  Clock,
  Lock,
  LogOut,
  Microscope,
  Search,
  Users,
  Play,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  User
} from 'lucide-react'
import './App.css'

// Types
type Tab = 'assessment' | 'cases' | 'explorer'
type AuthMode = 'login' | 'signup'
type StaffRole = 'researcher' | 'doctor'
type WizardStep = 'auth' | 'clinical' | 'results'

interface UserAccount {
  fullName: string
  email: string
  role?: StaffRole | string
}

interface ClinicalProfile {
  patientName: string
  age: string
  psa: string
  gleason: string
}

interface UploadState {
  cna_file: File | null
  mrna_file: File | null
  protein_file: File | null
  methylation_file: File | null
}

interface BiomarkerInsight {
  biomarker: string
  pathway: string
  alteration_type: string
  risk_impact: string
  relative_score: number
  status: string
}

interface ClinicalNomogram {
  nccn_risk_group: string
  composite_prognostic_score: number
  prognosis_summary: string
  clinical_recommendations: string[]
}

interface SavedFinding {
  id: number | string
  patient_name: string
  patient_age: string
  timestamp: string
  risk_level: string
  confidence_badge?: string
  high_risk_probability: number
  low_risk_probability: number
  clinical_stage: string
  psa: number
  modality_scores?: {
    cna?: number
    mrna?: number
    protein?: number
    methylation?: number
  }
  biomarkers?: BiomarkerInsight[]
  recommendations: string[]
  clinical_nomogram?: Partial<ClinicalNomogram>
  modalities_analyzed?: string[]
  patient_info?: {
    name?: string
    email?: string
    psa?: number
    gleason?: string
    age?: string
  }
}

interface RiskResult {
  status: string
  timestamp: string
  risk_level: string
  confidence_badge: string
  high_risk_probability: number
  low_risk_probability: number
  modalities_analyzed: string[]
  modality_scores: {
    cna: number
    mrna: number
    protein: number
    methylation: number
  }
  biomarkers: BiomarkerInsight[]
  clinical_nomogram: ClinicalNomogram
  patient_info: {
    name?: string
    email: string
    psa: number
    gleason: string
    age: string
  }
  saved_patient?: {
    id?: number | string
    name: string
    clinician_email: string
  }
  saved_finding?: SavedFinding
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '')
const USER_STORAGE_KEY = 'prostaomic_staff_user'

function loadStoredUser(): UserAccount | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.email) return null
    const role: StaffRole = String(parsed.role || '').toLowerCase() === 'doctor' ? 'doctor' : 'researcher'
    const fullName =
      parsed.fullName && String(parsed.fullName).trim().toLowerCase() !== 'patient'
        ? String(parsed.fullName)
        : role === 'doctor'
          ? 'Doctor'
          : 'Researcher'
    return {
      fullName,
      email: String(parsed.email).trim().toLowerCase(),
      role
    }
  } catch {
    return null
  }
}

const initialProfile: ClinicalProfile = {
  patientName: '',
  age: '65',
  psa: '14.2',
  gleason: 'Grade Group 3 (Gleason 4+3 = 7)'
}

const initialUploads: UploadState = {
  cna_file: null,
  mrna_file: null,
  protein_file: null,
  methylation_file: null
}

export default function App() {
  const [initialStoredUser] = useState<UserAccount | null>(() => loadStoredUser())

  // Navigation & Workflow
  const [activeTab, setActiveTab] = useState<Tab>('assessment')
  const [step, setStep] = useState<WizardStep>(initialStoredUser ? 'clinical' : 'auth')
  const [authMode, setAuthMode] = useState<AuthMode>('login')

  // Auth & Profile
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(initialStoredUser)
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authFullName, setAuthFullName] = useState('')
  const [authRole, setAuthRole] = useState<StaffRole>('researcher')
  const [clinicalProfile, setClinicalProfile] = useState<ClinicalProfile>(initialProfile)

  // Uploads & Prediction
  const [uploads, setUploads] = useState<UploadState>(initialUploads)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [result, setResult] = useState<RiskResult | null>(null)
  const [findings, setFindings] = useState<SavedFinding[]>([])
  const [findingsLoading, setFindingsLoading] = useState(false)
  const [caseQuery, setCaseQuery] = useState('')
  const [selectedPatientName, setSelectedPatientName] = useState<string | null>(null)
  const [patientFindingsOpen, setPatientFindingsOpen] = useState(false)

  // System & Feedback
  const [backendHealth, setBackendHealth] = useState<{ online: boolean; database?: string; features?: number }>({ online: false })
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const cnaInputRef = useRef<HTMLInputElement>(null)
  const mrnaInputRef = useRef<HTMLInputElement>(null)
  const proteinInputRef = useRef<HTMLInputElement>(null)
  const methylationInputRef = useRef<HTMLInputElement>(null)
  const historyPanelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      if (currentUser?.email) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(currentUser))
      } else {
        localStorage.removeItem(USER_STORAGE_KEY)
      }
    } catch {
      // ignore storage quota / privacy errors
    }
  }, [currentUser])

  useEffect(() => {
    if (activeTab === 'cases' && currentUser?.email) {
      loadFindings(currentUser.email)
    }
  }, [activeTab, currentUser?.email])

  // Check health on mount
  useEffect(() => {
    checkHealth()
    const interval = setInterval(checkHealth, 15000)
    return () => clearInterval(interval)
  }, [])

  // Clear toast after 4s
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4000)
      return () => clearTimeout(t)
    }
  }, [toast])

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type })
  }

  const loadFindings = async (email: string) => {
    setFindingsLoading(true)
    try {
      const res = await fetch(`${API_BASE}/accounts/${encodeURIComponent(email)}/findings`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Unable to load saved findings.')
      const rows: SavedFinding[] = data.findings || []
      setFindings(rows)
      setSelectedPatientName((current) => {
        if (current && rows.some((row) => (row.patient_name || '').toLowerCase() === current.toLowerCase())) {
          return current
        }
        return rows[0]?.patient_name || null
      })
    } catch (err: any) {
      showToast(err.message || 'Unable to load saved findings.', 'error')
    } finally {
      setFindingsLoading(false)
    }
  }

  const handleSelectPatient = (name: string) => {
    setSelectedPatientName(name)
    setPatientFindingsOpen(true)
    setTimeout(() => {
      historyPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 40)
  }

  const openFindingInReport = (finding: SavedFinding) => {
    const patientName = finding.patient_name || 'Unnamed patient'
    const age = finding.patient_age || finding.patient_info?.age || 'N/A'
    const psa = Number(finding.psa ?? finding.patient_info?.psa ?? 0)
    const gleason = finding.clinical_stage || finding.patient_info?.gleason || 'N/A'

    setClinicalProfile({
      patientName,
      age: String(age),
      psa: String(psa),
      gleason
    })
    setResult({
      status: 'success',
      timestamp: finding.timestamp,
      risk_level: finding.risk_level,
      confidence_badge:
        finding.confidence_badge ||
        (finding.risk_level === 'High Risk'
          ? 'Critical Risk Profile'
          : finding.risk_level === 'Intermediate Risk'
            ? 'Moderate Progression Potential'
            : 'Indolent / Favorable Profile'),
      high_risk_probability: Number(finding.high_risk_probability || 0),
      low_risk_probability: Number(finding.low_risk_probability || 0),
      modalities_analyzed:
        finding.modalities_analyzed && finding.modalities_analyzed.length > 0
          ? finding.modalities_analyzed
          : ['CNA (Copy Number)', 'mRNA (Transcriptomics)', 'Protein (RPPA Markers)', 'DNA Methylation (Epigenetics)'],
      modality_scores: {
        cna: Number(finding.modality_scores?.cna ?? 0),
        mrna: Number(finding.modality_scores?.mrna ?? 0),
        protein: Number(finding.modality_scores?.protein ?? 0),
        methylation: Number(finding.modality_scores?.methylation ?? 0)
      },
      biomarkers: finding.biomarkers || [],
      clinical_nomogram: {
        nccn_risk_group: finding.clinical_nomogram?.nccn_risk_group || finding.risk_level,
        composite_prognostic_score: Number(finding.clinical_nomogram?.composite_prognostic_score ?? 0),
        prognosis_summary: finding.clinical_nomogram?.prognosis_summary || '',
        clinical_recommendations: finding.recommendations || []
      },
      patient_info: {
        name: patientName,
        email: currentUser?.email || '',
        psa,
        gleason,
        age: String(age)
      }
    })
    setActiveTab('assessment')
    setStep('results')
  }

  const startAnotherPatient = () => {
    setClinicalProfile(initialProfile)
    setUploads(initialUploads)
    setResult(null)
    setErrorMsg('')
    if (cnaInputRef.current) cnaInputRef.current.value = ''
    if (mrnaInputRef.current) mrnaInputRef.current.value = ''
    if (proteinInputRef.current) proteinInputRef.current.value = ''
    if (methylationInputRef.current) methylationInputRef.current.value = ''
    setActiveTab('assessment')
    setStep('clinical')
  }

  const checkHealth = async () => {
    try {
      const res = await fetch(`${API_BASE}/health`)
      if (res.ok) {
        const data = await res.json()
        setBackendHealth({ online: true, database: data.database, features: data.features_count })
      } else {
        setBackendHealth({ online: false })
      }
    } catch {
      setBackendHealth({ online: false })
    }
  }

  // Auth Handlers
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')

    if (!authEmail || !authPassword) {
      setErrorMsg('Please provide both email and password.')
      return
    }

    try {
      if (authMode === 'signup') {
        if (!authFullName) {
          setErrorMsg('Full name is required for registration.')
          return
        }
        const res = await fetch(`${API_BASE}/signup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fullName: authFullName, email: authEmail, password: authPassword, role: authRole })
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.detail || 'Registration failed.')
        setCurrentUser(data.user)
        showToast('Account created successfully!', 'success')
        setStep('clinical')
      } else {
        const res = await fetch(`${API_BASE}/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: authEmail, password: authPassword })
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.detail || 'Invalid login credentials.')
        setCurrentUser(data.user)
        showToast(`Welcome back, ${data.user.fullName}!`, 'success')
        setStep('clinical')
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication error.')
    }
  }

  const handleGuestAccess = async () => {
    setErrorMsg('')
    try {
      const res = await fetch(`${API_BASE}/demo-login`, { method: 'POST' })
      if (res.ok) {
        const data = await res.json()
        setCurrentUser(data.user)
        showToast(`Signed in as ${data.user.fullName}`, 'info')
        setStep('clinical')
        return
      }
    } catch {
      // Fallback if backend is starting up
    }
    const guestUser: UserAccount = {
      fullName: 'Dr. Clinical Investigator (Demo)',
      email: 'investigator.demo@hospital.org',
      role: 'researcher'
    }
    setCurrentUser(guestUser)
    showToast('Signed in as Clinical Demo Researcher', 'info')
    setStep('clinical')
  }

  const handleLogout = () => {
    setCurrentUser(null)
    setAuthPassword('')
    setStep('auth')
    setResult(null)
    setFindings([])
    setSelectedPatientName(null)
    setPatientFindingsOpen(false)
    setUploads(initialUploads)
    showToast('Logged out successfully', 'info')
  }

  // File Upload Handlers
  const handleFileChange = (key: keyof UploadState, file: File | null) => {
    setUploads((prev) => ({ ...prev, [key]: file }))
  }

  const clearAllFiles = () => {
    setUploads(initialUploads)
    if (cnaInputRef.current) cnaInputRef.current.value = ''
    if (mrnaInputRef.current) mrnaInputRef.current.value = ''
    if (proteinInputRef.current) proteinInputRef.current.value = ''
    if (methylationInputRef.current) methylationInputRef.current.value = ''
    showToast('All omics files cleared', 'info')
  }

  // Multi-Omics Prediction
  const runPrediction = async () => {
    const { cna_file, mrna_file, protein_file, methylation_file } = uploads

    if (!currentUser?.email) {
      setErrorMsg('Sign in with a researcher or doctor account before assessing a patient.')
      setStep('auth')
      return
    }

    if (!clinicalProfile.patientName.trim() || !clinicalProfile.age || !clinicalProfile.psa || !clinicalProfile.gleason) {
      setErrorMsg('Patient name, age, PSA, and Gleason score are required.')
      return
    }

    if (!cna_file || !mrna_file || !protein_file || !methylation_file) {
      setErrorMsg('All 4 omics modalities (CNA, mRNA, Protein, DNA Methylation) are required for full stratification.')
      return
    }

    setErrorMsg('')
    setIsSubmitting(true)

    try {
      const formData = new FormData()
      formData.append('cna_file', cna_file)
      formData.append('mrna_file', mrna_file)
      formData.append('protein_file', protein_file)
      formData.append('methylation_file', methylation_file)

      if (currentUser?.email) formData.append('email', currentUser.email)
      formData.append('patient_name', clinicalProfile.patientName.trim())
      formData.append('psa', clinicalProfile.psa)
      formData.append('gleason', clinicalProfile.gleason)
      formData.append('age', clinicalProfile.age)

      const res = await fetch(`${API_BASE}/predict-multiomics`, {
        method: 'POST',
        body: formData
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Prediction failed. Check file formatting.')

      const savedName = data.saved_patient?.name || clinicalProfile.patientName.trim()
      setResult(data)
      setStep('results')
      setSelectedPatientName(savedName)
      if (data.saved_finding) {
        setFindings((prev) => {
          const next = [data.saved_finding as SavedFinding, ...prev]
          const seen = new Set<string>()
          return next.filter((item) => {
            const key = `${item.timestamp}|${item.patient_name}|${item.risk_level}`
            if (seen.has(key)) return false
            seen.add(key)
            return true
          })
        })
      }
      showToast(`${savedName} saved to Patient Cases: ${data.risk_level}`, 'success')
      await loadFindings(currentUser.email)
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to connect to AI server.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Printable Report
  const handlePrint = () => {
    window.print()
  }

  // Download JSON Report
  const handleDownloadJSON = () => {
    if (!result) return
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    const fileSlug = (result.patient_info?.name || 'patient').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')
    a.download = `prostate_multiomics_report_${fileSlug || 'patient'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const caseQueryText = caseQuery.trim().toLowerCase()
  const visibleFindings = findings.filter((item) => {
    const name = (item.patient_name || 'Unnamed patient').toLowerCase()
    return !caseQueryText || name.includes(caseQueryText)
  })
  const patientGroups = Array.from(
    visibleFindings.reduce((groups, item) => {
      const displayName = (item.patient_name || 'Unnamed patient').trim() || 'Unnamed patient'
      const normalizedKey = displayName.toLowerCase()
      const existing = groups.get(normalizedKey)
      if (existing) {
        existing.items.push(item)
      } else {
        groups.set(normalizedKey, { name: displayName, items: [item] })
      }
      return groups
    }, new Map<string, { name: string; items: SavedFinding[] }>()).values()
  ).map((entry): [string, SavedFinding[]] => [entry.name, entry.items])
  const selectedGroup =
    patientGroups.find(([name]) => name.toLowerCase() === (selectedPatientName || '').toLowerCase()) || patientGroups[0]
  const selectedName = selectedGroup?.[0] || null
  const selectedFindings = selectedGroup?.[1] || []
  const riskTagClass = (level: string) =>
    level === 'High Risk' ? 'tag-high' : level === 'Intermediate Risk' ? 'tag-mid' : 'tag-low'

  return (
    <div className="app-layout">
      {/* Toast Notification */}
      {toast && (
        <div className={`toast-notification toast-${toast.type}`}>
          {toast.type === 'success' && <CheckCircle2 size={18} />}
          {toast.type === 'error' && <AlertCircle size={18} />}
          {toast.type === 'info' && <Info size={18} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="top-header no-print">
        <div className="header-brand">
          <div className="brand-logo">
            <Dna className="brand-icon" size={26} />
          </div>
          <div>
            <div className="brand-title-wrap">
              <h2>ProstaOmic</h2>
              <span className="version-tag">Multi-Omics 2.0</span>
            </div>
            <p className="brand-subtitle">Prostate Cancer Multi-Omics Stratification & Precision Oncology Nomogram</p>
          </div>
        </div>

        <nav className="header-tabs">
          <button
            className={`tab-btn ${activeTab === 'assessment' ? 'tab-btn-active' : ''}`}
            onClick={() => setActiveTab('assessment')}
          >
            <Microscope size={17} />
            <span>Diagnostic Assessment</span>
          </button>

          <button
            className={`tab-btn ${activeTab === 'cases' ? 'tab-btn-active' : ''}`}
            onClick={() => setActiveTab('cases')}
          >
            <Users size={17} />
            <span>Patient Cases</span>
          </button>

          <button
            className={`tab-btn ${activeTab === 'explorer' ? 'tab-btn-active' : ''}`}
            onClick={() => setActiveTab('explorer')}
          >
            <Layers size={17} />
            <span>Omics Architecture</span>
          </button>
        </nav>

        <div className="header-user-actions">
          <div className={`status-pill ${backendHealth.online ? 'status-online' : 'status-offline'}`}>
            <span className="status-dot" />
            <span>{backendHealth.online ? `AI Online (${backendHealth.database})` : 'AI Offline'}</span>
          </div>

          {currentUser ? (
            <div className="user-badge-wrap">
              <div className="user-info-pill">
                <User size={15} />
                <span>{currentUser.role === 'doctor' ? 'Doctor' : 'Researcher'} · {currentUser.fullName}</span>
              </div>
              <button className="icon-action-btn" title="Sign Out" onClick={handleLogout}>
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <button className="auth-pill-btn" onClick={() => { setActiveTab('assessment'); setStep('auth') }}>
              <Lock size={14} />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Workspace */}
      <main className="main-content">
        {/* ============================================================ */}
        {/* TAB 1: DIAGNOSTIC ASSESSMENT WIZARD */}
        {/* ============================================================ */}
        {activeTab === 'assessment' && (
          <div className="wizard-container">
            {/* Step Navigation Bar */}
            <div className="stepper-card no-print">
              <div className={`stepper-step ${step === 'auth' ? 'active' : ''} ${step !== 'auth' ? 'completed' : ''}`}>
                <div className="step-circle">{step !== 'auth' ? <CheckCircle2 size={16} /> : '1'}</div>
                <div className="step-label">
                  <strong>Identification</strong>
                  <small>Researcher or Doctor</small>
                </div>
              </div>
              <div className="stepper-connector" />
              <div className={`stepper-step ${step === 'clinical' ? 'active' : ''} ${step === 'results' ? 'completed' : ''}`}>
                <div className="step-circle">{step === 'results' ? <CheckCircle2 size={16} /> : '2'}</div>
                <div className="step-label">
                  <strong>Clinical Data & Uploads</strong>
                  <small>Age, Gleason, PSA, Files</small>
                </div>
              </div>
              <div className="stepper-connector" />
              <div className={`stepper-step ${step === 'results' ? 'active' : ''}`}>
                <div className="step-circle">3</div>
                <div className="step-label">
                  <strong>Diagnostic Intelligence</strong>
                  <small>Stratification & Nomogram</small>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="error-alert-box">
                <AlertTriangle size={18} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* STEP 1: AUTHENTICATION */}
            {step === 'auth' && (
              <div className="panel-surface auth-card">
                <div className="panel-title-bar">
                  <div className="panel-icon-wrap">
                    <ShieldCheck size={24} />
                  </div>
                  <div>
                    <h3>{authMode === 'login' ? 'Researcher & Doctor Access' : 'Create Researcher or Doctor Account'}</h3>
                    <p>Sign in as a researcher or doctor. Patient names are saved with each omics assessment, not as login accounts.</p>
                  </div>
                </div>

                <div className="auth-toggle-bar">
                  <button
                    type="button"
                    className={`auth-toggle-btn ${authMode === 'login' ? 'active' : ''}`}
                    onClick={() => { setAuthMode('login'); setErrorMsg('') }}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    className={`auth-toggle-btn ${authMode === 'signup' ? 'active' : ''}`}
                    onClick={() => { setAuthMode('signup'); setErrorMsg('') }}
                  >
                    Register New Account
                  </button>
                </div>

                <form onSubmit={handleAuth} className="form-stack">
                  {authMode === 'signup' && (
                    <>
                      <div className="input-group">
                        <label>Full Name & Title</label>
                        <input
                          type="text"
                          placeholder="Enter full name & title"
                          value={authFullName}
                          onChange={(e) => setAuthFullName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="input-group">
                        <label>Account Type</label>
                        <select value={authRole} onChange={(e) => setAuthRole(e.target.value as StaffRole)}>
                          <option value="researcher">Researcher</option>
                          <option value="doctor">Doctor</option>
                        </select>
                      </div>
                    </>
                  )}

                  <div className="input-group">
                    <label>Email Address</label>
                    <input
                      type="email"
                      placeholder="Enter email address"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label>Password</label>
                    <input
                      type="password"
                      placeholder="••••••••••••"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      required
                    />
                  </div>

                  <div className="auth-btn-row">
                    <button type="button" className="secondary-action-btn" onClick={handleGuestAccess}>
                      <FlaskConical size={16} />
                      <span>Instant Demo / Guest Access</span>
                    </button>
                    <button type="submit" className="primary-action-btn">
                      <span>{authMode === 'login' ? 'Sign In' : 'Create Account'}</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* STEP 2: CLINICAL FACTORS + FILE UPLOADS */}
            {step === 'clinical' && (
              <div className="panel-surface">
                <div className="panel-title-bar split-title-bar">
                  <div className="panel-title-left">
                    <div className="panel-icon-wrap icon-pulse">
                      <Dna size={24} />
                    </div>
                    <div>
                      <h3>Clinical Factors & Data Files</h3>
                      <p>Enter this patient&apos;s name, age, Gleason score, and PSA, then upload the four multi-omics files. Each run is saved under your account.</p>
                    </div>
                  </div>
                </div>

                <div className="clinical-factors-grid">
                  <div className="input-group full-width-field">
                    <label>Patient Name</label>
                    <input
                      type="text"
                      placeholder="Enter patient name"
                      value={clinicalProfile.patientName}
                      onChange={(e) => setClinicalProfile({ ...clinicalProfile, patientName: e.target.value })}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label>Patient Age (Years)</label>
                    <input
                      type="number"
                      placeholder="65"
                      value={clinicalProfile.age}
                      onChange={(e) => setClinicalProfile({ ...clinicalProfile, age: e.target.value })}
                      required
                    />
                  </div>

                  <div className="input-group">
                    <label>Gleason Score</label>
                    <select
                      value={clinicalProfile.gleason}
                      onChange={(e) => setClinicalProfile({ ...clinicalProfile, gleason: e.target.value })}
                    >
                      <option>Grade Group 1 (Gleason 3+3 = 6)</option>
                      <option>Grade Group 2 (Gleason 3+4 = 7)</option>
                      <option>Grade Group 3 (Gleason 4+3 = 7)</option>
                      <option>Grade Group 4 (Gleason 4+4 / 3+5 = 8)</option>
                      <option>Grade Group 5 (Gleason 9-10)</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label>PSA (ng/mL)</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="14.2"
                      value={clinicalProfile.psa}
                      onChange={(e) => setClinicalProfile({ ...clinicalProfile, psa: e.target.value })}
                      required
                    />
                    <small className="field-hint">Normal reference: &lt; 4.0 ng/mL</small>
                  </div>
                </div>

                <div className="dropzone-grid">
                  {/* CNA MODALITY */}
                  <div className={`dropzone-card ${uploads.cna_file ? 'dropzone-loaded' : ''}`}>
                    <div className="dropzone-header">
                      <div className="modality-tag tag-cna">
                        <Activity size={14} />
                        <span>CNA Copy Number</span>
                      </div>
                      <small className="feature-count">4,569 Features</small>
                    </div>
                    <p className="dropzone-desc">Chromosomal copy number alterations & gene amplifications / deletions.</p>
                    
                    <input
                      type="file"
                      ref={cnaInputRef}
                      className="hidden-file-input"
                      accept=".csv,.tsv,.txt"
                      onChange={(e) => handleFileChange('cna_file', e.target.files?.[0] || null)}
                    />

                    <div className="dropzone-body" onClick={() => cnaInputRef.current?.click()}>
                      <UploadCloud size={28} className="upload-icon" />
                      {uploads.cna_file ? (
                        <div className="file-info">
                          <FileCheck size={16} className="file-icon-success" />
                          <span className="file-name">{uploads.cna_file.name}</span>
                          <span className="file-size">({(uploads.cna_file.size / 1024).toFixed(1)} KB)</span>
                        </div>
                      ) : (
                        <span className="dropzone-cta">Drop CNA CSV/TSV or click to browse</span>
                      )}
                    </div>
                  </div>

                  {/* mRNA MODALITY */}
                  <div className={`dropzone-card ${uploads.mrna_file ? 'dropzone-loaded' : ''}`}>
                    <div className="dropzone-header">
                      <div className="modality-tag tag-mrna">
                        <Dna size={14} />
                        <span>mRNA Transcriptome</span>
                      </div>
                      <small className="feature-count">1,636 Features</small>
                    </div>
                    <p className="dropzone-desc">RNA-seq gene expression profiling & oncogenic signaling pathways.</p>

                    <input
                      type="file"
                      ref={mrnaInputRef}
                      className="hidden-file-input"
                      accept=".csv,.tsv,.txt"
                      onChange={(e) => handleFileChange('mrna_file', e.target.files?.[0] || null)}
                    />

                    <div className="dropzone-body" onClick={() => mrnaInputRef.current?.click()}>
                      <UploadCloud size={28} className="upload-icon" />
                      {uploads.mrna_file ? (
                        <div className="file-info">
                          <FileCheck size={16} className="file-icon-success" />
                          <span className="file-name">{uploads.mrna_file.name}</span>
                          <span className="file-size">({(uploads.mrna_file.size / 1024).toFixed(1)} KB)</span>
                        </div>
                      ) : (
                        <span className="dropzone-cta">Drop mRNA CSV/TSV or click to browse</span>
                      )}
                    </div>
                  </div>

                  {/* PROTEIN MODALITY */}
                  <div className={`dropzone-card ${uploads.protein_file ? 'dropzone-loaded' : ''}`}>
                    <div className="dropzone-header">
                      <div className="modality-tag tag-protein">
                        <FlaskConical size={14} />
                        <span>Proteomics (RPPA)</span>
                      </div>
                      <small className="feature-count">227 Features</small>
                    </div>
                    <p className="dropzone-desc">Reverse Phase Protein Array (RPPA) post-translational biomarkers.</p>

                    <input
                      type="file"
                      ref={proteinInputRef}
                      className="hidden-file-input"
                      accept=".csv,.tsv,.txt"
                      onChange={(e) => handleFileChange('protein_file', e.target.files?.[0] || null)}
                    />

                    <div className="dropzone-body" onClick={() => proteinInputRef.current?.click()}>
                      <UploadCloud size={28} className="upload-icon" />
                      {uploads.protein_file ? (
                        <div className="file-info">
                          <FileCheck size={16} className="file-icon-success" />
                          <span className="file-name">{uploads.protein_file.name}</span>
                          <span className="file-size">({(uploads.protein_file.size / 1024).toFixed(1)} KB)</span>
                        </div>
                      ) : (
                        <span className="dropzone-cta">Drop Protein CSV/TSV or click to browse</span>
                      )}
                    </div>
                  </div>

                  {/* METHYLATION MODALITY */}
                  <div className={`dropzone-card ${uploads.methylation_file ? 'dropzone-loaded' : ''}`}>
                    <div className="dropzone-header">
                      <div className="modality-tag tag-meth">
                        <Layers size={14} />
                        <span>DNA Methylation</span>
                      </div>
                      <small className="feature-count">150 CpG Probes</small>
                    </div>
                    <p className="dropzone-desc">Epigenetic promoter methylation beta-values & silencing markers.</p>

                    <input
                      type="file"
                      ref={methylationInputRef}
                      className="hidden-file-input"
                      accept=".csv,.tsv,.txt"
                      onChange={(e) => handleFileChange('methylation_file', e.target.files?.[0] || null)}
                    />

                    <div className="dropzone-body" onClick={() => methylationInputRef.current?.click()}>
                      <UploadCloud size={28} className="upload-icon" />
                      {uploads.methylation_file ? (
                        <div className="file-info">
                          <FileCheck size={16} className="file-icon-success" />
                          <span className="file-name">{uploads.methylation_file.name}</span>
                          <span className="file-size">({(uploads.methylation_file.size / 1024).toFixed(1)} KB)</span>
                        </div>
                      ) : (
                        <span className="dropzone-cta">Drop Methylation CSV/TSV or click to browse</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="wizard-actions-bar">
                  <div className="left-actions">
                    <button type="button" className="secondary-action-btn" onClick={() => setStep('auth')}>
                      Back
                    </button>
                    <button type="button" className="text-action-btn" onClick={clearAllFiles}>
                      Clear All Files
                    </button>
                  </div>

                  <button
                    type="button"
                    className="primary-action-btn execute-btn"
                    onClick={runPrediction}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw size={16} className="spin-animation" />
                        <span>Projecting Latent Omics & Stratifying...</span>
                      </>
                    ) : (
                      <>
                        <Play size={16} />
                        <span>Execute Multi-Omics Risk Stratification</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: DIAGNOSTIC INTELLIGENCE REPORT */}
            {step === 'results' && result && (
              <div className="results-container printable-report">
                {/* Report Header Bar */}
                <div className="report-header-banner no-print">
                  <div className="report-header-text">
                    <h2>Diagnostic Intelligence Summary</h2>
                    <p>Generated {new Date(result.timestamp).toLocaleString()} • Model: 40-Omic Latent Fusion Ensemble</p>
                  </div>
                  <div className="report-actions">
                    <button className="secondary-action-btn" onClick={handlePrint}>
                      <Printer size={16} />
                      <span>Print Report</span>
                    </button>
                    <button className="secondary-action-btn" onClick={handleDownloadJSON}>
                      <Download size={16} />
                      <span>Export JSON</span>
                    </button>
                    <button
                      className="secondary-action-btn"
                      onClick={() => {
                        setPatientFindingsOpen(true)
                        setActiveTab('cases')
                      }}
                    >
                      <Users size={16} />
                      <span>View Saved Cases</span>
                    </button>
                    <button className="primary-action-btn" onClick={startAnotherPatient}>
                      <RefreshCw size={16} />
                      <span>Assess Another Patient</span>
                    </button>
                  </div>
                </div>

                {/* Patient Information Strip */}
                <div className="patient-strip-card">
                  <div className="strip-item">
                    <label>Patient Name</label>
                    <strong>{result.patient_info?.name || clinicalProfile.patientName || 'Unnamed Patient'}</strong>
                  </div>
                  <div className="strip-item">
                    <label>{currentUser?.role === 'doctor' ? 'Doctor' : 'Researcher'}</label>
                    <strong>{currentUser?.fullName ? `${currentUser.fullName} (${currentUser.email})` : result.patient_info?.email || 'Clinician'}</strong>
                  </div>
                  <div className="strip-item">
                    <label>Age</label>
                    <strong>{clinicalProfile.age} Yrs</strong>
                  </div>
                  <div className="strip-item">
                    <label>PSA</label>
                    <strong>{clinicalProfile.psa} ng/mL</strong>
                  </div>
                  <div className="strip-item">
                    <label>Gleason Score</label>
                    <strong>{clinicalProfile.gleason}</strong>
                  </div>
                </div>

                {/* Hero Stratification Cards */}
                <div className="hero-results-grid">
                  {/* Left: AI Multi-Omics Stratification */}
                  <div className={`risk-hero-card ${result.risk_level === 'High Risk' ? 'hero-high' : result.risk_level === 'Intermediate Risk' ? 'hero-mid' : 'hero-low'}`}>
                    <div className="hero-top">
                      <div className="hero-badge-wrap">
                        {result.risk_level === 'High Risk' ? (
                          <ShieldAlert size={28} className="hero-risk-icon icon-danger" />
                        ) : result.risk_level === 'Intermediate Risk' ? (
                          <AlertTriangle size={28} className="hero-risk-icon icon-warning" />
                        ) : (
                          <ShieldCheck size={28} className="hero-risk-icon icon-success" />
                        )}
                        <div>
                          <span className="hero-eyebrow">Multi-Omics Genomic AI Classification</span>
                          <h1 className="hero-risk-title">{result.risk_level}</h1>
                        </div>
                      </div>
                      <span className="confidence-pill">{result.confidence_badge}</span>
                    </div>

                    <div className="risk-meters-wrap">
                      <div className="meter-row">
                        <div className="meter-label">
                          <span>Aggressive / High-Risk Probability</span>
                          <strong>{result.high_risk_probability.toFixed(1)}%</strong>
                        </div>
                        <div className="meter-track">
                          <div
                            className="meter-fill meter-fill-danger"
                            style={{ width: `${result.high_risk_probability}%` }}
                          />
                        </div>
                      </div>

                      <div className="meter-row">
                        <div className="meter-label">
                          <span>Indolent / Low-Risk Probability</span>
                          <strong>{result.low_risk_probability.toFixed(1)}%</strong>
                        </div>
                        <div className="meter-track">
                          <div
                            className="meter-fill meter-fill-success"
                            style={{ width: `${result.low_risk_probability}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Modality Contribution Matrix */}
                <div className="panel-surface section-card">
                  <div className="section-title-wrap">
                    <BarChart3 size={20} />
                    <h4>Multi-Omics Modality Signal Activation</h4>
                  </div>
                  <div className="modality-contribution-grid">
                    <div className="modality-contrib-card">
                      <div className="contrib-header">
                        <span className="mod-name">CNA Chromosomal</span>
                        <strong>{result.modality_scores.cna}%</strong>
                      </div>
                      <div className="mod-track">
                        <div className="mod-bar bar-cna" style={{ width: `${result.modality_scores.cna}%` }} />
                      </div>
                      <small>4,569 Copy Number Regions</small>
                    </div>

                    <div className="modality-contrib-card">
                      <div className="contrib-header">
                        <span className="mod-name">mRNA Transcriptome</span>
                        <strong>{result.modality_scores.mrna}%</strong>
                      </div>
                      <div className="mod-track">
                        <div className="mod-bar bar-mrna" style={{ width: `${result.modality_scores.mrna}%` }} />
                      </div>
                      <small>1,636 Gene Transcripts</small>
                    </div>

                    <div className="modality-contrib-card">
                      <div className="contrib-header">
                        <span className="mod-name">RPPA Proteomics</span>
                        <strong>{result.modality_scores.protein}%</strong>
                      </div>
                      <div className="mod-track">
                        <div className="mod-bar bar-protein" style={{ width: `${result.modality_scores.protein}%` }} />
                      </div>
                      <small>227 Protein Targets</small>
                    </div>

                    <div className="modality-contrib-card">
                      <div className="contrib-header">
                        <span className="mod-name">DNA Methylation</span>
                        <strong>{result.modality_scores.methylation}%</strong>
                      </div>
                      <div className="mod-track">
                        <div className="mod-bar bar-meth" style={{ width: `${result.modality_scores.methylation}%` }} />
                      </div>
                      <small>150 Epigenetic CpG Sites</small>
                    </div>
                  </div>
                </div>

                {/* Biomarker Alteration Table */}
                <div className="panel-surface section-card">
                  <div className="section-title-wrap">
                    <Dna size={20} />
                    <h4>Key Prostate Oncogenes & Tumor Suppressor Status</h4>
                  </div>
                  <div className="table-responsive">
                    <table className="biomarker-table">
                      <thead>
                        <tr>
                          <th>Biomarker</th>
                          <th>Biological Pathway</th>
                          <th>Alteration Type</th>
                          <th>Risk Relevance</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.biomarkers.map((b, idx) => (
                          <tr key={idx}>
                            <td>
                              <strong>{b.biomarker}</strong>
                            </td>
                            <td>{b.pathway}</td>
                            <td>{b.alteration_type}</td>
                            <td>
                              <span className={`impact-tag impact-${b.risk_impact.toLowerCase()}`}>
                                {b.risk_impact}
                              </span>
                            </td>
                            <td>
                              <span className={`status-pill-small ${b.status.includes('Elevated') ? 'pill-elevated' : 'pill-normal'}`}>
                                {b.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Clinical Recommendations */}
                <div className="panel-surface section-card recommendations-card">
                  <div className="section-title-wrap">
                    <FileText size={20} />
                    <h4>Evidence-Based Clinical Recommendations (NCCN & EAU Aligned)</h4>
                  </div>
                  <div className="recommendations-list">
                    {result.clinical_nomogram.clinical_recommendations.map((rec, idx) => (
                      <div key={idx} className="rec-item">
                        <div className="rec-bullet">
                          <CheckCircle2 size={16} />
                        </div>
                        <p>{rec}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'cases' && (
          <div className="registry-container">
            <div className="registry-header-bar">
              <div>
                <h2>Patient Cases</h2>
                <p>
                  {currentUser
                    ? `Saved risk findings for every patient assessed by ${currentUser.fullName}.`
                    : 'Sign in with a researcher or doctor account to review saved patient findings.'}
                </p>
              </div>
              {currentUser && (
                <div className="search-box">
                  <Search size={16} />
                  <input
                    type="text"
                    placeholder="Search by patient name..."
                    value={caseQuery}
                    onChange={(e) => setCaseQuery(e.target.value)}
                  />
                </div>
              )}
            </div>

            {!currentUser ? (
              <div className="panel-surface history-placeholder">
                <Users size={36} />
                <p>Sign in, then run assessments for as many patients as you need. Each result is stored with this account.</p>
                <button className="primary-action-btn" onClick={() => { setActiveTab('assessment'); setStep('auth') }}>
                  <Lock size={16} />
                  <span>Sign In</span>
                </button>
              </div>
            ) : (
              <div className={`registry-split-layout ${patientFindingsOpen ? 'mobile-findings-open' : ''}`}>
                <div className="panel-surface directory-panel">
                  <h4>Patients ({patientGroups.length})</h4>
                  <div className="patients-list">
                    {findingsLoading ? (
                      <p className="empty-state">Loading saved findings...</p>
                    ) : patientGroups.length === 0 ? (
                      <p className="empty-state">No saved cases yet. Assess a patient, then return to this screen.</p>
                    ) : (
                      patientGroups.map(([name, items]) => {
                        const latest = items[0]
                        return (
                          <div
                            key={name}
                            className={`patient-list-card ${selectedName === name ? 'selected-patient' : ''}`}
                            onClick={() => handleSelectPatient(name)}
                          >
                            <div className="patient-card-header">
                              <Users size={18} className="patient-avatar-icon" />
                              <div>
                                <strong>{name}</strong>
                                <small>{items.length} saved {items.length === 1 ? 'finding' : 'findings'}</small>
                              </div>
                            </div>
                            <div className="patient-meta-row">
                              <span className={`risk-tag ${riskTagClass(latest.risk_level)}`}>{latest.risk_level}</span>
                              <span>Age {latest.patient_age || 'N/A'}</span>
                              <span>PSA {latest.psa ?? 'N/A'}</span>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>

                <div ref={historyPanelRef} className="panel-surface history-panel">
                  <div className="history-panel-header">
                    <div>
                      <h4>
                        {selectedName
                          ? `All Findings for ${selectedName} (${selectedFindings.length})`
                          : 'Saved findings'}
                      </h4>
                    </div>
                    {selectedName && (
                      <button
                        type="button"
                        className="secondary-action-btn mobile-back-btn"
                        onClick={() => setPatientFindingsOpen(false)}
                      >
                        <ArrowLeft size={15} />
                        <span>All Patients</span>
                      </button>
                    )}
                  </div>

                  {!selectedName ? (
                    <div className="history-placeholder">
                      <Clock size={36} />
                      <p>Click a patient to open every risk assessment and omics finding saved under your account.</p>
                    </div>
                  ) : (
                    <div className="history-timeline">
                      {selectedFindings.map((item, idx) => {
                        const hasModalityScores =
                          item.modality_scores && Object.keys(item.modality_scores).length > 0
                        const biomarkers = item.biomarkers || []
                        const nomogram = item.clinical_nomogram || {}
                        return (
                          <div key={`${item.id ?? item.timestamp}-${item.patient_name}-${idx}`} className="timeline-card">
                            <div className="timeline-header">
                              <div className="timeline-badges">
                                <span className={`risk-tag ${riskTagClass(item.risk_level)}`}>{item.risk_level}</span>
                                {item.confidence_badge && (
                                  <span className="finding-badge-muted">{item.confidence_badge}</span>
                                )}
                              </div>
                              <div className="timeline-header-actions">
                                <span className="timeline-date">{new Date(item.timestamp).toLocaleString()}</span>
                                <button
                                  type="button"
                                  className="open-report-btn"
                                  onClick={() => openFindingInReport(item)}
                                >
                                  <FileText size={14} />
                                  <span>Full Report</span>
                                </button>
                              </div>
                            </div>

                            <div className="timeline-stats">
                              <div>
                                <span>Age:</span>
                                <strong>{item.patient_age || 'N/A'}</strong>
                              </div>
                              <div>
                                <span>High Risk Prob:</span>
                                <strong>{Number(item.high_risk_probability || 0).toFixed(1)}%</strong>
                              </div>
                              <div>
                                <span>Low Risk Prob:</span>
                                <strong>{Number(item.low_risk_probability || 0).toFixed(1)}%</strong>
                              </div>
                              <div>
                                <span>PSA Level:</span>
                                <strong>{item.psa} ng/mL</strong>
                              </div>
                              <div>
                                <span>Gleason / Stage:</span>
                                <strong>{item.clinical_stage || 'N/A'}</strong>
                              </div>
                              {nomogram.nccn_risk_group && (
                                <div>
                                  <span>NCCN Group:</span>
                                  <strong>{nomogram.nccn_risk_group}</strong>
                                </div>
                              )}
                            </div>

                            {nomogram.prognosis_summary && (
                              <div className="timeline-prognosis">
                                <small>Clinical Prognosis:</small>
                                <p>{nomogram.prognosis_summary}</p>
                              </div>
                            )}

                            {hasModalityScores && (
                              <div className="timeline-modalities">
                                <small>Multi-Omics Modality Scores:</small>
                                <div className="timeline-modality-grid">
                                  <span>CNA: <strong>{Number(item.modality_scores?.cna ?? 0).toFixed(1)}%</strong></span>
                                  <span>mRNA: <strong>{Number(item.modality_scores?.mrna ?? 0).toFixed(1)}%</strong></span>
                                  <span>Protein: <strong>{Number(item.modality_scores?.protein ?? 0).toFixed(1)}%</strong></span>
                                  <span>Methylation: <strong>{Number(item.modality_scores?.methylation ?? 0).toFixed(1)}%</strong></span>
                                </div>
                              </div>
                            )}

                            {biomarkers.length > 0 && (
                              <div className="timeline-biomarkers">
                                <small>Key Biomarkers ({biomarkers.length}):</small>
                                <div className="timeline-biomarker-list">
                                  {biomarkers.map((b, bIdx) => (
                                    <span
                                      key={`${b.biomarker}-${bIdx}`}
                                      className={`biomarker-chip ${b.status?.includes('Elevated') ? 'chip-elevated' : 'chip-normal'}`}
                                    >
                                      {b.biomarker}: {b.status}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {item.recommendations && item.recommendations.length > 0 && (
                              <div className="timeline-recs">
                                <small>Clinical Recommendations ({item.recommendations.length}):</small>
                                <ul className="timeline-recs-list">
                                  {item.recommendations.map((rec, rIdx) => (
                                    <li key={rIdx}>{rec}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: OMICS ARCHITECTURE EXPLORER */}
        {/* ============================================================ */}
        {activeTab === 'explorer' && (
          <div className="explorer-container">
            <div className="explorer-hero">
              <h2>Multi-Omics AI Architecture & Data Layers</h2>
              <p>How ProstaOmic processes 6,582 biological biomarkers into 40 latent dimensions to predict prostate cancer aggressiveness.</p>
            </div>

            <div className="architecture-grid">
              <div className="arch-layer-card layer-cna">
                <div className="arch-header">
                  <Activity size={22} />
                  <h3>1. Copy Number Alterations (CNA)</h3>
                </div>
                <div className="arch-body">
                  <p>Identifies somatic focal deletions and broad arm amplifications across <strong>4,569 genomic loci</strong>.</p>
                  <ul>
                    <li><strong>PTEN / RB1:</strong> 10q23 & 13q14 homozygous deletions.</li>
                    <li><strong>MYC / AR:</strong> 8q24 & Xq12 oncogenic amplifications.</li>
                    <li><strong>Dimension Reduction:</strong> 4,569 loci &rarr; 10 latent features.</li>
                  </ul>
                </div>
              </div>

              <div className="arch-layer-card layer-mrna">
                <div className="arch-header">
                  <Dna size={22} />
                  <h3>2. mRNA Transcriptomics</h3>
                </div>
                <div className="arch-body">
                  <p>Quantifies RNA-sequencing expression across <strong>1,636 hallmark cancer genes</strong>.</p>
                  <ul>
                    <li><strong>Androgen Receptor Axis:</strong> KLK3, TMPRSS2, FOLH1.</li>
                    <li><strong>Cell Cycle Progression:</strong> MKI67, TOP2A, CDC20.</li>
                    <li><strong>Dimension Reduction:</strong> 1,636 genes &rarr; 10 latent features.</li>
                  </ul>
                </div>
              </div>

              <div className="arch-layer-card layer-protein">
                <div className="arch-header">
                  <FlaskConical size={22} />
                  <h3>3. RPPA Proteomics</h3>
                </div>
                <div className="arch-body">
                  <p>Measures functional protein abundance and phosphorylation states across <strong>227 antibody targets</strong>.</p>
                  <ul>
                    <li><strong>PI3K-AKT-mTOR:</strong> p-AKT (Ser473), p-S6, 4E-BP1.</li>
                    <li><strong>Apoptosis & DNA Damage:</strong> Cleaved Caspase-3, p53, ATM.</li>
                    <li><strong>Dimension Reduction:</strong> 227 proteins &rarr; 10 latent features.</li>
                  </ul>
                </div>
              </div>

              <div className="arch-layer-card layer-meth">
                <div className="arch-header">
                  <Layers size={22} />
                  <h3>4. DNA Methylation</h3>
                </div>
                <div className="arch-body">
                  <p>Evaluates epigenetic silencing and hypermethylation across <strong>150 crucial CpG island probes</strong>.</p>
                  <ul>
                    <li><strong>GSTP1 / APC / RASSF1:</strong> Diagnostic promoter hypermethylation.</li>
                    <li><strong>LINE-1:</strong> Global hypomethylation instability.</li>
                    <li><strong>Dimension Reduction:</strong> 150 probes &rarr; 10 latent features.</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="fusion-explanation-card">
              <div className="fusion-icon-box">
                <Sparkles size={28} />
              </div>
              <div>
                <h3>Latent Space Fusion & Random Forest Classifier</h3>
                <p>
                  The 4 latent matrices (10 CNA + 10 mRNA + 10 Protein + 10 DNA Methylation) are concatenated into a unified <strong>40-dimensional fused vector</strong>.
                  The Random Forest ensemble integrates these orthogonal signals with clinical nomograms to generate risk stratification aligned with NCCN and EAU precision oncology guidelines.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

