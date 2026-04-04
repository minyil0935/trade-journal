import { execSync } from 'node:child_process'
import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

function sh(cmd) {
  execSync(cmd, { stdio: 'inherit' })
}

// build
sh('npm run build')

// ensure dist contains /reports
mkdirSync('dist/reports', { recursive: true })
copyFileSync('reports/index.json', 'dist/reports/index.json')

// copy all reports/*.json (except index.json) into dist/reports
import { readdirSync } from 'node:fs'
for (const f of readdirSync('reports')) {
  if (!f.endsWith('.json')) continue
  if (f === 'index.json') continue
  copyFileSync(join('reports', f), join('dist', 'reports', f))
}

// deploy
sh('gh-pages -d dist')
