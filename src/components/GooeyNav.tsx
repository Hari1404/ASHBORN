// AB:TIMER.GOOEY:START
// The gooey switch of the Pro Timer pickers (design 3 of Timer v2): a framed row of words with a pill that moves from one word to the next as a drop of liquid.
// A small WebGL 2 program draws the pills and the drops (our own file, not a library file). It is a controlled switch: the screen gives it activeIndex and gets onChange.
// Used twice on the screen: Tag | Learn above the picker, and the two sides of a learn pick (Coursera | Own). See CONNECTIONS.md C87.
// Without WebGL 2, with prefers-reduced-motion, and in flat mode (the screen sets flat on a touch screen, lite mode, CONNECTIONS.md C22) the pill does not travel: it is a plain pill that jumps to the new word.
// The words stay real buttons in every mode (the canvas is only a picture and is hidden from screen readers). The look is in timer.css, the part of the css file with the same tag (the classes gooey-nav ... are not ab- names, so the checker does not watch them).
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react"

export type GooeyItem = { label: string }
export type GooeySize = "sm" | "md" | "lg"
export type GooeyNavProps = {
  items: readonly GooeyItem[]
  activeIndex: number
  onChange: (index: number) => void
  ariaLabel?: string
  disabled?: boolean
  theme?: "dark" | "light"
  color?: string
  activeTextColor?: string
  colors?: readonly string[]
  size?: GooeySize
  animationTime?: number
  particleCount?: number
  timeVariance?: number
  spread?: number
  gooeyness?: number
  wobble?: number
  hoverEffect?: boolean
  flat?: boolean
  className?: string
  style?: CSSProperties
}

type Rgba = number[]
type Rect = { x: number; y: number; w: number; h: number }
type Box = { cx: number; cy: number; hw: number; hh: number }
type Blob = { x: number; y: number; r: number; tx: number; ty: number; tint: Rgba | null }
type PillState = { mass: number; scale: number; velocity: number; outgoing: number }
type DropState = "waiting" | "flying" | "absorbing"
type Drop = {
  x: number
  y: number
  vx: number
  vy: number
  mass: number
  size: number
  given: number
  source: number
  index: number
  leave: number
  emerged: number
  absorbed: number
  state: DropState
  tint: Rgba | null
  start: number
  duration: number
  path: number[]
}
type Hover = { x: number; y: number; w: number; h: number; alpha: number; index: number }
type Pipeline = { program: WebGLProgram; uniforms: Record<string, WebGLUniformLocation | null>; buffer: WebGLBuffer; position: number }
type Engine = { go: (index: number) => void; refresh: () => void }
type Palette = "dark" | "light"

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

const THEMES: Record<Palette, Record<string, string>> = {
  dark: {
    "--gn-frame": "rgba(38, 35, 46, 0.66)",
    "--gn-frame-edge": "rgba(255, 255, 255, 0.08)",
    "--gn-frame-highlight": "rgba(255, 255, 255, 0.07)",
    "--gn-frame-shadow": "0 22px 44px -20px rgba(0, 0, 0, 0.8), 0 6px 16px -8px rgba(0, 0, 0, 0.5)",
    "--gn-ink": "#f4f4f5",
    "--gn-muted": "rgba(244, 244, 245, 0.62)",
  },
  light: {
    "--gn-frame": "rgba(240, 240, 243, 0.8)",
    "--gn-frame-edge": "rgba(24, 24, 27, 0.07)",
    "--gn-frame-highlight": "rgba(255, 255, 255, 0.95)",
    "--gn-frame-shadow": "0 22px 44px -22px rgba(24, 24, 27, 0.3), 0 6px 16px -10px rgba(24, 24, 27, 0.16)",
    "--gn-ink": "#27272a",
    "--gn-muted": "rgba(39, 39, 42, 0.62)",
  },
}
const PILLS: Record<Palette, { color: string; hover: string; shadow: number }> = {
  dark: { color: "#f4f4f5", hover: "rgba(255, 255, 255, 0.08)", shadow: 0.4 },
  light: { color: "#27272a", hover: "rgba(24, 24, 27, 0.06)", shadow: 0.2 },
}
const SIZES: Record<GooeySize, string> = { sm: "gooey-nav--sm", md: "gooey-nav--md", lg: "gooey-nav--lg" }
const MAX_DROPS = 32
const MAX_PILLS = 4
const MARGIN = 72
const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`
const FRAGMENT = `#version 300 es
precision highp float;

uniform vec2 uSize;
uniform float uRatio;
uniform vec4 uPills[${MAX_PILLS}];
uniform vec4 uHover;
uniform vec4 uDrops[${MAX_DROPS}];
uniform vec2 uTails[${MAX_DROPS}];
uniform vec3 uTints[${MAX_DROPS}];
uniform int uCount;
uniform float uSmooth;
uniform vec3 uPill;
uniform vec4 uHoverColor;
uniform float uShadow;

out vec4 outColor;

float sdPill(vec2 p, vec4 box) {
  vec2 extent = max(box.zw, vec2(0.0));
  float r = min(extent.x, extent.y);
  vec2 q = abs(p - box.xy) - extent + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 blend(vec4 a, vec4 b, float k) {
  float h = clamp(0.5 + 0.5 * (b.w - a.w) / k, 0.0, 1.0);
  return vec4(mix(b.rgb, a.rgb, h), mix(b.w, a.w, h) - k * h * (1.0 - h));
}

vec4 field(vec2 p) {
  vec4 shape = vec4(uPill, 1e5);
  for (int i = 0; i < ${MAX_PILLS}; i++) {
    vec4 pill = uPills[i];
    if (pill.z <= 0.0) continue;
    shape = blend(shape, vec4(uPill, sdPill(p, pill)), uSmooth);
  }
  for (int i = 0; i < ${MAX_DROPS}; i++) {
    if (i >= uCount) break;
    vec4 drop = uDrops[i];
    if (drop.z <= 0.0) continue;
    float d = sdCapsule(p, drop.xy, drop.xy - uTails[i], drop.z);
    if (d > shape.w + uSmooth) continue;
    shape = blend(shape, vec4(uTints[i], d), uSmooth);
  }
  return shape;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uRatio - gl_FragCoord.y) / uRatio;
  vec4 shape = field(p);
  float d = shape.w;
  float aa = max(fwidth(d), 0.35);
  float body = clamp(0.5 - d / aa, 0.0, 1.0);

  vec2 grad = vec2(dFdx(d), -dFdy(d));
  vec2 n = length(grad) > 0.0001 ? normalize(grad) : vec2(0.0, 1.0);
  float rim = (1.0 - smoothstep(0.0, 1.6, -d)) * max(0.0, -n.y) * 0.3;
  vec3 fill = mix(shape.rgb, vec3(1.0), rim) * (1.0 - 0.06 * max(0.0, n.y) * (1.0 - smoothstep(0.0, 6.0, -d)));

  float lifted = field(p - vec2(0.0, 3.0)).w;
  float shadow = (1.0 - smoothstep(-3.0, 9.0, lifted)) * uShadow * (1.0 - body);

  float hover = clamp(0.5 - sdPill(p, uHover) / aa, 0.0, 1.0) * uHoverColor.a;

  vec4 color = vec4(0.0, 0.0, 0.0, shadow);
  color = vec4(uHoverColor.rgb * hover, hover) + color * (1.0 - hover);
  color = vec4(fill * body, body) + color * (1.0 - body);
  outColor = color;
}
`

const parse = (value: unknown): Rgba => {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value).trim())
  if (match) {
    const digits = match[1] ?? ""
    const hex = digits.length === 3 ? digits.replace(/./g, (digit) => digit + digit) : digits
    return [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255).concat(1)
  }
  const rgba = /rgba?\(([^)]+)\)/i.exec(String(value))
  if (rgba) {
    const parts = (rgba[1] ?? "").split(",").map((part) => parseFloat(part))
    return [(parts[0] ?? 255) / 255, (parts[1] ?? 255) / 255, (parts[2] ?? 255) / 255, parts[3] ?? 1]
  }
  return [1, 1, 1, 1]
}
const contrastInk = (rgb: Rgba): string => (0.2126 * (rgb[0] ?? 1) + 0.7152 * (rgb[1] ?? 1) + 0.0722 * (rgb[2] ?? 1) > 0.55 ? "#18161d" : "#ffffff")
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))
const travelEase = (t: number): number => {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
}
const bezier = (a: number, b: number, c: number, d: number, t: number): number => {
  const u = 1 - t
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d
}
const pillPath = (x: number, y: number, w: number, h: number): string => {
  if (w <= 0.5 || h <= 0.5) return ""
  const r = Math.min(w, h) / 2
  return `M${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`
}
const compile = (gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null => {
  const shader = gl.createShader(type)
  if (shader === null) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  return shader
}
const UNIFORMS = ["uSize", "uRatio", "uPills", "uHover", "uDrops", "uTails", "uTints", "uCount", "uSmooth", "uPill", "uHoverColor", "uShadow"]
const build = (gl: WebGL2RenderingContext): Pipeline | null => {
  const program = gl.createProgram()
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT)
  if (vertex === null || fragment === null) return null
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }
  const uniforms: Record<string, WebGLUniformLocation | null> = Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]))
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  return { program, uniforms, buffer, position: gl.getAttribLocation(program, "aPosition") }
}

export default function GooeyNav({
  items,
  activeIndex,
  onChange,
  ariaLabel,
  disabled = false,
  theme = "dark",
  color,
  activeTextColor,
  colors = [],
  size = "md",
  animationTime = 600,
  particleCount = 15,
  timeVariance = 300,
  spread = 56,
  gooeyness = 0.5,
  wobble = 0.5,
  hoverEffect = true,
  flat = false,
  className = "",
  style,
}: GooeyNavProps) {
  const current = Math.min(Math.max(0, activeIndex), Math.max(0, items.length - 1))
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const overlayRef = useRef<HTMLUListElement>(null)
  const fallbackRef = useRef<HTMLSpanElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const indexRef = useRef(current)
  indexRef.current = current
  const palette: Palette = theme === "light" ? "light" : "dark"
  const pillColor = color || PILLS[palette].color
  const pillRgb = parse(pillColor)
  const settings = {
    animationTime,
    particleCount,
    timeVariance,
    spread,
    gooeyness,
    wobble,
    hoverEffect,
    flat,
    pillRgb,
    tints: colors.map(parse),
    hoverRgb: parse(PILLS[palette].hover),
    shadow: PILLS[palette].shadow,
  }
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  useIsomorphicLayoutEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    const list = listRef.current
    const overlay = overlayRef.current
    const fallback = fallbackRef.current
    if (!stage || !canvas || !list || !overlay || !fallback) return
    const reduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const still = reduced || settingsRef.current.flat
    const gl = settingsRef.current.flat || typeof canvas.getContext !== "function" ? null : (canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false }) as WebGL2RenderingContext | null)
    const pipeline = gl ? build(gl) : null
    fallback.style.display = pipeline ? "none" : "block"
    canvas.style.display = pipeline ? "block" : "none"
    const view = { width: 0, height: 0 }
    let rects: Rect[] = []
    let target = -1
    const pills = new Map<number, PillState>()
    const drops: Drop[] = []
    const hover: Hover = { x: 0, y: 0, w: 0, h: 0, alpha: 0, index: -1 }
    const pillData = new Float32Array(MAX_PILLS * 4)
    const dropData = new Float32Array(MAX_DROPS * 4)
    const tailData = new Float32Array(MAX_DROPS * 2)
    const tintData = new Float32Array(MAX_DROPS * 3)
    let raf = 0
    let last = 0
    let disposed = false

    const measure = () => {
      const box = stage.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      view.width = box.width
      view.height = box.height
      const outerWidth = box.width + MARGIN * 2
      const outerHeight = box.height + MARGIN * 2
      Object.assign(canvas.style, { left: `${-MARGIN}px`, top: `${-MARGIN}px`, width: `${outerWidth}px`, height: `${outerHeight}px` })
      const width = Math.max(1, Math.round(outerWidth * ratio))
      const height = Math.max(1, Math.round(outerHeight * ratio))
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      rects = Array.from(list.children).map((item) => {
        const rect = item.getBoundingClientRect()
        return { x: rect.left - box.left, y: rect.top - box.top, w: rect.width, h: rect.height }
      })
    }
    const trace = (boxes: Box[], blobs: Blob[], smooth: number): string => {
      const field = (x: number, y: number): number => {
        let d = 1e5
        const merge = (value: number) => {
          const h = clamp01(0.5 + (0.5 * (value - d)) / smooth)
          d = value + (d - value) * h - smooth * h * (1 - h)
        }
        for (const box of boxes) {
          const r = Math.min(box.hw, box.hh)
          const qx = Math.abs(x - box.cx) - box.hw + r
          const qy = Math.abs(y - box.cy) - box.hh + r
          merge(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r)
        }
        for (const blob of blobs) {
          const px = x - blob.x
          const py = y - blob.y
          const bx = -blob.tx
          const by = -blob.ty
          const span = bx * bx + by * by
          const h = span > 1e-4 ? clamp01((px * bx + py * by) / span) : 0
          const value = Math.hypot(px - bx * h, py - by * h) - blob.r
          if (!(value > d + smooth)) merge(value)
        }
        return d
      }
      const parts: string[] = []
      for (let y = 0; y < view.height; y += 1) {
        const cy = y + 0.5
        let previous = field(0, cy)
        let start: number | null = previous < 0 ? 0 : null
        for (let x = 2; x <= view.width + 2; x += 2) {
          const value = field(Math.min(x, view.width), cy)
          if (previous < 0 !== value < 0) {
            const cross = x - 2 + (2 * previous) / (previous - value)
            if (value < 0) start = cross
            else if (start !== null) {
              parts.push(`M${start.toFixed(1)},${y}H${cross.toFixed(1)}V${y + 1}H${start.toFixed(1)}Z`)
              start = null
            }
          }
          previous = value
        }
        if (start !== null) parts.push(`M${start.toFixed(1)},${y}H${view.width}V${y + 1}H${start.toFixed(1)}Z`)
      }
      return parts.join("")
    }
    const pill = (index: number): PillState => {
      let found = pills.get(index)
      if (found === undefined) {
        found = { mass: 0, scale: 0, velocity: 0, outgoing: 0 }
        pills.set(index, found)
      }
      return found
    }
    const shape = (index: number, amount: number): Rect | null => {
      const rect = rects[index]
      if (!rect || amount <= 0.002) return null
      const h = rect.h * Math.min(1.08, 0.42 + 0.58 * Math.sqrt(Math.max(0, amount)))
      const w = Math.max(h, rect.w * Math.max(0, amount) ** 0.75)
      return { x: rect.x + rect.w / 2 - w / 2, y: rect.y + rect.h / 2 - h / 2, w, h }
    }
    const plan = (drop: Drop, index: number, now: number, fresh: boolean) => {
      const s = settingsRef.current
      const rect = rects[index]
      if (!rect) return
      const reach = Math.max(0, s.spread)
      const ex = rect.x + rect.w / 2 + (Math.random() - 0.5) * rect.w * 0.45
      const ey = rect.y + rect.h / 2 + (Math.random() - 0.5) * rect.h * 0.2
      const base = Math.max(0.15, s.animationTime / 1e3)
      const variance = (Math.random() - 0.5) * (Math.max(0, s.timeVariance) / 1e3)
      const duration = Math.max(0.15, base * (0.62 + Math.random() * 0.32) + variance * 0.6)
      const out = Math.random() * Math.PI * 2
      const into = Math.random() * Math.PI * 2
      const burst = reach * (0.7 + Math.random() * 0.6)
      const swing = reach * (0.55 + Math.random() * 0.55)
      const carry = Math.min(duration / 3, 0.12)
      drop.index = index
      drop.start = now
      drop.duration = duration
      drop.path = [
        drop.x,
        drop.y,
        fresh ? drop.x + Math.cos(out) * burst * 1.6 : drop.x + drop.vx * carry,
        fresh ? drop.y + Math.sin(out) * burst * 1.6 : drop.y + drop.vy * carry,
        ex + Math.cos(into) * swing * 1.5,
        ey + Math.sin(into) * swing * 1.5,
        ex,
        ey,
      ]
    }
    const emit = (from: number, to: number, now: number) => {
      const s = settingsRef.current
      const source = pills.get(from)
      const rect = rects[from]
      if (!source || !rect || !rects[to]) return
      const available = source.mass - source.outgoing
      if (available <= 0.002) return
      const room = MAX_DROPS - drops.length
      const count = Math.min(room, Math.max(1, Math.round(Math.max(1, s.particleCount) * available)))
      if (count <= 0) return
      const window2 = Math.max(0.15, s.animationTime / 1e3) * 0.16
      for (let i = 0; i < count; i++) {
        const mass = available / count
        source.outgoing += mass
        drops.push({
          x: rect.x + rect.w / 2 + (Math.random() - 0.5) * rect.w * 0.6,
          y: rect.y + rect.h / 2 + (Math.random() - 0.5) * rect.h * 0.3,
          vx: 0,
          vy: 0,
          mass,
          size: 0.8 + Math.random() * 0.4,
          given: 0,
          source: from,
          index: to,
          leave: now + Math.random() * window2 * 1e3,
          emerged: 0,
          absorbed: 0,
          state: "waiting",
          tint: s.tints.length ? (s.tints[Math.floor(Math.random() * s.tints.length)] ?? null) : null,
          start: 0,
          duration: 0,
          path: [],
        })
      }
    }
    const render = () => {
      const s = settingsRef.current
      const height = rects[target]?.h ?? rects[0]?.h ?? 36
      const smooth = height * (0.18 + 0.5 * clamp01(s.gooeyness))
      const boxes: Box[] = []
      const blobs: Blob[] = []
      for (const [index, state] of pills) {
        const box = shape(index, state.scale)
        if (box) boxes.push({ cx: box.x + box.w / 2, cy: box.y + box.h / 2, hw: box.w / 2, hh: box.h / 2 })
      }
      for (const drop of drops) {
        if (drop.state === "waiting") continue
        const radius = 0.26 * height * drop.size * Math.min(drop.emerged, 1 - drop.absorbed)
        if (radius <= 0.05) continue
        const speed = Math.hypot(drop.vx, drop.vy)
        const length = Math.min(radius * 1.1, speed * 0.018)
        blobs.push({
          x: drop.x,
          y: drop.y,
          r: radius,
          tx: speed > 0.01 ? (drop.vx / speed) * length : 0,
          ty: speed > 0.01 ? (drop.vy / speed) * length : 0,
          tint: drop.tint,
        })
      }
      const only = boxes[0]
      if (boxes.length === 1 && !blobs.length && only) {
        overlay.style.clipPath = `path('${pillPath(only.cx - only.hw, only.cy - only.hh, only.hw * 2, only.hh * 2)}')`
      } else overlay.style.clipPath = `path('${trace(boxes, blobs, smooth) || "M0,0Z"}')`
      overlay.style.visibility = "visible"
      if (!pipeline || !gl) {
        const box = shape(target, 1)
        if (box) {
          fallback.style.transform = `translate(${box.x.toFixed(2)}px, ${box.y.toFixed(2)}px)`
          fallback.style.width = `${box.w}px`
          fallback.style.height = `${box.h}px`
        }
        fallback.style.opacity = box ? "1" : "0"
        return
      }
      let slot = 0
      for (const box of boxes) {
        if (slot >= MAX_PILLS) break
        pillData[slot * 4] = box.cx + MARGIN
        pillData[slot * 4 + 1] = box.cy + MARGIN
        pillData[slot * 4 + 2] = box.hw
        pillData[slot * 4 + 3] = box.hh
        slot += 1
      }
      pillData.fill(0, slot * 4)
      let count = 0
      for (const blob of blobs) {
        if (count >= MAX_DROPS) break
        dropData[count * 4] = blob.x + MARGIN
        dropData[count * 4 + 1] = blob.y + MARGIN
        dropData[count * 4 + 2] = blob.r
        dropData[count * 4 + 3] = 0
        tailData[count * 2] = blob.tx
        tailData[count * 2 + 1] = blob.ty
        const tint = blob.tint || s.pillRgb
        tintData[count * 3] = tint[0] ?? 1
        tintData[count * 3 + 1] = tint[1] ?? 1
        tintData[count * 3 + 2] = tint[2] ?? 1
        count += 1
      }
      const { program, uniforms, buffer, position } = pipeline
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.enableVertexAttribArray(position)
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
      gl.uniform2f(uniforms.uSize ?? null, view.width + MARGIN * 2, view.height + MARGIN * 2)
      gl.uniform1f(uniforms.uRatio ?? null, canvas.width / Math.max(1, view.width + MARGIN * 2))
      gl.uniform4fv(uniforms.uPills ?? null, pillData)
      gl.uniform4f(uniforms.uHover ?? null, hover.x + MARGIN, hover.y + MARGIN, hover.w / 2, hover.h / 2)
      gl.uniform4fv(uniforms.uDrops ?? null, dropData)
      gl.uniform2fv(uniforms.uTails ?? null, tailData)
      gl.uniform3fv(uniforms.uTints ?? null, tintData)
      gl.uniform1i(uniforms.uCount ?? null, count)
      gl.uniform1f(uniforms.uSmooth ?? null, smooth)
      gl.uniform3f(uniforms.uPill ?? null, s.pillRgb[0] ?? 1, s.pillRgb[1] ?? 1, s.pillRgb[2] ?? 1)
      gl.uniform4f(uniforms.uHoverColor ?? null, s.hoverRgb[0] ?? 1, s.hoverRgb[1] ?? 1, s.hoverRgb[2] ?? 1, (s.hoverRgb[3] ?? 1) * hover.alpha)
      gl.uniform1f(uniforms.uShadow ?? null, s.shadow)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    const frame = (now: number) => {
      raf = 0
      const s = settingsRef.current
      const dt = Math.min(0.05, (now - last) / 1e3 || 0)
      last = now
      const emergeTime = 0.09
      const absorbTime = 0.12
      for (let i = drops.length - 1; i >= 0; i--) {
        const drop = drops[i]
        if (!drop) continue
        if (drop.state === "waiting") {
          if (now < drop.leave) continue
          drop.state = "flying"
          plan(drop, drop.index, now, true)
        }
        if (drop.state === "flying") {
          drop.emerged = Math.min(1, drop.emerged + dt / emergeTime)
          const source = pills.get(drop.source)
          if (source && drop.given < drop.mass) {
            const step = Math.min(drop.mass * (dt / emergeTime), drop.mass - drop.given)
            source.mass = Math.max(0, source.mass - step)
            source.outgoing = Math.max(0, source.outgoing - step)
            drop.given += step
          }
          const t = clamp01((now - drop.start) / 1e3 / drop.duration)
          const eased = travelEase(t)
          const [x0 = 0, y0 = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0, x3 = 0, y3 = 0] = drop.path
          const x = bezier(x0, x1, x2, x3, eased)
          const y = bezier(y0, y1, y2, y3, eased)
          if (dt > 0) {
            drop.vx = (x - drop.x) / dt
            drop.vy = (y - drop.y) / dt
          }
          drop.x = x
          drop.y = y
          if (t >= 1) drop.state = "absorbing"
        }
        if (drop.state === "absorbing") {
          const step = Math.min(1 - drop.absorbed, dt / absorbTime)
          drop.absorbed += step
          drop.vx *= 0.8
          drop.vy *= 0.8
          const host2 = pill(drop.index)
          host2.mass = Math.min(1, host2.mass + drop.mass * step)
          if (drop.absorbed >= 1) drops.splice(i, 1)
        }
      }
      const zeta = reduced ? 1 : 1 - 0.72 * clamp01(s.wobble)
      const omega = 26
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)))
      const h = dt / steps
      for (const [index, state] of pills) {
        for (let n = 0; n < steps; n++) {
          state.velocity += (omega * omega * (state.mass - state.scale) - 2 * zeta * omega * state.velocity) * h
          state.scale += state.velocity * h
        }
        if (index !== target && state.mass <= 0.002 && state.outgoing <= 0.002 && Math.abs(state.scale) < 0.004) pills.delete(index)
      }
      const hoverRect = rects[hover.index]
      if (hover.index >= 0 && hoverRect) {
        const k = 1 - Math.exp(-dt / 0.06)
        hover.x += (hoverRect.x + hoverRect.w / 2 - hover.x) * k
        hover.y += (hoverRect.y + hoverRect.h / 2 - hover.y) * k
        hover.w += (hoverRect.w - hover.w) * k
        hover.h += (hoverRect.h - hover.h) * k
      }
      const hoverGoal = s.hoverEffect && hover.index >= 0 && hover.index !== target ? 1 : 0
      hover.alpha += (hoverGoal - hover.alpha) * (1 - Math.exp(-dt / 0.08))
      render()
      const host = pills.get(target)
      const resting = drops.length === 0 && pills.size === 1 && host !== undefined && Math.abs(host.mass - host.scale) < 8e-4 && Math.abs(host.velocity) < 0.004
      const hovering = Math.abs(hoverGoal - hover.alpha) > 0.003 || (hoverRect !== undefined && Math.abs(hoverRect.x + hoverRect.w / 2 - hover.x) + Math.abs(hoverRect.w - hover.w) > 0.1)
      if (!resting || hovering) raf = requestAnimationFrame(frame)
      else if (host) {
        host.mass = 1
        host.scale = 1
        host.velocity = 0
        hover.alpha = hoverGoal
        render()
      }
    }
    const wake = () => {
      if (raf || disposed) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
    const settle = (index: number) => {
      pills.clear()
      drops.length = 0
      target = index
      const state = pill(index)
      state.mass = 1
      state.scale = 1
      state.velocity = 0
      render()
    }
    const go = (index: number, animate: boolean) => {
      if (index === target) return
      if (!rects[index] || !animate || still || target < 0) {
        settle(index)
        return
      }
      const now = performance.now()
      target = index
      pill(index)
      for (const drop of drops) {
        drop.index = index
        if (drop.state === "flying") plan(drop, index, now, false)
        if (drop.state === "absorbing") {
          drop.state = "flying"
          drop.mass *= 1 - drop.absorbed
          drop.absorbed = 0
          plan(drop, index, now, false)
        }
      }
      for (const from of [...pills.keys()]) if (from !== index) emit(from, index, now)
      wake()
    }
    const onOver = (event: Event) => {
      const item = (event.target as Element | null)?.closest<HTMLElement>("[data-gooey-index]")
      if (!item || !list.contains(item)) return
      const index = Number(item.dataset.gooeyIndex)
      const rect = rects[index]
      if (!rect) return
      if (hover.alpha < 0.01) {
        hover.x = rect.x + rect.w / 2
        hover.y = rect.y + rect.h / 2
        hover.w = rect.w
        hover.h = rect.h
      }
      hover.index = index
      wake()
    }
    const onLeave = () => {
      hover.index = -1
      wake()
    }
    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            measure()
            if (drops.length) render()
            else settle(target < 0 ? indexRef.current : target)
          })
    resizeObserver?.observe(stage)
    resizeObserver?.observe(list)
    list.addEventListener("pointerover", onOver)
    list.addEventListener("pointerleave", onLeave)
    measure()
    settle(indexRef.current)
    void document.fonts?.ready.then(() => {
      if (disposed) return
      measure()
      if (!drops.length) settle(target)
    })
    engineRef.current = {
      go: (index) => go(index, true),
      refresh: () => {
        render()
        wake()
      },
    }
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      resizeObserver?.disconnect()
      list.removeEventListener("pointerover", onOver)
      list.removeEventListener("pointerleave", onLeave)
      if (gl && pipeline) {
        gl.deleteBuffer(pipeline.buffer)
        gl.deleteProgram(pipeline.program)
      }
      engineRef.current = null
    }
  }, [items.length])

  useEffect(() => {
    engineRef.current?.go(current)
  }, [current])
  useEffect(() => {
    engineRef.current?.refresh()
  }, [pillColor, palette, gooeyness, size])

  const textColor = activeTextColor || contrastInk(pillRgb)
  const words = (interactive: boolean): ReactNode =>
    items.map((item, index) => {
      if (!interactive) {
        return (
          <li key={index} className="gooey-nav__item">
            <span className="gooey-nav__link">
              <span className="gooey-nav__label">{item.label}</span>
            </span>
          </li>
        )
      }
      return (
        <li key={index} className="gooey-nav__item" data-gooey-index={index} data-active={index === current ? "" : undefined}>
          <button type="button" className="gooey-nav__link" aria-pressed={index === current} disabled={disabled} onClick={() => index !== current && onChange(index)}>
            <span className="gooey-nav__label">{item.label}</span>
          </button>
        </li>
      )
    })
  const shown = `gooey-nav gooey-nav--framed ${SIZES[size] ?? SIZES.md}${flat ? " gooey-nav--flat" : ""} ${className}`.trim()
  const vars = { ...THEMES[palette], "--gn-pill": pillColor, "--gn-active-ink": textColor, ...style } as CSSProperties
  return (
    <nav className={shown} style={vars} aria-label={ariaLabel}>
      <span className="gooey-nav__rim" />
      <div ref={stageRef} className="gooey-nav__stage">
        <canvas ref={canvasRef} className="gooey-nav__canvas" aria-hidden="true" />
        <span ref={fallbackRef} className="gooey-nav__fallback" aria-hidden="true" />
        <ul ref={listRef} className="gooey-nav__list">
          {words(true)}
        </ul>
        <ul ref={overlayRef} className="gooey-nav__list gooey-nav__list--active" aria-hidden="true">
          {words(false)}
        </ul>
      </div>
    </nav>
  )
}
// AB:TIMER.GOOEY:END
