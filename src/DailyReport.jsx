import React, { useEffect, useMemo, useState } from 'react'
import { listReports, loadReport } from './reportStore'

const styles = {
  page: {
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Noto Sans, Arial',
    padding: 16,
    maxWidth: 1200,
    margin: '0 auto',
    color: '#0f172a',
  },
  topbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 12,
    flexWrap: 'wrap',
  },
  h1: { margin: 0, fontSize: 22 },
  sub: { color: '#475569', fontSize: 13, marginTop: 4 },
  grid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 12,
    marginTop: 12,
  },
  grid3: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: 12,
    marginTop: 12,
  },
  card: {
    border: '1px solid #e2e8f0',
    borderRadius: 10,
    padding: 12,
    background: 'white',
  },
  cardTitle: { fontWeight: 700, marginBottom: 8 },
  pillRow: { display: 'flex', gap: 8, flexWrap: 'wrap' },
  pill: (tone) => ({
    padding: '4px 10px',
    borderRadius: 999,
    fontSize: 12,
    border: '1px solid #e2e8f0',
    background: tone === 'pos' ? '#ecfdf5' : tone === 'neg' ? '#fef2f2' : '#f8fafc',
    color: tone === 'pos' ? '#166534' : tone === 'neg' ? '#991b1b' : '#334155',
  }),
  tableWrap: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th: { textAlign: 'left', borderBottom: '1px solid #e2e8f0', padding: '8px 6px', fontSize: 12, color: '#334155', whiteSpace: 'nowrap' },
  td: { borderBottom: '1px solid #f1f5f9', padding: '8px 6px', verticalAlign: 'top', whiteSpace: 'nowrap' },
  mono: { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace' },
  hint: { color: '#64748b', fontSize: 12, marginTop: 8, lineHeight: 1.5 },
  small: { color: '#64748b', fontSize: 12 },
  input: { width: '100%', padding: '8px 10px', border: '1px solid #e2e8f0', borderRadius: 8 },
  select: { padding: '8px 10px', border: '1px solid #e2e8f0', borderRadius: 8, background: 'white' },
}

function fmt(n, digits = 2) {
  if (n === null || n === undefined || Number.isNaN(n)) return ''
  const x = Number(n)
  return x.toLocaleString('en-US', { maximumFractionDigits: digits })
}

function pctDiff(a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null
  return ((a - b) / b) * 100
}

function toneFromPct(p) {
  if (p === null) return 'neu'
  if (p >= 0) return 'pos'
  return 'neg'
}

function useResponsiveColumns() {
  const [isMobile, setIsMobile] = React.useState(false)
  React.useEffect(() => {
    const m = window.matchMedia('(max-width: 760px)')
    const onChange = () => setIsMobile(m.matches)
    onChange()
    m.addEventListener('change', onChange)
    return () => m.removeEventListener('change', onChange)
  }, [])
  return isMobile
}

export default function DailyReport() {
  const isMobile = useResponsiveColumns()

  const [reports, setReports] = useState([])
  const [selectedDate, setSelectedDate] = useState('')
  const [report, setReport] = useState(null)
  const [filter, setFilter] = useState('')
  const [selectedTicker, setSelectedTicker] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    ;(async () => {
      try {
        setStatus('Loading reports...')
        const items = await listReports()
        setReports(items)
        const hashDate = (window.location.hash.match(/date=(\d{4}-\d{2}-\d{2})/) || [])[1]
        const initDate = hashDate || (items[0]?.date || '')
        setSelectedDate(initDate)
        setStatus('')
      } catch (e) {
        setStatus(`Failed: ${e.message}`)
      }
    })()
  }, [])

  useEffect(() => {
    if (!selectedDate) return
    ;(async () => {
      try {
        setStatus('Loading report...')
        const j = await loadReport(selectedDate)
        setReport(j)
        setStatus('')
      } catch (e) {
        setStatus(`Failed: ${e.message}`)
      }
    })()
  }, [selectedDate])

  const rows = useMemo(() => {
    const levels = report?.levels || []
    const f = filter.trim().toUpperCase()
    return levels
      .map(r => {
        const distToBreakout = pctDiff(r.breakout, r.close)
        const distToInvalid = pctDiff(r.close, r.invalidation)
        return { ...r, distToBreakout, distToInvalid }
      })
      .filter(r => {
        if (!f) return true
        return String(r.ticker).includes(f) || String(r.name || '').includes(f) || String(r.group || '').includes(f)
      })
  }, [report, filter])

  const meta = report || { reportDate: '', dataDate: '' }

  return (
    <div style={styles.page}>
      <style>
        {`
          @media (max-width: 760px) {
            .grid2 { grid-template-columns: 1fr !important; }
            .grid3 { grid-template-columns: 1fr !important; }
          }
          button { padding: 8px 10px; border: 1px solid #e2e8f0; border-radius: 8px; background: #fff; cursor: pointer; }
          button:active { transform: translateY(1px); }
          input, select { font: inherit; }
        `}
      </style>

      <div style={styles.topbar}>
        <div>
          <h1 style={styles.h1}>日報表｜台股操作重點</h1>
          <div style={styles.sub}>
            報告日：<span style={styles.mono}>{meta.reportDate || '-'}</span>　｜　資料基準日：<span style={styles.mono}>{meta.dataDate || '-'}</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button onClick={() => window.print()}>列印 / 存成 PDF</button>
          <a href="#/" style={{ ...styles.small, textDecoration: 'none', border: '1px solid #e2e8f0', padding: '8px 10px', borderRadius: 8 }}>回到交易記錄</a>
        </div>
      </div>

      <div className="grid2" style={styles.grid2}>
        <Card title="市場收盤（US / TW）">
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>美股三大指數</div>
              <IndexTable rows={report?.market?.us || []} />
            </div>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>台股</div>
              <IndexTable rows={report?.market?.tw || []} />
            </div>
          </div>
          <div style={styles.hint}>資料來源：Yahoo Finance chart API（symbol：^GSPC/^DJI/^IXIC/^TWII）。</div>
        </Card>

        <Card title="選擇歷史日報">
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <select style={styles.select} value={selectedDate} onChange={e => setSelectedDate(e.target.value)}>
              {reports.map(r => (
                <option key={r.date} value={r.date}>{r.date}</option>
              ))}
            </select>
            <span style={styles.small}>{reports.find(r => r.date === selectedDate)?.title || ''}</span>
          </div>
          <div style={styles.hint}>歷史日報存放於 GitHub repo 的 <span style={styles.mono}>/reports</span> 目錄；只要新增檔案就會永久留存。</div>
          {status ? <div style={{ ...styles.hint, color: '#991b1b' }}>{status}</div> : null}
        </Card>

        <Card title="今日/下週最重要驅動（摘要）">
          <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            <li>美國非農 / 失業率 → 牽動降息預期、10Y、DXY、科技估值</li>
            <li>10Y 殖利率 + DXY → 外資風向（台股電子波動核心）</li>
            <li>關稅（金屬）→ 鋼鐵/金屬加工事件驅動，但留意題材退潮</li>
          </ol>
          <div style={styles.hint}>操作提醒：本頁的「突破/失效」皆以<strong>收盤價</strong>判定，避免盤中洗出。</div>
        </Card>
      </div>

      <div style={{ marginTop: 12 }}>
        <Card title="盤勢重點摘要（US + TW）">
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>美股</div>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                {(report?.summary?.us || []).map((x,i)=>(<li key={i}>{x}</li>))}
              </ul>
            </div>
            <div>
              <div style={{ fontWeight: 700, marginBottom: 6 }}>台股</div>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                {(report?.summary?.tw || []).map((x,i)=>(<li key={i}>{x}</li>))}
              </ul>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid3" style={styles.grid3}>
        {(report?.news || []).map((n) => (
          <Card key={n.title} title={n.title}>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 10 }}>
              <div>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>美股</div>
                <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                  {(n.impact_us || []).map((x, i) => <li key={i}>{x}</li>)}
                </ul>
              </div>
              <div>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>台股</div>
                <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
                  {(n.impact_tw || []).map((x, i) => <li key={i}>{x}</li>)}
                </ul>
              </div>
            </div>
            <div style={{ marginTop: 10 }}>
              <div style={{ ...styles.small, marginBottom: 6 }}>要盯的指標</div>
              <div style={styles.pillRow}>
                {(n.watch || []).map(w => <span key={w} style={styles.pill('neu')}>{w}</span>)}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div style={{ marginTop: 12 }}>
        <Card title="情境式交易計畫（波段/偏穩健）">
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr', gap: 10 }}>
            {(report?.plan || []).map(p => (
              <div key={p.scenario} style={{ border: '1px solid #f1f5f9', borderRadius: 10, padding: 10 }}>
                <div style={{ fontWeight: 700 }}>{p.scenario}</div>
                <div style={{ marginTop: 6, lineHeight: 1.6 }}>{p.action}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div style={{ marginTop: 12 }}>
        <Card title="候選清單：突破/失效價位">
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ minWidth: 220, flex: 1 }}>
              <input style={styles.input} placeholder="搜尋：代號 / 名稱 / 族群" value={filter} onChange={e => setFilter(e.target.value)} />
            </div>
            <span style={styles.pill('neu')}>突破價＝max(平台高,20MA)*1.01</span>
            <span style={styles.pill('neu')}>失效價＝min(平台低,20MA)*0.99</span>
          </div>

          <div style={{ marginTop: 10, ...styles.tableWrap }}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>族群</th>
                  <th style={styles.th}>代號</th>
                  <th style={styles.th}>名稱</th>
                  <th style={styles.th}>收盤</th>
                  <th style={styles.th}>20MA</th>
                  <th style={styles.th}>60MA</th>
                  <th style={styles.th}>平台高(60D)</th>
                  <th style={styles.th}>平台低(60D)</th>
                  <th style={styles.th}>突破價(收盤≥)</th>
                  <th style={styles.th}>距離突破(%)</th>
                  <th style={styles.th}>失效價(收盤≤)</th>
                  <th style={styles.th}>距離失效(%)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr
                    key={r.ticker}
                    onClick={() => setSelectedTicker(r.ticker)}
                    style={{ background: selectedTicker === r.ticker ? '#fff7ed' : 'transparent', cursor: 'pointer' }}
                  >
                    <td style={styles.td}>{r.group}</td>
                    <td style={{ ...styles.td, ...styles.mono, fontWeight: 700 }}>{r.ticker}</td>
                    <td style={styles.td}>{r.name}</td>
                    <td style={styles.td}>{fmt(r.close)}</td>
                    <td style={styles.td}>{fmt(r.ma20)}</td>
                    <td style={styles.td}>{fmt(r.ma60)}</td>
                    <td style={styles.td}>{fmt(r.platform_high_60)}</td>
                    <td style={styles.td}>{fmt(r.platform_low_60)}</td>
                    <td style={{ ...styles.td, fontWeight: 700 }}>{fmt(r.breakout)}</td>
                    <td style={styles.td}>
                      <span style={styles.pill(toneFromPct(-r.distToBreakout))}>
                        {r.distToBreakout === null ? '' : fmt(r.distToBreakout, 2)}
                      </span>
                    </td>
                    <td style={{ ...styles.td, fontWeight: 700 }}>{fmt(r.invalidation)}</td>
                    <td style={styles.td}>
                      <span style={styles.pill(toneFromPct(r.distToInvalid))}>
                        {r.distToInvalid === null ? '' : fmt(r.distToInvalid, 2)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={styles.hint}>
            <div><b>小技巧：</b>點選任一列可高亮，方便追蹤同一檔。</div>
            <div style={{ marginTop: 6 }}><b>解讀提示：</b></div>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.6 }}>
              <li>距離突破(%)＝(突破價-收盤)/收盤。數字越小表示越接近「可做」；但仍需搭配量能與大盤情境。</li>
              <li>距離失效(%)＝(收盤-失效價)/失效價。數字越小表示越靠近風控線，需控管部位。</li>
            </ul>
          </div>
        </Card>
      </div>

      <div style={{ marginTop: 14, ...styles.small }}>
        Repo 留存：每新增一個 <span style={styles.mono}>reports/YYYY-MM-DD.json</span> 檔案，就會在此頁可選取瀏覽。
      </div>
    </div>
  )
}

function Card({ title, children }) {
  return (
    <div style={styles.card}>
      <div style={styles.cardTitle}>{title}</div>
      {children}
    </div>
  )
}


function IndexTable({ rows }) {
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr>
            <th style={styles.th}>指數</th>
            <th style={styles.th}>日期</th>
            <th style={styles.th}>收盤</th>
            <th style={styles.th}>漲跌</th>
            <th style={styles.th}>漲跌幅</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const pos = (r.chg || 0) >= 0
            const color = pos ? '#166534' : '#991b1b'
            return (
              <tr key={r.symbol}>
                <td style={styles.td}><b>{r.name}</b> <span style={styles.small}>({r.symbol})</span></td>
                <td style={{ ...styles.td, ...styles.mono }}>{r.date}</td>
                <td style={styles.td}>{fmt(r.close, 2)}</td>
                <td style={{ ...styles.td, color }}>{pos ? '+' : ''}{fmt(r.chg, 2)}</td>
                <td style={{ ...styles.td, color }}>{pos ? '+' : ''}{fmt(r.pct, 2)}%</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
