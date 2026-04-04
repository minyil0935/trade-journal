import React, { useMemo, useState } from 'react'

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
}

const DEFAULT_META = {
  reportDate: '2026-04-04',
  dataDate: '2026-04-02',
  focus: '台股操作',
}

const NEWS_BULLETS = [
  {
    title: '美國 3 月非農就業 / 失業率（宏觀核心）',
    impact: [
      '非農強、失業率低 → 殖利率易上、科技股估值承壓；台股電子波動變大',
      '非農弱、失業率升 → 降息預期升；但也要留意景氣轉弱疑慮',
    ],
    watch: ['10Y 殖利率', 'DXY', 'Nasdaq', 'SOX'],
  },
  {
    title: '川普政府調整關稅：鋼/鋁/銅衍生品 25%，基礎金屬 50%維持',
    impact: [
      '偏事件驅動：鋼鐵/金屬加工可能被點火，但易一日行情',
      '成本轉嫁能力與報價走勢是關鍵',
    ],
    watch: ['銅價', '鋼鐵報價', '族群量能'],
  },
  {
    title: '特斯拉交車不如預期、股價走弱（EV 情緒逆風）',
    impact: ['車用/EV 供應鏈短線情緒偏空，避免追高，挑非單一客戶或等止跌。'],
    watch: ['TSLA', 'EV 供應鏈強弱分歧'],
  },
]

const TRADE_PLAN = [
  {
    scenario: 'A：利率下、科技強',
    action: '主軸做 AI/半導體強勢股；以「收盤不破關鍵均線」續抱，破了分批退。',
  },
  {
    scenario: 'B：利率上、科技弱',
    action: '降風險：減碼高波動電子，轉現金/低波動/高股息或等待轉強再進。',
  },
  {
    scenario: 'C：金屬族群放量，但大盤偏弱',
    action: '只做短打，不追；用「收盤跌回前高/20MA」當撤退條件。',
  },
]

const GROUPS = [
  { group: '鋼鐵/原物料', tickers: ['2002', '2027', '2031', '2014', '9958'] },
  { group: '金屬/機械（混合）', tickers: ['1536', '1560', '1605', '1301', '1303'] },
  { group: 'AI/半導體', tickers: ['2330', '2317', '2382', '3231', '2376'] },
  { group: 'EV/車用（含防守替代）', tickers: ['2308', '3211', '3665', '3005', '1513'] },
]

const TICKER_INFO = {
  '2002': { name: '中鋼', group: '鋼鐵/原物料' },
  '2027': { name: '大成鋼', group: '鋼鐵/原物料' },
  '2031': { name: '新光鋼', group: '鋼鐵/原物料' },
  '2014': { name: '中鴻', group: '鋼鐵/原物料' },
  '9958': { name: '世紀鋼', group: '鋼鐵/原物料' },

  '1536': { name: '和大', group: '金屬/機械（混合）' },
  '1560': { name: '中砂', group: '金屬/機械（混合）' },
  '1605': { name: '華新', group: '金屬/機械（混合）' },
  '1301': { name: '台塑', group: '金屬/機械（混合）' },
  '1303': { name: '南亞', group: '金屬/機械（混合）' },

  '2330': { name: '台積電', group: 'AI/半導體' },
  '2317': { name: '鴻海', group: 'AI/半導體' },
  '2382': { name: '廣達', group: 'AI/半導體' },
  '3231': { name: '緯創', group: 'AI/半導體' },
  '2376': { name: '技嘉', group: 'AI/半導體' },

  '2308': { name: '台達電', group: 'EV/車用（含防守替代）' },
  '3211': { name: '順達', group: 'EV/車用（含防守替代）' },
  '3665': { name: '貿聯-KY', group: 'EV/車用（含防守替代）' },
  '3005': { name: '神基', group: 'EV/車用（含防守替代）' },
  '1513': { name: '中興電', group: 'EV/車用（含防守替代）' },
}

const LEVELS = [
  { ticker: '2002', close: 19.5, ma20: 19.305, ma60: 19.628333, ph: 21.6, pl: 18.45, breakout: 21.816, invalid: 18.2655 },
  { ticker: '2027', close: 38.4, ma20: 37.0375, ma60: 36.953333, ph: 41.1, pl: 34.8, breakout: 41.511, invalid: 34.452 },
  { ticker: '2031', close: 40.1, ma20: 39.5375, ma60: 39.081667, ph: 41.3, pl: 37.0, breakout: 41.713, invalid: 36.63 },
  { ticker: '2014', close: 18.3, ma20: 18.0975, ma60: 17.580833, ph: 20.9, pl: 15.4, breakout: 21.109, invalid: 15.246 },
  { ticker: '9958', close: 103.0, ma20: 122.625, ma60: 130.941667, ph: 151.0, pl: 112.0, breakout: 152.51, invalid: 110.88 },

  { ticker: '1536', close: 47.95, ma20: 51.565, ma60: 57.103333, ph: 67.8, pl: 48.9, breakout: 68.478, invalid: 48.411 },
  { ticker: '1560', close: 443.0, ma20: 458.75, ma60: 440.575, ph: 543.0, pl: 368.5, breakout: 548.43, invalid: 364.815 },
  { ticker: '1605', close: 30.1, ma20: 31.6425, ma60: 35.676667, ph: 46.5, pl: 29.55, breakout: 46.965, invalid: 29.2545 },
  { ticker: '1301', close: 45.9, ma20: 46.8125, ma60: 45.451667, ph: 54.8, pl: 37.9, breakout: 55.348, invalid: 37.521 },
  { ticker: '1303', close: 77.1, ma20: 79.16, ma60: 75.576667, ph: 96.5, pl: 55.1, breakout: 97.465, invalid: 54.549 },

  { ticker: '2330', close: 1810.0, ma20: 1844.0, ma60: 1796.916667, ph: 2025.0, pl: 1495.0, breakout: 2045.25, invalid: 1480.05 },
  { ticker: '2317', close: 193.0, ma20: 205.0, ma60: 219.841667, ph: 253.5, pl: 187.5, breakout: 256.035, invalid: 185.625 },
  { ticker: '2382', close: 284.5, ma20: 285.9, ma60: 283.141667, ph: 302.0, pl: 260.5, breakout: 305.02, invalid: 257.895 },
  { ticker: '3231', close: 125.0, ma20: 129.0, ma60: 135.125, ph: 161.0, pl: 122.5, breakout: 162.61, invalid: 121.275 },
  { ticker: '2376', close: 228.0, ma20: 232.925, ma60: 235.25, ph: 259.0, pl: 206.5, breakout: 261.59, invalid: 204.435 },

  { ticker: '2308', close: 1430.0, ma20: 1417.5, ma60: 1253.85, ph: 1565.0, pl: 950.0, breakout: 1580.65, invalid: 940.5 },
  { ticker: '3211', close: 332.0, ma20: 323.525, ma60: 312.041667, ph: 382.0, pl: 274.0, breakout: 385.82, invalid: 271.26 },
  { ticker: '3665', close: 1915.0, ma20: 1742.75, ma60: 1527.833333, ph: 1930.0, pl: 1245.0, breakout: 1949.3, invalid: 1232.55 },
  { ticker: '3005', close: 98.7, ma20: 121.445, ma60: 117.398333, ph: 139.5, pl: 96.3, breakout: 140.895, invalid: 95.337 },
  { ticker: '1513', close: 144.0, ma20: 154.475, ma60: 160.058333, ph: 189.0, pl: 142.5, breakout: 190.89, invalid: 141.075 },
]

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
  const [meta, setMeta] = useState(DEFAULT_META)
  const [filter, setFilter] = useState('')

  const rows = useMemo(() => {
    const f = filter.trim().toUpperCase()
    return LEVELS
      .map(r => {
        const info = TICKER_INFO[r.ticker] || { name: '', group: '' }
        const distToBreakout = pctDiff(r.breakout, r.close)
        const distToInvalid = pctDiff(r.close, r.invalid)
        return {
          ...r,
          name: info.name,
          group: info.group,
          distToBreakout,
          distToInvalid,
        }
      })
      .filter(r => {
        if (!f) return true
        return r.ticker.includes(f) || (r.name || '').includes(f) || (r.group || '').includes(f)
      })
  }, [filter])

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
          <div style={styles.sub}>報告日：<span style={styles.mono}>{meta.reportDate}</span>　｜　資料基準日：<span style={styles.mono}>{meta.dataDate}</span></div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button onClick={() => window.print()}>列印 / 存成 PDF</button>
          <a href="#/" style={{ ...styles.small, textDecoration: 'none', border: '1px solid #e2e8f0', padding: '8px 10px', borderRadius: 8 }}>回到交易記錄</a>
        </div>
      </div>

      <div className="grid2" style={styles.grid2}>
        <Card title="今日/下週最重要驅動（摘要）">
          <ol style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            <li>美國非農 / 失業率 → 牽動降息預期、10Y、DXY、科技估值</li>
            <li>10Y 殖利率 + DXY → 外資風向（台股電子波動核心）</li>
            <li>關稅（金屬）→ 鋼鐵/金屬加工事件驅動，但留意題材退潮</li>
          </ol>
          <div style={styles.hint}>操作提醒：本頁的「突破/失效」皆以<strong>收盤價</strong>判定，避免盤中洗出。</div>
        </Card>

        <Card title="自訂欄位（可改報告日/資料日）">
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 8 }}>
            <Field label="報告日">
              <input style={styles.input} value={meta.reportDate} onChange={e => setMeta(m => ({ ...m, reportDate: e.target.value }))} />
            </Field>
            <Field label="資料基準日">
              <input style={styles.input} value={meta.dataDate} onChange={e => setMeta(m => ({ ...m, dataDate: e.target.value }))} />
            </Field>
          </div>
          <div style={styles.hint}>若你之後要自動更新資料日與價位，我也可以把這頁改成：從 GitHub 的 JSON 讀取每日更新檔。</div>
        </Card>
      </div>

      <div className="grid3" style={styles.grid3}>
        {NEWS_BULLETS.map((n) => (
          <Card key={n.title} title={n.title}>
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
              {n.impact.map((x, i) => <li key={i}>{x}</li>)}
            </ul>
            <div style={{ marginTop: 10 }}>
              <div style={{ ...styles.small, marginBottom: 6 }}>要盯的指標</div>
              <div style={styles.pillRow}>
                {n.watch.map(w => <span key={w} style={styles.pill('neu')}>{w}</span>)}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div style={{ marginTop: 12 }}>
        <Card title="情境式交易計畫（波段/偏穩健）">
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr 1fr', gap: 10 }}>
            {TRADE_PLAN.map(p => (
              <div key={p.scenario} style={{ border: '1px solid #f1f5f9', borderRadius: 10, padding: 10 }}>
                <div style={{ fontWeight: 700 }}>{p.scenario}</div>
                <div style={{ marginTop: 6, lineHeight: 1.6 }}>{p.action}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div style={{ marginTop: 12 }}>
        <Card title="候選清單：突破/失效價位（以 2026-04-02 收盤資料計算）">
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
                  <tr key={r.ticker}>
                    <td style={styles.td}>{r.group}</td>
                    <td style={{ ...styles.td, ...styles.mono, fontWeight: 700 }}>{r.ticker}</td>
                    <td style={styles.td}>{r.name}</td>
                    <td style={styles.td}>{fmt(r.close)}</td>
                    <td style={styles.td}>{fmt(r.ma20)}</td>
                    <td style={styles.td}>{fmt(r.ma60)}</td>
                    <td style={styles.td}>{fmt(r.ph)}</td>
                    <td style={styles.td}>{fmt(r.pl)}</td>
                    <td style={{ ...styles.td, fontWeight: 700 }}>{fmt(r.breakout)}</td>
                    <td style={styles.td}>
                      <span style={styles.pill(toneFromPct(-r.distToBreakout))}>
                        {r.distToBreakout === null ? '' : fmt(r.distToBreakout, 2)}
                      </span>
                    </td>
                    <td style={{ ...styles.td, fontWeight: 700 }}>{fmt(r.invalid)}</td>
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
            <div><b>解讀提示：</b></div>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.6 }}>
              <li>距離突破(%)＝(突破價-收盤)/收盤。數字越小表示越接近「可做」；但仍需搭配量能與大盤情境。</li>
              <li>距離失效(%)＝(收盤-失效價)/失效價。數字越小表示越靠近風控線，需控管部位。</li>
            </ul>
          </div>
        </Card>
      </div>

      <div style={{ marginTop: 14, ...styles.small }}>
        Repo 同步：本頁為靜態日報範本（可列印）。若你要「每天自動更新數據→產出日報→自動部署」，我可以再加 GitHub Actions + JSON 資料檔流程。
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

function Field({ label, children }) {
  return (
    <label style={{ display: 'block' }}>
      <div style={{ fontSize: 12, color: '#64748b', marginBottom: 4 }}>{label}</div>
      {children}
    </label>
  )
}
