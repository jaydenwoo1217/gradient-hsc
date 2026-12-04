// Free, on-device handwritten maths recognition. No API key, nothing leaves the device.
// Model: pix2text-mfr (MIT), a TrOCR-style encoder-decoder trained on printed and
// handwritten formulas. It is downloaded once (~120 MB) from the Hugging Face CDN,
// kept in Cache Storage, and run with onnxruntime-web (WebAssembly).
import type * as OrtNS from 'onnxruntime-web'

const REPO = 'https://huggingface.co/breezedeus/pix2text-mfr/resolve/main/'
const CACHE = 'gradient-models-v1'
const SIZE = 384
const BOS = 2
const EOS = 2

type Ort = typeof OrtNS
let ortP: Promise<Ort> | null = null
let sessP: Promise<{ ort: Ort; enc: OrtNS.InferenceSession; dec: OrtNS.InferenceSession; vocab: string[] }> | null = null

export type Progress = (p: { stage: 'download' | 'init'; loaded: number; total: number }) => void

async function fetchCached(url: string, onBytes?: (n: number, total: number) => void): Promise<ArrayBuffer> {
  const cache = 'caches' in self ? await caches.open(CACHE) : null
  const hit = await cache?.match(url)
  if (hit) return hit.arrayBuffer()
  const res = await fetch(url)
  if (!res.ok || !res.body) throw new Error(`Couldn't download the handwriting model (HTTP ${res.status}). Check your internet connection.`)
  const total = Number(res.headers.get('content-length') ?? 0)
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    n += value.length
    onBytes?.(n, total)
  }
  const buf = new Uint8Array(n)
  let o = 0
  for (const c of chunks) {
    buf.set(c, o)
    o += c.length
  }
  await cache?.put(url, new Response(buf, { headers: { 'content-type': 'application/octet-stream' } }))
  return buf.buffer
}

export async function modelCached(): Promise<boolean> {
  if (!('caches' in self)) return false
  const c = await caches.open(CACHE)
  return Boolean((await c.match(REPO + 'encoder_model.onnx')) && (await c.match(REPO + 'decoder_model.onnx')))
}

// GPT-2 style byte-level BPE decoding
function byteDecoder(): Map<string, number> {
  const bs: number[] = []
  for (let i = 33; i <= 126; i++) bs.push(i)
  for (let i = 161; i <= 172; i++) bs.push(i)
  for (let i = 174; i <= 255; i++) bs.push(i)
  const cs = [...bs]
  let n = 0
  for (let b = 0; b < 256; b++)
    if (!bs.includes(b)) {
      bs.push(b)
      cs.push(256 + n++)
    }
  return new Map(cs.map((c, i) => [String.fromCharCode(c), bs[i]]))
}
const BYTES = byteDecoder()

export function loadRecogniser(onProgress?: Progress) {
  if (sessP) return sessP
  sessP = (async () => {
    ortP ??= import('onnxruntime-web/wasm').then((m) => {
      const ort = (m as unknown as { default?: Ort }).default ?? (m as unknown as Ort)
      ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1
      return ort
    })
    const ort = await ortP
    const sizes = { enc: 87_496_990, dec: 30_114_937 }
    const got = { enc: 0, dec: 0 }
    const report = () => onProgress?.({ stage: 'download', loaded: got.enc + got.dec, total: sizes.enc + sizes.dec })
    const [encBuf, decBuf, tokJson] = await Promise.all([
      fetchCached(REPO + 'encoder_model.onnx', (n) => ((got.enc = n), report())),
      fetchCached(REPO + 'decoder_model.onnx', (n) => ((got.dec = n), report())),
      fetchCached(REPO + 'tokenizer.json'),
    ])
    onProgress?.({ stage: 'init', loaded: 1, total: 1 })
    const opts: OrtNS.InferenceSession.SessionOptions = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }
    const [enc, dec] = await Promise.all([ort.InferenceSession.create(new Uint8Array(encBuf), opts), ort.InferenceSession.create(new Uint8Array(decBuf), opts)])
    const tok = JSON.parse(new TextDecoder().decode(tokJson)) as { model: { vocab: Record<string, number> } }
    const vocab: string[] = []
    for (const [k, v] of Object.entries(tok.model.vocab)) vocab[v] = k
    return { ort, enc, dec, vocab }
  })()
  sessP.catch(() => (sessP = null))
  return sessP
}

function toTensor(ort: Ort, src: HTMLCanvasElement): OrtNS.Tensor {
  const c = document.createElement('canvas')
  c.width = SIZE
  c.height = SIZE
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, SIZE, SIZE) // the model was trained on squashed (non-padded) resizes
  const d = ctx.getImageData(0, 0, SIZE, SIZE).data
  const px = new Float32Array(3 * SIZE * SIZE)
  for (let i = 0; i < SIZE * SIZE; i++) for (let k = 0; k < 3; k++) px[k * SIZE * SIZE + i] = (d[i * 4 + k] / 255 - 0.5) / 0.5
  return new ort.Tensor('float32', px, [1, 3, SIZE, SIZE])
}

/** Recognise one line of handwriting and return LaTeX */
export async function recogniseLine(src: HTMLCanvasElement, onProgress?: Progress): Promise<string> {
  const { ort, enc, dec, vocab } = await loadRecogniser(onProgress)
  const e = await enc.run({ pixel_values: toTensor(ort, src) })
  const hidden = e[enc.outputNames[0]]
  const ids = [BOS]
  for (let step = 0; step < 160; step++) {
    const o = await dec.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, ids.length]), encoder_hidden_states: hidden })
    const lg = o.logits.data as Float32Array
    const V = o.logits.dims[2]
    const off = (ids.length - 1) * V
    let best = 0
    let bv = -Infinity
    for (let v = 0; v < V; v++)
      if (lg[off + v] > bv) {
        bv = lg[off + v]
        best = v
      }
    if (best === EOS) break
    ids.push(best)
  }
  const text = ids
    .slice(1)
    .filter((i) => i > 4)
    .map((i) => vocab[i] ?? '')
    .join('')
  const bytes = Uint8Array.from([...text].map((ch) => BYTES.get(ch) ?? 63))
  return cleanLatex(new TextDecoder().decode(bytes))
}

/** Undo common recognition quirks so the checker can read the result */
export function cleanLatex(s: string): string {
  return s
    .replace(/\\(mathrm|mathbf|mathit|boldsymbol|operatorname|textrm|text)\s*\{([^{}]*)\}/g, (_m, _c, t: string) => ` ${t.replace(/\s+/g, '')} `)
    .replace(/\\chi/g, 'x')
    .replace(/\\wedge/g, '^')
    .replace(/\\(qquad|quad)/g, ' ')
    .replace(/\\[,;:! ]/g, ' ')
    .replace(/~/g, ' ')
    .replace(/\s+/g, ' ')
    // spelled-out words come back letter by letter: "o r" -> "or"
    .replace(/(^|[^a-z\\])o ?r(?![a-z])/g, '$1 or ')
    .replace(/(^|[^a-z\\])a ?n ?d(?![a-z])/g, '$1 and ')
    .replace(/\s*([=+\-^_(){}])\s*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}
