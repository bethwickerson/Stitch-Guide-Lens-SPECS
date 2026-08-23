// tools/verify-counts.js
// Walks every round of every piece of every pattern in crochet-data.json,
// derives the running stitch total from each step's consumes/produces, and
// asserts it matches the round's declared expectedCount.
//
// Run: node tools/verify-counts.js
// Exits non-zero on any mismatch so it can gate a build.
//
// A mismatch is a TRANSCRIPTION bug, never a reason to edit expectedCount:
// expectedCount is what the published pattern says, and the derived total is
// what our step list actually produces. When they disagree, the step list is
// wrong.

const fs = require("fs")
const path = require("path")

const dataPath = path.join(__dirname, "..", "crochet-data.json")
const library = JSON.parse(fs.readFileSync(dataPath, "utf8"))

// ---------------------------------------------------------------------------
// Stitch lookup, with aliases resolved once at parse time
// ---------------------------------------------------------------------------

const stitchById = new Map()
for (const stitch of library.stitches) {
  stitchById.set(stitch.id, stitch)
  for (const alias of stitch.aliases || []) {
    if (stitchById.has(alias)) {
      throw new Error(`alias "${alias}" on ${stitch.id} collides with a real stitch id`)
    }
    stitchById.set(alias, stitch)
  }
}

function stitchOf(id) {
  const found = stitchById.get(id)
  if (!found) {
    throw new Error(`unknown stitch id "${id}"`)
  }
  return found
}

// ---------------------------------------------------------------------------
// Step accounting
// ---------------------------------------------------------------------------

/**
 * Whether a step produces the kind of stitch this round counts in.
 *
 * "stitch" counts everything that is not explicitly excluded. A named unit -
 * "dc", "cluster" - counts only steps that produce that stitch, including a
 * turning chain standing in for one via countsAs. Bookkeeping actions are never
 * filtered out here; they are handled by accountAction.
 */
function countsTowardUnit(step, countUnit) {
  if (countUnit === undefined || countUnit === "stitch") {
    return true
  }
  if (step.action !== undefined) {
    return true
  }
  if (step.group !== undefined) {
    return true
  }
  const unit = step.countsAs !== undefined ? step.countsAs : step.stitch
  return unit === countUnit
}

/**
 * How many stitches a step consumes from the round below and produces into the
 * current round. Returns null for a step that takes no part in the count.
 *
 * The rules that are easy to get wrong, all of them load-bearing:
 *   - inc is 1 -> 2 and dec is 2 -> 1, which comes straight off the stitch entry.
 *   - countsAs collapses the whole step to ONE stitch of the named type. A ch-3
 *     that counts as a dc is one dc, not three.
 *   - excludeFromCount drops the step entirely (turning chains, the ch-1 of a
 *     joined round).
 *   - into "sameStitch" means the whole group shares one parent stitch, so it
 *     consumes 1 in total rather than 1 per stitch worked.
 */
function accountStep(step, roundTotalBefore, countUnit) {
  if (step.excludeFromCount) {
    return null
  }

  // countUnit narrows WHAT is being counted. A granny round declares its total
  // in dc, so the ch-2 corner spaces and ch-1 separators are fabric but not
  // countable stitches. Without this filter every granny round over-counts by
  // exactly its chain spaces.
  if (!countsTowardUnit(step, countUnit)) {
    return null
  }

  if (step.action !== undefined) {
    return accountAction(step, roundTotalBefore)
  }

  if (step.group !== undefined) {
    // A group is several different stitches worked into one place.
    let produces = 0
    for (const inner of step.group) {
      const part = accountStep(inner, roundTotalBefore, countUnit)
      if (part !== null) {
        produces += part.produces
      }
    }
    const consumes = step.into === "sameStitch" ? 1 : produces
    return { consumes, produces }
  }

  if (step.stitch === undefined) {
    return null
  }

  const stitch = stitchOf(step.stitch)
  const count = step.count === undefined ? 1 : step.count

  // countsAs: the step stands in for exactly one stitch of the named type.
  if (step.countsAs !== undefined) {
    const substitute = stitchOf(step.countsAs)
    return { consumes: substitute.consumes, produces: substitute.produces }
  }

  // A chain worked as fabric produces loops but eats nothing below it; that is
  // already encoded as consumes 0 on the stitch entry, so no special case here.
  if (step.into === "sameStitch") {
    return { consumes: stitch.consumes > 0 ? 1 : 0, produces: stitch.produces * count }
  }

  return { consumes: stitch.consumes * count, produces: stitch.produces * count }
}

function accountAction(step, roundTotalBefore) {
  switch (step.action) {
    case "attachPiece":
      // Joins a finished piece in across N stitches of this round: N in, N out.
      return { consumes: step.acrossStitches, produces: step.acrossStitches }
    case "closeFlat":
      // Works across both layers of a flattened tube, sealing it.
      return { consumes: roundTotalBefore, produces: step.resultingCount }
    case "joinPieces":
      // Two finished pieces become one round; nothing is consumed from a round
      // below because there is no round below yet.
      return { consumes: 0, produces: step.resultingCount }
    default:
      // turn, join, flipWork, fastenOff, slipToNextSpace, changeColor: all
      // bookkeeping, no stitches.
      return null
  }
}

/** Expands repeat blocks and sums the round. */
function deriveRound(round) {
  let produced = 0
  let carried = 0 // stitches available in the round below, for closeFlat

  function run(steps) {
    for (const step of steps) {
      if (step.repeat !== undefined && step.sequence !== undefined) {
        for (let i = 0; i < step.repeat; i++) {
          run(step.sequence)
        }
        continue
      }
      const part = accountStep(step, carried, round.countUnit)
      if (part === null) {
        continue
      }
      if (step.action === "closeFlat") {
        // closeFlat replaces the round rather than adding to it.
        produced = part.produces
        continue
      }
      produced += part.produces
    }
  }

  // countBasis may be the string "foundationChain" rather than a number, in
  // which case there is no fixed basis to carry.
  carried = typeof round.countBasis === "number" ? round.countBasis : 0
  run(round.steps || [])
  return produced
}

/** Rounds with nothing to count: no unit, no declared total, or no steps. */
function skippable(round) {
  if (round.countUnit === "none") {
    return "countUnit none"
  }
  if (round.expectedCount === null || round.expectedCount === undefined) {
    return "no expectedCount"
  }
  if (!round.steps || round.steps.length === 0) {
    return "no steps"
  }
  return null
}

// ---------------------------------------------------------------------------
// Walk
// ---------------------------------------------------------------------------

const mismatches = []
let checked = 0
let skipped = 0

for (const pattern of library.patterns) {
  const pieces = pattern.pieces || []
  for (const piece of pieces) {
    for (const round of piece.rounds || []) {
      const skip = skippable(round)
      if (skip !== null) {
        skipped++
        continue
      }
      checked++
      let derived
      try {
        derived = deriveRound(round)
      } catch (err) {
        mismatches.push({
          pattern: pattern.id,
          piece: piece.id,
          round: round.label,
          expected: round.expectedCount,
          derived: `ERROR: ${err.message}`,
        })
        continue
      }
      if (derived !== round.expectedCount) {
        mismatches.push({
          pattern: pattern.id,
          piece: piece.id,
          round: round.label,
          expected: round.expectedCount,
          derived,
        })
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

console.log(`schema ${library.meta.schemaVersion}`)
console.log(`${library.patterns.length} patterns, ${checked} rounds checked, ${skipped} skipped`)

if (mismatches.length === 0) {
  console.log("\nAll rounds reconcile.")
  process.exit(0)
}

console.log(`\n${mismatches.length} MISMATCH(ES):\n`)
for (const m of mismatches) {
  console.log(
    `  ${m.pattern} / ${m.piece} / ${m.round}: expected ${m.expected}, derived ${m.derived}`
  )
}
process.exit(1)
