/**
 * 原創點陣（halftone）引擎
 *
 * 每幅插畫先以 Canvas 2D 的形狀與漸層畫出一張「濃度圖」，
 * 再以六角網格取樣，依濃度決定圓點大小、依顏色歸類為深藍或暖橘。
 * 不使用任何外部圖片素材。
 */
export const INK = {
  navy: '#002E4C',
  orange: '#F47B20',
} as const

export const RGB = {
  navy: '0,46,76',
  orange: '244,123,32',
} as const

/** 在 1000 × 1000 的虛擬畫布上作畫。 */
export type Painter = (ctx: CanvasRenderingContext2D) => void

export interface Dot {
  x: number
  y: number
  r: number
  /** 0 = navy, 1 = orange */
  c: 0 | 1
  /** 出場延遲（0–1） */
  d: number
  /** 每顆點的相位，用於呼吸與漂浮 */
  ph: number
  /** 粒子聚合的起點 */
  sx: number
  sy: number
}

const VIRTUAL = 1000

export function buildDots(
  painter: Painter,
  width: number,
  height: number,
  step: number,
  origin: [number, number],
  fit: 'contain' | 'cover' = 'contain',
): Dot[] {
  const off = document.createElement('canvas')
  off.width = Math.max(1, Math.round(width))
  off.height = Math.max(1, Math.round(height))
  const ctx = off.getContext('2d', { willReadFrequently: true })
  if (!ctx) return []

  // 將 1000×1000 置中；cover 會裁掉上下留白，適合橫向構圖
  const scale = (fit === 'cover' ? Math.max(width, height) : Math.min(width, height)) / VIRTUAL
  const ox = (width - VIRTUAL * scale) / 2
  const oy = (height - VIRTUAL * scale) / 2
  ctx.setTransform(scale, 0, 0, scale, ox, oy)
  painter(ctx)
  ctx.setTransform(1, 0, 0, 1, 0, 0)

  const { data, width: w, height: h } = ctx.getImageData(0, 0, off.width, off.height)
  const dots: Dot[] = []
  const rowH = step * 0.866
  const maxR = step * 0.56
  const [oxN, oyN] = origin
  const originX = width * oxN
  const originY = height * oyN
  const maxDist = Math.hypot(Math.max(originX, width - originX), Math.max(originY, height - originY))

  let row = 0
  for (let y = rowH / 2; y < h; y += rowH, row++) {
    const shift = row % 2 ? step / 2 : 0
    for (let x = step / 2 + shift; x < w; x += step) {
      const i = (Math.floor(y) * w + Math.floor(x)) * 4
      const a = data[i + 3] / 255
      if (a < 0.06) continue
      const r = data[i]
      const b = data[i + 2]
      // 深藍：b > r；暖橘：r > b
      const c: 0 | 1 = r > b ? 1 : 0
      const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
      const rand = seed - Math.floor(seed)
      const ang = rand * Math.PI * 2 * 7.3
      const dist = (0.25 + ((rand * 13.7) % 1) * 0.6) * Math.max(width, height)
      dots.push({
        sx: x + Math.cos(ang) * dist * 0.6,
        sy: y + Math.sin(ang) * dist * 0.35,
        x,
        y,
        // 線性對應：淡區的點更小，邊緣自然消散
        r: maxR * (0.12 + 0.88 * a),
        c,
        d: Math.min(1, (Math.hypot(x - originX, y - originY) / maxDist) * 0.8 + rand * 0.2),
        ph: rand * Math.PI * 2,
      })
    }
  }
  return dots
}

/* ───────────── 繪圖小工具 ───────────── */

export function lin(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rgb: string,
  a0: number,
  a1: number,
) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, `rgba(${rgb},${a0})`)
  g.addColorStop(1, `rgba(${rgb},${a1})`)
  return g
}

export function rad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rgb: string,
  a0: number,
  a1: number,
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${rgb},${a0})`)
  g.addColorStop(1, `rgba(${rgb},${a1})`)
  return g
}

/** 先挖出留白輪廓再上色，讓重疊的形狀之間保有呼吸空間（呼應 Logo 的筆觸留白）。 */
export function carveFill(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  fill: string | CanvasGradient,
  gap = 14,
) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineWidth = gap * 2
  ctx.lineJoin = 'round'
  ctx.stroke(path)
  ctx.fill(path)
  ctx.restore()
  ctx.fillStyle = fill
  ctx.fill(path)
}

export function circle(x: number, y: number, r: number) {
  const p = new Path2D()
  p.arc(x, y, r, 0, Math.PI * 2)
  return p
}

export function cut(ctx: CanvasRenderingContext2D, path: Path2D, stroke?: number) {
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  if (stroke) {
    ctx.lineWidth = stroke
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke(path)
  } else {
    ctx.fill(path)
  }
  ctx.restore()
}
