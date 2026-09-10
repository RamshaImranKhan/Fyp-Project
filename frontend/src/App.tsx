import React, { useState, useEffect, useMemo, useRef } from 'react'
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Dna,
  Download,
  FileCheck,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  HeartPulse,
  Info,
  Layers,
  Lock,
  LogOut,
  Microscope,
  Play,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UploadCloud,
  User,
  UserCheck,
  Users,
  Zap
} from 'lucide-react'
import './App.css'

// Types
type Tab = 'assessment' | 'sandbox' | 'registry' | 'explorer'
type AuthMode = 'login' | 'signup'
type WizardStep = 'auth' | 'clinical' | 'multiomics' | 'results'

interface UserAccount {
  fullName: string
  email: string
  role?: string
}

interface ClinicalProfile {
  age: string
  gender: string
  psa: string
  stage: string
  gleason: string
  familyHistory: string
  comorbidities: string
  previousTreatments: string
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
    email: string
    psa: number
    stage: string
    age: string
  }
}

interface PatientRecord {
  fullName: string
  email: string
  role: string
  profile: Partial<ClinicalProfile>
  createdAt: string
}

interface DiagnosisHistoryItem {
  id?: number
  email: string
  timestamp: string
  risk_level: string
  high_risk_probability: number
  low_risk_probability: number
  clinical_stage: string
  psa: number
  modality_scores: {
    cna: number
    mrna: number
    protein: number
    methylation: number
  }
  biomarkers: BiomarkerInsight[]
  recommendations: string[]
  details?: any
}

const API_BASE = 'http://localhost:8000'

const initialProfile: ClinicalProfile = {
  age: '65',
  gender: 'Male',
  psa: '14.2',
  stage: 'Locally advanced (T3a)',
  gleason: 'Grade Group 3 (Gleason 4+3)',
  familyHistory: 'Yes',
  comorbidities: 'Hypertension',
  previousTreatments: 'None'
}

const initialUploads: UploadState = {
  cna_file: null,
  mrna_file: null,
  protein_file: null,
  methylation_file: null
}

export default function App() {
  // Navigation & Workflow
  const [activeTab, setActiveTab] = useState<Tab>('assessment')
  const [step, setStep] = useState<WizardStep>('auth')
  const [authMode, setAuthMode] = useState<AuthMode>('login')

  // Auth & Profile
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null)
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authFullName, setAuthFullName] = useState('')
  const [clinicalProfile, setClinicalProfile] = useState<ClinicalProfile>(initialProfile)

  // Uploads & Prediction
  const [uploads, setUploads] = useState<UploadState>(initialUploads)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSampleLoading, setIsSampleLoading] = useState(false)
  const [result, setResult] = useState<RiskResult | null>(null)

  // Patient Registry & History
  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [historyList, setHistoryList] = useState<DiagnosisHistoryItem[]>([])
  const [selectedPatientHistory, setSelectedPatientHistory] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  // System & Feedback
  const [backendHealth, setBackendHealth] = useState<{ online: boolean; database?: string; features?: number }>({ online: false })
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const cnaInputRef = useRef<HTMLInputElement>(null)
  const mrnaInputRef = useRef<HTMLInputElement>(null)
  const proteinInputRef = useRef<HTMLInputElement>(null)
  const methylationInputRef = useRef<HTMLInputElement>(null)

  // Check health on mount
  useEffect(() => {
    checkHealth()
    const interval = setInterval(checkHealth, 15000)
    return () => clearInterval(interval)
  }, [])

  // Auto load patients when registry tab opens
  useEffect(() => {
    if (activeTab === 'registry') {
      fetchPatients()
    }
  }, [activeTab])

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
          body: JSON.stringify({ fullName: authFullName, email: authEmail, password: authPassword, role: 'clinician' })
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
        if (data.user.profile && Object.keys(data.user.profile).length > 0) {
          setClinicalProfile((prev) => ({ ...prev, ...data.user.profile }))
        }
        showToast(`Welcome back, ${data.user.fullName}!`, 'success')
        setStep('clinical')
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication error.')
    }
  }

  const handleGuestAccess = () => {
    const guestUser: UserAccount = {
      fullName: 'Dr. Clinical Investigator (Demo)',
      email: 'investigator.demo@hospital.org',
      role: 'clinician'
    }
    setCurrentUser(guestUser)
    showToast('Signed in as Clinical Demo User', 'info')
    setStep('clinical')
  }

  const handleLogout = () => {
    setCurrentUser(null)
    setAuthPassword('')
    setStep('auth')
    setResult(null)
    setUploads(initialUploads)
    showToast('Logged out successfully', 'info')
  }

  // Clinical Profile
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    if (!clinicalProfile.age || !clinicalProfile.psa) {
      setErrorMsg('Age and PSA level are required clinical biomarkers.')
      return
    }

    if (currentUser?.email) {
      try {
        await fetch(`${API_BASE}/profile`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: currentUser.email, ...clinicalProfile })
        })
      } catch (err) {
        console.error('Profile sync warning:', err)
      }
    }

    setStep('multiomics')
    showToast('Clinical vitals recorded. Please upload multi-omics data.', 'success')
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

  // 1-Click Sample Test Injector
  const injectSampleData = async (caseType: 'high_risk' | 'low_risk') => {
    setIsSampleLoading(true)
    setErrorMsg('')
    try {
      const modalities: Array<keyof UploadState> = ['cna_file', 'mrna_file', 'protein_file', 'methylation_file']
      const modNames = ['cna', 'mrna', 'protein', 'methylation']

      const fetchedUploads: Partial<UploadState> = {}

      for (let i = 0; i < modalities.length; i++) {
        const mod = modNames[i]
        const key = modalities[i]
        const res = await fetch(`${API_BASE}/sample-data/download/${mod}/${caseType}`)
        if (!res.ok) throw new Error(`Could not fetch sample ${mod} data. Ensure backend is running.`)
        const blob = await res.blob()
        const file = new File([blob], `${mod}_${caseType}_sample.csv`, { type: 'text/csv' })
        fetchedUploads[key] = file
      }

      setUploads(fetchedUploads as UploadState)

      if (caseType === 'high_risk') {
        setClinicalProfile({
          age: '68',
          gender: 'Male',
          psa: '24.5',
          stage: 'Locally advanced (T3b)',
          gleason: 'Grade Group 4 (Gleason 8)',
          familyHistory: 'Yes',
          comorbidities: 'Hypertension, Diabetes',
          previousTreatments: 'None'
        })
        showToast('Loaded High-Risk Aggressive TCGA Sample Profile', 'success')
      } else {
        setClinicalProfile({
          age: '58',
          gender: 'Male',
          psa: '3.8',
          stage: 'Localized (T1c/T2a)',
          gleason: 'Grade Group 1 (Gleason 3+3)',
          familyHistory: 'No',
          comorbidities: 'None',
          previousTreatments: 'None'
        })
        showToast('Loaded Low-Risk Indolent Sample Profile', 'success')
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to load sample dataset.')
    } finally {
      setIsSampleLoading(false)
    }
  }

  // Multi-Omics Prediction
  const runPrediction = async () => {
    const { cna_file, mrna_file, protein_file, methylation_file } = uploads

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
      formData.append('psa', clinicalProfile.psa || '8.5')
      formData.append('stage', clinicalProfile.stage || 'Localized')
      formData.append('age', clinicalProfile.age || '65')

      const res = await fetch(`${API_BASE}/predict-multiomics`, {
        method: 'POST',
        body: formData
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || 'Prediction failed. Check file formatting.')

      setResult(data)
      setStep('results')
      showToast(`Prediction complete: ${data.risk_level}`, 'success')
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to connect to AI server.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Fetch Patient Registry
  const fetchPatients = async () => {
    try {
      const res = await fetch(`${API_BASE}/patients`)
      if (res.ok) {
        const data = await res.json()
        setPatients(data.patients || [])
      }
    } catch (err) {
      console.error('Failed to load patients:', err)
    }
  }

  // Fetch Patient History
  const fetchPatientHistory = async (email: string) => {
    setSelectedPatientHistory(email)
    try {
      const res = await fetch(`${API_BASE}/patients/${encodeURIComponent(email)}/history`)
      if (res.ok) {
        const data = await res.json()
        setHistoryList(data.history || [])
      }
    } catch (err) {
      console.error('Failed to load history:', err)
    }
  }

  // Filtered Patients List
  const filteredPatients = useMemo(() => {
    if (!searchQuery.trim()) return patients
    const q = searchQuery.toLowerCase()
    return patients.filter(
      (p) => p.fullName?.toLowerCase().includes(q) || p.email?.toLowerCase().includes(q)
    )
  }, [patients, searchQuery])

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
    a.download = `prostate_multiomics_report_${result.patient_info?.email || 'patient'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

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
            className={`tab-btn ${activeTab === 'sandbox' ? 'tab-btn-active' : ''}`}
            onClick={() => setActiveTab('sandbox')}
          >
            <Zap size={17} />
            <span>1-Click Sandbox</span>
          </button>

          <button
            className={`tab-btn ${activeTab === 'registry' ? 'tab-btn-active' : ''}`}
            onClick={() => setActiveTab('registry')}
          >
            <Users size={17} />
            <span>Patient Registry</span>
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
                <span>{currentUser.fullName}</span>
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
                  <small>Patient & Access</small>
                </div>
              </div>
              <div className="stepper-connector" />
              <div className={`stepper-step ${step === 'clinical' ? 'active' : ''} ${step === 'multiomics' || step === 'results' ? 'completed' : ''}`}>
                <div className="step-circle">{step === 'multiomics' || step === 'results' ? <CheckCircle2 size={16} /> : '2'}</div>
                <div className="step-label">
                  <strong>Clinical Vitals</strong>
                  <small>PSA & Staging</small>
                </div>
              </div>
              <div className="stepper-connector" />
              <div className={`stepper-step ${step === 'multiomics' ? 'active' : ''} ${step === 'results' ? 'completed' : ''}`}>
                <div className="step-circle">{step === 'results' ? <CheckCircle2 size={16} /> : '3'}</div>
                <div className="step-label">
                  <strong>Multi-Omics</strong>
                  <small>4-Modality Matrix</small>
                </div>
              </div>
              <div className="stepper-connector" />
              <div className={`stepper-step ${step === 'results' ? 'active' : ''}`}>
                <div className="step-circle">4</div>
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
                    <h3>{authMode === 'login' ? 'Clinician & Patient Access' : 'Create Clinical Account'}</h3>
                    <p>Authenticate to access multi-omics diagnostic workflows and save clinical records.</p>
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
                    <div className="input-group">
                      <label>Full Name & Title</label>
                      <input
                        type="text"
                        placeholder="Dr. Alexander Vance, MD"
                        value={authFullName}
                        onChange={(e) => setAuthFullName(e.target.value)}
                        required
                      />
                    </div>
                  )}

                  <div className="input-group">
                    <label>Email Address</label>
                    <input
                      type="email"
                      placeholder="oncologist@precisionhealth.org"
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

            {/* STEP 2: CLINICAL VITALS */}
            {step === 'clinical' && (
              <div className="panel-surface">
                <div className="panel-title-bar">
                  <div className="panel-icon-wrap">
                    <Stethoscope size={24} />
                  </div>
                  <div>
                    <h3>Clinical Parameters & Patient Nomogram Factors</h3>
                    <p>Standardized clinical markers to fuse with multi-omics genomic predictions.</p>
                  </div>
                </div>

                <form onSubmit={handleProfileSubmit} className="form-grid-2col">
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
                    <label>Biological Gender</label>
                    <select
                      value={clinicalProfile.gender}
                      onChange={(e) => setClinicalProfile({ ...clinicalProfile, gender: e.target.value })}
                    >
                      <option>Male</option>
                      <option>Other</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label>Total Serum PSA (ng/mL)</label>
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

                  <div className="input-group">
                    <label>Clinical T-Stage (Digital Rectal Exam / mpMRI)</label>
                    <select
                      value={clinicalProfile.stage}
                      onChange={(e) => setClinicalProfile({ ...clinicalProfile, stage: e.target.value })}
                    >
                      <option>Localized (T1c / T2a)</option>
                      <option>Localized (T2b / T2c)</option>
                      <option>Locally advanced (T3a - Extracapsular Extension)</option>
                      <option>Locally advanced (T3b - Seminal Vesicle Invasion)</option>
                      <option>Metastatic / N1 / M1</option>
                    </select>
                  </div>

                  <div className="input-group">
                    <label>Biopsy ISUP Grade Group / Gleason Score</label>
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
                    <label>Family History of Prostate / Breast Cancer</label>
                    <select
                      value={clinicalProfile.familyHistory}
                      onChange={(e) => setClinicalProfile({ ...clinicalProfile, familyHistory: e.target.value })}
                    >
                      <option>No</option>
                      <option>Yes (First-degree relative)</option>
                      <option>Unknown / Adopted</option>
                    </select>
                  </div>

                  <div className="input-group full-width-field">
                    <label>Comorbidities & Cardiovascular History</label>
                    <input
                      type="text"
                      placeholder="e.g. Hypertension, Type 2 Diabetes, Coronary Artery Disease"
                      value={clinicalProfile.comorbidities}
                      onChange={(e) => setClinicalProfile({ ...clinicalProfile, comorbidities: e.target.value })}
                    />
                  </div>

                  <div className="wizard-actions-bar full-width-field">
                    <button type="button" className="secondary-action-btn" onClick={() => setStep('auth')}>
                      Back
                    </button>
                    <button type="submit" className="primary-action-btn">
                      <span>Proceed to Multi-Omics Data Ingestion</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* STEP 3: MULTI-OMICS UPLOADER */}
            {step === 'multiomics' && (
              <div className="panel-surface">
                <div className="panel-title-bar split-title-bar">
                  <div className="panel-title-left">
                    <div className="panel-icon-wrap icon-pulse">
                      <Dna size={24} />
                    </div>
                    <div>
                      <h3>Biological Multi-Omics Data Ingestion</h3>
                      <p>Provide CNA, mRNA Transcriptome, RPPA Proteomics, and DNA Methylation datasets.</p>
                    </div>
                  </div>

                  <div className="quick-fill-bar">
                    <span className="quick-fill-label">Instant Test Profiles:</span>
                    <button
                      type="button"
                      className="sample-pill-btn high-risk-btn"
                      onClick={() => injectSampleData('high_risk')}
                      disabled={isSampleLoading}
                    >
                      <Sparkles size={14} />
                      <span>Load High-Risk Sample</span>
                    </button>
                    <button
                      type="button"
                      className="sample-pill-btn low-risk-btn"
                      onClick={() => injectSampleData('low_risk')}
                      disabled={isSampleLoading}
                    >
                      <Sparkles size={14} />
                      <span>Load Low-Risk Sample</span>
                    </button>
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
                    <button type="button" className="secondary-action-btn" onClick={() => setStep('clinical')}>
                      Back to Vitals
                    </button>
                    <button type="button" className="text-action-btn" onClick={clearAllFiles}>
                      Clear All Files
                    </button>
                  </div>

                  <button
                    type="button"
                    className="primary-action-btn execute-btn"
                    onClick={runPrediction}
                    disabled={isSubmitting || isSampleLoading}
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
                    <button className="primary-action-btn" onClick={() => setStep('multiomics')}>
                      <RefreshCw size={16} />
                      <span>Re-Evaluate</span>
                    </button>
                  </div>
                </div>

                {/* Patient Information Strip */}
                <div className="patient-strip-card">
                  <div className="strip-item">
                    <label>Patient ID / Email</label>
                    <strong>{currentUser?.email || result.patient_info?.email || 'Anonymous Patient'}</strong>
                  </div>
                  <div className="strip-item">
                    <label>Age / Gender</label>
                    <strong>{clinicalProfile.age} Yrs • {clinicalProfile.gender}</strong>
                  </div>
                  <div className="strip-item">
                    <label>Baseline PSA</label>
                    <strong>{clinicalProfile.psa} ng/mL</strong>
                  </div>
                  <div className="strip-item">
                    <label>Clinical Stage</label>
                    <strong>{clinicalProfile.stage}</strong>
                  </div>
                  <div className="strip-item">
                    <label>Biopsy Gleason</label>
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

                  {/* Right: Integrated NCCN Nomogram Card */}
                  <div className="nomogram-hero-card">
                    <div className="nomogram-header">
                      <HeartPulse size={22} className="nomogram-icon" />
                      <div>
                        <h3>Integrated NCCN Risk Group</h3>
                        <p>Genomic + PSA + Clinical Stage Fusion</p>
                      </div>
                    </div>

                    <div className="nccn-group-display">
                      <span className="nccn-group-badge">{result.clinical_nomogram.nccn_risk_group}</span>
                      <div className="nomogram-score-box">
                        <span className="score-num">{result.clinical_nomogram.composite_prognostic_score}</span>
                        <span className="score-max">/ 100</span>
                      </div>
                    </div>

                    <p className="prognosis-text">{result.clinical_nomogram.prognosis_summary}</p>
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

        {/* ============================================================ */}
        {/* TAB 2: 1-CLICK SANDBOX / DEMO */}
        {/* ============================================================ */}
        {activeTab === 'sandbox' && (
          <div className="sandbox-container">
            <div className="sandbox-hero">
              <h2>Clinician Multi-Omics Sandbox</h2>
              <p>Experience real-time AI stratification with pre-compiled patient multi-omics profiles.</p>
            </div>

            <div className="sandbox-grid">
              {/* High Risk Profile Card */}
              <div className="sandbox-card high-risk-card">
                <div className="sandbox-card-top">
                  <span className="sandbox-badge badge-high">Aggressive Cohort</span>
                  <h3>Metastatic / High-Risk Profile</h3>
                  <p>Derived from high-grade prostate adenocarcinoma with elevated AR signaling, PTEN deletion, and TP53 inactivation.</p>
                </div>
                <div className="sandbox-metrics">
                  <div className="metric-item">
                    <span>PSA</span>
                    <strong>24.5 ng/mL</strong>
                  </div>
                  <div className="metric-item">
                    <span>Gleason</span>
                    <strong>Grade Group 4 (8)</strong>
                  </div>
                  <div className="metric-item">
                    <span>Stage</span>
                    <strong>T3b (Seminal Vesicle)</strong>
                  </div>
                </div>
                <button
                  className="primary-action-btn full-width-btn"
                  onClick={async () => {
                    setActiveTab('assessment')
                    setStep('multiomics')
                    await injectSampleData('high_risk')
                  }}
                >
                  <Play size={16} />
                  <span>Launch High-Risk Simulation</span>
                </button>
              </div>

              {/* Low Risk Profile Card */}
              <div className="sandbox-card low-risk-card">
                <div className="sandbox-card-top">
                  <span className="sandbox-badge badge-low">Indolent Cohort</span>
                  <h3>Favorable / Low-Risk Profile</h3>
                  <p>Derived from organ-confined localized prostate tumors suitable for active surveillance protocols.</p>
                </div>
                <div className="sandbox-metrics">
                  <div className="metric-item">
                    <span>PSA</span>
                    <strong>3.8 ng/mL</strong>
                  </div>
                  <div className="metric-item">
                    <span>Gleason</span>
                    <strong>Grade Group 1 (6)</strong>
                  </div>
                  <div className="metric-item">
                    <span>Stage</span>
                    <strong>T1c (Localized)</strong>
                  </div>
                </div>
                <button
                  className="secondary-action-btn full-width-btn"
                  onClick={async () => {
                    setActiveTab('assessment')
                    setStep('multiomics')
                    await injectSampleData('low_risk')
                  }}
                >
                  <Play size={16} />
                  <span>Launch Low-Risk Simulation</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: PATIENT REGISTRY & HISTORY */}
        {/* ============================================================ */}
        {activeTab === 'registry' && (
          <div className="registry-container">
            <div className="registry-header-bar">
              <div>
                <h2>Patient Registry & Diagnostic History</h2>
                <p>Track registered patients, past multi-omics runs, and longitudinal risk assessments.</p>
              </div>
              <div className="search-box">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Search by patient name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="registry-split-layout">
              {/* Patients Directory */}
              <div className="panel-surface directory-panel">
                <h4>Registered Patients ({filteredPatients.length})</h4>
                <div className="patients-list">
                  {filteredPatients.length === 0 ? (
                    <p className="empty-state">No registered patients found. Register a new patient in the assessment wizard.</p>
                  ) : (
                    filteredPatients.map((p, idx) => (
                      <div
                        key={idx}
                        className={`patient-list-card ${selectedPatientHistory === p.email ? 'selected-patient' : ''}`}
                        onClick={() => fetchPatientHistory(p.email)}
                      >
                        <div className="patient-card-header">
                          <UserCheck size={18} className="patient-avatar-icon" />
                          <div>
                            <strong>{p.fullName || 'Patient'}</strong>
                            <small>{p.email}</small>
                          </div>
                        </div>
                        <div className="patient-meta-row">
                          <span>PSA: {p.profile?.psa || 'N/A'} ng/mL</span>
                          <span>Stage: {p.profile?.stage || 'N/A'}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Diagnostic History Details */}
              <div className="panel-surface history-panel">
                <h4>Diagnostic History {selectedPatientHistory && `for ${selectedPatientHistory}`}</h4>
                {!selectedPatientHistory ? (
                  <div className="history-placeholder">
                    <Clock size={36} />
                    <p>Select a patient from the list on the left to view their diagnostic timeline and past risk evaluations.</p>
                  </div>
                ) : historyList.length === 0 ? (
                  <div className="history-placeholder">
                    <FileSpreadsheet size={36} />
                    <p>No historical diagnoses recorded for this patient yet. Execute a multi-omics prediction to log an evaluation.</p>
                  </div>
                ) : (
                  <div className="history-timeline">
                    {historyList.map((item, idx) => (
                      <div key={idx} className="timeline-card">
                        <div className="timeline-header">
                          <span className={`risk-tag ${item.risk_level === 'High Risk' ? 'tag-high' : 'tag-low'}`}>
                            {item.risk_level}
                          </span>
                          <span className="timeline-date">{new Date(item.timestamp).toLocaleString()}</span>
                        </div>
                        <div className="timeline-stats">
                          <div>
                            <span>High Risk Prob:</span>
                            <strong>{item.high_risk_probability?.toFixed(1)}%</strong>
                          </div>
                          <div>
                            <span>PSA Level:</span>
                            <strong>{item.psa} ng/mL</strong>
                          </div>
                          <div>
                            <span>Stage:</span>
                            <strong>{item.clinical_stage}</strong>
                          </div>
                        </div>
                        {item.recommendations && item.recommendations.length > 0 && (
                          <div className="timeline-recs">
                            <small>Primary Recommendation:</small>
                            <p>{item.recommendations[0]}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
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

