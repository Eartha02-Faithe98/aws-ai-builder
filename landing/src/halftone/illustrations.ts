import { RGB, carveFill, circle, cut, lin, rad, type Painter } from './engine'

const N = RGB.navy
const O = RGB.orange

/** 人物：頭 + 肩膀輪廓（筆觸取自 Logo 的柔軟曲線語彙）。 */
function figure(
  ctx: CanvasRenderingContext2D,
  opts: {
    head: [number, number, number]
    body: Path2D
    rgb: string
    top: number
    bottom: number
    fade?: [number, number]
  },
) {
  const [hx, hy, hr] = opts.head
  const [a0, a1] = opts.fade ?? [0.95, 0.25]
  carveFill(ctx, opts.body, lin(ctx, 0, opts.top, 0, opts.bottom, opts.rgb, a0, a1))
  carveFill(ctx, circle(hx, hy, hr), rad(ctx, hx - hr * 0.3, hy - hr * 0.3, hr * 1.4, opts.rgb, 1, 0.7))
}

/* ───────────── 場景一：晚上十點，關著的房門 ───────────── */
export const doorArt: Painter = (ctx) => {
  // 門
  const door = new Path2D()
  door.rect(520, 120, 300, 760)
  ctx.fillStyle = lin(ctx, 0, 120, 0, 880, N, 0.95, 0.7)
  ctx.fill(door)
  const p1 = new Path2D()
  p1.rect(570, 180, 200, 260)
  const p2 = new Path2D()
  p2.rect(570, 500, 200, 300)
  cut(ctx, p1, 14)
  cut(ctx, p2, 14)
  cut(ctx, circle(565, 520, 18))

  // 門縫下的光
  ctx.fillStyle = lin(ctx, 0, 880, 0, 1000, O, 0.95, 0)
  ctx.beginPath()
  ctx.moveTo(520, 880)
  ctx.lineTo(820, 880)
  ctx.lineTo(980, 1000)
  ctx.lineTo(380, 1000)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = `rgba(${O},1)`
  ctx.fillRect(520, 872, 300, 14)

  // 門外遲疑的家長
  const body = new Path2D()
  body.moveTo(110, 960)
  body.bezierCurveTo(110, 720, 160, 520, 290, 490)
  body.bezierCurveTo(390, 470, 440, 560, 450, 680)
  body.bezierCurveTo(460, 800, 440, 900, 430, 960)
  body.closePath()
  figure(ctx, { head: [290, 350, 82], body, rgb: N, top: 480, bottom: 960, fade: [0.8, 0.15] })

  // 舉起又放下的手
  ctx.strokeStyle = `rgba(${N},0.75)`
  ctx.lineWidth = 40
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(400, 580)
  ctx.quadraticCurveTo(450, 600, 478, 560)
  ctx.stroke()
}

/* ───────────── 場景二：還好啦，把話吞回去 ───────────── */
export const swallowArt: Painter = (ctx) => {
  const body = new Path2D()
  body.moveTo(140, 980)
  body.bezierCurveTo(150, 760, 230, 620, 360, 610)
  body.bezierCurveTo(490, 600, 560, 720, 580, 980)
  body.closePath()
  figure(ctx, { head: [360, 420, 135], body, rgb: N, top: 600, bottom: 980, fade: [0.9, 0.2] })

  // 對話框，從實到虛
  const bubble = new Path2D()
  bubble.ellipse(720, 250, 200, 125, 0, 0, Math.PI * 2)
  const tail = new Path2D()
  tail.moveTo(600, 330)
  tail.lineTo(500, 420)
  tail.lineTo(650, 360)
  tail.closePath()
  ctx.fillStyle = lin(ctx, 500, 0, 930, 0, O, 0.95, 0.06)
  ctx.fill(tail)
  carveFill(ctx, bubble, lin(ctx, 520, 0, 930, 0, O, 0.95, 0.06), 10)
  for (const [x, a] of [
    [640, 1],
    [720, 1],
    [800, 1],
  ] as const) {
    cut(ctx, circle(x, 250, 22 * a))
  }

  // 吞回去的字，往下沉
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = `rgba(${O},${0.7 - i * 0.1})`
    ctx.beginPath()
    ctx.arc(560 - i * 22, 430 + i * 38, 16 - i * 1.6, 0, Math.PI * 2)
    ctx.fill()
  }
}

/* ───────────── 場景三：深夜搜尋 ───────────── */
export const searchArt: Painter = (ctx) => {
  // 手機
  const phone = new Path2D()
  phone.roundRect(300, 90, 400, 820, 60)
  ctx.fillStyle = `rgba(${N},0.07)`
  ctx.fill(phone)
  ctx.strokeStyle = `rgba(${N},1)`
  ctx.lineWidth = 26
  ctx.stroke(phone)

  // 搜尋列
  const bar = new Path2D()
  bar.roundRect(350, 160, 300, 56, 28)
  ctx.fillStyle = `rgba(${O},0.95)`
  ctx.fill(bar)

  // 一長串名單，越往下越淡
  for (let i = 0; i < 7; i++) {
    const y = 280 + i * 88
    const a = 0.95 - i * 0.11
    ctx.fillStyle = `rgba(${N},${a})`
    ctx.beginPath()
    ctx.arc(390, y, 26, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = `rgba(${N},${a * 0.7})`
    ctx.fillRect(436, y - 20, 200, 14)
    ctx.fillRect(436, y + 6, 130, 12)
  }

  // 放大鏡
  const lens = new Path2D()
  lens.arc(700, 640, 115, 0, Math.PI * 2)
  cut(ctx, lens, 64)
  ctx.strokeStyle = `rgba(${O},1)`
  ctx.lineWidth = 32
  ctx.stroke(lens)
  ctx.lineCap = 'round'
  ctx.lineWidth = 44
  ctx.beginPath()
  ctx.moveTo(785, 725)
  ctx.lineTo(880, 830)
  ctx.stroke()
}

/* ───────────── 場景四：保險額度用完了 ───────────── */
export const meterArt: Painter = (ctx) => {
  // 額度條
  const track = new Path2D()
  track.roundRect(140, 250, 720, 110, 55)
  ctx.strokeStyle = `rgba(${N},0.9)`
  ctx.lineWidth = 16
  ctx.stroke(track)
  const fill = new Path2D()
  fill.roundRect(168, 278, 520, 54, 27)
  ctx.fillStyle = lin(ctx, 168, 0, 688, 0, O, 1, 0.05)
  ctx.fill(fill)

  // 六次療程
  const xs = [190, 314, 438, 562, 686, 810]
  ctx.strokeStyle = `rgba(${N},0.35)`
  ctx.lineWidth = 8
  ctx.setLineDash([4, 22])
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(190, 640)
  ctx.lineTo(810, 640)
  ctx.stroke()
  ctx.setLineDash([])

  xs.forEach((x, i) => {
    const p = circle(x, 640, 46)
    if (i < 2) {
      ctx.fillStyle = `rgba(${N},1)`
      ctx.fill(p)
    } else if (i === 2) {
      ctx.fillStyle = rad(ctx, x, 640, 120, O, 0.5, 0)
      ctx.beginPath()
      ctx.arc(x, 640, 130, 0, Math.PI * 2)
      ctx.fill()
      cut(ctx, circle(x, 640, 60))
      ctx.fillStyle = `rgba(${O},1)`
      ctx.fill(p)
    } else {
      ctx.strokeStyle = `rgba(${N},0.4)`
      ctx.lineWidth = 12
      ctx.stroke(p)
    }
  })

  // 地上的陰影線
  ctx.save()
  ctx.translate(500, 800)
  ctx.scale(1, 0.12)
  ctx.fillStyle = rad(ctx, 0, 0, 380, N, 0.3, 0)
  ctx.beginPath()
  ctx.arc(0, 0, 380, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/* ───────────── 關於：翻開新的一頁 ───────────── */
export const bookArt: Painter = (ctx) => {
  ctx.fillStyle = rad(ctx, 500, 360, 360, O, 0.4, 0)
  ctx.beginPath()
  ctx.arc(500, 420, 360, Math.PI, 0)
  ctx.fill()

  const left = new Path2D()
  left.moveTo(500, 800)
  left.quadraticCurveTo(330, 700, 110, 750)
  left.lineTo(100, 560)
  left.quadraticCurveTo(330, 510, 500, 610)
  left.closePath()
  carveFill(ctx, left, lin(ctx, 100, 0, 500, 0, N, 1, 0.75), 16)

  const right = new Path2D()
  right.moveTo(500, 800)
  right.quadraticCurveTo(670, 700, 890, 750)
  right.lineTo(900, 560)
  right.quadraticCurveTo(670, 510, 500, 610)
  right.closePath()
  carveFill(ctx, right, lin(ctx, 500, 0, 900, 0, N, 0.75, 0.95), 16)

  // 正在翻起的一頁（暖橘）
  const turning = new Path2D()
  turning.moveTo(500, 610)
  turning.quadraticCurveTo(560, 380, 760, 300)
  turning.quadraticCurveTo(720, 470, 740, 560)
  turning.quadraticCurveTo(620, 540, 500, 610)
  turning.closePath()
  carveFill(ctx, turning, lin(ctx, 500, 610, 760, 300, O, 1, 0.55), 16)
}

/* ───────────── Hero V2：兩隻手相互靠近（原創構圖） ───────────── */
interface Finger {
  /** 指根位置（手腕座標系，手指朝 +x） */
  base: [number, number]
  angle: number
  length: number
  width: number
  /** 第二節彎曲角度 */
  curl: number
}

function hand(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number
    y: number
    rotate: number
    mirror?: boolean
    rgb: string
    alpha: number
    fingers: Finger[]
    thumb: Finger
  },
) {
  const { rgb, alpha } = opts
  ctx.save()
  ctx.translate(opts.x, opts.y)
  if (opts.mirror) ctx.scale(-1, 1)
  ctx.rotate(opts.rotate)

  // 前臂：越往畫面邊緣越淡
  const arm = new Path2D()
  arm.moveTo(-560, -70)
  arm.bezierCurveTo(-300, -66, -120, -58, 10, -50)
  arm.lineTo(10, 56)
  arm.bezierCurveTo(-120, 64, -300, 78, -560, 86)
  arm.closePath()
  ctx.fillStyle = lin(ctx, -560, 0, 10, 0, rgb, 0, alpha * 0.9)
  ctx.fill(arm)

  // 手掌
  const palm = new Path2D()
  palm.ellipse(62, 4, 88, 62, 0.04, 0, Math.PI * 2)
  ctx.fillStyle = rad(ctx, 40, -10, 140, rgb, alpha, alpha * 0.82)
  ctx.fill(palm)

  const stroke = (f: Finger) => {
    const [bx, by] = f.base
    const l1 = f.length * 0.56
    const l2 = f.length * 0.44
    const mx = bx + Math.cos(f.angle) * l1
    const my = by + Math.sin(f.angle) * l1
    const ex = mx + Math.cos(f.angle + f.curl) * l2
    const ey = my + Math.sin(f.angle + f.curl) * l2
    const p = new Path2D()
    p.moveTo(bx, by)
    p.lineTo(mx, my)
    p.lineTo(ex, ey)
    // 先挖出指縫，再上色
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = f.width + 12
    ctx.stroke(p)
    ctx.restore()
    ctx.strokeStyle = `rgba(${rgb},${alpha})`
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = f.width
    ctx.stroke(p)
  }
  // 由後往前畫：小指 → 食指 → 拇指
  for (const f of [...opts.fingers].reverse()) stroke(f)
  stroke(opts.thumb)
  ctx.restore()
}

/* 雙手拆成三層（左手／右手／指尖暖光），讓 Hero 可以分別做「緩慢靠近」的動態。 */

export const handLeftArt: Painter = (ctx) => {
  // 左手：放鬆、食指微微下垂
  hand(ctx, {
    x: 170,
    y: 600,
    rotate: -0.2,
    rgb: N,
    alpha: 1,
    fingers: [
      { base: [118, -30], angle: -0.04, length: 168, width: 34, curl: 0.38 },
      { base: [122, 0], angle: 0.22, length: 128, width: 34, curl: 1.05 },
      { base: [116, 26], angle: 0.5, length: 104, width: 32, curl: 1.2 },
      { base: [100, 48], angle: 0.8, length: 80, width: 28, curl: 1.15 },
    ],
    thumb: { base: [70, -46], angle: -0.55, length: 96, width: 36, curl: 0.45 },
  })
}

export const handRightArt: Painter = (ctx) => {
  // 右手：由右上伸來，食指伸直
  hand(ctx, {
    x: 840,
    y: 340,
    rotate: 0.26,
    mirror: true,
    rgb: N,
    alpha: 0.88,
    fingers: [
      { base: [118, -30], angle: 0.02, length: 172, width: 33, curl: 0.06 },
      { base: [122, 0], angle: 0.3, length: 120, width: 33, curl: 1.25 },
      { base: [114, 26], angle: 0.58, length: 98, width: 31, curl: 1.35 },
      { base: [98, 48], angle: 0.86, length: 76, width: 27, curl: 1.3 },
    ],
    thumb: { base: [70, -46], angle: -0.7, length: 88, width: 34, curl: 0.7 },
  })
}

export const handsSparkArt: Painter = (ctx) => {
  // 指尖之間的暖光
  ctx.fillStyle = rad(ctx, 500, 482, 115, O, 0.6, 0)
  ctx.beginPath()
  ctx.arc(500, 482, 115, 0, Math.PI * 2)
  ctx.fill()

  // 幾顆飄在指尖之間的暖橘粒子
  for (const [x, y, r, a] of [
    [500, 470, 16, 1],
    [468, 512, 9, 0.9],
    [536, 446, 10, 0.9],
    [452, 446, 6, 0.8],
    [552, 516, 7, 0.8],
  ] as const) {
    ctx.fillStyle = `rgba(${O},${a})`
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** 完整雙手（三層合成）。 */
export const handsArt: Painter = (ctx) => {
  handsSparkArt(ctx)
  handLeftArt(ctx)
  handRightArt(ctx)
}
