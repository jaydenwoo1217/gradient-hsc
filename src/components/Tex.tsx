import katex from 'katex'
import { useMemo } from 'react'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function renderMath(src: string, display: boolean): string {
  try {
    return katex.renderToString(src, { displayMode: display, throwOnError: false, strict: 'ignore', trust: false })
  } catch {
    return `<code>${esc(src)}</code>`
  }
}

/** Inline: $...$ / $$...$$ math, **bold**, *italic* */
function inline(text: string): string {
  let out = ''
  let i = 0
  while (i < text.length) {
    if (text.startsWith('$$', i)) {
      const j = text.indexOf('$$', i + 2)
      if (j > 0) {
        out += `<div class="math-display">${renderMath(text.slice(i + 2, j), true)}</div>`
        i = j + 2
        continue
      }
    }
    if (text[i] === '$') {
      const j = text.indexOf('$', i + 1)
      if (j > 0) {
        out += renderMath(text.slice(i + 1, j), false)
        i = j + 1
        continue
      }
    }
    // plain run up to next $
    let k = text.indexOf('$', i + 1)
    if (k < 0) k = text.length
    out += esc(text.slice(i, k))
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, '$1<em>$2</em>')
    i = k
  }
  return out
}

/** Mixed text + LaTeX + simple markdown (paragraphs, tables, bullet lists) to HTML */
export function toHtml(src: string): string {
  const lines = src.split('\n')
  const blocks: string[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (/^\s*\|/.test(line)) {
      const rows: string[][] = []
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells)
        i++
      }
      const [head, ...body] = rows
      blocks.push(
        `<table class="mdtable"><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body
          .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table>`,
      )
      continue
    }
    if (/^\s*[-•]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-•]\s+/.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\s*[-•]\s+/, ''))}</li>`)
        i++
      }
      blocks.push(`<ul>${items.join('')}</ul>`)
      continue
    }
    if (!line.trim()) {
      i++
      continue
    }
    const para: string[] = []
    while (i < lines.length && lines[i].trim() && !/^\s*\|/.test(lines[i]) && !/^\s*[-•]\s+/.test(lines[i])) {
      para.push(lines[i])
      i++
    }
    blocks.push(`<p>${inline(para.join(' '))}</p>`)
  }
  return blocks.join('')
}

export function Tex({ src, className, block = true }: { src: string; className?: string; block?: boolean }) {
  const html = useMemo(() => (block ? toHtml(src) : inline(src)), [src, block])
  return block ? <div className={`tex ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} /> : <span className={`tex ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />
}

export function MathTex({ tex, display = false }: { tex: string; display?: boolean }) {
  const html = useMemo(() => renderMath(tex, display), [tex, display])
  return <span dangerouslySetInnerHTML={{ __html: html }} />
}
