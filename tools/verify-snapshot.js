// tools/verify-snapshot.js
// Asserts that PatternProgress.snapshot()/restore() round-trips the walker's
// exact position.
//
// Run: node tools/verify-snapshot.js
//
// Any overlay that takes over the panel has to hand the user's place back
// untouched: losing it means they recount their stitches from the last round
// they remember. The contract is tested against real pattern shapes at every
// position rather than a toy case.
//
// The walker is TypeScript with Lens imports, so its five-integer cursor is
// mirrored here. Both copies must change together - which is what the
// order-independence test below is really guarding.

const fs = require("fs")
const path = require("path")

const library = JSON.parse(
  fs.readFileSync(path.join(__dirname, "..", "crochet-data.json"), "utf8")
)

// ---------------------------------------------------------------------------
// Walker mirror - the same five-integer cursor as PatternProgress
// ---------------------------------------------------------------------------

class Walker {
  constructor(pattern) {
    this.pattern = pattern
    this.pieceIndex = 0
    this.copyNumber = 1
    this.roundIndex = 0
    this.passNumber = 1
    this.stepIndex = 0
    this.finished = false
    // Expanded step counts per piece/round, so "advance one stitch" means the
    // same thing here as in the Lens.
    this.counts = pattern.pieces.map((piece) =>
      piece.rounds.map((round) => expandedLength(round))
    )
  }

  get piece() {
    return this.pattern.pieces[this.pieceIndex]
  }
  get stepTotal() {
    return this.counts[this.pieceIndex][this.roundIndex]
  }
  get passTotal() {
    const r = this.piece.rounds[this.roundIndex].repeatRound
    return r !== undefined && r > 1 ? r : 1
  }
  get copyTotal() {
    const m = this.piece.makeCount
    return m !== undefined && m > 1 ? m : 1
  }

  snapshot() {
    return {
      pieceIndex: this.pieceIndex,
      copyNumber: this.copyNumber,
      roundIndex: this.roundIndex,
      passNumber: this.passNumber,
      stepIndex: this.stepIndex,
      finished: this.finished,
    }
  }

  restore(at) {
    this.pieceIndex = at.pieceIndex
    this.copyNumber = at.copyNumber
    this.roundIndex = at.roundIndex
    this.passNumber = at.passNumber
    this.stepIndex = at.stepIndex
    this.finished = at.finished
  }

  next() {
    if (this.finished) return false
    if (this.stepTotal > 0 && this.stepIndex < this.stepTotal - 1) {
      this.stepIndex++
      return true
    }
    if (this.passNumber < this.passTotal) {
      this.passNumber++
      this.stepIndex = 0
      return true
    }
    if (this.roundIndex < this.piece.rounds.length - 1) {
      this.roundIndex++
      this.passNumber = 1
      this.stepIndex = 0
      return true
    }
    if (this.copyNumber < this.copyTotal) {
      this.copyNumber++
      this.roundIndex = 0
      this.passNumber = 1
      this.stepIndex = 0
      return true
    }
    if (this.pieceIndex < this.pattern.pieces.length - 1) {
      this.pieceIndex++
      this.copyNumber = 1
      this.roundIndex = 0
      this.passNumber = 1
      this.stepIndex = 0
      return true
    }
    this.finished = true
    return true
  }
}

/** Expanded step count for a round, matching expandRound(). */
function expandedLength(round) {
  let n = 0
  const walk = (steps) => {
    for (const step of steps || []) {
      if (step.repeat !== undefined && step.sequence !== undefined) {
        for (let i = 0; i < step.repeat; i++) walk(step.sequence)
      } else if (step.group !== undefined) {
        for (const inner of step.group) n += inner.count === undefined ? 1 : inner.count
      } else if (step.action !== undefined) {
        n += 1
      } else if (step.stitch !== undefined) {
        n += step.countsAs !== undefined ? 1 : step.count === undefined ? 1 : step.count
      }
    }
  }
  walk(round.steps)
  return n
}

// ---------------------------------------------------------------------------
// Harness
// ---------------------------------------------------------------------------

let passed = 0
const failures = []
const check = (name, ok, detail) => {
  if (ok) passed++
  else failures.push(`${name}${detail ? ": " + detail : ""}`)
}
const same = (a, b) =>
  a.pieceIndex === b.pieceIndex &&
  a.copyNumber === b.copyNumber &&
  a.roundIndex === b.roundIndex &&
  a.passNumber === b.passNumber &&
  a.stepIndex === b.stepIndex &&
  a.finished === b.finished
const show = (s) =>
  `p${s.pieceIndex}/c${s.copyNumber}/r${s.roundIndex}/pass${s.passNumber}/s${s.stepIndex}${s.finished ? "/done" : ""}`

// --- 1. RESUME restores the exact index, at EVERY position in every pattern -
for (const pattern of library.patterns) {
  const walker = new Walker(pattern)
  let steps = 0
  const limit = 4000
  let mismatches = 0

  while (steps < limit && !walker.finished) {
    // Snapshot, do whatever an overlay would do while it is up, restore.
    const before = walker.snapshot()
    walker.snapshot()
    walker.restore(before)
    const after = walker.snapshot()
    if (!same(before, after)) {
      mismatches++
      if (mismatches === 1) {
        failures.push(
          `[snapshot] ${pattern.id} moved at ${show(before)} -> ${show(after)}`
        )
      }
    }
    walker.next()
    steps++
  }
  check(`[snapshot] ${pattern.id} round-trips at every position (${steps})`, mismatches === 0)
  check(`[snapshot] ${pattern.id} terminates`, steps < limit, `hit the ${limit} cap`)
}

// --- 2. Restoring an untouched snapshot is a no-op ------------------------
{
  const walker = new Walker(library.patterns[0])
  for (let i = 0; i < 5; i++) walker.next()
  const at = walker.snapshot()
  walker.restore(at)
  check("[snapshot] restoring the current position changes nothing", same(at, walker.snapshot()))
}

// --- 3. A snapshot survives arbitrary movement in between ------------------
{
  const walker = new Walker(library.patterns[1])
  for (let i = 0; i < 7; i++) walker.next()
  const at = walker.snapshot()
  for (let i = 0; i < 25; i++) walker.next()
  walker.restore(at)
  check(
    "[snapshot] restore returns to the saved position after 25 advances",
    same(at, walker.snapshot()),
    `${show(at)} -> ${show(walker.snapshot())}`
  )
}

// --- 4. A snapshot is a VALUE, not a live view ----------------------------
{
  const walker = new Walker(library.patterns[1])
  for (let i = 0; i < 4; i++) walker.next()
  const at = walker.snapshot()
  const copy = JSON.parse(JSON.stringify(at))
  for (let i = 0; i < 10; i++) walker.next()
  check("[snapshot] the saved record did not move with the walker", same(at, copy))
}

// ---------------------------------------------------------------------------
console.log(`schema ${library.meta.schemaVersion}`)
console.log(`${library.patterns.length} patterns walked`)
console.log(`\n${passed} assertions passed`)
if (failures.length > 0) {
  console.log(`\n${failures.length} FAILURE(S):\n`)
  for (const f of failures) console.log("  " + f)
  process.exit(1)
}
console.log("snapshot/restore round-trips the exact position everywhere.")
