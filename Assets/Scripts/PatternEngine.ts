// PatternEngine.ts
// Pure pattern-walking logic. No scene, no components, no I/O - so it can be
// reasoned about and unit-checked on its own (see tools/verify-counts.js, which
// implements the same counting rules against the raw JSON).
//
// Responsibilities:
//   1. Walk piece -> copy -> round -> pass -> step for multi-piece patterns.
//   2. Expand repeat blocks while PRESERVING which repetition each step is in.
//   3. Derive the running total from consumes/produces, honouring countUnit,
//      countsAs, excludeFromCount and sameStitch.
//   4. Track the CURRENT YARN COLOUR across changeColor steps. A piece's yarnRef
//      is only where it starts; six rounds in the wrong colour cannot be undone,
//      so the colour is first-class state rather than something the panel infers.
//   5. Reconcile each round's derived total against its expectedCount.

import {
  ActionStep,
  GroupStep,
  Pattern,
  Piece,
  Round,
  Step,
  StitchStep,
  getStitch,
  isActionStep,
  isGroupStep,
  isRepeatStep,
  isStitchStep,
  yarnLabel,
} from "../Data/CrochetData"

// ---------------------------------------------------------------------------
// Expanded step
// ---------------------------------------------------------------------------

export type GuideStepKind = "stitch" | "action"

/** One thing the user does with their hands. */
export interface GuideStep {
  kind: GuideStepKind
  /** Stitch id from the library, or "" for an action step. */
  stitchId: string
  /** Display name - "Increase", or "Turn work" for an action. */
  name: string
  abbreviation: string
  produces: number
  consumes: number
  /** Whether this step's output counts toward the round total. */
  counts: boolean
  into: string | null
  loopMode: string | null
  note: string | null
  /** For an action step, the raw action id. */
  action: string | null
  /** changeColor: the yarn ref in force from this step onward. */
  yarnRef: string | null
  stepNumber: number
  stepTotal: number
  /** 1-based repetition of the enclosing repeat block; 0 when not in one. */
  repeatIndex: number
  repeatTotal: number
  /** Round total once this step is worked. */
  runningTotal: number
}

/** An exact walker position. Five integers and a flag - nothing derived. */
export interface ProgressSnapshot {
  pieceIndex: number
  copyNumber: number
  roundIndex: number
  passNumber: number
  stepIndex: number
  finished: boolean
}

export interface RoundTally {
  expected: number | null
  counted: number
  worked: number
  excluded: number
  matches: boolean
  /** True when the round declares no countable total (generative rounds). */
  unverifiable: boolean
}

// ---------------------------------------------------------------------------
// Counting rules
// ---------------------------------------------------------------------------

/**
 * Whether a step produces the kind of stitch this round counts in.
 *
 * A granny round declares its total in dc, so its ch-2 corner spaces are fabric
 * but not countable stitches. Mirrors countsTowardUnit in
 * tools/verify-counts.js - if one changes, both must.
 */
function countsTowardUnit(step: Step, countUnit: string | undefined): boolean {
  if (countUnit === undefined || countUnit === "stitch") {
    return true
  }
  if (isActionStep(step) || isGroupStep(step)) {
    return true
  }
  if (isStitchStep(step)) {
    const unit = step.countsAs !== undefined ? step.countsAs : step.stitch
    return unit === countUnit
  }
  return true
}

function excluded(step: Step): boolean {
  const flag = (step as StitchStep).excludeFromCount
  return flag === true
}

/** "turn" -> "Turn work". Actions have no entry in the stitch library. */
function actionName(step: ActionStep): string {
  switch (step.action) {
    case "turn":
      return "Turn work"
    case "join":
      return "Join round"
    case "slipToNextSpace":
      return "Slip to next space"
    case "flipWork":
      return "Flip work"
    case "fastenOff":
      return "Fasten off"
    case "changeColor":
      return "Change colour"
    case "joinPieces":
      return "Join pieces"
    case "attachPiece":
      return "Attach " + (step.piece !== undefined ? step.piece : "piece")
    case "closeFlat":
      return "Close flat"
    default:
      return step.action
  }
}

// ---------------------------------------------------------------------------
// Expansion
// ---------------------------------------------------------------------------

function blank(): GuideStep {
  return {
    kind: "action",
    stitchId: "",
    name: "",
    abbreviation: "",
    produces: 0,
    consumes: 0,
    counts: false,
    into: null,
    loopMode: null,
    note: null,
    action: null,
    yarnRef: null,
    stepNumber: 0,
    stepTotal: 0,
    repeatIndex: 0,
    repeatTotal: 0,
    runningTotal: 0,
  }
}

function pushStitch(
  out: GuideStep[],
  step: StitchStep,
  countUnit: string | undefined,
  repeatIndex: number,
  repeatTotal: number
): void {
  const stitch = getStitch(step.stitch)
  const counts = !excluded(step) && countsTowardUnit(step, countUnit)
  const count = step.count !== undefined ? step.count : 1

  // countsAs collapses the whole step to ONE stitch of the named type: a ch-3
  // standing in for a dc is one dc, not three.
  if (step.countsAs !== undefined) {
    const substitute = getStitch(step.countsAs)
    const item = blank()
    item.kind = "stitch"
    item.stitchId = step.stitch
    item.name = stitch !== null ? stitch.name : step.stitch
    item.abbreviation = stitch !== null ? stitch.abbreviation : step.stitch
    item.produces = substitute !== null ? substitute.produces : 1
    item.consumes = substitute !== null ? substitute.consumes : 0
    item.counts = counts
    item.into = step.into !== undefined ? step.into : null
    item.loopMode = step.loopMode !== undefined ? step.loopMode : null
    item.note = step.note !== undefined ? step.note : null
    item.repeatIndex = repeatIndex
    item.repeatTotal = repeatTotal
    out.push(item)
    return
  }

  const produces = stitch !== null ? stitch.produces : 0
  const consumes = stitch !== null ? stitch.consumes : 0

  for (let i = 0; i < count; i++) {
    const item = blank()
    item.kind = "stitch"
    item.stitchId = step.stitch
    item.name = stitch !== null ? stitch.name : step.stitch
    item.abbreviation = stitch !== null ? stitch.abbreviation : step.stitch
    item.produces = produces
    // into "sameStitch" means the whole run shares one parent stitch, so only
    // the first of them eats anything from the round below.
    item.consumes = step.into === "sameStitch" && i > 0 ? 0 : consumes
    item.counts = counts
    item.into = step.into !== undefined ? step.into : null
    item.loopMode = step.loopMode !== undefined ? step.loopMode : null
    item.note = step.note !== undefined ? step.note : null
    item.repeatIndex = repeatIndex
    item.repeatTotal = repeatTotal
    out.push(item)
  }
}

function pushGroup(
  out: GuideStep[],
  step: GroupStep,
  countUnit: string | undefined,
  repeatIndex: number,
  repeatTotal: number
): void {
  const before = out.length
  for (let i = 0; i < step.group.length; i++) {
    pushStitch(out, step.group[i], countUnit, repeatIndex, repeatTotal)
  }
  if (step.into === "sameStitch") {
    for (let i = before; i < out.length; i++) {
      out[i].consumes = i === before ? 1 : 0
    }
  }
  if (excluded(step)) {
    for (let i = before; i < out.length; i++) {
      out[i].counts = false
    }
  }
}

function pushAction(
  out: GuideStep[],
  step: ActionStep,
  repeatIndex: number,
  repeatTotal: number
): void {
  const item = blank()
  item.kind = "action"
  item.name = actionName(step)
  item.action = step.action
  item.note = step.note !== undefined ? step.note : null
  item.repeatIndex = repeatIndex
  item.repeatTotal = repeatTotal

  if (step.action === "changeColor") {
    item.yarnRef = step.toYarnRef !== undefined ? step.toYarnRef : null
  } else if (step.action === "attachPiece") {
    const across = step.acrossStitches !== undefined ? step.acrossStitches : 0
    item.consumes = across
    item.produces = across
    item.counts = !excluded(step)
  } else if (step.action === "joinPieces") {
    item.produces = step.resultingCount !== undefined ? step.resultingCount : 0
    item.counts = !excluded(step)
  } else if (step.action === "closeFlat") {
    item.produces = step.resultingCount !== undefined ? step.resultingCount : 0
    item.counts = !excluded(step)
  }

  out.push(item)
}

function expandStep(
  out: GuideStep[],
  step: Step,
  countUnit: string | undefined,
  repeatIndex: number,
  repeatTotal: number
): void {
  if (isRepeatStep(step)) {
    for (let r = 1; r <= step.repeat; r++) {
      for (let i = 0; i < step.sequence.length; i++) {
        expandStep(out, step.sequence[i], countUnit, r, step.repeat)
      }
    }
    return
  }
  if (isGroupStep(step)) {
    pushGroup(out, step, countUnit, repeatIndex, repeatTotal)
    return
  }
  if (isActionStep(step)) {
    pushAction(out, step, repeatIndex, repeatTotal)
    return
  }
  if (isStitchStep(step)) {
    pushStitch(out, step, countUnit, repeatIndex, repeatTotal)
  }
}

/** Flattens a round into one entry per hand movement. */
export function expandRound(round: Round): GuideStep[] {
  const steps: GuideStep[] = []
  const source = round.steps !== undefined && round.steps !== null ? round.steps : []
  for (let i = 0; i < source.length; i++) {
    expandStep(steps, source[i], round.countUnit, 0, 0)
  }

  let running = 0
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]
    if (step.action === "closeFlat") {
      // closeFlat consumes the whole round and replaces it with half.
      running = step.produces
    } else if (step.counts) {
      running += step.produces
    }
    step.runningTotal = running
    step.stepNumber = i + 1
    step.stepTotal = steps.length
  }
  return steps
}

/** Reconciles a round's derived total against its declared expectedCount. */
export function tallyRound(round: Round, steps: GuideStep[]): RoundTally {
  let counted = 0
  let worked = 0
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]
    worked += step.produces
    if (step.action === "closeFlat") {
      counted = step.produces
    } else if (step.counts) {
      counted += step.produces
    }
  }
  const expected = round.expectedCount
  const unverifiable = expected === null || expected === undefined || round.countUnit === "none"
  return {
    expected: expected !== undefined ? expected : null,
    counted: counted,
    worked: worked,
    excluded: worked - counted,
    matches: unverifiable ? true : counted === expected,
    unverifiable: unverifiable,
  }
}

// ---------------------------------------------------------------------------
// Walker
// ---------------------------------------------------------------------------

/**
 * Cursor over a whole pattern.
 *
 * Four nested positions, outermost first:
 *   piece   - "head", "wings"; a multi-piece pattern has several
 *   copy     - a piece with makeCount 2 is worked twice
 *   round    - a round entry, which may itself stand for several real rounds
 *   pass     - which repetition of that round entry
 *   step     - one hand movement
 */
export class PatternProgress {
  private readonly _pattern: Pattern
  private readonly expanded: GuideStep[][][]
  private readonly tallies: RoundTally[][]

  private pieceIndex: number = 0
  private copyNumber: number = 1
  private roundIndex: number = 0
  private passNumber: number = 1
  private stepIndex: number = 0
  private finished: boolean = false

  constructor(pattern: Pattern) {
    this._pattern = pattern
    this.expanded = []
    this.tallies = []
    const pieces = pattern.pieces
    for (let p = 0; p < pieces.length; p++) {
      const perRound: GuideStep[][] = []
      const perTally: RoundTally[] = []
      const rounds = pieces[p].rounds
      for (let r = 0; r < rounds.length; r++) {
        const steps = expandRound(rounds[r])
        perRound.push(steps)
        perTally.push(tallyRound(rounds[r], steps))
      }
      this.expanded.push(perRound)
      this.tallies.push(perTally)
    }
  }

  get pattern(): Pattern {
    return this._pattern
  }

  get piece(): Piece {
    return this._pattern.pieces[this.pieceIndex]
  }

  get round(): Round {
    return this.piece.rounds[this.roundIndex]
  }

  get steps(): GuideStep[] {
    return this.expanded[this.pieceIndex][this.roundIndex]
  }

  get current(): GuideStep {
    const steps = this.steps
    // A round can legitimately expand to nothing (a generative round), so the
    // walker must still have something to hand the panel.
    return steps.length > 0 ? steps[this.stepIndex] : blank()
  }

  get tally(): RoundTally {
    return this.tallies[this.pieceIndex][this.roundIndex]
  }

  get pass(): number {
    return this.passNumber
  }

  get passTotal(): number {
    const repeat = this.round.repeatRound
    return repeat !== undefined && repeat > 1 ? repeat : 1
  }

  get copy(): number {
    return this.copyNumber
  }

  get copyTotal(): number {
    const make = this.piece.makeCount
    return make !== undefined && make > 1 ? make : 1
  }

  get atRoundEnd(): boolean {
    const steps = this.steps
    return steps.length === 0 || this.stepIndex === steps.length - 1
  }

  get isComplete(): boolean {
    return this.finished
  }

  /** True while the piece joins each round rather than spiralling. */
  get joinsRounds(): boolean {
    return this.piece.joinedRounds === true
  }

  /**
   * A stitch marker only helps in a spiral. A piece that joins every round has a
   * visible seam to count from, so prompting for a marker there is noise.
   */
  get usesStitchMarker(): boolean {
    return this.piece.usesStitchMarker === true && !this.joinsRounds
  }

  /**
   * The yarn in force at the cursor.
   *
   * Starts at the piece's yarnRef and follows every changeColor step up to and
   * including the current one. Recomputed rather than cached because back() can
   * step behind a colour change.
   */
  get yarnRef(): string | null {
    let ref: string | null = this.piece.yarnRef !== undefined ? this.piece.yarnRef : null
    const rounds = this.expanded[this.pieceIndex]
    for (let r = 0; r <= this.roundIndex && r < rounds.length; r++) {
      const steps = rounds[r]
      const upTo = r === this.roundIndex ? this.stepIndex : steps.length - 1
      for (let s = 0; s <= upTo && s < steps.length; s++) {
        const change = steps[s].yarnRef
        if (change !== null) {
          ref = change
        }
      }
    }
    return ref
  }

  private get onLastPass(): boolean {
    return this.passNumber >= this.passTotal
  }

  private get onLastRound(): boolean {
    return this.roundIndex >= this.piece.rounds.length - 1
  }

  private get onLastCopy(): boolean {
    return this.copyNumber >= this.copyTotal
  }

  private get onLastPiece(): boolean {
    return this.pieceIndex >= this._pattern.pieces.length - 1
  }

  /** Advances one stitch. Returns false when already parked at the very end. */
  next(): boolean {
    if (this.finished) {
      return false
    }
    const steps = this.steps
    if (steps.length > 0 && this.stepIndex < steps.length - 1) {
      this.stepIndex++
      return true
    }
    if (!this.onLastPass) {
      this.passNumber++
      this.stepIndex = 0
      return true
    }
    if (!this.onLastRound) {
      this.roundIndex++
      this.passNumber = 1
      this.stepIndex = 0
      return true
    }
    if (!this.onLastCopy) {
      this.copyNumber++
      this.roundIndex = 0
      this.passNumber = 1
      this.stepIndex = 0
      return true
    }
    if (!this.onLastPiece) {
      this.pieceIndex++
      this.copyNumber = 1
      this.roundIndex = 0
      this.passNumber = 1
      this.stepIndex = 0
      return true
    }
    // Last stitch of the last piece: mark done but stay put so the panel still
    // has something to show.
    this.finished = true
    return true
  }

  /** Steps back one stitch. Returns false at the very start of the pattern. */
  back(): boolean {
    if (this.finished) {
      this.finished = false
      return true
    }
    if (this.stepIndex > 0) {
      this.stepIndex--
      return true
    }
    if (this.passNumber > 1) {
      this.passNumber--
      this.stepIndex = Math.max(this.steps.length - 1, 0)
      return true
    }
    if (this.roundIndex > 0) {
      this.roundIndex--
      this.passNumber = this.passTotal
      this.stepIndex = Math.max(this.steps.length - 1, 0)
      return true
    }
    if (this.copyNumber > 1) {
      this.copyNumber--
      this.roundIndex = this.piece.rounds.length - 1
      this.passNumber = this.passTotal
      this.stepIndex = Math.max(this.steps.length - 1, 0)
      return true
    }
    if (this.pieceIndex > 0) {
      this.pieceIndex--
      this.copyNumber = this.copyTotal
      this.roundIndex = this.piece.rounds.length - 1
      this.passNumber = this.passTotal
      this.stepIndex = Math.max(this.steps.length - 1, 0)
      return true
    }
    return false
  }

  /** Jumps to the first stitch of the following round. */
  nextRound(): boolean {
    this.finished = false
    if (!this.onLastPass) {
      this.passNumber++
      this.stepIndex = 0
      return true
    }
    if (!this.onLastRound) {
      this.roundIndex++
      this.passNumber = 1
      this.stepIndex = 0
      return true
    }
    if (!this.onLastCopy) {
      this.copyNumber++
      this.roundIndex = 0
      this.passNumber = 1
      this.stepIndex = 0
      return true
    }
    if (!this.onLastPiece) {
      this.pieceIndex++
      this.copyNumber = 1
      this.roundIndex = 0
      this.passNumber = 1
      this.stepIndex = 0
      return true
    }
    return false
  }

  /**
   * The walker's exact position, for beginner mode to restore on RESUME.
   *
   * Opening a diagram must not move the cursor, and losing the user's place
   * would be the worst failure this screen has - they would have to count their
   * stitches again from the last round they remember. So the position is
   * snapshotted as data on open and written back verbatim on close, rather than
   * relying on nothing in between happening to mutate it.
   */
  snapshot(): ProgressSnapshot {
    return {
      pieceIndex: this.pieceIndex,
      copyNumber: this.copyNumber,
      roundIndex: this.roundIndex,
      passNumber: this.passNumber,
      stepIndex: this.stepIndex,
      finished: this.finished,
    }
  }

  restore(at: ProgressSnapshot): void {
    this.pieceIndex = at.pieceIndex
    this.copyNumber = at.copyNumber
    this.roundIndex = at.roundIndex
    this.passNumber = at.passNumber
    this.stepIndex = at.stepIndex
    this.finished = at.finished
  }

  /** True while the cursor sits on the first step of a round. */
  get atRoundStart(): boolean {
    return this.stepIndex === 0
  }

  reset(): void {
    this.pieceIndex = 0
    this.copyNumber = 1
    this.roundIndex = 0
    this.passNumber = 1
    this.stepIndex = 0
    this.finished = false
  }

  // -------------------------------------------------------------------------
  // Labels
  // -------------------------------------------------------------------------

  /**
   * Which piece, and which copy of it, e.g. "WING 2 OF 2".
   *
   * Empty for a single-piece pattern - naming the only piece there is would just
   * take a line away from the instruction.
   */
  pieceLabel(): string {
    if (this._pattern.pieces.length <= 1 && this.copyTotal <= 1) {
      return ""
    }
    const name = this.piece.name.toUpperCase()
    if (this.copyTotal > 1) {
      return name + " " + this.copyNumber + " OF " + this.copyTotal
    }
    return name
  }

  /**
   * Human label for the round, plus which repetition when one pattern row
   * stands for several real rounds.
   */
  roundLabel(): string {
    const base = this.round.label
    if (this.passTotal > 1) {
      const noun = this.piece.worksInRounds === false ? "ROW " : "ROUND "
      return base + "  ·  " + noun + this.passNumber + " OF " + this.passTotal
    }
    return base
  }

  /** "REP 3 OF 6" when inside a bracketed repeat, otherwise empty. */
  repeatLabel(): string {
    const step = this.current
    if (step.repeatTotal > 1) {
      return "REP " + step.repeatIndex + " OF " + step.repeatTotal
    }
    return ""
  }

  /**
   * The glanceable counter, e.g. "7 / 18".
   *
   * Falls back to the STEP position on a round with nothing countable - a
   * foundation chain, a join - because there the stitch total never moves. The
   * granny square's "Ch 5 and join" round showed a motionless "0 / 0" on all six
   * steps, so NEXT looked broken when it was working perfectly: same round
   * label, same notation, same stitch name, same counter. The step position is
   * the only progress such a round has, so it is what the counter shows.
   */
  counterLabel(): string {
    const expected = this.round.expectedCount
    const step = this.current
    const countable = expected !== null && expected !== undefined && expected > 0
    if (!countable) {
      if (step.stepTotal > 0) {
        return step.stepNumber + " / " + step.stepTotal
      }
      // A generative round expands to nothing at all; there is no position.
      return String(step.runningTotal)
    }
    return step.runningTotal + " / " + expected
  }

  /**
   * "STEP 4 OF 21" - shown only when the counter cannot move.
   *
   * On a round counted in dc, the ch-2 corner spaces are fabric but not
   * countable, so the counter sits still while the user works them. This gives
   * those steps their own feedback without putting a second number on screen
   * during the stitches that DO move the counter.
   */
  stepLabel(): string {
    const expected = this.round.expectedCount
    const countable = expected !== null && expected !== undefined && expected > 0
    if (!countable) {
      // The counter is already showing the step position.
      return ""
    }
    const step = this.current
    if (step.counts || step.stepTotal === 0) {
      return ""
    }
    return "STEP " + step.stepNumber + " OF " + step.stepTotal
  }

  /** Human colour name in force at the cursor, e.g. "golden yellow". */
  colorLabel(): string {
    return yarnLabel(this._pattern, this.yarnRef)
  }

  /** True when the pattern has more than one colour to confuse. */
  get multiColor(): boolean {
    return this._pattern.materials.yarn.length > 1
  }

  /** The prompt shown at a round boundary on a joined-rounds piece. */
  joinPrompt(): string {
    return this.joinsRounds && this.atRoundEnd ? "JOIN AND CH 1" : ""
  }
}
