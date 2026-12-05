#!/usr/bin/env node
/** Rebuild public/library/manifest.json from files on disk.
 *  THSC entries are enriched from src/data/thsc-papers.json so IDs match
 *  catalogue viewnos (thsc-{viewno}-{slug}) used by Papers.tsx.
 */
import { writeFileSync, readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import path from 'node:path'

function slug(s) {
  return String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}
function kindOf(name) {
  return /sol|mark|guideline|answer/i.test(name)
    ? 'solutions'
    : /booklet|revision|gap|resource|notes|redo/i.test(name)
      ? 'notes'
      : 'exam'
}

const items = []
const catalogue = existsSync('src/data/thsc-papers.json')
  ? JSON.parse(readFileSync('src/data/thsc-papers.json', 'utf8'))
  : []

if (existsSync('public/library/nesa')) {
  for (const f of readdirSync('public/library/nesa')) {
    const m = f.match(/^(MA|ME1|ME2)-(\d+)-(exam|solutions)\.pdf$/)
    if (!m) continue
    const [, c, y, kind] = m
    items.push({
      id: `nesa-${c}-${y}-${kind}`,
      title: `${y} HSC ${c} ${kind === 'exam' ? 'Paper' : 'Marking guidelines'}`,
      course: c,
      kind,
      source: 'nesa',
      year: Number(y),
      path: `/library/nesa/${f}`,
      bytes: statSync(`public/library/nesa/${f}`).size,
      pairHint: `nesa-${c}-${y}-${kind === 'exam' ? 'solutions' : 'exam'}`,
    })
  }
}

function matchCatalogue(course, kind, year, base) {
  const baseSlug = slug(base)
  const pool = catalogue.filter(
    (p) => p.c === course && p.k === kind && (year == null || p.y === year),
  )
  // Prefer filename that contains year-school slug from sync: 2020-james-ruse-2020-w-sol
  let best = null
  let bestScore = 0
  for (const p of pool) {
    const schoolSlug = slug(p.s || '')
    const titleSlug = slug(p.t || '')
    let score = 0
    if (schoolSlug && baseSlug.includes(schoolSlug)) score += 5
    if (titleSlug && (baseSlug.includes(titleSlug.slice(0, 24)) || titleSlug.includes(baseSlug.slice(0, 24)))) score += 3
    if (p.sol && /w-sol|sol/.test(baseSlug)) score += 1
    if (score > bestScore) {
      bestScore = score
      best = p
    }
  }
  return bestScore >= 5 ? best : null
}

function walkThsc(dir) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) walkThsc(p)
    else if (name.endsWith('.pdf')) {
      const rel = '/' + p.replace(/^public\//, '')
      const parts = rel.split('/')
      // /library/thsc/MA/trial/2020-foo.pdf → course=MA, kind=trial
      const course = parts[3]
      const kind = parts[4]
      const base = name.replace(/\.pdf$/, '')
      const yearM = base.match(/^(\d+|na)-/)
      const year = yearM && yearM[1] !== 'na' ? Number(yearM[1]) : null
      const hit = matchCatalogue(course, kind, year, base)
      const id = hit ? `thsc-${hit.v}-${slug(hit.t)}` : `thsc-${slug(`${course}-${kind}-${base}`)}`
      const title = hit
        ? hit.s && String(hit.t).toLowerCase().includes(String(hit.s).toLowerCase())
          ? `${hit.y ?? ''} ${hit.t}`.trim()
          : `${hit.y ?? ''} ${hit.s} ${hit.t}`.trim()
        : base.replace(/-/g, ' ')
      items.push({
        id,
        title,
        course,
        kind: 'exam',
        source: 'thsc',
        year: hit?.y ?? year,
        school: hit?.s,
        path: rel,
        bytes: statSync(p).size,
        hasSolutions: Boolean(hit?.sol) || /w-sol|sol/.test(base),
        viewno: hit ? String(hit.v) : undefined,
        paperType: hit?.k || kind,
      })
    }
  }
}
if (existsSync('public/library/thsc')) walkThsc('public/library/thsc')

function walkDrive(dir, course, folderParts = []) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) walkDrive(p, course, [...folderParts, name])
    else if (name.endsWith('.pdf')) {
      const folder = folderParts.join('/') || 'root'
      items.push({
        id: `drive-${course}-${slug(`${folder}-${name}`)}`,
        title: name.replace(/\.pdf$/i, ''),
        course,
        kind: kindOf(name),
        source: 'drive',
        path: `/${p.replace(/^public\//, '')}`,
        bytes: statSync(p).size,
        folder,
      })
    }
  }
}
for (const c of ['MA', 'ME1', 'ME2']) {
  if (existsSync(`public/library/drive/${c}`)) walkDrive(`public/library/drive/${c}`, c)
}

// De-dupe by id (keep larger file)
const byId = new Map()
for (const it of items) {
  const prev = byId.get(it.id)
  if (!prev || (it.bytes ?? 0) >= (prev.bytes ?? 0)) byId.set(it.id, it)
}
const unique = [...byId.values()]

writeFileSync(
  'public/library/manifest.json',
  JSON.stringify({ version: 1, updated: new Date().toISOString(), items: unique }, null, 2),
)
console.log('manifest', unique.length, {
  nesa: unique.filter((i) => i.source === 'nesa').length,
  thsc: unique.filter((i) => i.source === 'thsc').length,
  drive: unique.filter((i) => i.source === 'drive').length,
  thscMatched: unique.filter((i) => i.source === 'thsc' && i.viewno).length,
})
