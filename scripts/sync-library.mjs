#!/usr/bin/env node
/**
 * Sync papers into public/library/ (repo-hosted, private repo authorized).
 * - NESA official PDFs from nsw.gov.au
 * - THSC papers via thsconline.net fragment API (gzip → PDF)
 * Writes/updates public/library/manifest.json
 *
 * Usage:
 *   node scripts/sync-library.mjs --nesa
 *   node scripts/sync-library.mjs --thsc --years=2020-2025 --limit=50
 *   node scripts/sync-library.mjs --thsc --all   # large; use Git LFS
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { createGunzip } from 'node:zlib'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { createWriteStream } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LIB = path.join(ROOT, 'public', 'library')
const MANIFEST = path.join(LIB, 'manifest.json')
const HDR = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  Referer: 'https://thsconline.github.io/',
  Origin: 'https://thsconline.github.io',
  Accept: '*/*',
}

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=')
    return [k, v ?? true]
  }),
)

function loadManifest() {
  if (!existsSync(MANIFEST)) return { version: 1, updated: null, items: [] }
  return JSON.parse(readFileSync(MANIFEST, 'utf8'))
}
function saveManifest(m) {
  m.updated = new Date().toISOString()
  mkdirSync(LIB, { recursive: true })
  writeFileSync(MANIFEST, JSON.stringify(m, null, 2))
}
function slug(s) {
  return String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}

async function fetchBuf(url) {
  const res = await fetch(url, { headers: HDR })
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`)
  return Buffer.from(await res.arrayBuffer())
}

async function syncNesa(manifest) {
  const nesa = JSON.parse(readFileSync(path.join(ROOT, 'src/data/nesa-papers.json'), 'utf8'))
  const dir = path.join(LIB, 'nesa')
  mkdirSync(dir, { recursive: true })
  for (const p of nesa) {
    for (const [kind, url] of [
      ['exam', p.paper],
      ['solutions', p.mg],
    ]) {
      const id = `nesa-${p.c}-${p.y}-${kind}`
      const rel = `nesa/${p.c}-${p.y}-${kind}.pdf`
      const out = path.join(LIB, rel)
      if (existsSync(out) && !args.force) {
        if (!manifest.items.find((i) => i.id === id)) {
          manifest.items.push({
            id,
            title: `${p.y} HSC ${p.c} ${kind === 'exam' ? 'Paper' : 'Marking guidelines'}`,
            course: p.c,
            kind,
            source: 'nesa',
            year: p.y,
            path: `/library/${rel}`,
            pairHint: `nesa-${p.c}-${p.y}-${kind === 'exam' ? 'solutions' : 'exam'}`,
          })
        }
        continue
      }
      process.stdout.write(`NESA ${rel}… `)
      try {
        const buf = await fetchBuf(url)
        writeFileSync(out, buf)
        console.log(`${(buf.length / 1024).toFixed(0)} KB`)
        manifest.items = manifest.items.filter((i) => i.id !== id)
        manifest.items.push({
          id,
          title: `${p.y} HSC ${p.c} ${kind === 'exam' ? 'Paper' : 'Marking guidelines'}`,
          course: p.c,
          kind,
          source: 'nesa',
          year: p.y,
          path: `/library/${rel}`,
          bytes: buf.length,
          pairHint: `nesa-${p.c}-${p.y}-${kind === 'exam' ? 'solutions' : 'exam'}`,
        })
      } catch (e) {
        console.log('FAIL', e.message)
      }
    }
  }
}

async function downloadThsc(viewno, title) {
  const API = 'https://www.thsconline.net/api/v1'
  const meta = JSON.parse((await fetchBuf(`${API}/getmetadata/${encodeURIComponent(viewno)}/${encodeURIComponent(title)}`)).toString())
  if (meta.error) throw new Error(meta.error)
  const n = Number(meta.fragmentCount)
  const parts = []
  for (let i = 0; i < n; i++) {
    parts.push(await fetchBuf(`${API}/getfragment/${encodeURIComponent(viewno)}/${encodeURIComponent(title)}/${i}`))
  }
  const gzipped = Buffer.concat(parts)
  // gunzip
  const { gunzipSync } = await import('node:zlib')
  const pdf = gunzipSync(gzipped)
  if (pdf.subarray(0, 5).toString() !== '%PDF-') throw new Error('Not a PDF')
  return { pdf, originalFileName: meta.originalFileName || `${title}.pdf` }
}

async function syncThsc(manifest) {
  const catalogue = JSON.parse(readFileSync(path.join(ROOT, 'src/data/thsc-papers.json'), 'utf8'))
  let years = null
  if (args.years) {
    const [a, b] = String(args.years).split('-').map(Number)
    years = [a, b || a]
  }
  const limit = args.limit ? Number(args.limit) : args.all ? Infinity : 40
  let list = catalogue.filter((p) => p.y)
  if (years) list = list.filter((p) => p.y >= years[0] && p.y <= years[1])
  if (args.course) {
    const courses = String(args.course)
      .split(',')
      .map((c) => c.trim().toUpperCase())
    list = list.filter((p) => courses.includes(String(p.c).toUpperCase()))
  }
  // Prefer papers not already on disk so repeat syncs fill gaps
  list = list.sort((a, b) => (b.y ?? 0) - (a.y ?? 0) || a.c.localeCompare(b.c))
  if (!args.force) {
    const missing = list.filter((p) => {
      const rel = `thsc/${p.c}/${p.k}/${p.y ?? 'na'}-${slug(p.t)}.pdf`
      return !existsSync(path.join(LIB, rel))
    })
    if (missing.length) list = missing
  }
  list = list.slice(0, limit)
  const dir = path.join(LIB, 'thsc')
  mkdirSync(dir, { recursive: true })
  let ok = 0
  let fail = 0
  for (const p of list) {
    const id = `thsc-${p.v}-${slug(p.t)}`
    const rel = `thsc/${p.c}/${p.k}/${p.y ?? 'na'}-${slug(p.t)}.pdf`
    const out = path.join(LIB, rel)
    mkdirSync(path.dirname(out), { recursive: true })
    if (existsSync(out) && !args.force) {
      if (!manifest.items.find((i) => i.id === id)) {
        manifest.items.push({
          id,
          title: `${p.y ?? ''} ${p.s} ${p.t}`.trim(),
          course: p.c,
          kind: p.sol ? 'exam' : 'exam',
          source: 'thsc',
          year: p.y,
          school: p.s,
          path: `/library/${rel}`,
          hasSolutions: Boolean(p.sol),
        })
      }
      ok++
      continue
    }
    process.stdout.write(`THSC ${p.c} ${p.y} ${p.t.slice(0, 40)}… `)
    try {
      const { pdf } = await downloadThsc(String(p.v), p.t)
      writeFileSync(out, pdf)
      console.log(`${(pdf.length / 1024).toFixed(0)} KB`)
      manifest.items = manifest.items.filter((i) => i.id !== id)
      manifest.items.push({
        id,
        title: `${p.y ?? ''} ${p.s} ${p.t}`.trim(),
        course: p.c,
        kind: 'exam',
        source: 'thsc',
        year: p.y,
        school: p.s,
        path: `/library/${rel}`,
        bytes: pdf.length,
        hasSolutions: Boolean(p.sol),
      })
      ok++
      // polite pacing
      await new Promise((r) => setTimeout(r, 120))
    } catch (e) {
      fail++
      console.log('FAIL', e.message)
      await new Promise((r) => setTimeout(r, 400))
    }
  }
  console.log(`THSC done: ${ok} ok, ${fail} failed`)
}

const manifest = loadManifest()
if (args.nesa || (!args.thsc && !args.drive)) await syncNesa(manifest)
if (args.thsc) await syncThsc(manifest)
saveManifest(manifest)
console.log(`Manifest items: ${manifest.items.length}`)
