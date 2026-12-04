// Seeded random numbers, so a question id (generator + seed + difficulty)
// always regenerates the exact same question. That makes questions shareable
// by link and lets the mistake book store ids instead of whole questions.

export class R {
  private s: number
  constructor(seed: number) {
    this.s = seed >>> 0 || 0x9e3779b9
  }
  next(): number {
    // mulberry32
    let t = (this.s += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  /** integer in [a, b] inclusive */
  int(a: number, b: number): number {
    return a + Math.floor(this.next() * (b - a + 1))
  }
  /** non-zero integer in [a, b] */
  nz(a: number, b: number): number {
    let v = 0
    while (v === 0) v = this.int(a, b)
    return v
  }
  /** integer in [a,b] excluding values in `not` */
  intNot(a: number, b: number, not: number[]): number {
    let v = this.int(a, b)
    let guard = 0
    while (not.includes(v) && guard++ < 200) v = this.int(a, b)
    return v
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)]
  }
  sign(): 1 | -1 {
    return this.next() < 0.5 ? 1 : -1
  }
  chance(p: number): boolean {
    return this.next() < p
  }
  shuffle<T>(arr: T[]): T[] {
    const a = arr.slice()
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
}

export const newSeed = () => Math.floor(Math.random() * 2 ** 31)
