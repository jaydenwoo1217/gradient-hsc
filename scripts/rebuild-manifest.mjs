#!/usr/bin/env node
/** Rebuild public/library/manifest.json from files on disk. */
import { writeFileSync, readdirSync, statSync, existsSync } from 'node:fs'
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

function walkThsc(dir) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) walkThsc(p)
    else if (name.endsWith('.pdf')) {
      const rel = p.replace(/^public/, '')
      const parts = rel.split('/')
      const course = parts[3]
      const base = name.replace(/\.pdf$/, '')
      const yearM = base.match(/^(\d+|na)-/)
      const year = yearM && yearM[1] !== 'na' ? Number(yearM[1]) : null
      items.push({
        id: `thsc-${slug(`${course}-${parts[4]}-${base}`)}`,
        title: base.replace(/-/g, ' '),
        course,
        kind: 'exam',
        source: 'thsc',
        year,
        path: rel,
        bytes: statSync(p).size,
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

writeFileSync(
  'public/library/manifest.json',
  JSON.stringify({ version: 1, updated: new Date().toISOString(), items }, null, 2),
)
console.log('manifest', items.length, {
  nesa: items.filter((i) => i.source === 'nesa').length,
  thsc: items.filter((i) => i.source === 'thsc').length,
  drive: items.filter((i) => i.source === 'drive').length,
})
