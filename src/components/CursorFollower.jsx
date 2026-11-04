import { useEffect, useRef } from 'react'

// Decorative cursor follower drawn as a real ink trail: a red "pen stroke"
// canvas that follows the tip dot behind the cursor. The visible line trails
// up to TRAIL_MAX_LEN px (~7.5cm, inside the requested 5-8cm range) and tapers
// + fades out over TRAIL_LIFE_MS, so the stroke evaporates like wet ink when
// the cursor rests. Skipped entirely for touch devices and reduced motion.
export default function CursorFollower() {
  const canvasRef = useRef(null)
  const dotRef = useRef(null)

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const canvas = canvasRef.current
    const dot = dotRef.current
    if (!finePointer || reducedMotion || !canvas || !dot) return undefined

    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    // 5-8cm ≈ 190-300px @96dpi → cap the stroke budget at 280px (~7.4cm)
    const TRAIL_MAX_LEN = 280
    const TRAIL_LIFE_MS = 420
    const HEAD_WIDTH = 3.2
    const TAIL_WIDTH = 0.6

    let raf = 0
    let width = 0
    let height = 0
    const points = [] // { x, y, t } — newest last
    let visible = false
    let strokeColor = '#D72323'
    let lastColorRead = 0

    // Theme-aware stroke color: refresh the resolved --danger every ~500ms
    const readTheme = (now) => {
      if (now - lastColorRead < 500) return
      lastColorRead = now
      const raw = getComputedStyle(document.documentElement).getPropertyValue('--danger').trim()
      if (raw) strokeColor = raw
    }

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const onMove = (e) => {
      const x = e.clientX
      const y = e.clientY
      const last = points[points.length - 1]
      // Skip micro-jitter but never skip big jumps (window re-entry)
      if (!last || Math.hypot(x - last.x, y - last.y) > 1.2) {
        points.push({ x, y, t: performance.now() })
        if (points.length > 80) points.shift()
      }
      if (!visible) {
        visible = true
        dot.classList.add('is-active')
      }
      dot.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`
    }

    // Cursor left the window: dry the ink immediately
    const onLeaveWindow = (e) => {
      if (!e.relatedTarget) {
        points.length = 0
        visible = false
        dot.classList.remove('is-active')
      }
    }

    const tick = () => {
      const now = performance.now()
      readTheme(now)

      // Drop aged ink from the tail…
      while (points.length && now - points[0].t > TRAIL_LIFE_MS) points.shift()
      // …then cap the stroke length from the newest point backwards.
      let budget = TRAIL_MAX_LEN
      let cut = points.length
      for (let i = points.length - 1; i > 0; i--) {
        const p0 = points[i - 1]
        const p1 = points[i]
        if ((budget -= Math.hypot(p1.x - p0.x, p1.y - p0.y)) <= 0) {
          cut = i
          break
        }
      }
      if (cut < points.length) points.splice(0, points.length - cut)

      ctx.clearRect(0, 0, width, height)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.strokeStyle = strokeColor

      for (let i = 1; i < points.length; i++) {
        const p0 = points[i - 1]
        const p1 = points[i]
        // 0 at the tail → 1 at the nib
        const ratio = i / (points.length - 1)
        const ageFade = Math.max(0, 1 - (now - p1.t) / TRAIL_LIFE_MS)
        ctx.globalAlpha = Math.min(1, 0.18 + 0.82 * ratio) * ageFade
        ctx.lineWidth = TAIL_WIDTH + (HEAD_WIDTH - TAIL_WIDTH) * ratio * ratio
        ctx.beginPath()
        ctx.moveTo(p0.x, p0.y)
        ctx.lineTo(p1.x, p1.y)
        ctx.stroke()
      }
      ctx.globalAlpha = 1

      raf = requestAnimationFrame(tick)
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    window.addEventListener('mouseout', onLeaveWindow, { passive: true })
    window.addEventListener('resize', resize)
    raf = requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseout', onLeaveWindow)
      window.removeEventListener('resize', resize)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="cursor-follower-canvas" aria-hidden="true" />
      <span ref={dotRef} className="cursor-follower-dot" aria-hidden="true" />
    </>
  )
}
