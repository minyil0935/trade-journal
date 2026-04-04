// Simple report store: fetch report JSONs committed in repo under /reports
// GitHub Pages serves these files as static assets.

export async function listReports() {
  // For MVP: hardcode list file. You can later auto-generate this in GitHub Actions.
  const r = await fetch('./reports/index.json', { cache: 'no-store' })
  if (!r.ok) throw new Error('Cannot load reports index')
  const j = await r.json()
  return j.reports || []
}

export async function loadReport(date) {
  const r = await fetch(`./reports/${date}.json`, { cache: 'no-store' })
  if (!r.ok) throw new Error(`Cannot load report ${date}`)
  return await r.json()
}
