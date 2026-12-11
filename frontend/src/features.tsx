import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { BarChart3, Brain, Check, Download, GitCompare, Hash, Lightbulb, Loader2, Siren, SmilePlus, ThumbsDown } from 'lucide-react'

export const API = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
export const CLASSES = ['Sizing', 'Damaged Item', 'Wrong Product', 'Late Delivery']
export const COLORS = ['#2dd4bf', '#f59e0b', '#fb7185', '#60a5fa']
const SENT_COLORS: Record<string, string> = { Positive: '#34d399', Neutral: '#94a3b8', Negative: '#fb7185' }
const URG_COLORS: Record<string, string> = { Low: '#34d399', Medium: '#60a5fa', High: '#f59e0b', Critical: '#fb7185' }
const pct = (n: number) => `${(n * 100).toFixed(1)}%`

async function post(path: string, body: unknown) {
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.detail || `Request failed (${r.status})`)
  return d
}
async function getJSON(path: string) {
  const r = await fetch(API + path)
  if (!r.ok) throw new Error(`API ${r.status}`)
  return r.json()
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`panel ${className}`}>{children}</section> }
function Head({ eyebrow, title, detail, action }: { eyebrow: string; title: string; detail?: string; action?: ReactNode }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</div>
}

/* ---------- small SVG chart primitives (no extra dependencies) ---------- */
export function Donut({ data, size = 170 }: { data: { label: string; value: number; color: string }[]; size?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0)
  const r = size / 2 - 14, c = 2 * Math.PI * r
  let offset = 0
  return <div className="donut-wrap">
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Distribution donut chart">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth="18" />
      {total > 0 && data.map(d => { const len = d.value / total * c; const el = <circle key={d.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={d.color} strokeWidth="18" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform={`rotate(-90 ${size / 2} ${size / 2})`} />; offset += len; return el })}
      <text x="50%" y="48%" textAnchor="middle" className="donut-num">{total.toLocaleString()}</text>
      <text x="50%" y="62%" textAnchor="middle" className="donut-sub">TOTAL</text>
    </svg>
    <ul className="legend">{data.map(d => <li key={d.label}><i style={{ background: d.color }} />{d.label}<b>{total ? Math.round(d.value / total * 100) : 0}%</b></li>)}</ul>
  </div>
}
function Histogram({ bins }: { bins: number[] }) {
  const max = Math.max(1, ...bins)
  return <div className="histo">{bins.map((b, i) => <div key={i} className="histo-col" title={`${i * 10}–${i * 10 + 10}% confidence: ${b}`}><i style={{ height: `${Math.max(3, b / max * 100)}%`, background: i < 5 ? '#fb7185' : i < 7 ? '#f59e0b' : '#2dd4bf' }} /><small>{i * 10}</small></div>)}</div>
}
function StackedDaily({ daily }: { daily: any[] }) {
  const max = Math.max(1, ...daily.map(d => CLASSES.reduce((s, c) => s + (d[c] || 0), 0)))
  if (!daily.length) return <p className="muted">No dated predictions yet.</p>
  return <div className="histo wide">{daily.map(d => <div key={d.date} className="histo-col" title={d.date}>
    <div className="stack" style={{ height: '100%' }}>{[...CLASSES].reverse().map(c => { const v = d[c] || 0; return v ? <i key={c} style={{ height: `${v / max * 100}%`, background: COLORS[CLASSES.indexOf(c)] }} /> : null })}</div><small>{d.date.slice(5)}</small></div>)}</div>
}
function HBars({ items, colorOf }: { items: { label: string; value: number }[]; colorOf?: (l: string) => string }) {
  const max = Math.max(1, ...items.map(i => i.value))
  return <div className="hbars">{items.map(i => <div key={i.label}><span>{i.label}</span><div className="bar-bg"><i style={{ width: `${i.value / max * 100}%`, background: colorOf?.(i.label) || '#2dd4bf' }} /></div><b>{i.value}</b></div>)}</div>
}

/* ---------- Prediction Studio add-ons: explainability + NLP profile + model compare ---------- */
export function NlpInspector({ text, predicted }: { text: string; predicted?: string }) {
  const [explain, setExplain] = useState<any>(null)
  const [profile, setProfile] = useState<any>(null)
  const [cmp, setCmp] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { setExplain(null); setProfile(null); setCmp(null); setErr('') }, [text, predicted])
  async function run() {
    setBusy(true); setErr('')
    const [e, p, c] = await Promise.allSettled([post('/api/explain', { text }), post('/api/analyze', { text }), post('/api/compare', { text })])
    if (e.status === 'fulfilled') setExplain(e.value); else setErr((e.reason as Error).message)
    if (p.status === 'fulfilled') setProfile(p.value)
    if (c.status === 'fulfilled') setCmp(c.value)
    setBusy(false)
  }
  const maxW = Math.max(0.0001, ...(explain?.contributions || []).map((c: any) => Math.abs(c.weight)))
  return <Card className="inspector">
    <div className="panel-top"><div><span className="eyebrow">EXPLAINABLE NLP</span><h3>Why did the model decide this?</h3><p>Word-level contributions, sentiment, urgency and a two-model cross-check.</p></div>
      <button className="primary-button" onClick={run} disabled={busy}>{busy ? <Loader2 size={15} className="spin" /> : <Brain size={15} />} Analyse comment</button></div>
    {err && <div className="error-box">{err}</div>}
    {profile && <div className="chips-row">
      <span className="chip" style={{ borderColor: SENT_COLORS[profile.sentiment.label] }}><SmilePlus size={13} /> Sentiment: <b>{profile.sentiment.label}</b> ({profile.sentiment.score})</span>
      <span className="chip" style={{ borderColor: URG_COLORS[profile.urgency.level] }}><Siren size={13} /> Urgency: <b>{profile.urgency.level}</b> ({profile.urgency.score}/100)</span>
      <span className="chip"><Hash size={13} /> {profile.word_count} words</span>
      {profile.keywords.map((k: string) => <span className="chip kw" key={k}>{k}</span>)}
    </div>}
    {explain && <div className="explain-grid">
      <div><span className="field-label">HIGHLIGHTED TEXT</span><p className="highlighted">{explain.tokens.map((t: any, i: number) => {
        const a = Math.min(0.85, Math.abs(t.weight) / maxW * 0.85)
        return <mark key={i} style={{ background: t.weight ? `rgba(${t.weight > 0 ? '45,212,191' : '251,113,133'},${a})` : 'transparent' }}>{t.token} </mark>
      })}</p><small className="muted">Teal supports “{explain.predicted_class}”, rose pushes against it.</small></div>
      <div><span className="field-label">TOP CONTRIBUTING TERMS</span><div className="hbars">{explain.contributions.slice(0, 7).map((c: any) => <div key={c.term}><span>{c.term}</span><div className="bar-bg"><i style={{ width: `${Math.abs(c.weight) / maxW * 100}%`, background: c.weight >= 0 ? '#2dd4bf' : '#fb7185' }} /></div><b>{c.weight > 0 ? '+' : ''}{c.weight}</b></div>)}</div></div>
    </div>}
    {cmp && <div className="compare-grid"><span className="field-label"><GitCompare size={12} /> MODEL CROSS-CHECK {cmp.agreement === true && <em className="ok">· models agree</em>}{cmp.agreement === false && <em className="warn">· models disagree — human review advised</em>}</span>
      {['tfidf', 'distilbert'].map(m => <div className="cmp-card" key={m}><b>{m === 'tfidf' ? 'TF-IDF + LogReg' : 'DistilBERT'}</b>
        {cmp.results[m] ? <><h4>{cmp.results[m].predicted_category}</h4><small>{pct(cmp.results[m].confidence)} confidence</small></> : <small className="muted">{cmp.errors[m] || 'Unavailable'}</small>}</div>)}</div>}
  </Card>
}

/* ---------- Executive analytics page ---------- */
export function AnalyticsPage() {
  const [d, setD] = useState<any>(null)
  const [err, setErr] = useState('')
  useEffect(() => { getJSON('/api/analytics/summary').then(setD).catch(() => setErr('Could not load analytics. Is the backend running?')) }, [])
  const cats = useMemo(() => CLASSES.map((c, i) => ({ label: c, value: d?.by_category?.[c] || 0, color: COLORS[i] })), [d])
  return <>
    <Head eyebrow="EXECUTIVE ANALYTICS" title="Returns analytics" detail="Live aggregates over saved prediction history: category mix, confidence quality, daily trend and sentiment." />
    {err && <div className="error-box">{err}</div>}
    {d && <>
      <div className="kpi-grid">
        <div className="kpi-card"><div className="kpi-icon"><BarChart3 size={18} /></div><span>Predictions stored</span><strong>{d.total.toLocaleString()}</strong><small>Latest 5,000 considered</small></div>
        <div className="kpi-card"><div className="kpi-icon tone-2"><Check size={18} /></div><span>Average confidence</span><strong>{d.total ? pct(d.avg_confidence) : '—'}</strong><small>Top-class score</small></div>
        <div className="kpi-card"><div className="kpi-icon tone-1"><ThumbsDown size={18} /></div><span>Negative sentiment</span><strong>{d.sentiment?.Negative || 0}</strong><small>Of latest 1,000 comments</small></div>
        <div className="kpi-card"><div className="kpi-icon tone-3"><Brain size={18} /></div><span>Models used</span><strong>{Object.keys(d.by_model || {}).length}</strong><small>{Object.keys(d.by_model || {}).join(' · ') || '—'}</small></div>
      </div>
      <div className="analytics-grid">
        <Card><div className="panel-top"><div><span className="eyebrow">CATEGORY SHARE</span><h3>Return reason mix</h3></div></div><Donut data={cats} /></Card>
        <Card><div className="panel-top"><div><span className="eyebrow">MODEL CONFIDENCE</span><h3>Confidence histogram</h3><p>Left bars (rose) mark predictions that deserve human review.</p></div></div><Histogram bins={d.confidence_histogram} /></Card>
      </div>
      <div className="analytics-grid">
        <Card><div className="panel-top"><div><span className="eyebrow">TREND</span><h3>Predictions per day (last 14 active days)</h3></div></div><StackedDaily daily={d.daily} /><ul className="legend row">{CLASSES.map((c, i) => <li key={c}><i style={{ background: COLORS[i] }} />{c}</li>)}</ul></Card>
        <Card><div className="panel-top"><div><span className="eyebrow">VOICE OF CUSTOMER</span><h3>Sentiment split</h3></div></div>
          <Donut size={150} data={['Positive', 'Neutral', 'Negative'].map(l => ({ label: l, value: d.sentiment?.[l] || 0, color: SENT_COLORS[l] }))} /></Card>
      </div>
    </>}
  </>
}

/* ---------- Text mining page (keywords, phrases, sentiment-by-category, priority queue) ---------- */
export function TextMiningPage({ rows, history }: { rows: any[]; history: any[] }) {
  const items = useMemo(() => (rows.length ? rows : history.map(r => ({ text: r.text, predicted_category: r.category, confidence: r.confidence }))).slice(0, 5000), [rows, history])
  const [d, setD] = useState<any>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    if (!items.length) { setD(null); return }
    setBusy(true); setErr('')
    post('/api/insights/bulk', { items: items.map(i => ({ text: i.text, predicted_category: i.predicted_category, confidence: i.confidence })) })
      .then(setD).catch(e => setErr(e.message)).finally(() => setBusy(false))
  }, [items])
  const maxKw = Math.max(1, ...(d?.top_keywords || []).map((k: any) => k.count))
  return <>
    <Head eyebrow="TEXT MINING" title="Keywords, sentiment & urgency" detail={`Mined from ${rows.length ? 'your uploaded batch' : 'saved prediction history'} (${items.length.toLocaleString()} comments).`} />
    {busy && <p className="muted"><Loader2 size={14} className="spin" /> Mining text…</p>}
    {err && <div className="error-box">{err}</div>}
    {!items.length && <Card><div className="inline-empty">Classify comments or upload a CSV first to mine keywords and sentiment.</div></Card>}
    {d && <>
      <div className="analytics-grid">
        <Card><div className="panel-top"><div><span className="eyebrow">KEYWORD CLOUD</span><h3>Most frequent terms</h3></div></div>
          <div className="cloud">{d.top_keywords.map((k: any) => <span key={k.term} style={{ fontSize: `${11 + k.count / maxKw * 17}px`, opacity: 0.55 + k.count / maxKw * 0.45 }}>{k.term}</span>)}</div>
          {d.top_phrases.length > 0 && <><span className="field-label" style={{ marginTop: 18 }}>RECURRING PHRASES</span><div className="sample-terms">{d.top_phrases.map((p: any) => <i key={p.term}>{p.term} · {p.count}</i>)}</div></>}
        </Card>
        <Card><div className="panel-top"><div><span className="eyebrow">SENTIMENT</span><h3>Overall tone</h3></div></div>
          <Donut size={150} data={['Positive', 'Neutral', 'Negative'].map(l => ({ label: l, value: d.sentiment[l] || 0, color: SENT_COLORS[l] }))} />
          <span className="field-label" style={{ marginTop: 18 }}>URGENCY LEVELS</span>
          <HBars items={['Critical', 'High', 'Medium', 'Low'].map(l => ({ label: l, value: d.urgency[l] || 0 }))} colorOf={l => URG_COLORS[l]} /></Card>
      </div>
      <Card><div className="panel-top"><div><span className="eyebrow">BY CATEGORY</span><h3>Negative sentiment per return reason</h3></div></div>
        <HBars items={CLASSES.map(c => ({ label: c, value: d.sentiment_by_category[c]?.Negative || 0 }))} colorOf={l => COLORS[CLASSES.indexOf(l)]} /></Card>
      <Card><div className="panel-top"><div><span className="eyebrow">PRIORITY QUEUE</span><h3>Most urgent customer comments</h3><p>Ranked by an explainable urgency heuristic (complaint words, negation-aware sentiment, emphasis, low confidence).</p></div></div>
        <div className="table-scroll"><table><thead><tr><th>Comment</th><th>Category</th><th>Sentiment</th><th>Urgency</th><th>Signals</th></tr></thead><tbody>
          {d.priority_queue.slice(0, 20).map((r: any, i: number) => <tr key={i}><td className="comment-cell">{r.text}</td><td>{r.category || '—'}</td>
            <td><span className="confidence-tag" style={{ color: SENT_COLORS[r.sentiment.label], background: 'transparent', border: `1px solid ${SENT_COLORS[r.sentiment.label]}` }}>{r.sentiment.label}</span></td>
            <td><span className="confidence-tag" style={{ color: URG_COLORS[r.urgency.level], border: `1px solid ${URG_COLORS[r.urgency.level]}`, background: 'transparent' }}>{r.urgency.level} · {r.urgency.score}</span></td>
            <td>{[...r.sentiment.evidence, ...r.urgency.signals].slice(0, 5).join(', ') || '—'}</td></tr>)}</tbody></table></div></Card>
    </>}
  </>
}

/* ---------- Human-in-the-loop review queue ---------- */
export function ReviewQueuePage({ rows, history }: { rows: any[]; history: any[] }) {
  const source = useMemo(() => (rows.length ? rows : history.map(r => ({ text: r.text, predicted_category: r.category, confidence: r.confidence }))), [rows, history])
  const queue = useMemo(() => source.filter(r => r.confidence < 0.7).sort((a, b) => a.confidence - b.confidence).slice(0, 25), [source])
  const [fb, setFb] = useState<any>(null)
  const [done, setDone] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const load = () => getJSON('/api/feedback').then(setFb).catch(() => setErr('Feedback service unavailable.'))
  useEffect(() => { load() }, [])
  async function correct(r: any, label: string) {
    try {
      await post('/api/feedback', { text: r.text, predicted_category: r.predicted_category, corrected_category: label })
      setDone(d => ({ ...d, [r.text]: label })); load()
    } catch (e) { setErr((e as Error).message) }
  }
  async function exportTraining() {
    const d = await getJSON('/api/feedback/export')
    const csv = ['text,label', ...d.rows.map((x: any) => `"${x.text.replace(/"/g, '""')}",${x.label}`)].join('\r\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'returniq_corrected_labels.csv'; a.click()
  }
  return <>
    <Head eyebrow="HUMAN-IN-THE-LOOP" title="Review queue & active learning" detail="Low-confidence predictions are surfaced for a person to confirm or correct. Corrections are stored and can be exported as new training data."
      action={<button className="secondary-button" onClick={exportTraining}><Download size={15} /> Export corrected labels</button>} />
    {err && <div className="error-box">{err}</div>}
    <div className="kpi-grid">
      <div className="kpi-card"><div className="kpi-icon"><Lightbulb size={18} /></div><span>Awaiting review</span><strong>{queue.length}</strong><small>Confidence below 70%</small></div>
      <div className="kpi-card"><div className="kpi-icon tone-2"><Check size={18} /></div><span>Reviews saved</span><strong>{fb?.total ?? '—'}</strong><small>Stored in the database</small></div>
      <div className="kpi-card"><div className="kpi-icon tone-1"><ThumbsDown size={18} /></div><span>Model corrected</span><strong>{fb?.corrections ?? '—'}</strong><small>Prediction ≠ human label</small></div>
      <div className="kpi-card"><div className="kpi-icon tone-3"><Brain size={18} /></div><span>Model agreement</span><strong>{fb?.total ? pct(1 - fb.corrections / fb.total) : '—'}</strong><small>Human vs model</small></div>
    </div>
    <Card><div className="panel-top"><div><span className="eyebrow">QUEUE</span><h3>Predictions that need a human decision</h3></div></div>
      {!queue.length && <div className="inline-empty">Nothing to review. Run predictions or upload a CSV with some uncertain comments.</div>}
      <div className="review-list">{queue.map((r, i) => <div className="review-item" key={i}>
        <p>{r.text}</p><small className="muted">Model says <b>{r.predicted_category}</b> at {pct(r.confidence)}</small>
        <div className="review-actions">{done[r.text] ? <span className="confidence-tag strong">Saved as {done[r.text]}</span> : CLASSES.map((c, k) => <button key={c} className={c === r.predicted_category ? 'confirm' : ''} style={{ borderColor: COLORS[k] }} onClick={() => correct(r, c)}>{c === r.predicted_category ? '✓ ' : ''}{c}</button>)}</div></div>)}</div></Card>
    {fb?.items?.length > 0 && <Card><div className="panel-top"><div><span className="eyebrow">AUDIT TRAIL</span><h3>Recent human reviews</h3></div></div>
      <div className="table-scroll"><table><thead><tr><th>Comment</th><th>Model</th><th>Human label</th><th>When</th></tr></thead><tbody>{fb.items.slice(0, 15).map((x: any) => <tr key={x.id}><td className="comment-cell">{x.text}</td><td>{x.predicted}</td><td><b>{x.corrected}</b></td><td>{x.created_at.slice(0, 16).replace('T', ' ')}</td></tr>)}</tbody></table></div></Card>}
  </>
}
