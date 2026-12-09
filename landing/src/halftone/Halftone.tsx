import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { INK, buildDots, type Dot, type Painter } from './engine'

interface HalftoneProps {
  painter: Painter
  label: string
  className?: string
  /** 網點間距（CSS px） */
  step?: number
  /** spread：由起點向外擴散；form：粒子從四周聚合成形 */
  mode?: 'spread' | 'form'
  /** spread 模式的擴散起點（0–1） */
  origin?: [number, number]
  /** 滑鼠靠近時網點輕輕讓開、微微放大 */
  interactive?: boolean
  /** 成形後的柔和漂浮／呼吸 */
  ambient?: boolean
  /** 1000×1000 畫稿如何放進畫布 */
  fit?: 'contain' | 'cover'
}

const REVEAL_MS = { spread: 1700, form: 2400 }
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/**
 * 原創點陣插畫。畫布背景透明。
 * 進入視窗才開始動畫、離開視窗即停止 requestAnimationFrame；
 * prefers-reduced-motion 時直接畫出完成狀態。
 */
export function Halftone({
  painter,
  label,
  className,
  step = 7,
  mode = 'spread',
  origin = [0.5, 0.6],
  interactive = false,
  ambient = true,
  fit = 'contain',
}: HalftoneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()
  const [originX, originY] = origin

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const s = {
      dots: [] as Dot[],
      start: 0,
      playing: false,
      visible: false,
      pointer: null as null | { x: number; y: number },
      raf: 0,
      w: 0,
      h: 0,
    }
    const duration = REVEAL_MS[mode]

    const draw = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, s.w, s.h)
      const p = reduce ? 1 : !s.playing ? 0 : Math.min(1, (now - s.start) / duration)
      const settled = p >= 1
      const t = now / 1000
      const live = !reduce && ambient && s.playing
      const ptr = s.pointer
      const R = 120

      for (const color of [0, 1] as const) {
        ctx.fillStyle = color ? INK.orange : INK.navy
        ctx.beginPath()
        for (const dot of s.dots) {
          if (dot.c !== color) continue
          let x = dot.x
          let y = dot.y
          let k: number
          if (mode === 'form') {
            // 每顆粒子錯開出發，從四周緩緩聚合
            const local = Math.max(0, Math.min(1, (p * 1.5 - dot.d * 0.5) / 1))
            const e = reduce ? 1 : easeInOut(local)
            x = dot.sx + (dot.x - dot.sx) * e
            y = dot.sy + (dot.y - dot.sy) * e
            k = reduce ? 1 : 0.35 + 0.65 * e
            if (!reduce && local <= 0) k = 0.35
          } else {
            k = reduce ? 1 : easeOut(Math.max(0, Math.min(1, (p * 1.35 - dot.d) / 0.35)))
          }
          if (k <= 0) continue
          if (live) {
            // 柔和漂浮：成形前後都在，幅度很小
            x += Math.sin(t * 0.7 + dot.ph) * 0.7
            y += Math.cos(t * 0.55 + dot.ph * 1.3) * 0.7
            if (settled) k *= 1 + 0.06 * Math.sin(t * 1.2 + dot.ph)
          }
          if (ptr && !reduce) {
            const dx = x - ptr.x
            const dy = y - ptr.y
            const d = Math.hypot(dx, dy)
            if (d < R && d > 0.01) {
              const f = (1 - d / R) ** 2
              x += (dx / d) * f * 16
              y += (dy / d) * f * 16
              k *= 1 + 0.35 * f
            }
          }
          const r = dot.r * k
          if (r < 0.25) continue
          ctx.moveTo(x + r, y)
          ctx.arc(x, y, r, 0, Math.PI * 2)
        }
        ctx.fill()
      }
      return settled
    }

    const loop = (now: number) => {
      const settled = draw(now)
      const keep = s.visible && s.playing && !reduce && (!settled || ambient || !!s.pointer)
      s.raf = keep ? requestAnimationFrame(loop) : 0
    }
    const kick = () => {
      if (!s.raf) s.raf = requestAnimationFrame(loop)
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      s.w = rect.width
      s.h = rect.height
      canvas.width = Math.round(rect.width * dpr)
      canvas.height = Math.round(rect.height * dpr)
      s.dots = buildDots(painter, rect.width, rect.height, step, [originX, originY], fit)
      draw(performance.now())
      kick()
    }

    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    const io = new IntersectionObserver(
      ([entry]) => {
        s.visible = entry.isIntersecting
        if (s.visible && !s.playing) {
          s.playing = true
          s.start = performance.now()
        }
        if (s.visible) kick()
      },
      { threshold: 0.1 },
    )
    io.observe(canvas)

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      s.pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top }
      kick()
    }
    const onLeave = () => {
      s.pointer = null
      kick()
    }
    if (interactive && !reduce) {
      canvas.addEventListener('pointermove', onMove)
      canvas.addEventListener('pointerleave', onLeave)
    }

    return () => {
      ro.disconnect()
      io.disconnect()
      cancelAnimationFrame(s.raf)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
    }
  }, [painter, step, mode, originX, originY, interactive, ambient, fit, reduce])

  // label 為空字串時視為裝飾圖層（由外層容器提供替代文字）
  return label ? (
    <canvas ref={canvasRef} className={className} role="img" aria-label={label} />
  ) : (
    <canvas ref={canvasRef} className={className} aria-hidden="true" />
  )
}
