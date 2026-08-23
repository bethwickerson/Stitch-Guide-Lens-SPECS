// CrochetData.ts
// GENERATED from crochet-data.json (schema 3.0.0) by tools/gen-crochet-data.js.
// Do not hand-edit the CROCHET_DATA literal - edit crochet-data.json and
// regenerate, then re-run tools/verify-counts.js.
//
// The whole library is compiled in on purpose: the Lens is fully offline, so
// there is no fetch, no Remote Service Gateway and no runtime asset load.

// ---------------------------------------------------------------------------
// Motion (unchanged from 2.0.0; only stitches with a demo carry it)
// ---------------------------------------------------------------------------

export interface Vec2 {
  x: number
  y: number
}

export type Easing = "linear" | "easeIn" | "easeOut" | "easeInOut"

/**
 * The static layer of a motion diagram, in normalized 0-1 coordinates with the
 * origin at bottom left (see meta.coordinateSystem).
 */
export interface MotionScene {
  /** The live loop already on the hook. */
  workingLoop?: Vec2
  /** The row of stitches being worked into. */
  rowBelow?: Vec2[]
  /** A bare chain being worked along, used instead of rowBelow. */
  existingChain?: Vec2[]
  /** The stitch this motion enters. Drawn distinctly from the rest of rowBelow. */
  targetStitch?: Vec2
  /**
   * A second insertion point, used by decreases. Drawn distinctly from
   * targetStitch as well as from the plain rowBelow loops, because the ORDER of
   * insertion is what the learner has to get right.
   */
  targetStitch2?: Vec2
  /** Where the working yarn comes from. */
  yarnSource?: Vec2
  [key: string]: unknown
}

export interface MotionPhase {
  id: string
  caption: string
  /** Fraction of the whole motion where this phase starts and ends. */
  startPct: number
  endPct: number
  easing?: Easing
  /** Hook waypoints for this phase, interpolated with Catmull-Rom. */
  hookPath?: Vec2[]
  /** [from, to] degrees, lerped across the phase. */
  hookRotation?: number[]
  yarnPath?: Vec2[]
  /** A scene element key to pulse for the duration of this phase. */
  highlight?: string
  /** How many loops sit on the hook once this phase is under way. */
  loopsOnHook?: number
  /** Replaces the caption for the tail of the phase, as a "you just did X". */
  resultNote?: string
  loopMode?: LoopMode
  [key: string]: unknown
}

/** A composed motion replays another stitch's motion rather than owning phases. */
export interface MotionInterstitial {
  caption: string
  durationMs: number
  highlight?: string
}

export interface StitchMotion {
  durationMs: number
  loopDelayMs?: number
  /**
   * "composed" means this motion has no phases of its own and is played by
   * replaying the motions named in the stitch's composedOf, with `interstitial`
   * shown between repetitions.
   */
  playbackMode?: string
  composedNote?: string
  interstitial?: MotionInterstitial
  sceneNote?: string
  scene?: MotionScene
  phases?: MotionPhase[]
  [key: string]: unknown
}

// ---------------------------------------------------------------------------
// Stitches
// ---------------------------------------------------------------------------

export interface StitchComposition {
  stitch: string
  count: number
  [key: string]: unknown
}

export interface BeginnerAlternative {
  stitch?: string
  note?: string
  [key: string]: unknown
}

export interface Stitch {
  id: string
  name: string
  abbreviation: string
  ukName?: string
  /**
   * Other spellings a pattern might use for this stitch, e.g. "ss" for a slip
   * stitch. Resolved into the lookup table when this module loads, so nothing
   * downstream ever has to know an alias exists.
   */
  aliases?: string[]
  difficulty: number
  consumes: number
  produces: number
  description: string
  commonMistake?: string
  composedOf?: StitchComposition[]
  beginnerAlternative?: BeginnerAlternative
  motionNote?: string
  motionAuthoring?: unknown
  motion: StitchMotion | null
}

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

export type Into =
  | "nextStitch"
  | "sameStitch"
  | "ring"
  | "foundationChain"
  | "oppositeSideOfChain"
  | "chainSpace"
  | "nextSpace"
  | "corner"

export type LoopMode = "both" | "BLO" | "FLO"

export type CountUnit = "stitch" | "dc" | "cluster" | "none"

export type StepAction =
  | "turn"
  | "join"
  | "slipToNextSpace"
  | "flipWork"
  | "fastenOff"
  | "changeColor"
  | "joinPieces"
  | "attachPiece"
  | "closeFlat"

/** One or more of the same stitch worked in a row. */
export interface StitchStep {
  stitch: string
  count?: number
  into?: Into
  loopMode?: LoopMode
  note?: string
  /**
   * This step stands in for exactly ONE stitch of the named type. A ch-3 that
   * counts as a dc is one dc, not three.
   */
  countsAs?: string
  /** Turning chains and the ch-1 of a joined round: fabric, but not counted. */
  excludeFromCount?: boolean
}

/** Several DIFFERENT stitches worked into one place. */
export interface GroupStep {
  group: StitchStep[]
  into?: Into
  loopMode?: LoopMode
  note?: string
  excludeFromCount?: boolean
}

/** A bracketed sequence worked N times. */
export interface RepeatStep {
  repeat: number
  sequence: Step[]
  note?: string
}

/**
 * A non-stitch instruction. Most are bookkeeping, but four of them move
 * stitches around and are load-bearing for the count:
 *
 *   changeColor  - overrides the piece's yarnRef from here on. The runtime MUST
 *                  track this: six rounds in the wrong colour cannot be undone.
 *   joinPieces   - two finished pieces become one round. Produces
 *                  resultingCount, consumes nothing.
 *   attachPiece  - joins a finished piece into the fabric while crocheting.
 *                  Consumes and produces acrossStitches.
 *   closeFlat    - works across both layers of a flattened tube. Consumes the
 *                  whole round, produces resultingCount.
 */
export interface ActionStep {
  action: StepAction
  note?: string
  /** changeColor: the yarn id to switch to. */
  toYarnRef?: string
  /** joinPieces: the piece ids being merged. */
  pieces?: string[]
  /** joinPieces and closeFlat: the stitch count the round ends on. */
  resultingCount?: number
  /** attachPiece: the piece being joined in. */
  piece?: string
  /** attachPiece: how many stitches of this round it spans. */
  acrossStitches?: number
  /** attachPiece: how the piece should be oriented, e.g. "thumb left". */
  orientation?: string
  excludeFromCount?: boolean
}

export type Step = StitchStep | GroupStep | RepeatStep | ActionStep

// ---------------------------------------------------------------------------
// Rounds and pieces
// ---------------------------------------------------------------------------

export interface GenerativeRule {
  type: string
  cornerCluster?: StitchStep[]
  sideCluster?: StitchStep[]
  separator?: StitchStep[]
  sideGroupsPerEdgeFormula?: string
  expectedDcFormula?: string
  note?: string
  [key: string]: unknown
}

export interface Round {
  number: number
  label: string
  raw: string
  /** null on a generative round, whose total is a formula rather than a value. */
  expectedCount: number | null
  countUnit?: CountUnit
  /**
   * Stitches available in the round below, needed by closeFlat.
   *
   * May be the string "foundationChain" where the basis is however many
   * stitches the foundation chain produced rather than a fixed number.
   */
  countBasis?: number | string
  loopMode?: LoopMode
  worksInto?: string
  steps: Step[]
  repeatRound?: number
  milestone?: string
  milestoneOnIteration?: number
  structureNote?: string
  sourceAmbiguity?: string
  generativeRule?: GenerativeRule
}

/** A finishing step: prose, or structured data for something like embroidery. */
export interface FinishingDetail {
  /** Present on structured entries such as embroidery; absent on plain steps. */
  type?: string
  /** 1-based ordinal on an assembly step. */
  step?: number
  feature?: string
  passes?: number
  stitch?: string
  instruction: string
  tip?: string
  [key: string]: unknown
}

export type Finishing = string | FinishingDetail

export interface Piece {
  id: string
  name: string
  /** Work this piece this many times, e.g. two legs. */
  makeCount?: number
  /** STARTING colour. A changeColor step overrides it mid-piece. */
  yarnRef?: string
  worksInRounds?: boolean
  usesStitchMarker?: boolean
  /**
   * The piece joins and chains 1 at every round boundary instead of spiralling.
   * When true the runtime prompts to join at each boundary and must NOT prompt
   * for a stitch marker - there is no spiral to lose your place in.
   */
  joinedRounds?: boolean
  stuffing?: string
  specialTechnique?: string
  rounds: Round[]
  finishing?: Finishing[]
}

// ---------------------------------------------------------------------------
// Patterns
// ---------------------------------------------------------------------------

export interface YarnEntry {
  id: string
  weight: string
  colorLabel: string
  approxYards?: number
  [key: string]: unknown
}

export interface HookSpec {
  sizeMm: number
  sizeUS?: string
  note?: string
}

export interface PatternMaterials {
  yarn: YarnEntry[]
  hook: HookSpec
  notions: string[]
}

export type PatternDifficulty = "absoluteBeginner" | "beginner" | "intermediate" | "advanced"

/** An optional modification that does not change the stitch sequence. */
export interface Variation {
  id: string
  label: string
  description: string
  safetyNote?: string
}

export interface Pattern {
  id: string
  name: string
  difficulty: PatternDifficulty
  terminology?: string
  estimatedMinutes: number
  multiPiece?: boolean
  worksIntoSpaces?: boolean
  finishedSize?: string
  materials: PatternMaterials
  /** Stitch ids used by this pattern, for a legend. */
  abbreviations?: string[]
  notes?: string[]
  safetyNote?: string
  variations?: Variation[]
  pieces: Piece[]
  assembly?: Finishing[]
  finishing?: Finishing[]
}

// ---------------------------------------------------------------------------
// Library
// ---------------------------------------------------------------------------

export interface CoordinateSystem {
  space: string
  origin: string
  range: number[]
  note?: string
}

export interface RenderHints {
  pathInterpolation: string
  hookSpriteAnchor: string
  defaultStrokeWidth: number
  loopIndicatorRadius: number
  multiTargetNote?: string
}

export interface CrochetMeta {
  schemaVersion: string
  terminology: string
  breakingChanges?: string[]
  coordinateSystem: CoordinateSystem
  renderHints: RenderHints
  enums?: Record<string, string[]>
  changelog?: unknown
  [key: string]: unknown
}

export interface CrochetLibrary {
  meta: CrochetMeta
  stitches: Stitch[]
  patterns: Pattern[]
}

// ---------------------------------------------------------------------------
// Type guards
// ---------------------------------------------------------------------------

export function isRepeatStep(step: Step): step is RepeatStep {
  return (step as RepeatStep).repeat !== undefined && (step as RepeatStep).sequence !== undefined
}

export function isGroupStep(step: Step): step is GroupStep {
  return (step as GroupStep).group !== undefined
}

export function isActionStep(step: Step): step is ActionStep {
  return (step as ActionStep).action !== undefined
}

export function isStitchStep(step: Step): step is StitchStep {
  return (
    (step as StitchStep).stitch !== undefined &&
    !isRepeatStep(step) &&
    !isGroupStep(step) &&
    !isActionStep(step)
  )
}

export function isFinishingDetail(entry: Finishing): entry is FinishingDetail {
  return typeof entry !== "string"
}

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

/**
 * Stitch lookup with aliases folded in AT PARSE TIME.
 *
 * Patterns in the wild spell a slip stitch both "sl" and "ss". Resolving that
 * here rather than at each render site means nothing downstream - the walker,
 * the panel, the count verifier - ever has to know an alias exists, and a new
 * spelling is one entry in the data rather than a branch in every consumer.
 */
const STITCH_INDEX: Record<string, Stitch> = (function buildIndex(): Record<string, Stitch> {
  const index: Record<string, Stitch> = {}
  for (let i = 0; i < CROCHET_DATA.stitches.length; i++) {
    const stitch = CROCHET_DATA.stitches[i]
    index[stitch.id] = stitch
    const aliases = stitch.aliases
    if (aliases !== undefined) {
      for (let a = 0; a < aliases.length; a++) {
        index[aliases[a]] = stitch
      }
    }
  }
  return index
})()

export function getStitch(id: string): Stitch | null {
  const found = STITCH_INDEX[id]
  return found !== undefined ? found : null
}

export function getPatterns(): Pattern[] {
  return CROCHET_DATA.patterns
}

export function getPattern(id: string): Pattern | null {
  const patterns = CROCHET_DATA.patterns
  for (let i = 0; i < patterns.length; i++) {
    if (patterns[i].id === id) {
      return patterns[i]
    }
  }
  return null
}

const DIFFICULTY_LABELS: Record<string, string> = {
  absoluteBeginner: "Absolute beginner",
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
}

export function difficultyLabel(difficulty: PatternDifficulty): string {
  const label = DIFFICULTY_LABELS[difficulty]
  return label !== undefined ? label : difficulty
}

/** Ascending difficulty, so the easiest pattern is the one you see first. */
const DIFFICULTY_ORDER: Record<string, number> = {
  absoluteBeginner: 0,
  beginner: 1,
  intermediate: 2,
  advanced: 3,
}

export function difficultyRank(difficulty: PatternDifficulty): number {
  const rank = DIFFICULTY_ORDER[difficulty]
  return rank !== undefined ? rank : 99
}

/** The colour a piece starts in, resolved to its human label. */
export function yarnLabel(pattern: Pattern, yarnRef: string | null): string {
  if (yarnRef === null) {
    return ""
  }
  const yarns = pattern.materials.yarn
  for (let i = 0; i < yarns.length; i++) {
    if (yarns[i].id === yarnRef) {
      return yarns[i].colorLabel
    }
  }
  return yarnRef
}

/** Flattens a finishing entry to the line a panel can show. */
export function finishingText(entry: Finishing): string {
  return isFinishingDetail(entry) ? entry.instruction : entry
}
