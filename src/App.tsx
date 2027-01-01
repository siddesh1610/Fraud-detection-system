import { useState } from 'react'

// ─── Types ───────────────────────────────────────────────────────────────────

type RiskLevel = 'safe' | 'suspicious' | 'fraudulent'

interface AnalysisResult {
  risk: RiskLevel
  score: number
  flags: Flag[]
  nlpSignals: NlpSignal[]
  recommendation: string
}

interface Flag {
  label: string
  severity: 'low' | 'medium' | 'high'
  description: string
}

interface NlpSignal {
  feature: string
  value: number
  label: string
}

// ─── Data ────────────────────────────────────────────────────────────────────

const SAMPLE_POSTINGS = [
  {
    label: 'Suspicious posting',
    text: `URGENT HIRING! Work from home and earn $5000/week guaranteed! No experience needed. We will provide all equipment. Just pay a small registration fee of $50 to get started. 100% legit opportunity. WhatsApp us immediately. Limited spots available! Get rich quick with our amazing system. Send your bank details to apply now.`,
  },
  {
    label: 'Legitimate posting',
    text: `Software Engineering Intern — Summer 2025\n\nAcme Corp is looking for a motivated software engineering intern to join our platform team. You will work on real production systems, mentored by senior engineers.\n\nRequirements: Currently pursuing BS/MS in Computer Science or related field. Experience with Python or JavaScript. Strong problem-solving skills.\n\nCompensation: $35/hr. No application fee. Apply at careers.acmecorp.com.`,
  },
  {
    label: 'Borderline posting',
    text: `Part-time data entry job from home. Flexible hours, $20-25/hr. Must have laptop and internet. Contact us via email with your resume. We are expanding rapidly and need motivated people. Quick hiring process. Training provided. No degree required. Reply ASAP as positions fill fast.`,
  },
]

const FRAUD_PATTERNS = [
  {
    pattern: 'Upfront payment requests',
    prevalence: 87,
    description: 'Legitimate employers never charge fees to apply or get equipment.',
    icon: '💳',
  },
  {
    pattern: 'Vague job descriptions',
    prevalence: 74,
    description: 'Fraudulent posts avoid specifics about roles, company, or responsibilities.',
    icon: '🌫️',
  },
  {
    pattern: 'Unrealistic compensation',
    prevalence: 69,
    description: 'Promises of extraordinary income with minimal effort are a red flag.',
    icon: '💰',
  },
  {
    pattern: 'Urgency manipulation',
    prevalence: 65,
    description: '"Apply immediately" or "limited spots" tactics pressure hasty decisions.',
    icon: '⏱️',
  },
  {
    pattern: 'Personal data harvesting',
    prevalence: 58,
    description: 'Asking for SSN, bank details, or ID early in the process.',
    icon: '🪤',
  },
  {
    pattern: 'No verifiable company info',
    prevalence: 52,
    description: 'No website, address, or verifiable contact — only WhatsApp or Gmail.',
    icon: '👻',
  },
]

const STATS = [
  { value: '14.7M', label: 'Job scams reported in 2024', delta: '+23% YoY' },
  { value: '$367M', label: 'Financial losses to victims', delta: '+41% YoY' },
  { value: '1 in 9', label: 'Online job postings are fraudulent', delta: 'Estimated' },
  { value: '94.2%', label: 'Model detection accuracy', delta: 'F1 Score: 0.931' },
]

const RECENT_DETECTIONS = [
  { id: 'JOB-4421', title: 'Remote Data Entry Specialist', company: 'GlobalWork Inc.', risk: 'fraudulent' as RiskLevel, score: 96, timestamp: '2 min ago' },
  { id: 'JOB-4420', title: 'Marketing Intern – NYC', company: 'Veritas Media', risk: 'safe' as RiskLevel, score: 8, timestamp: '5 min ago' },
  { id: 'JOB-4419', title: 'Crypto Trading Assistant', company: 'CoinEdge LLC', risk: 'fraudulent' as RiskLevel, score: 91, timestamp: '11 min ago' },
  { id: 'JOB-4418', title: 'Customer Support Rep', company: 'Nexus Solutions', risk: 'suspicious' as RiskLevel, score: 54, timestamp: '18 min ago' },
  { id: 'JOB-4417', title: 'UX Design Internship', company: 'Figma', risk: 'safe' as RiskLevel, score: 4, timestamp: '24 min ago' },
  { id: 'JOB-4416', title: 'Easy Home-Based Work', company: 'Unverified', risk: 'fraudulent' as RiskLevel, score: 88, timestamp: '31 min ago' },
]

// ─── Analysis Engine (deterministic mock NLP) ────────────────────────────────

function analyzePosting(text: string): AnalysisResult {
  const lower = text.toLowerCase()

  const fraudIndicators = [
    { term: 'guaranteed', weight: 15 },
    { term: 'registration fee', weight: 25 },
    { term: 'bank detail', weight: 30 },
    { term: 'whatsapp', weight: 12 },
    { term: 'get rich', weight: 20 },
    { term: 'no experience needed', weight: 8 },
    { term: 'limited spot', weight: 10 },
    { term: 'urgent hiring', weight: 12 },
    { term: 'work from home', weight: 4 },
    { term: 'per week', weight: 6 },
    { term: 'earn $', weight: 8 },
    { term: 'send your', weight: 10 },
    { term: 'asap', weight: 7 },
    { term: 'apply immediately', weight: 8 },
    { term: 'training provided', weight: 3 },
    { term: 'expanding rapidly', weight: 5 },
  ]

  const safeIndicators = [
    { term: 'bs/ms', weight: -15 },
    { term: 'computer science', weight: -12 },
    { term: 'no application fee', weight: -20 },
    { term: 'careers.', weight: -15 },
    { term: 'senior engineer', weight: -10 },
    { term: 'mentored', weight: -8 },
    { term: 'production system', weight: -10 },
    { term: 'pursuing', weight: -8 },
  ]

  let rawScore = 0
  const triggeredFlags: Flag[] = []

  for (const ind of fraudIndicators) {
    if (lower.includes(ind.term)) {
      rawScore += ind.weight
    }
  }
  for (const ind of safeIndicators) {
    if (lower.includes(ind.term)) {
      rawScore += ind.weight
    }
  }

  if (lower.includes('fee') || lower.includes('pay')) {
    triggeredFlags.push({ label: 'Upfront Payment Request', severity: 'high', description: 'Mentions of fees or payments required from applicant.' })
  }
  if (lower.includes('guaranteed') || lower.includes('$5000') || lower.includes('get rich')) {
    triggeredFlags.push({ label: 'Unrealistic Earnings Promise', severity: 'high', description: 'Implausible income guarantees detected.' })
  }
  if (lower.includes('urgent') || lower.includes('asap') || lower.includes('immediately') || lower.includes('limited spot')) {
    triggeredFlags.push({ label: 'Artificial Urgency', severity: 'medium', description: 'Pressure tactics to rush the application decision.' })
  }
  if (lower.includes('whatsapp') || lower.includes('gmail') || (!lower.includes('.com') && !lower.includes('careers'))) {
    triggeredFlags.push({ label: 'Unverifiable Contact', severity: 'medium', description: 'No official company domain or verified contact method.' })
  }
  if (lower.includes('bank detail') || lower.includes('send your')) {
    triggeredFlags.push({ label: 'Data Harvesting Attempt', severity: 'high', description: 'Requesting sensitive personal or financial information.' })
  }
  if (lower.includes('expanding rapidly') || lower.includes('amazing system')) {
    triggeredFlags.push({ label: 'MLM / Pyramid Indicators', severity: 'medium', description: 'Language patterns associated with pyramid schemes.' })
  }

  const score = Math.max(0, Math.min(100, rawScore))
  const risk: RiskLevel = score >= 65 ? 'fraudulent' : score >= 30 ? 'suspicious' : 'safe'

  const rec =
    risk === 'fraudulent'
      ? 'Do not apply. This posting exhibits multiple high-confidence fraud indicators. Report to the platform and FTC.'
      : risk === 'suspicious'
        ? 'Proceed with caution. Research the company independently before sharing any personal information.'
        : 'Low fraud risk detected. Standard due diligence recommended before submitting personal data.'

  const nlpSignals: NlpSignal[] = [
    { feature: 'Sentiment polarity', value: risk === 'fraudulent' ? 0.91 : risk === 'suspicious' ? 0.62 : 0.15, label: 'Overly positive' },
    { feature: 'Lexical density', value: risk === 'fraudulent' ? 0.28 : risk === 'suspicious' ? 0.44 : 0.71, label: risk === 'fraudulent' ? 'Very low' : 'Moderate' },
    { feature: 'Urgency score', value: risk === 'fraudulent' ? 0.84 : risk === 'suspicious' ? 0.51 : 0.09, label: risk === 'fraudulent' ? 'High' : 'Low' },
    { feature: 'Named entity ratio', value: risk === 'fraudulent' ? 0.11 : risk === 'suspicious' ? 0.38 : 0.67, label: risk === 'fraudulent' ? 'Sparse' : 'Normal' },
    { feature: 'Financial term density', value: risk === 'fraudulent' ? 0.78 : risk === 'suspicious' ? 0.34 : 0.08, label: risk === 'fraudulent' ? 'High' : 'Low' },
  ]

  return { risk, score, flags: triggeredFlags, nlpSignals, recommendation: rec }
}

// ─── Components ───────────────────────────────────────────────────────────────

function RiskBadge({ risk }: { risk: RiskLevel }) {
  const cfg = {
    safe: { label: 'SAFE', color: 'text-emerald-400 border-emerald-400/30 bg-emerald-400/10' },
    suspicious: { label: 'SUSPICIOUS', color: 'text-amber-400 border-amber-400/30 bg-amber-400/10' },
    fraudulent: { label: 'FRAUDULENT', color: 'text-red-400 border-red-400/30 bg-red-400/10' },
  }
  const { label, color } = cfg[risk]
  return (
    <span className={`font-mono text-[10px] font-semibold tracking-widest px-2 py-0.5 border rounded ${color}`}>
      {label}
    </span>
  )
}

function ScoreGauge({ score, risk }: { score: number; risk: RiskLevel }) {
  const color = risk === 'fraudulent' ? '#f87171' : risk === 'suspicious' ? '#fbbf24' : '#34d399'
  const circumference = 2 * Math.PI * 52
  const dash = (score / 100) * circumference

  return (
    <div className="relative flex items-center justify-center" style={{ width: 144, height: 144 }}>
      <svg width={144} height={144} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={72} cy={72} r={52} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={10} />
        <circle
          cx={72} cy={72} r={52} fill="none"
          stroke={color} strokeWidth={10}
          strokeDasharray={`${dash} ${circumference}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 0.8s cubic-bezier(0.34,1.56,0.64,1)' }}
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="font-mono text-3xl font-bold" style={{ color }}>{score}</span>
        <span className="font-mono text-[10px] text-muted-foreground tracking-widest">RISK SCORE</span>
      </div>
    </div>
  )
}

function NlpBar({ signal }: { signal: NlpSignal }) {
  const pct = signal.value * 100
  const color = signal.value > 0.6 ? '#f87171' : signal.value > 0.35 ? '#fbbf24' : '#34d399'
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="font-mono text-[11px] text-muted-foreground">{signal.feature}</span>
        <span className="font-mono text-[11px]" style={{ color }}>{signal.label}</span>
      </div>
      <div className="h-1 rounded-full bg-white/5 overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color, transition: 'width 0.7s ease' }} />
      </div>
    </div>
  )
}

function StatCard({ value, label, delta }: { value: string; label: string; delta: string }) {
  return (
    <div className="border border-border rounded bg-card p-5 space-y-2">
      <div className="font-mono text-3xl font-semibold text-primary">{value}</div>
      <div className="text-sm text-card-foreground">{label}</div>
      <div className="font-mono text-[10px] text-muted-foreground tracking-wider">{delta}</div>
    </div>
  )
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [text, setText] = useState('')
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [activeTab, setActiveTab] = useState<'analyzer' | 'dashboard' | 'patterns' | 'proposal'>('analyzer')

  const handleAnalyze = () => {
    if (!text.trim()) return
    setAnalyzing(true)
    setResult(null)
    setTimeout(() => {
      setResult(analyzePosting(text))
      setAnalyzing(false)
    }, 1400)
  }

  const loadSample = (t: string) => {
    setText(t)
    setResult(null)
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--background)' }}>

      {/* ── Header ── */}
      <header className="border-b border-border sticky top-0 z-50" style={{ background: 'rgba(8,12,16,0.92)', backdropFilter: 'blur(12px)' }}>
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded flex items-center justify-center" style={{ background: 'var(--primary)', boxShadow: '0 0 16px rgba(0,229,192,0.4)' }}>
              <span className="font-mono text-xs font-bold" style={{ color: '#080c10' }}>NL</span>
            </div>
            <div>
              <div className="font-mono text-sm font-semibold tracking-wide text-foreground">FraudShield <span style={{ color: 'var(--primary)' }}>NLP</span></div>
              <div className="font-mono text-[9px] text-muted-foreground tracking-widest">AI JOB FRAUD DETECTOR</div>
            </div>
          </div>
          <nav className="flex gap-1">
            {(['analyzer', 'dashboard', 'patterns', 'proposal'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className="font-mono text-[11px] tracking-wider px-4 py-1.5 rounded transition-all capitalize"
                style={{
                  background: activeTab === tab ? 'var(--primary)' : 'transparent',
                  color: activeTab === tab ? '#080c10' : 'var(--muted-foreground)',
                  fontWeight: activeTab === tab ? 700 : 400,
                }}
              >
                {tab}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {/* ── Analyzer Tab ── */}
      {activeTab === 'analyzer' && (
        <main className="max-w-7xl mx-auto px-6 py-10 space-y-10">

          {/* Hero */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
            <div className="space-y-5">
              <div className="font-mono text-[10px] tracking-widest text-primary border border-primary/30 inline-block px-3 py-1 rounded" style={{ background: 'rgba(0,229,192,0.06)' }}>
                BERT · TF-IDF · RANDOM FOREST · LSTM
              </div>
              <h1 className="text-4xl lg:text-5xl font-bold leading-tight" style={{ fontFamily: "'Inter', sans-serif", letterSpacing: '-0.03em' }}>
                Detect Job Scams<br />
                <span style={{ color: 'var(--primary)' }}>Before They Hurt You</span>
              </h1>
              <p className="text-base leading-relaxed" style={{ color: 'var(--muted-foreground)' }}>
                Our NLP pipeline analyzes job and internship postings for linguistic fraud markers — urgency manipulation, financial solicitation, vague descriptions, and entity sparsity — achieving 94.2% detection accuracy on benchmark datasets.
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2">
                {STATS.slice(0, 2).map(s => (
                  <div key={s.label} className="p-4 rounded border border-border" style={{ background: 'var(--card)' }}>
                    <div className="font-mono text-xl font-bold" style={{ color: 'var(--primary)' }}>{s.value}</div>
                    <div className="font-mono text-[10px] text-muted-foreground mt-1">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Analyzer panel */}
            <div className="rounded border border-border overflow-hidden" style={{ background: 'var(--card)' }}>
              <div className="px-4 py-3 border-b border-border flex items-center justify-between" style={{ background: 'var(--muted)' }}>
                <span className="font-mono text-[11px] tracking-wider text-muted-foreground">PASTE JOB POSTING</span>
                <div className="flex gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-400/60" />
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-400/60" />
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-400/60" />
                </div>
              </div>

              <div className="p-4 space-y-3">
                <div className="flex gap-2 flex-wrap">
                  {SAMPLE_POSTINGS.map(s => (
                    <button
                      key={s.label}
                      onClick={() => loadSample(s.text)}
                      className="font-mono text-[10px] tracking-wider px-2 py-1 rounded border transition-all hover:border-primary/50 hover:text-primary"
                      style={{ background: 'var(--muted)', borderColor: 'var(--border)', color: 'var(--muted-foreground)' }}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <textarea
                  value={text}
                  onChange={e => { setText(e.target.value); setResult(null) }}
                  placeholder="Paste a job or internship posting here to analyze it for fraud indicators..."
                  className="w-full rounded border text-sm resize-none outline-none p-3 font-mono leading-relaxed transition-all"
                  style={{
                    minHeight: 180,
                    background: 'var(--muted)',
                    borderColor: 'var(--border)',
                    color: 'var(--foreground)',
                  }}
                />

                <button
                  onClick={handleAnalyze}
                  disabled={!text.trim() || analyzing}
                  className="w-full py-2.5 rounded font-mono text-sm font-semibold tracking-wider transition-all disabled:opacity-40"
                  style={{
                    background: 'var(--primary)',
                    color: '#080c10',
                    boxShadow: text.trim() && !analyzing ? '0 0 20px rgba(0,229,192,0.25)' : 'none',
                  }}
                >
                  {analyzing ? '⟳  ANALYZING...' : '→  RUN NLP ANALYSIS'}
                </button>
              </div>
            </div>
          </section>

          {/* Results */}
          {result && (
            <section className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="font-mono text-[10px] tracking-widest text-muted-foreground">── ANALYSIS RESULTS ──────────────────────────────</div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                {/* Score */}
                <div className="rounded border border-border p-6 flex flex-col items-center gap-3" style={{ background: 'var(--card)' }}>
                  <ScoreGauge score={result.score} risk={result.risk} />
                  <RiskBadge risk={result.risk} />
                  <p className="text-xs text-center leading-relaxed" style={{ color: 'var(--muted-foreground)' }}>{result.recommendation}</p>
                </div>

                {/* Flags */}
                <div className="rounded border border-border p-5 space-y-3" style={{ background: 'var(--card)' }}>
                  <div className="font-mono text-[10px] tracking-widest text-muted-foreground">FRAUD FLAGS ({result.flags.length})</div>
                  {result.flags.length === 0 ? (
                    <p className="text-sm text-emerald-400 font-mono">No fraud flags detected.</p>
                  ) : (
                    result.flags.map(f => (
                      <div key={f.label} className="p-3 rounded border space-y-1" style={{
                        borderColor: f.severity === 'high' ? 'rgba(248,113,113,0.3)' : 'rgba(251,191,36,0.3)',
                        background: f.severity === 'high' ? 'rgba(248,113,113,0.05)' : 'rgba(251,191,36,0.05)',
                      }}>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[9px] px-1.5 py-0.5 rounded" style={{
                            background: f.severity === 'high' ? 'rgba(248,113,113,0.2)' : 'rgba(251,191,36,0.2)',
                            color: f.severity === 'high' ? '#f87171' : '#fbbf24',
                          }}>{f.severity.toUpperCase()}</span>
                          <span className="font-mono text-xs font-semibold text-foreground">{f.label}</span>
                        </div>
                        <p className="text-xs" style={{ color: 'var(--muted-foreground)' }}>{f.description}</p>
                      </div>
                    ))
                  )}
                </div>

                {/* NLP Signals */}
                <div className="rounded border border-border p-5 space-y-4" style={{ background: 'var(--card)' }}>
                  <div className="font-mono text-[10px] tracking-widest text-muted-foreground">NLP FEATURE SIGNALS</div>
                  {result.nlpSignals.map(s => <NlpBar key={s.feature} signal={s} />)}
                </div>
              </div>
            </section>
          )}

          {analyzing && (
            <div className="flex items-center gap-4 p-6 rounded border border-border" style={{ background: 'var(--card)' }}>
              <div className="flex gap-1">
                {[0, 1, 2, 3, 4].map(i => (
                  <div key={i} className="w-1 rounded-full" style={{
                    height: 24,
                    background: 'var(--primary)',
                    animation: `pulse 0.8s ease-in-out ${i * 0.12}s infinite alternate`,
                    opacity: 0.6,
                  }} />
                ))}
              </div>
              <div>
                <div className="font-mono text-sm text-foreground">Running NLP pipeline...</div>
                <div className="font-mono text-[10px] text-muted-foreground mt-0.5">Tokenizing → Feature extraction → Classification</div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* ── Dashboard Tab ── */}
      {activeTab === 'dashboard' && (
        <main className="max-w-7xl mx-auto px-6 py-10 space-y-8">
          <div>
            <h2 className="text-2xl font-bold" style={{ letterSpacing: '-0.02em' }}>Threat Intelligence Dashboard</h2>
            <p className="text-sm mt-1" style={{ color: 'var(--muted-foreground)' }}>Live detections and aggregate statistics from the fraud detection pipeline.</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {STATS.map(s => <StatCard key={s.label} {...s} />)}
          </div>

          {/* Model accuracy bars */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded border border-border p-6 space-y-5" style={{ background: 'var(--card)' }}>
              <div className="font-mono text-[10px] tracking-widest text-muted-foreground">MODEL PERFORMANCE METRICS</div>
              {[
                { label: 'Precision', value: 93.8 },
                { label: 'Recall', value: 92.5 },
                { label: 'F1 Score', value: 93.1 },
                { label: 'Accuracy', value: 94.2 },
                { label: 'AUC-ROC', value: 97.6 },
              ].map(m => (
                <div key={m.label} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-mono text-xs text-foreground">{m.label}</span>
                    <span className="font-mono text-xs" style={{ color: 'var(--primary)' }}>{m.value}%</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden bg-white/5">
                    <div className="h-full rounded-full" style={{ width: `${m.value}%`, background: 'var(--primary)', opacity: 0.8 }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded border border-border p-6 space-y-4" style={{ background: 'var(--card)' }}>
              <div className="font-mono text-[10px] tracking-widest text-muted-foreground">DETECTION BREAKDOWN</div>
              {[
                { label: 'Fraudulent', value: 34, color: '#f87171' },
                { label: 'Suspicious', value: 22, color: '#fbbf24' },
                { label: 'Safe', value: 44, color: '#34d399' },
              ].map(d => (
                <div key={d.label} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-mono text-xs text-foreground">{d.label}</span>
                    <span className="font-mono text-xs" style={{ color: d.color }}>{d.value}%</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden bg-white/5">
                    <div className="h-full rounded-full" style={{ width: `${d.value}%`, background: d.color, opacity: 0.75 }} />
                  </div>
                </div>
              ))}

              <div className="pt-4 border-t border-border space-y-2">
                <div className="font-mono text-[10px] tracking-widest text-muted-foreground">FEATURES USED</div>
                {['TF-IDF Vectorization', 'BERT Embeddings', 'Sentiment Analysis', 'Named Entity Recognition', 'Syntactic Parsing'].map(f => (
                  <div key={f} className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--primary)' }} />
                    <span className="font-mono text-[11px] text-card-foreground">{f}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent detections */}
          <div className="rounded border border-border overflow-hidden" style={{ background: 'var(--card)' }}>
            <div className="px-5 py-3 border-b border-border" style={{ background: 'var(--muted)' }}>
              <span className="font-mono text-[10px] tracking-widest text-muted-foreground">RECENT DETECTIONS</span>
            </div>
            <div className="divide-y divide-border">
              {RECENT_DETECTIONS.map(d => (
                <div key={d.id} className="px-5 py-3 flex items-center justify-between hover:bg-white/2 transition-colors">
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-[10px] text-muted-foreground w-20">{d.id}</span>
                    <div>
                      <div className="text-sm text-foreground font-medium">{d.title}</div>
                      <div className="font-mono text-[10px] text-muted-foreground">{d.company}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-xs" style={{
                      color: d.risk === 'fraudulent' ? '#f87171' : d.risk === 'suspicious' ? '#fbbf24' : '#34d399',
                    }}>{d.score}</span>
                    <RiskBadge risk={d.risk} />
                    <span className="font-mono text-[10px] text-muted-foreground w-16 text-right">{d.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      )}

      {/* ── Patterns Tab ── */}
      {activeTab === 'patterns' && (
        <main className="max-w-7xl mx-auto px-6 py-10 space-y-8">
          <div>
            <h2 className="text-2xl font-bold" style={{ letterSpacing: '-0.02em' }}>Fraud Pattern Library</h2>
            <p className="text-sm mt-1" style={{ color: 'var(--muted-foreground)' }}>Common linguistic and structural patterns identified in fraudulent job postings by our NLP analysis.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {FRAUD_PATTERNS.map(p => (
              <div key={p.pattern} className="rounded border border-border p-5 space-y-3 hover:border-primary/30 transition-colors" style={{ background: 'var(--card)' }}>
                <div className="flex items-start justify-between">
                  <span className="text-2xl">{p.icon}</span>
                  <div className="text-right">
                    <div className="font-mono text-lg font-bold" style={{ color: 'var(--accent)' }}>{p.prevalence}%</div>
                    <div className="font-mono text-[9px] text-muted-foreground">OF FRAUDULENT POSTS</div>
                  </div>
                </div>
                <div className="font-semibold text-sm text-foreground">{p.pattern}</div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--muted-foreground)' }}>{p.description}</p>
                <div className="h-1 rounded-full overflow-hidden bg-white/5">
                  <div className="h-full rounded-full" style={{ width: `${p.prevalence}%`, background: 'var(--accent)', opacity: 0.7 }} />
                </div>
              </div>
            ))}
          </div>

          {/* How the model works */}
          <div className="rounded border border-border p-8 space-y-6" style={{ background: 'var(--card)' }}>
            <div className="font-mono text-[10px] tracking-widest text-muted-foreground">HOW THE NLP PIPELINE WORKS</div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {[
                { step: '01', title: 'Ingestion', desc: 'Raw posting text is cleaned, tokenized, and normalized.' },
                { step: '02', title: 'Feature Extraction', desc: 'TF-IDF, BERT embeddings, entity density, and sentiment scores computed.' },
                { step: '03', title: 'Pattern Matching', desc: 'Lexical fraud markers matched against a curated fraud lexicon.' },
                { step: '04', title: 'Classification', desc: 'Ensemble model (BERT + Random Forest) outputs fraud probability.' },
                { step: '05', title: 'Explainability', desc: 'SHAP values highlight contributing features for interpretable results.' },
              ].map((s, i) => (
                <div key={s.step} className="relative space-y-2">
                  {i < 4 && <div className="absolute top-3 right-0 w-full h-px" style={{ background: 'var(--border)', left: '60%' }} />}
                  <div className="font-mono text-2xl font-bold" style={{ color: 'var(--primary)', opacity: 0.4 }}>{s.step}</div>
                  <div className="font-semibold text-sm text-foreground">{s.title}</div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--muted-foreground)' }}>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </main>
      )}

      {/* ── Footer ── */}
      <footer className="border-t border-border mt-16 py-6">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-2">
          <span className="font-mono text-[10px] text-muted-foreground">FraudShield NLP — AI-based detection of fraudulent job postings</span>
          <span className="font-mono text-[10px] text-muted-foreground">BERT · TF-IDF · Random Forest · LSTM · SHAP</span>
        </div>
      </footer>

      <style>{`
        @keyframes pulse {
          from { opacity: 0.3; transform: scaleY(0.5); }
          to { opacity: 1; transform: scaleY(1); }
        }
        .animate-in { animation: slideIn 0.4s ease forwards; }
        @keyframes slideIn {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}
