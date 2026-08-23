// tools/verify-motion.js
// Tests the motion precompute layer against crochet-data.json.
//
// Run: node tools/verify-motion.js
//
// Mirrors Assets/Scripts/StitchMotionPath.ts. The module itself is TypeScript
// with Lens imports, so the maths is reimplemented here rather than imported -
// which means BOTH copies have to change together. The tests exist to catch the
// case where they do not.

const fs = require("fs")
const path = require("path")

const library = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "crochet-data.json"), "utf8")
)

const SAMPLES_PER_PHASE = 32
const RESULT_NOTE_MS = 400

const stitchById = new Map()
for (const stitch of library.stitches) {
  stitchById.set(stitch.id, stitch)
  for (const alias of stitch.aliases || []) {
    stitchById.set(alias, stitch)
  }
}

// ---------------------------------------------------------------------------
// Maths under test
// ---------------------------------------------------------------------------

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const clampPoint = (p) => ({ x: clamp01(p.x), y: clamp01(p.y) })

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t
  const t3 = t2 * t
  return {
    x:
      0.5 *
      (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  }
}

function tessellate(waypoints, samples) {
  if (!waypoints || waypoints.length === 0) return []
  if (waypoints.length === 1) {
    return new Array(samples).fill(0).map(() => clampPoint(waypoints[0]))
  }
  const out = []
  const spans = waypoints.length - 1
  for (let i = 0; i < samples; i++) {
    const u = samples === 1 ? 1 : i / (samples - 1)
    const scaled = u * spans
    let span = Math.floor(scaled)
    if (span >= spans) span = spans - 1
    const local = scaled - span
    const p1 = waypoints[span]
    const p2 = waypoints[span + 1]
    const p0 = span > 0 ? waypoints[span - 1] : p1
    const p3 = span + 2 < waypoints.length ? waypoints[span + 2] : p2
    out.push(clampPoint(catmullRom(p0, p1, p2, p3, local)))
  }
  return out
}

function remapPhase(phase, offset, width) {
  return Object.assign({}, phase, {
    startPct: offset + phase.startPct * width,
    endPct: offset + phase.endPct * width,
  })
}

function phaseListFor(stitch) {
  const motion = stitch.motion
  if (!motion) return null

  if (motion.playbackMode === "composed") {
    const composed = stitch.composedOf
    if (!composed || composed.length === 0) return null
    const inner = stitchById.get(composed[0].stitch)
    if (!inner || !inner.motion || !inner.motion.phases) return null

    const reps = composed[0].count > 0 ? composed[0].count : 1
    const interstitial = motion.interstitial
    const interstitialMs = interstitial ? interstitial.durationMs : 0
    const gaps = reps > 1 ? reps - 1 : 0
    const playMs = motion.durationMs - interstitialMs * gaps
    const repSpan = motion.durationMs > 0 ? playMs / reps / motion.durationMs : 1 / reps
    const gapSpan = motion.durationMs > 0 ? interstitialMs / motion.durationMs : 0

    const out = []
    let cursor = 0
    for (let r = 0; r < reps; r++) {
      for (const p of inner.motion.phases) out.push(remapPhase(p, cursor, repSpan))
      cursor += repSpan
      if (r < reps - 1 && interstitial && gapSpan > 0) {
        const lastPath = inner.motion.phases[inner.motion.phases.length - 1].hookPath
        const hold = lastPath && lastPath.length ? lastPath[lastPath.length - 1] : { x: 0.5, y: 0.5 }
        out.push({
          id: "interstitial-" + r,
          caption: interstitial.caption,
          startPct: cursor,
          endPct: cursor + gapSpan,
          easing: "linear",
          hookPath: [hold],
          highlight: interstitial.highlight,
        })
        cursor += gapSpan
      }
    }
    return { phases: out, motion, repeatOf: inner.id, reps }
  }

  if (!motion.phases || motion.phases.length === 0) return null
  return { phases: motion.phases, motion, repeatOf: null, reps: 1 }
}

function buildPath(stitch) {
  const resolved = phaseListFor(stitch)
  if (!resolved) return null
  const points = []
  const spans = []
  for (const phase of resolved.phases) {
    const samples = tessellate(phase.hookPath, SAMPLES_PER_PHASE)
    const firstIndex = points.length
    for (const s of samples) points.push(s)
    spans.push({ phase, firstIndex, lastIndex: points.length - 1 })
  }
  const arcLengths = []
  let total = 0
  for (let i = 0; i < points.length; i++) {
    if (i > 0) {
      const dx = points[i].x - points[i - 1].x
      const dy = points[i].y - points[i - 1].y
      total += Math.sqrt(dx * dx + dy * dy)
    }
    arcLengths.push(total)
  }
  return {
    stitchId: stitch.id,
    points,
    arcLengths,
    totalLength: total,
    phases: spans,
    durationMs: resolved.motion.durationMs,
    repeatOf: resolved.repeatOf,
    reps: resolved.reps,
  }
}

function phaseIndexAt(p, t) {
  for (let i = 0; i < p.phases.length; i++) {
    const ph = p.phases[i].phase
    if (t >= ph.startPct && t < ph.endPct) return i
  }
  return p.phases.length - 1
}

function captionAt(p, t) {
  const i = phaseIndexAt(p, t)
  const ph = p.phases[i].phase
  if (ph.resultNote && p.durationMs > 0) {
    const tail = RESULT_NOTE_MS / p.durationMs
    if (t >= ph.endPct - tail) return ph.resultNote
  }
  return ph.caption
}

// ---------------------------------------------------------------------------
// Harness
// ---------------------------------------------------------------------------

let passed = 0
const failures = []

function check(name, condition, detail) {
  if (condition) {
    passed++
  } else {
    failures.push(`${name}${detail ? ": " + detail : ""}`)
  }
}

const near = (a, b, eps) => Math.abs(a - b) <= (eps === undefined ? 1e-9 : eps)

const animated = library.stitches.filter((s) => s.motion)
const withPhases = animated.filter((s) => buildPath(s) !== null)

// --- 1. Tessellated point count is stable per stitch -----------------------
for (const stitch of withPhases) {
  const a = buildPath(stitch)
  const b = buildPath(stitch)
  const expected = a.phases.length * SAMPLES_PER_PHASE
  check(
    `[count] ${stitch.id} is phases x ${SAMPLES_PER_PHASE}`,
    a.points.length === expected,
    `${a.points.length} !== ${expected}`
  )
  check(
    `[count] ${stitch.id} is deterministic`,
    a.points.length === b.points.length &&
      a.points.every((p, i) => near(p.x, b.points[i].x) && near(p.y, b.points[i].y)),
    "two builds differ"
  )
  check(
    `[count] ${stitch.id} arc table matches point count`,
    a.arcLengths.length === a.points.length
  )
  check(`[count] ${stitch.id} has non-zero length`, a.totalLength > 0)
}

// --- 2. t=0 and t=1 land on the first and last waypoint -------------------
for (const stitch of withPhases) {
  const p = buildPath(stitch)
  const phases = p.phases
  const firstAuthored = phases[0].phase.hookPath[0]
  const lastPath = phases[phases.length - 1].phase.hookPath
  const lastAuthored = lastPath[lastPath.length - 1]

  const start = p.points[0]
  const end = p.points[p.points.length - 1]

  check(
    `[ends] ${stitch.id} t=0 is the first waypoint`,
    near(start.x, clamp01(firstAuthored.x), 1e-9) && near(start.y, clamp01(firstAuthored.y), 1e-9),
    `got (${start.x},${start.y}) want (${firstAuthored.x},${firstAuthored.y})`
  )
  check(
    `[ends] ${stitch.id} t=1 is the last waypoint`,
    near(end.x, clamp01(lastAuthored.x), 1e-9) && near(end.y, clamp01(lastAuthored.y), 1e-9),
    `got (${end.x},${end.y}) want (${lastAuthored.x},${lastAuthored.y})`
  )

  // Every phase's own ends must sit on its own authored ends too, or the hook
  // would cut a corner across a phase boundary.
  for (const span of phases) {
    const wp = span.phase.hookPath
    if (!wp || wp.length === 0) continue
    const a = p.points[span.firstIndex]
    const b = p.points[span.lastIndex]
    check(
      `[ends] ${stitch.id}/${span.phase.id} phase start on waypoint`,
      near(a.x, clamp01(wp[0].x), 1e-9) && near(a.y, clamp01(wp[0].y), 1e-9)
    )
    check(
      `[ends] ${stitch.id}/${span.phase.id} phase end on waypoint`,
      near(b.x, clamp01(wp[wp.length - 1].x), 1e-9) &&
        near(b.y, clamp01(wp[wp.length - 1].y), 1e-9)
    )
  }
}

// --- 3. Phase boundaries map to the correct captions ----------------------
for (const stitch of withPhases) {
  const p = buildPath(stitch)

  // Spans must tile 0-1 with no gap and no overlap, or some t has no phase.
  check(`[phase] ${stitch.id} starts at 0`, near(p.phases[0].phase.startPct, 0, 1e-9))
  check(
    `[phase] ${stitch.id} ends at 1`,
    near(p.phases[p.phases.length - 1].phase.endPct, 1, 1e-9),
    `${p.phases[p.phases.length - 1].phase.endPct}`
  )
  for (let i = 1; i < p.phases.length; i++) {
    check(
      `[phase] ${stitch.id} span ${i} is contiguous`,
      near(p.phases[i].phase.startPct, p.phases[i - 1].phase.endPct, 1e-9),
      `${p.phases[i - 1].phase.endPct} -> ${p.phases[i].phase.startPct}`
    )
  }

  // Just inside each phase, the caption is that phase's caption.
  for (let i = 0; i < p.phases.length; i++) {
    const ph = p.phases[i].phase
    const justInside = ph.startPct + (ph.endPct - ph.startPct) * 0.05
    check(
      `[phase] ${stitch.id}/${ph.id} caption at start`,
      captionAt(p, justInside) === ph.caption,
      `got "${captionAt(p, justInside)}"`
    )
    check(
      `[phase] ${stitch.id}/${ph.id} index at start`,
      phaseIndexAt(p, justInside) === i
    )
  }

  // A resultNote takes over for the tail of its phase, and only there.
  for (const span of p.phases) {
    const ph = span.phase
    if (!ph.resultNote) continue
    const tail = RESULT_NOTE_MS / p.durationMs
    const inTail = ph.endPct - tail * 0.5
    const beforeTail = ph.endPct - tail * 1.5
    check(
      `[phase] ${stitch.id}/${ph.id} resultNote in tail`,
      captionAt(p, inTail) === ph.resultNote
    )
    if (beforeTail > ph.startPct) {
      check(
        `[phase] ${stitch.id}/${ph.id} caption before tail`,
        captionAt(p, beforeTail) === ph.caption
      )
    }
  }
}

// --- 4. Composed motions replay the inner stitch the right number of times -
for (const stitch of animated) {
  if (stitch.motion.playbackMode !== "composed") continue
  const p = buildPath(stitch)
  check(`[composed] ${stitch.id} builds`, p !== null)
  if (!p) continue
  const inner = stitchById.get(stitch.composedOf[0].stitch)
  const innerCount = inner.motion.phases.length
  const reps = stitch.composedOf[0].count
  const expectedPhases = innerCount * reps + (stitch.motion.interstitial ? reps - 1 : 0)
  check(
    `[composed] ${stitch.id} phase count`,
    p.phases.length === expectedPhases,
    `${p.phases.length} !== ${expectedPhases}`
  )
  check(`[composed] ${stitch.id} names its source`, p.repeatOf === inner.id)
  // The interstitial must be reachable, which was the bug the remap fixes.
  if (stitch.motion.interstitial) {
    const found = p.phases.some(
      (s) => s.phase.caption === stitch.motion.interstitial.caption
    )
    check(`[composed] ${stitch.id} interstitial is reachable`, found)
    // And every repetition's phases must be distinguishable by span.
    const firstRep = p.phases[0].phase
    const lastRep = p.phases[p.phases.length - 1].phase
    check(
      `[composed] ${stitch.id} repetitions occupy different spans`,
      lastRep.startPct > firstRep.endPct
    )
  }
}

// --- 5. Stitches without motion have the text fallback available ----------
for (const stitch of library.stitches) {
  if (stitch.motion) continue
  check(
    `[fallback] ${stitch.id} has a description`,
    typeof stitch.description === "string" && stitch.description.length > 0
  )
  check(
    `[fallback] ${stitch.id} has a commonMistake`,
    typeof stitch.commonMistake === "string" && stitch.commonMistake.length > 0,
    "no commonMistake to show in place of a diagram"
  )
}
check(
  "[fallback] mr offers a beginner alternative",
  !!(stitchById.get("mr") || {}).beginnerAlternative
)

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

console.log(`schema ${library.meta.schemaVersion}`)
console.log(
  `${animated.length} stitches with motion, ${withPhases.length} playable, ` +
    `${library.stitches.length - animated.length} text-only`
)
for (const s of withPhases) {
  const p = buildPath(s)
  console.log(
    `  ${s.id.padEnd(5)} ${String(p.phases.length).padStart(2)} phases  ` +
      `${String(p.points.length).padStart(3)} points  len ${p.totalLength.toFixed(3)}` +
      (p.repeatOf ? `  (replays ${p.repeatOf} x${p.reps})` : "")
  )
}
console.log(`\n${passed} assertions passed`)

if (failures.length > 0) {
  console.log(`\n${failures.length} FAILURE(S):\n`)
  for (const f of failures) console.log("  " + f)
  process.exit(1)
}
console.log("All motion checks pass.")
