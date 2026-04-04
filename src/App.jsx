import React, { useEffect, useMemo, useState } from 'react'
import DailyReport from './DailyReport'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
  BarChart, Bar, Legend,
} from 'recharts'

const LS_KEY = 'trade-journal:v1'

function uid() {
  return Math.random().toString(16).slice(2) + Date.now().toString(16)
}

function fmt(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return ''
  const x = Number(n)
  return x.toLocaleString('en-US', { maximumFractionDigits: 2 })
}

function parseNum(v) {
  if (v === '' || v === null || v === undefined) return null
  const x = Number(v)
  return Number.isFinite(x) ? x : null
}

function isValidISODate(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s)
}

function monthKey(isoDate) {
  return isoDate.slice(0, 7)
}

function pct(a, b) {
  if (!b) return null
  return (a / b) * 100
}

function calcRoundTrips(trades) {
  // FIFO per ticker. Produces realized PnL entries when sells occur.
  const byTicker = new Map()
  const realized = []

  const sorted = [...trades].sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time))

  for (const t of sorted) {
    const ticker = (t.ticker || '').trim()
    if (!ticker) continue

    if (!byTicker.has(ticker)) byTicker.set(ticker, { lots: [] })
    const st = byTicker.get(ticker)

    const qty = Number(t.qty || 0)
    const price = Number(t.price || 0)
    const fee = Number(t.fee || 0)
    const tax = Number(t.tax || 0)

    if (t.side === 'BUY') {
      st.lots.push({ qty, price, fee, tax, date: t.date, id: t.id })
    } else if (t.side === 'SELL') {
      let remaining = qty
      let sellCost = fee + tax
      while (remaining > 0 && st.lots.length > 0) {
        const lot = st.lots[0]
        const take = Math.min(remaining, lot.qty)

        const buyValue = take * lot.price
        const sellValue = take * price

        // Allocate fees proportionally to taken qty
        const buyFeeTax = ((lot.fee + lot.tax) * take) / lot.qty
        const sellFeeTax = (sellCost * take) / qty

        const pnl = (sellValue - sellFeeTax) - (buyValue + buyFeeTax)
        const invested = buyValue + buyFeeTax

        realized.push({
          ticker,
          date: t.date,
          qty: take,
          buyPrice: lot.price,
          sellPrice: price,
          pnl,
          roiPct: invested ? (pnl / invested) * 100 : null,
        })

        lot.qty -= take
        remaining -= take
        if (lot.qty <= 1e-9) st.lots.shift()
      }
    }
  }

  return realized
}

function computeStats(trades) {
  const realized = calcRoundTrips(trades)

  const totalPnL = realized.reduce((a, r) => a + (r.pnl || 0), 0)
  const wins = realized.filter(r => (r.pnl || 0) > 0).length
  const losses = realized.filter(r => (r.pnl || 0) < 0).length
  const n = realized.length
  const winRate = n ? (wins / n) * 100 : null

  const avgWin = wins ? realized.filter(r => r.pnl > 0).reduce((a, r) => a + r.pnl, 0) / wins : null
  const avgLoss = losses ? realized.filter(r => r.pnl < 0).reduce((a, r) => a + r.pnl, 0) / losses : null

  // Equity curve by date (realized)
  const byDate = new Map()
  for (const r of realized) {
    byDate.set(r.date, (byDate.get(r.date) || 0) + r.pnl)
  }
  const dates = [...byDate.keys()].sort()
  let eq = 0
  let peak = 0
  let maxDD = 0
  const equity = dates.map(d => {
    eq += byDate.get(d)
    peak = Math.max(peak, eq)
    const dd = peak ? (eq - peak) : 0
    maxDD = Math.min(maxDD, dd)
    return { date: d, equity: eq, drawdown: dd }
  })

  // Monthly pnl
  const byMonth = new Map()
  for (const r of realized) {
    const m = monthKey(r.date)
    byMonth.set(m, (byMonth.get(m) || 0) + r.pnl)
  }
  const monthly = [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([m, pnl]) => ({ month: m, pnl }))

  // Ticker distribution by realized pnl
  const byTicker = new Map()
  for (const r of realized) {
    byTicker.set(r.ticker, (byTicker.get(r.ticker) || 0) + r.pnl)
  }
  const tickerPnl = [...byTicker.entries()].map(([ticker, pnl]) => ({ ticker, pnl })).sort((a, b) => b.pnl - a.pnl)

  return { realized, totalPnL, winRate, wins, losses, n, avgWin, avgLoss, equity, maxDD, monthly, tickerPnl }
}

const COLORS = ['#2563eb', '#16a34a', '#f97316', '#dc2626', '#7c3aed', '#0891b2', '#64748b']

function download(filename, text) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function toCSV(trades) {
  const header = ['date','time','ticker','name','side','price','qty','fee','tax','strategy','reason_in','reason_out','stop_loss','take_profit','notes']
  const rows = trades.map(t => header.map(k => {
    const v = t[k] ?? ''
    const s = String(v).replaceAll('"','""')
    return /[\n\r,"]/.test(s) ? `"${s}"` : s
  }).join(','))
  return [header.join(','), ...rows].join('\n')
}

function parseCSV(text) {
  // Minimal CSV parser for our flat structure.
  const lines = text.split(/\r?\n/).filter(l => l.trim() !== '')
  if (!lines.length) return []
  const header = splitCSVLine(lines[0])
  const out = []
  for (let i=1;i<lines.length;i++) {
    const cols = splitCSVLine(lines[i])
    const obj = { id: uid() }
    header.forEach((h, idx) => obj[h] = cols[idx] ?? '')
    // normalize
    obj.price = parseNum(obj.price)
    obj.qty = parseNum(obj.qty)
    obj.fee = parseNum(obj.fee)
    obj.tax = parseNum(obj.tax)
    out.push(obj)
  }
  return out
}

function splitCSVLine(line) {
  const res = []
  let cur = ''
  let inQ = false
  for (let i=0;i<line.length;i++) {
    const ch = line[i]
    if (inQ) {
      if (ch === '"') {
        if (line[i+1] === '"') { cur += '"'; i++ }
        else inQ = false
      } else cur += ch
    } else {
      if (ch === ',') { res.push(cur); cur='' }
      else if (ch === '"') inQ = true
      else cur += ch
    }
  }
  res.push(cur)
  return res
}

export default function App() {
  const route = (typeof window !== 'undefined' ? window.location.hash : '') || '#/'
  if (route.startsWith('#/daily')) {
    return <DailyReport />
  }

  const [trades, setTrades] = useState([])
  const [pinEnabled, setPinEnabled] = useState(true)
  const [pin, setPin] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [pinInput, setPinInput] = useState('')

  const [form, setForm] = useState({
    id: null,
    date: new Date().toISOString().slice(0,10),
    time: '15:00',
    ticker: '',
    name: '',
    side: 'BUY',
    price: '',
    qty: '',
    fee: '',
    tax: '',
    strategy: '',
    reason_in: '',
    reason_out: '',
    stop_loss: '',
    take_profit: '',
    notes: '',
  })

  useEffect(() => {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) {
      try {
        const data = JSON.parse(raw)
        setTrades(Array.isArray(data.trades) ? data.trades : [])
        setPinEnabled(data.pinEnabled !== false)
        setPin(data.pin || '')
        setUnlocked(!data.pinEnabled || !data.pin)
      } catch {
        // ignore
      }
    } else {
      setUnlocked(true) // first time allow set pin in settings
    }
  }, [])

  function persist(nextTrades, nextPinEnabled = pinEnabled, nextPin = pin) {
    localStorage.setItem(LS_KEY, JSON.stringify({ trades: nextTrades, pinEnabled: nextPinEnabled, pin: nextPin }))
  }

  useEffect(() => {
    persist(trades)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trades])

  const stats = useMemo(() => computeStats(trades), [trades])

  function resetForm() {
    setForm(f => ({ ...f, id: null, ticker:'', name:'', price:'', qty:'', fee:'', tax:'', strategy:'', reason_in:'', reason_out:'', stop_loss:'', take_profit:'', notes:'' }))
  }

  function submit(e) {
    e.preventDefault()
    if (!unlocked && pinEnabled) return
    if (!isValidISODate(form.date)) return alert('日期格式需為 YYYY-MM-DD')
    if (!form.ticker.trim()) return alert('請填股票代號')
    const t = {
      ...form,
      id: form.id || uid(),
      ticker: form.ticker.trim().toUpperCase(),
      price: parseNum(form.price),
      qty: parseNum(form.qty),
      fee: parseNum(form.fee) || 0,
      tax: parseNum(form.tax) || 0,
    }
    setTrades(prev => {
      const next = prev.filter(x => x.id !== t.id).concat(t)
      next.sort((a,b) => (b.date + b.time).localeCompare(a.date + a.time))
      return next
    })
    resetForm()
  }

  function editTrade(t) {
    if (!unlocked && pinEnabled) return
    setForm({
      ...t,
      price: t.price ?? '',
      qty: t.qty ?? '',
      fee: t.fee ?? '',
      tax: t.tax ?? '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function delTrade(id) {
    if (!unlocked && pinEnabled) return
    if (!confirm('刪除這筆交易？')) return
    setTrades(prev => prev.filter(x => x.id !== id))
  }

  function lock() {
    setUnlocked(false)
    setPinInput('')
  }

  function tryUnlock() {
    if (!pinEnabled) return setUnlocked(true)
    if (!pin) return setUnlocked(true)
    if (pinInput === pin) setUnlocked(true)
    else alert('PIN 錯誤')
  }

  function savePinSettings(nextEnabled, nextPin) {
    setPinEnabled(nextEnabled)
    setPin(nextPin)
    setUnlocked(!nextEnabled || !nextPin)
    localStorage.setItem(LS_KEY, JSON.stringify({ trades, pinEnabled: nextEnabled, pin: nextPin }))
  }

  // GitHub-backed sync (simple): store encrypted? -> For now store plaintext JSON in repo using a PAT.
  // We implement a minimal “manual sync” panel requiring a GitHub token with repo scope.

  const [gh, setGh] = useState({ owner: 'minyil0935', repo: 'trade-journal', path: 'data/trades.json', token: '', status: '' })

  async function ghLoad() {
    try {
      setGh(g => ({ ...g, status: 'Loading from GitHub...' }))
      const url = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${gh.path}`
      const r = await fetch(url, { headers: gh.token ? { Authorization: `token ${gh.token}` } : {} })
      if (!r.ok) throw new Error(`GitHub API error ${r.status}`)
      const j = await r.json()
      const content = atob((j.content || '').replace(/\n/g,''))
      const parsed = JSON.parse(content)
      const nextTrades = Array.isArray(parsed.trades) ? parsed.trades : []
      setTrades(nextTrades)
      setGh(g => ({ ...g, status: `Loaded ${nextTrades.length} trades.` }))
    } catch (e) {
      setGh(g => ({ ...g, status: `Load failed: ${e.message}` }))
    }
  }

  async function ghSave() {
    try {
      if (!gh.token) return alert('請先填 GitHub Token（需要 repo 權限）')
      setGh(g => ({ ...g, status: 'Saving to GitHub...' }))
      const url = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${gh.path}`

      // get sha if exists
      let sha = null
      const get = await fetch(url, { headers: { Authorization: `token ${gh.token}` } })
      if (get.ok) {
        const jj = await get.json()
        sha = jj.sha
      }

      const body = {
        message: `Update trades ${new Date().toISOString()}`,
        content: btoa(unescape(encodeURIComponent(JSON.stringify({ trades }, null, 2)))),
        sha,
      }
      const put = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `token ${gh.token}` },
        body: JSON.stringify(body),
      })
      if (!put.ok) throw new Error(`GitHub API error ${put.status}`)
      setGh(g => ({ ...g, status: `Saved to ${gh.owner}/${gh.repo}/${gh.path}` }))
    } catch (e) {
      setGh(g => ({ ...g, status: `Save failed: ${e.message}` }))
    }
  }

  const pieData = useMemo(() => {
    const pos = stats.tickerPnl.filter(x => x.pnl > 0).slice(0, 6)
    const neg = stats.tickerPnl.filter(x => x.pnl < 0).slice(0, 6)
    const merged = [...pos, ...neg].map(x => ({ name: x.ticker, value: Math.abs(x.pnl), sign: x.pnl >= 0 ? 'WIN' : 'LOSS' }))
    return merged
  }, [stats.tickerPnl])

  return (
    <div style={{ fontFamily: 'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Noto Sans, Arial', padding: 16, maxWidth: 1200, margin: '0 auto' }}>
      <header style={{ display:'flex', gap:12, alignItems:'baseline', justifyContent:'space-between' }}>
        <div>
          <h1 style={{ margin: 0 }}>交易記錄 Trade Journal</h1>
          <div style={{ color:'#475569', fontSize: 13 }}>資料可手動同步到 GitHub（JSON in repo）。儀表板為「已實現損益」統計。</div>
        </div>
        <div style={{ display:'flex', gap: 8, alignItems:'center' }}>
          {pinEnabled && pin && unlocked && <button onClick={lock}>Lock</button>}
        </div>
      </header>

      {pinEnabled && pin && !unlocked && (
        <section style={{ marginTop: 12, padding: 12, border:'1px solid #e2e8f0', borderRadius: 8 }}>
          <b>已上鎖</b>
          <div style={{ display:'flex', gap: 8, marginTop: 8, alignItems:'center' }}>
            <input type="password" placeholder="輸入 PIN" value={pinInput} onChange={e=>setPinInput(e.target.value)} />
            <button onClick={tryUnlock}>Unlock</button>
          </div>
        </section>
      )}

      <section style={{ marginTop: 16, display:'grid', gridTemplateColumns:'repeat(4, 1fr)', gap: 12 }}>
        <Card title="已實現損益" value={fmt(stats.totalPnL)} suffix="" />
        <Card title="交易筆數(已結算)" value={fmt(stats.n)} />
        <Card title="勝率" value={stats.winRate === null ? '' : stats.winRate.toFixed(1)} suffix="%" />
        <Card title="最大回撤(已實現)" value={fmt(stats.maxDD)} />
      </section>

      <section style={{ marginTop: 16, display:'grid', gridTemplateColumns:'2fr 1fr', gap: 12 }}>
        <Panel title="Equity Curve（已實現損益累計）">
          <div style={{ width:'100%', height: 280 }}>
            <ResponsiveContainer>
              <LineChart data={stats.equity} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" hide />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="equity" stroke="#2563eb" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="品種貢獻（|PnL| Top）">
          <div style={{ width:'100%', height: 280 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" outerRadius={90}>
                  {pieData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.sign === 'WIN' ? '#16a34a' : '#dc2626'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div style={{ color:'#64748b', fontSize: 12 }}>*綠=賺、紅=賠（使用絕對值顯示占比）</div>
        </Panel>
      </section>

      <section style={{ marginTop: 16 }}>
        <Panel title="月損益（已實現）">
          <div style={{ width:'100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={stats.monthly}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="pnl" name="PnL" fill="#2563eb" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </section>

      <section style={{ marginTop: 16 }}>
        <Panel title="新增/編輯交易">
          <form onSubmit={submit} style={{ display:'grid', gridTemplateColumns:'repeat(6, 1fr)', gap: 8, alignItems:'end' }}>
            <Field label="日期">
              <input value={form.date} onChange={e=>setForm(f=>({...f, date:e.target.value}))} placeholder="YYYY-MM-DD" />
            </Field>
            <Field label="時間">
              <input value={form.time} onChange={e=>setForm(f=>({...f, time:e.target.value}))} placeholder="HH:MM" />
            </Field>
            <Field label="代號">
              <input value={form.ticker} onChange={e=>setForm(f=>({...f, ticker:e.target.value}))} placeholder="2330" />
            </Field>
            <Field label="名稱">
              <input value={form.name} onChange={e=>setForm(f=>({...f, name:e.target.value}))} placeholder="台積電" />
            </Field>
            <Field label="買/賣">
              <select value={form.side} onChange={e=>setForm(f=>({...f, side:e.target.value}))}>
                <option value="BUY">BUY</option>
                <option value="SELL">SELL</option>
              </select>
            </Field>
            <Field label="策略">
              <input value={form.strategy} onChange={e=>setForm(f=>({...f, strategy:e.target.value}))} placeholder="藏獒外掛..." />
            </Field>

            <Field label="價格">
              <input value={form.price} onChange={e=>setForm(f=>({...f, price:e.target.value}))} />
            </Field>
            <Field label="數量">
              <input value={form.qty} onChange={e=>setForm(f=>({...f, qty:e.target.value}))} />
            </Field>
            <Field label="手續費">
              <input value={form.fee} onChange={e=>setForm(f=>({...f, fee:e.target.value}))} />
            </Field>
            <Field label="交易稅">
              <input value={form.tax} onChange={e=>setForm(f=>({...f, tax:e.target.value}))} />
            </Field>
            <Field label="停損">
              <input value={form.stop_loss} onChange={e=>setForm(f=>({...f, stop_loss:e.target.value}))} />
            </Field>
            <Field label="停利">
              <input value={form.take_profit} onChange={e=>setForm(f=>({...f, take_profit:e.target.value}))} />
            </Field>

            <Field label="進場理由">
              <input value={form.reason_in} onChange={e=>setForm(f=>({...f, reason_in:e.target.value}))} />
            </Field>
            <Field label="出場理由">
              <input value={form.reason_out} onChange={e=>setForm(f=>({...f, reason_out:e.target.value}))} />
            </Field>
            <Field label="備註" span={2}>
              <input value={form.notes} onChange={e=>setForm(f=>({...f, notes:e.target.value}))} />
            </Field>

            <div style={{ gridColumn: 'span 6', display:'flex', gap: 8 }}>
              <button type="submit" disabled={pinEnabled && pin && !unlocked}>{form.id ? '更新' : '新增'}</button>
              <button type="button" onClick={resetForm} disabled={pinEnabled && pin && !unlocked}>清空</button>
              <button type="button" onClick={() => download('trades.csv', toCSV(trades))}>匯出 CSV</button>
              <label style={{ display:'inline-flex', alignItems:'center', gap: 8, border:'1px solid #e2e8f0', padding:'6px 10px', borderRadius: 6, cursor:'pointer' }}>
                匯入 CSV
                <input type="file" accept=".csv,text/csv" style={{ display:'none' }} onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  const txt = await f.text()
                  const imported = parseCSV(txt)
                  if (!imported.length) return alert('沒有讀到資料')
                  if (!confirm(`匯入 ${imported.length} 筆交易？（會與現有合併）`)) return
                  setTrades(prev => {
                    const next = [...prev, ...imported]
                    next.sort((a,b) => (b.date + b.time).localeCompare(a.date + a.time))
                    return next
                  })
                  e.target.value = ''
                }} />
              </label>
            </div>
          </form>
        </Panel>
      </section>

      <section style={{ marginTop: 16 }}>
        <Panel title="交易列表">
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr>
                  {['date','time','ticker','name','side','price','qty','fee','tax','strategy','notes',''].map(h => (
                    <th key={h} style={{ textAlign:'left', borderBottom:'1px solid #e2e8f0', padding:'8px 6px', fontSize: 12, color:'#334155' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {trades.map(t => (
                  <tr key={t.id}>
                    <td style={td}>{t.date}</td>
                    <td style={td}>{t.time}</td>
                    <td style={td}><b>{t.ticker}</b></td>
                    <td style={td}>{t.name}</td>
                    <td style={td}>{t.side}</td>
                    <td style={td}>{fmt(t.price)}</td>
                    <td style={td}>{fmt(t.qty)}</td>
                    <td style={td}>{fmt(t.fee)}</td>
                    <td style={td}>{fmt(t.tax)}</td>
                    <td style={td}>{t.strategy}</td>
                    <td style={td}>{t.notes}</td>
                    <td style={td}>
                      <div style={{ display:'flex', gap: 6 }}>
                        <button onClick={() => editTrade(t)} disabled={pinEnabled && pin && !unlocked}>Edit</button>
                        <button onClick={() => delTrade(t.id)} disabled={pinEnabled && pin && !unlocked}>Del</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {!trades.length && (
                  <tr><td style={{ padding: 10, color:'#64748b' }} colSpan={12}>尚無交易。先新增一筆試試看。</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </section>

      <section style={{ marginTop: 16, display:'grid', gridTemplateColumns:'1fr 1fr', gap: 12 }}>
        <Panel title="設定：PIN（簡易保護）">
          <div style={{ display:'flex', gap: 10, alignItems:'center', flexWrap:'wrap' }}>
            <label style={{ display:'flex', gap: 8, alignItems:'center' }}>
              <input type="checkbox" checked={pinEnabled} onChange={e => savePinSettings(e.target.checked, pin)} />
              啟用 PIN
            </label>
            <input type="password" placeholder="設定 PIN" value={pin} onChange={e => savePinSettings(pinEnabled, e.target.value)} style={{ minWidth: 160 }} />
            <span style={{ color:'#64748b', fontSize: 12 }}>提醒：這是前端簡易鎖，不是強安全。若要真加密，需要進一步做加密存檔。</span>
          </div>
        </Panel>

        <Panel title="同步：GitHub Repo（手動）">
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap: 8 }}>
            <Field label="owner"><input value={gh.owner} onChange={e=>setGh(g=>({...g, owner:e.target.value}))} /></Field>
            <Field label="repo"><input value={gh.repo} onChange={e=>setGh(g=>({...g, repo:e.target.value}))} /></Field>
            <Field label="path"><input value={gh.path} onChange={e=>setGh(g=>({...g, path:e.target.value}))} /></Field>
            <Field label="token (repo scope)"><input type="password" value={gh.token} onChange={e=>setGh(g=>({...g, token:e.target.value}))} /></Field>
          </div>
          <div style={{ display:'flex', gap: 8, marginTop: 10 }}>
            <button onClick={ghLoad}>從 GitHub 載入</button>
            <button onClick={ghSave}>存到 GitHub</button>
          </div>
          <div style={{ marginTop: 8, color:'#475569', fontSize: 12 }}>{gh.status}</div>
          <div style={{ marginTop: 8, color:'#64748b', fontSize: 12 }}>
            說明：這是最簡單可用的「跨裝置同步」。你需要建立一個 GitHub Personal Access Token（classic）並勾選 <code>repo</code> 權限。
            存檔會寫到 repo 的 <code>{gh.path}</code>。
          </div>
        </Panel>
      </section>

      <footer style={{ marginTop: 20, paddingTop: 12, borderTop:'1px solid #e2e8f0', color:'#64748b', fontSize: 12 }}>
        部署在 GitHub Pages。資料預設存在本機瀏覽器；同步為手動寫入 repo JSON。
      </footer>
    </div>
  )
}

function Card({ title, value, suffix }) {
  return (
    <div style={{ border:'1px solid #e2e8f0', borderRadius: 10, padding: 12 }}>
      <div style={{ color:'#64748b', fontSize: 12 }}>{title}</div>
      <div style={{ fontSize: 22, fontWeight: 700, marginTop: 6 }}>{value}{suffix ? <span style={{ fontSize: 14, marginLeft: 4, color:'#334155' }}>{suffix}</span> : null}</div>
    </div>
  )
}

function Panel({ title, children }) {
  return (
    <div style={{ border:'1px solid #e2e8f0', borderRadius: 10, padding: 12 }}>
      <div style={{ fontWeight: 700, marginBottom: 10 }}>{title}</div>
      {children}
    </div>
  )
}

function Field({ label, children, span }) {
  return (
    <label style={{ display:'block', gridColumn: span ? `span ${span}` : undefined }}>
      <div style={{ fontSize: 12, color:'#64748b', marginBottom: 4 }}>{label}</div>
      {children}
    </label>
  )
}

const td = { borderBottom:'1px solid #f1f5f9', padding:'8px 6px', fontSize: 13 }
