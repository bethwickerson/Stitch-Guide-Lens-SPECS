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
// Data
// ---------------------------------------------------------------------------

export const CROCHET_DATA: CrochetLibrary = {
  "meta": {
    "schemaVersion": "3.0.0",
    "terminology": "US",
    "coordinateSystem": {
      "space": "normalized2D",
      "origin": "bottomLeft",
      "range": [
        0,
        1
      ],
      "note": "All motion paths are authored in a unit square and scaled to the demo panel at runtime. Values outside 0-1 are clamped by the renderer."
    },
    "renderHints": {
      "pathInterpolation": "catmullRom",
      "hookSpriteAnchor": "tip",
      "defaultStrokeWidth": 0.012,
      "loopIndicatorRadius": 0.035,
      "multiTargetNote": "A motion scene may declare targetStitch2. Render it distinctly from other rowBelow loops but differently from targetStitch, since the order of insertion matters."
    },
    "breakingChanges": [
      "Patterns now contain a 'pieces' array instead of a flat 'rounds' array. Single-piece patterns have one piece.",
      "Added 'countUnit' to rounds. Verification counts only stitches of that unit type.",
      "Added 'countsAs' to steps so a turning chain can substitute for a stitch.",
      "Extended the 'into' enum with chainSpace, nextSpace, corner and oppositeSideOfChain.",
      "Added 'loopMode' at round and step level for back loop only and front loop only work.",
      "Added a 'group' step type for several different stitches worked into one stitch.",
      "'materials' restructured: yarn is now an array of colour entries with ids that pieces reference via yarnRef.",
      "Added the 'changeColor' step action. A piece's yarnRef is its STARTING colour only; a changeColor step overrides it from that point forward, so the runtime must track the current colour rather than reading yarnRef.",
      "Added the 'joinPieces' step action for a round that merges two separately worked pieces. It produces resultingCount and consumes nothing.",
      "Added the 'attachPiece' step action, which joins a finished piece into the fabric while crocheting. It consumes and produces acrossStitches.",
      "Added the 'closeFlat' step action for working across both layers of a flattened tube. It consumes the whole round and produces resultingCount.",
      "Added 'joinedRounds' at piece level. When true the piece joins and chains 1 at every round boundary instead of spiralling.",
      "Added an optional pattern-level 'variations' array for modifications that do not change the stitch sequence.",
      "Finishing entries may now be objects as well as strings.",
      "Stitches may carry an 'aliases' array, resolved when the library is parsed rather than when a step is rendered."
    ],
    "enums": {
      "into": [
        "nextStitch",
        "sameStitch",
        "ring",
        "foundationChain",
        "oppositeSideOfChain",
        "chainSpace",
        "nextSpace",
        "corner"
      ],
      "loopMode": [
        "both",
        "BLO",
        "FLO"
      ],
      "countUnit": [
        "stitch",
        "dc",
        "cluster",
        "none"
      ],
      "action": [
        "turn",
        "join",
        "slipToNextSpace",
        "flipWork",
        "fastenOff",
        "changeColor",
        "joinPieces",
        "attachPiece",
        "closeFlat"
      ]
    },
    "changelog": [
      "2.1.0 - Added motion phase data for dec, hdc and dc. Added targetStitch2 and loopMode to the motion scene vocabulary for the invisible decrease."
    ]
  },
  "stitches": [
    {
      "id": "ch",
      "name": "Chain",
      "abbreviation": "ch",
      "ukName": "chain",
      "difficulty": 1,
      "consumes": 0,
      "produces": 1,
      "description": "Yarn over and pull through the loop already on your hook.",
      "commonMistake": "Chaining too tightly. Keep the loops loose enough that the hook slides through without tugging.",
      "motion": {
        "durationMs": 3000,
        "loopDelayMs": 700,
        "scene": {
          "workingLoop": {
            "x": 0.5,
            "y": 0.5
          },
          "existingChain": [
            {
              "x": 0.18,
              "y": 0.5
            },
            {
              "x": 0.29,
              "y": 0.5
            },
            {
              "x": 0.4,
              "y": 0.5
            }
          ],
          "yarnSource": {
            "x": 0.85,
            "y": 0.18
          }
        },
        "phases": [
          {
            "id": "yarn-over",
            "caption": "Yarn over",
            "startPct": 0,
            "endPct": 0.45,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.5
              },
              {
                "x": 0.55,
                "y": 0.56
              },
              {
                "x": 0.5,
                "y": 0.5
              }
            ],
            "hookRotation": [
              0,
              25
            ],
            "yarnPath": [
              {
                "x": 0.85,
                "y": 0.18
              },
              {
                "x": 0.68,
                "y": 0.42
              },
              {
                "x": 0.53,
                "y": 0.54
              }
            ],
            "highlight": "yarnSource"
          },
          {
            "id": "pull-through",
            "caption": "Pull through the loop on your hook",
            "startPct": 0.45,
            "endPct": 1,
            "easing": "easeOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.5
              },
              {
                "x": 0.58,
                "y": 0.5
              },
              {
                "x": 0.62,
                "y": 0.5
              }
            ],
            "hookRotation": [
              25,
              0
            ],
            "highlight": "workingLoop",
            "resultNote": "One new chain made. One loop stays on the hook."
          }
        ]
      }
    },
    {
      "id": "sc",
      "name": "Single Crochet",
      "abbreviation": "sc",
      "ukName": "double crochet",
      "difficulty": 1,
      "consumes": 1,
      "produces": 1,
      "description": "Insert, yarn over, pull up a loop, yarn over, pull through both loops.",
      "commonMistake": "Working into the wrong loop of the stitch below. Unless the pattern says otherwise, go under both top loops.",
      "motion": {
        "durationMs": 5200,
        "loopDelayMs": 900,
        "scene": {
          "workingLoop": {
            "x": 0.5,
            "y": 0.58
          },
          "rowBelow": [
            {
              "x": 0.2,
              "y": 0.34
            },
            {
              "x": 0.33,
              "y": 0.34
            },
            {
              "x": 0.46,
              "y": 0.34
            },
            {
              "x": 0.59,
              "y": 0.34
            },
            {
              "x": 0.72,
              "y": 0.34
            }
          ],
          "targetStitch": {
            "x": 0.46,
            "y": 0.34
          },
          "yarnSource": {
            "x": 0.85,
            "y": 0.16
          }
        },
        "phases": [
          {
            "id": "insert",
            "caption": "Insert hook into the next stitch",
            "startPct": 0,
            "endPct": 0.22,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.58
              },
              {
                "x": 0.47,
                "y": 0.46
              },
              {
                "x": 0.46,
                "y": 0.31
              }
            ],
            "hookRotation": [
              0,
              10
            ],
            "highlight": "targetStitch"
          },
          {
            "id": "yarn-over-1",
            "caption": "Yarn over",
            "startPct": 0.22,
            "endPct": 0.42,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.46,
                "y": 0.31
              },
              {
                "x": 0.5,
                "y": 0.29
              },
              {
                "x": 0.46,
                "y": 0.31
              }
            ],
            "hookRotation": [
              10,
              30
            ],
            "yarnPath": [
              {
                "x": 0.85,
                "y": 0.16
              },
              {
                "x": 0.64,
                "y": 0.24
              },
              {
                "x": 0.48,
                "y": 0.3
              }
            ],
            "highlight": "yarnSource"
          },
          {
            "id": "pull-up",
            "caption": "Pull up a loop",
            "startPct": 0.42,
            "endPct": 0.62,
            "easing": "easeOut",
            "hookPath": [
              {
                "x": 0.46,
                "y": 0.31
              },
              {
                "x": 0.48,
                "y": 0.46
              },
              {
                "x": 0.5,
                "y": 0.58
              }
            ],
            "hookRotation": [
              30,
              0
            ],
            "loopsOnHook": 2,
            "resultNote": "Two loops on the hook now."
          },
          {
            "id": "yarn-over-2",
            "caption": "Yarn over again",
            "startPct": 0.62,
            "endPct": 0.8,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.58
              },
              {
                "x": 0.55,
                "y": 0.63
              },
              {
                "x": 0.5,
                "y": 0.58
              }
            ],
            "hookRotation": [
              0,
              25
            ],
            "yarnPath": [
              {
                "x": 0.85,
                "y": 0.16
              },
              {
                "x": 0.68,
                "y": 0.44
              },
              {
                "x": 0.53,
                "y": 0.6
              }
            ],
            "highlight": "yarnSource"
          },
          {
            "id": "pull-through-both",
            "caption": "Pull through both loops",
            "startPct": 0.8,
            "endPct": 1,
            "easing": "easeOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.58
              },
              {
                "x": 0.58,
                "y": 0.58
              },
              {
                "x": 0.63,
                "y": 0.58
              }
            ],
            "hookRotation": [
              25,
              0
            ],
            "loopsOnHook": 1,
            "resultNote": "One single crochet made."
          }
        ]
      }
    },
    {
      "id": "inc",
      "name": "Increase",
      "abbreviation": "inc",
      "ukName": "increase",
      "difficulty": 2,
      "consumes": 1,
      "produces": 2,
      "description": "Two single crochets worked into the same stitch.",
      "commonMistake": "Accidentally moving to the next stitch for the second sc. Both go into the same hole.",
      "composedOf": [
        {
          "stitch": "sc",
          "count": 2,
          "into": "sameStitch"
        }
      ],
      "motion": {
        "durationMs": 6000,
        "loopDelayMs": 900,
        "playbackMode": "composed",
        "composedNote": "Renderer replays the sc motion twice against the same targetStitch, with a highlight pulse on targetStitch between reps.",
        "interstitial": {
          "caption": "Same stitch again, do not move over",
          "durationMs": 800,
          "highlight": "targetStitch"
        }
      }
    },
    {
      "id": "dec",
      "name": "Decrease (invisible)",
      "abbreviation": "dec",
      "ukName": "decrease",
      "difficulty": 3,
      "consumes": 2,
      "produces": 1,
      "description": "Work two stitches together so they become one.",
      "commonMistake": "Pulling too tight and creating a visible pucker.",
      "motion": {
        "durationMs": 6800,
        "loopDelayMs": 900,
        "scene": {
          "workingLoop": {
            "x": 0.5,
            "y": 0.58
          },
          "rowBelow": [
            {
              "x": 0.2,
              "y": 0.34
            },
            {
              "x": 0.33,
              "y": 0.34
            },
            {
              "x": 0.46,
              "y": 0.34
            },
            {
              "x": 0.59,
              "y": 0.34
            },
            {
              "x": 0.72,
              "y": 0.34
            }
          ],
          "targetStitch": {
            "x": 0.46,
            "y": 0.34
          },
          "targetStitch2": {
            "x": 0.59,
            "y": 0.34
          },
          "yarnSource": {
            "x": 0.85,
            "y": 0.16
          }
        },
        "sceneNote": "Two target stitches. The hook passes through the FRONT LOOP of each before any yarn over.",
        "phases": [
          {
            "id": "insert-first",
            "caption": "Insert into the front loop of the next stitch",
            "startPct": 0,
            "endPct": 0.16,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.58
              },
              {
                "x": 0.47,
                "y": 0.46
              },
              {
                "x": 0.46,
                "y": 0.33
              }
            ],
            "hookRotation": [
              0,
              10
            ],
            "highlight": "targetStitch",
            "loopMode": "FLO"
          },
          {
            "id": "insert-second",
            "caption": "Now the front loop of the stitch after it, without yarning over",
            "startPct": 0.16,
            "endPct": 0.32,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.46,
                "y": 0.33
              },
              {
                "x": 0.53,
                "y": 0.335
              },
              {
                "x": 0.59,
                "y": 0.33
              }
            ],
            "hookRotation": [
              10,
              10
            ],
            "highlight": "targetStitch2",
            "loopMode": "FLO",
            "resultNote": "The hook is now through two front loops."
          },
          {
            "id": "yarn-over-1",
            "caption": "Yarn over",
            "startPct": 0.32,
            "endPct": 0.48,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.59,
                "y": 0.33
              },
              {
                "x": 0.63,
                "y": 0.31
              },
              {
                "x": 0.59,
                "y": 0.33
              }
            ],
            "hookRotation": [
              10,
              30
            ],
            "yarnPath": [
              {
                "x": 0.85,
                "y": 0.16
              },
              {
                "x": 0.71,
                "y": 0.24
              },
              {
                "x": 0.61,
                "y": 0.32
              }
            ],
            "highlight": "yarnSource"
          },
          {
            "id": "pull-through-fronts",
            "caption": "Pull through both front loops",
            "startPct": 0.48,
            "endPct": 0.66,
            "easing": "easeOut",
            "hookPath": [
              {
                "x": 0.59,
                "y": 0.33
              },
              {
                "x": 0.55,
                "y": 0.46
              },
              {
                "x": 0.5,
                "y": 0.58
              }
            ],
            "hookRotation": [
              30,
              0
            ],
            "loopsOnHook": 2,
            "resultNote": "Two loops on the hook."
          },
          {
            "id": "yarn-over-2",
            "caption": "Yarn over again",
            "startPct": 0.66,
            "endPct": 0.82,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.58
              },
              {
                "x": 0.55,
                "y": 0.63
              },
              {
                "x": 0.5,
                "y": 0.58
              }
            ],
            "hookRotation": [
              0,
              25
            ],
            "yarnPath": [
              {
                "x": 0.85,
                "y": 0.16
              },
              {
                "x": 0.68,
                "y": 0.44
              },
              {
                "x": 0.53,
                "y": 0.6
              }
            ],
            "highlight": "yarnSource"
          },
          {
            "id": "pull-through-both",
            "caption": "Pull through both loops",
            "startPct": 0.82,
            "endPct": 1,
            "easing": "easeOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.58
              },
              {
                "x": 0.58,
                "y": 0.58
              },
              {
                "x": 0.63,
                "y": 0.58
              }
            ],
            "hookRotation": [
              25,
              0
            ],
            "loopsOnHook": 1,
            "resultNote": "Two stitches are now one."
          }
        ]
      }
    },
    {
      "id": "sl",
      "name": "Slip Stitch",
      "abbreviation": "sl st",
      "ukName": "slip stitch",
      "difficulty": 1,
      "consumes": 1,
      "produces": 0,
      "description": "Insert, yarn over, pull straight through both the stitch and the loop on your hook.",
      "commonMistake": "Working it too tightly, which locks up the edge.",
      "motion": null,
      "aliases": [
        "ss"
      ]
    },
    {
      "id": "hdc",
      "name": "Half Double Crochet",
      "abbreviation": "hdc",
      "ukName": "half treble",
      "difficulty": 2,
      "consumes": 1,
      "produces": 1,
      "description": "Yarn over first, then insert, pull up a loop, yarn over, pull through all three loops.",
      "commonMistake": "Forgetting the initial yarn over before inserting.",
      "motion": {
        "durationMs": 6200,
        "loopDelayMs": 900,
        "scene": {
          "workingLoop": {
            "x": 0.5,
            "y": 0.62
          },
          "rowBelow": [
            {
              "x": 0.2,
              "y": 0.32
            },
            {
              "x": 0.33,
              "y": 0.32
            },
            {
              "x": 0.46,
              "y": 0.32
            },
            {
              "x": 0.59,
              "y": 0.32
            },
            {
              "x": 0.72,
              "y": 0.32
            }
          ],
          "targetStitch": {
            "x": 0.46,
            "y": 0.32
          },
          "yarnSource": {
            "x": 0.86,
            "y": 0.15
          }
        },
        "phases": [
          {
            "id": "yarn-over-first",
            "caption": "Yarn over BEFORE you insert",
            "startPct": 0,
            "endPct": 0.16,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.62
              },
              {
                "x": 0.55,
                "y": 0.67
              },
              {
                "x": 0.5,
                "y": 0.62
              }
            ],
            "hookRotation": [
              0,
              25
            ],
            "yarnPath": [
              {
                "x": 0.86,
                "y": 0.15
              },
              {
                "x": 0.69,
                "y": 0.46
              },
              {
                "x": 0.53,
                "y": 0.64
              }
            ],
            "highlight": "yarnSource",
            "loopsOnHook": 2,
            "resultNote": "This first yarn over is the step people forget."
          },
          {
            "id": "insert",
            "caption": "Insert hook into the next stitch",
            "startPct": 0.16,
            "endPct": 0.34,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.62
              },
              {
                "x": 0.47,
                "y": 0.47
              },
              {
                "x": 0.46,
                "y": 0.31
              }
            ],
            "hookRotation": [
              25,
              10
            ],
            "highlight": "targetStitch"
          },
          {
            "id": "yarn-over-2",
            "caption": "Yarn over",
            "startPct": 0.34,
            "endPct": 0.48,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.46,
                "y": 0.31
              },
              {
                "x": 0.5,
                "y": 0.29
              },
              {
                "x": 0.46,
                "y": 0.31
              }
            ],
            "hookRotation": [
              10,
              30
            ],
            "yarnPath": [
              {
                "x": 0.86,
                "y": 0.15
              },
              {
                "x": 0.65,
                "y": 0.22
              },
              {
                "x": 0.48,
                "y": 0.3
              }
            ],
            "highlight": "yarnSource"
          },
          {
            "id": "pull-up",
            "caption": "Pull up a loop",
            "startPct": 0.48,
            "endPct": 0.66,
            "easing": "easeOut",
            "hookPath": [
              {
                "x": 0.46,
                "y": 0.31
              },
              {
                "x": 0.48,
                "y": 0.47
              },
              {
                "x": 0.5,
                "y": 0.62
              }
            ],
            "hookRotation": [
              30,
              0
            ],
            "loopsOnHook": 3,
            "resultNote": "Three loops on the hook."
          },
          {
            "id": "yarn-over-3",
            "caption": "Yarn over",
            "startPct": 0.66,
            "endPct": 0.8,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.62
              },
              {
                "x": 0.55,
                "y": 0.67
              },
              {
                "x": 0.5,
                "y": 0.62
              }
            ],
            "hookRotation": [
              0,
              25
            ],
            "yarnPath": [
              {
                "x": 0.86,
                "y": 0.15
              },
              {
                "x": 0.69,
                "y": 0.46
              },
              {
                "x": 0.53,
                "y": 0.64
              }
            ],
            "highlight": "yarnSource"
          },
          {
            "id": "pull-through-three",
            "caption": "Pull through all three loops at once",
            "startPct": 0.8,
            "endPct": 1,
            "easing": "easeOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.62
              },
              {
                "x": 0.58,
                "y": 0.62
              },
              {
                "x": 0.63,
                "y": 0.62
              }
            ],
            "hookRotation": [
              25,
              0
            ],
            "loopsOnHook": 1,
            "resultNote": "All three at once. This is what makes it a HALF double."
          }
        ]
      }
    },
    {
      "id": "dc",
      "name": "Double Crochet",
      "abbreviation": "dc",
      "ukName": "treble",
      "difficulty": 2,
      "consumes": 1,
      "produces": 1,
      "description": "Yarn over, insert, pull up a loop, yarn over, pull through two, yarn over, pull through two.",
      "commonMistake": "Losing count of which pair of loops you are pulling through.",
      "motion": {
        "durationMs": 7600,
        "loopDelayMs": 1000,
        "scene": {
          "workingLoop": {
            "x": 0.5,
            "y": 0.68
          },
          "rowBelow": [
            {
              "x": 0.2,
              "y": 0.3
            },
            {
              "x": 0.33,
              "y": 0.3
            },
            {
              "x": 0.46,
              "y": 0.3
            },
            {
              "x": 0.59,
              "y": 0.3
            },
            {
              "x": 0.72,
              "y": 0.3
            }
          ],
          "targetStitch": {
            "x": 0.46,
            "y": 0.3
          },
          "yarnSource": {
            "x": 0.86,
            "y": 0.14
          }
        },
        "sceneNote": "The working loop sits higher than for sc because a dc is roughly three times as tall.",
        "phases": [
          {
            "id": "yarn-over-first",
            "caption": "Yarn over BEFORE you insert",
            "startPct": 0,
            "endPct": 0.13,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.68
              },
              {
                "x": 0.55,
                "y": 0.73
              },
              {
                "x": 0.5,
                "y": 0.68
              }
            ],
            "hookRotation": [
              0,
              25
            ],
            "yarnPath": [
              {
                "x": 0.86,
                "y": 0.14
              },
              {
                "x": 0.7,
                "y": 0.48
              },
              {
                "x": 0.53,
                "y": 0.7
              }
            ],
            "highlight": "yarnSource",
            "loopsOnHook": 2
          },
          {
            "id": "insert",
            "caption": "Insert hook into the next stitch",
            "startPct": 0.13,
            "endPct": 0.28,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.68
              },
              {
                "x": 0.47,
                "y": 0.48
              },
              {
                "x": 0.46,
                "y": 0.29
              }
            ],
            "hookRotation": [
              25,
              10
            ],
            "highlight": "targetStitch"
          },
          {
            "id": "yarn-over-2",
            "caption": "Yarn over",
            "startPct": 0.28,
            "endPct": 0.4,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.46,
                "y": 0.29
              },
              {
                "x": 0.5,
                "y": 0.27
              },
              {
                "x": 0.46,
                "y": 0.29
              }
            ],
            "hookRotation": [
              10,
              30
            ],
            "yarnPath": [
              {
                "x": 0.86,
                "y": 0.14
              },
              {
                "x": 0.65,
                "y": 0.2
              },
              {
                "x": 0.48,
                "y": 0.28
              }
            ],
            "highlight": "yarnSource"
          },
          {
            "id": "pull-up",
            "caption": "Pull up a loop",
            "startPct": 0.4,
            "endPct": 0.55,
            "easing": "easeOut",
            "hookPath": [
              {
                "x": 0.46,
                "y": 0.29
              },
              {
                "x": 0.48,
                "y": 0.48
              },
              {
                "x": 0.5,
                "y": 0.68
              }
            ],
            "hookRotation": [
              30,
              0
            ],
            "loopsOnHook": 3,
            "resultNote": "Three loops on the hook."
          },
          {
            "id": "yarn-over-3",
            "caption": "Yarn over",
            "startPct": 0.55,
            "endPct": 0.66,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.68
              },
              {
                "x": 0.55,
                "y": 0.73
              },
              {
                "x": 0.5,
                "y": 0.68
              }
            ],
            "hookRotation": [
              0,
              25
            ],
            "yarnPath": [
              {
                "x": 0.86,
                "y": 0.14
              },
              {
                "x": 0.7,
                "y": 0.48
              },
              {
                "x": 0.53,
                "y": 0.7
              }
            ],
            "highlight": "yarnSource"
          },
          {
            "id": "pull-through-two-a",
            "caption": "Pull through the FIRST TWO loops only",
            "startPct": 0.66,
            "endPct": 0.8,
            "easing": "easeOut",
            "hookPath": [
              {
                "x": 0.5,
                "y": 0.68
              },
              {
                "x": 0.56,
                "y": 0.68
              },
              {
                "x": 0.6,
                "y": 0.68
              }
            ],
            "hookRotation": [
              25,
              5
            ],
            "loopsOnHook": 2,
            "resultNote": "Two loops left. Stop here, do not pull through all of them."
          },
          {
            "id": "yarn-over-4",
            "caption": "Yarn over one more time",
            "startPct": 0.8,
            "endPct": 0.89,
            "easing": "easeInOut",
            "hookPath": [
              {
                "x": 0.6,
                "y": 0.68
              },
              {
                "x": 0.64,
                "y": 0.72
              },
              {
                "x": 0.6,
                "y": 0.68
              }
            ],
            "hookRotation": [
              5,
              25
            ],
            "yarnPath": [
              {
                "x": 0.86,
                "y": 0.14
              },
              {
                "x": 0.73,
                "y": 0.5
              },
              {
                "x": 0.62,
                "y": 0.7
              }
            ],
            "highlight": "yarnSource"
          },
          {
            "id": "pull-through-two-b",
            "caption": "Pull through the last two loops",
            "startPct": 0.89,
            "endPct": 1,
            "easing": "easeOut",
            "hookPath": [
              {
                "x": 0.6,
                "y": 0.68
              },
              {
                "x": 0.66,
                "y": 0.68
              },
              {
                "x": 0.7,
                "y": 0.68
              }
            ],
            "hookRotation": [
              25,
              0
            ],
            "loopsOnHook": 1,
            "resultNote": "One double crochet made."
          }
        ]
      }
    },
    {
      "id": "mr",
      "name": "Magic Ring",
      "abbreviation": "MR",
      "ukName": "magic ring",
      "difficulty": 4,
      "consumes": 0,
      "produces": 0,
      "description": "An adjustable loop that lets you close the center of a round tightly.",
      "commonMistake": "Pulling the wrong tail when closing. Only one of the two strands cinches the ring.",
      "motionAuthoring": "handAuthored",
      "motionNote": "The wrap is genuinely three dimensional and does not read well as a flat path. Author this one as a frame sequence, or offer the beginner alternative below.",
      "beginnerAlternative": {
        "label": "Start with a chain instead",
        "substitution": [
          {
            "stitch": "ch",
            "count": 2
          },
          {
            "note": "Work the first round's stitches into the second chain from the hook."
          }
        ]
      },
      "motion": null
    },
    {
      "id": "bob",
      "name": "Bobble Stitch",
      "abbreviation": "bob",
      "difficulty": 3,
      "consumes": 1,
      "produces": 1,
      "description": "Several incomplete double crochets worked into one stitch then closed together to make a raised bump.",
      "commonMistake": "Closing the bobble too loosely so it flattens out.",
      "motion": null
    },
    {
      "id": "tr",
      "name": "Treble Crochet",
      "abbreviation": "tr",
      "ukName": "double treble",
      "aliases": [
        "triple crochet"
      ],
      "difficulty": 3,
      "consumes": 1,
      "produces": 1,
      "description": "Yarn over twice, insert, pull up a loop, then work off two loops at a time three times.",
      "commonMistake": "Losing one of the two starting yarn overs, which turns the stitch into a double crochet.",
      "motion": null
    }
  ],
  "patterns": [
    {
      "id": "amigurumi-sphere",
      "name": "Simple Sphere",
      "difficulty": "beginner",
      "terminology": "US",
      "estimatedMinutes": 45,
      "multiPiece": false,
      "materials": {
        "yarn": [
          {
            "id": "main",
            "weight": "worsted (4)",
            "colorLabel": "any colour",
            "approxYards": 50
          }
        ],
        "hook": {
          "sizeMm": 3.5,
          "sizeUS": "E-4"
        },
        "notions": [
          "stitch marker",
          "polyester fiberfill",
          "tapestry needle",
          "scissors"
        ]
      },
      "notes": [
        "Work in continuous rounds. Do not join or turn.",
        "Move your stitch marker up to the first stitch of each new round.",
        "Stuff firmly before closing the final rounds.",
        "A hook smaller than the yarn label suggests keeps the fabric tight so stuffing does not show through."
      ],
      "pieces": [
        {
          "id": "sphere",
          "name": "Sphere",
          "yarnRef": "main",
          "worksInRounds": true,
          "usesStitchMarker": true,
          "stuffing": "firm",
          "rounds": [
            {
              "number": 1,
              "label": "Rnd 1",
              "raw": "MR, 6 sc in ring (6)",
              "expectedCount": 6,
              "worksInto": "magicRing",
              "steps": [
                {
                  "stitch": "mr",
                  "count": 1
                },
                {
                  "stitch": "sc",
                  "count": 6,
                  "into": "ring"
                }
              ],
              "countUnit": "stitch"
            },
            {
              "number": 2,
              "label": "Rnd 2",
              "raw": "inc x6 (12)",
              "expectedCount": 12,
              "steps": [
                {
                  "stitch": "inc",
                  "count": 6
                }
              ],
              "countUnit": "stitch"
            },
            {
              "number": 3,
              "label": "Rnd 3",
              "raw": "[sc 1, inc] x6 (18)",
              "expectedCount": 18,
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 1
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ],
              "countUnit": "stitch"
            },
            {
              "number": 4,
              "label": "Rnd 4",
              "raw": "[sc 2, inc] x6 (24)",
              "expectedCount": 24,
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 2
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ],
              "countUnit": "stitch"
            },
            {
              "number": 5,
              "label": "Rnds 5-8",
              "raw": "sc 24 (24)",
              "expectedCount": 24,
              "repeatRound": 4,
              "steps": [
                {
                  "stitch": "sc",
                  "count": 24
                }
              ],
              "countUnit": "stitch"
            },
            {
              "number": 9,
              "label": "Rnd 9",
              "raw": "[sc 2, dec] x6 (18)",
              "expectedCount": 18,
              "milestone": "Begin stuffing now",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 2
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ],
              "countUnit": "stitch"
            },
            {
              "number": 10,
              "label": "Rnd 10",
              "raw": "[sc 1, dec] x6 (12)",
              "expectedCount": 12,
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 1
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ],
              "countUnit": "stitch"
            },
            {
              "number": 11,
              "label": "Rnd 11",
              "raw": "dec x6 (6)",
              "expectedCount": 6,
              "milestone": "Finish stuffing before closing",
              "steps": [
                {
                  "stitch": "dec",
                  "count": 6
                }
              ],
              "countUnit": "stitch"
            }
          ],
          "finishing": [
            "Cut yarn leaving a long tail.",
            "Weave the tail through the front loops of the remaining 6 stitches and pull closed.",
            "Bury the tail inside the sphere."
          ]
        }
      ]
    },
    {
      "id": "flower-coaster",
      "name": "Flower Coaster",
      "difficulty": "beginner",
      "terminology": "US",
      "estimatedMinutes": 40,
      "multiPiece": false,
      "worksIntoSpaces": true,
      "finishedSize": "approximately 4 inches across",
      "materials": {
        "yarn": [
          {
            "id": "main",
            "weight": "cotton",
            "colorLabel": "any colour"
          }
        ],
        "hook": {
          "sizeMm": 4
        },
        "notions": [
          "tapestry needle",
          "scissors"
        ]
      },
      "notes": [
        "Transcribed from a UK-terminology source. UK treble (tr) is US double crochet (dc), and UK double crochet (dc) is US single crochet (sc); the steps below are in US terms to match the rest of this library.",
        "Every round joins with a slip stitch and begins with a ch-3 standing in for the first dc, so the piece is worked in joined rounds rather than a spiral.",
        "Rounds 3 and 4 are worked into the ch-2 spaces, not into the stitches."
      ],
      "pieces": [
        {
          "id": "coaster",
          "name": "Coaster",
          "yarnRef": "main",
          "worksInRounds": true,
          "joinedRounds": true,
          "usesStitchMarker": false,
          "rounds": [
            {
              "number": 1,
              "label": "Rnd 1",
              "raw": "Into a magic ring: ch 3 (counts as 1 dc), 19 dc into ring, join with a sl st to top of beginning ch-3 (20 dc)",
              "expectedCount": 20,
              "countUnit": "dc",
              "steps": [
                {
                  "stitch": "mr"
                },
                {
                  "stitch": "ch",
                  "count": 3,
                  "countsAs": "dc",
                  "note": "counts as the first dc"
                },
                {
                  "stitch": "dc",
                  "count": 19,
                  "into": "ring"
                },
                {
                  "action": "join",
                  "note": "sl st to the top of the beginning ch-3"
                }
              ]
            },
            {
              "number": 2,
              "label": "Rnd 2",
              "raw": "Ch 3 (counts as 1 dc), 1 dc in next st, ch 2, *1 dc in each of next 2 sts, ch 2; repeat from * around, join with a sl st to top of beginning ch-3 (20 dc)",
              "expectedCount": 20,
              "countUnit": "dc",
              "steps": [
                {
                  "stitch": "ch",
                  "count": 3,
                  "countsAs": "dc",
                  "note": "counts as the first dc"
                },
                {
                  "stitch": "dc",
                  "count": 1
                },
                {
                  "stitch": "ch",
                  "count": 2,
                  "note": "chain-2 space"
                },
                {
                  "repeat": 9,
                  "sequence": [
                    {
                      "stitch": "dc",
                      "count": 2
                    },
                    {
                      "stitch": "ch",
                      "count": 2,
                      "note": "chain-2 space"
                    }
                  ]
                },
                {
                  "action": "join",
                  "note": "sl st to the top of the beginning ch-3"
                }
              ],
              "structureNote": "Ends on ten ch-2 spaces, which are what rounds 3 and 4 are worked into."
            },
            {
              "number": 3,
              "label": "Rnd 3",
              "raw": "Sl st across into next ch-2 sp, ch 3 (counts as 1 dc), (1 dc, ch 2, 2 dc) in same sp, *(2 dc, ch 2, 2 dc) into next ch-2 sp; repeat from * around, join with a sl st to top of beginning ch-3 (40 dc)",
              "expectedCount": 40,
              "countUnit": "dc",
              "steps": [
                {
                  "action": "slipToNextSpace"
                },
                {
                  "stitch": "ch",
                  "count": 3,
                  "countsAs": "dc",
                  "note": "counts as the first dc"
                },
                {
                  "stitch": "dc",
                  "count": 1,
                  "into": "chainSpace"
                },
                {
                  "stitch": "ch",
                  "count": 2
                },
                {
                  "stitch": "dc",
                  "count": 2,
                  "into": "chainSpace"
                },
                {
                  "repeat": 9,
                  "sequence": [
                    {
                      "stitch": "dc",
                      "count": 2,
                      "into": "nextSpace"
                    },
                    {
                      "stitch": "ch",
                      "count": 2
                    },
                    {
                      "stitch": "dc",
                      "count": 2,
                      "into": "nextSpace"
                    }
                  ]
                },
                {
                  "action": "join",
                  "note": "sl st to the top of the beginning ch-3"
                }
              ]
            },
            {
              "number": 4,
              "label": "Rnd 4",
              "raw": "Sl st across into next ch-2 sp, ch 3 (counts as 1 dc), 6 dc in same sp, skip next 2 dc, 1 sc in sp before next 2 dc, *7 dc in next ch-2 sp, skip 2 dc, 1 sc in space; repeat from * around, join with a sl st to top of beginning ch-3",
              "expectedCount": 70,
              "countUnit": "dc",
              "countBasis": 40,
              "steps": [
                {
                  "action": "slipToNextSpace"
                },
                {
                  "stitch": "ch",
                  "count": 3,
                  "countsAs": "dc",
                  "note": "counts as the first dc"
                },
                {
                  "stitch": "dc",
                  "count": 6,
                  "into": "chainSpace"
                },
                {
                  "stitch": "sc",
                  "count": 1,
                  "into": "nextSpace",
                  "note": "skip the next 2 dc, then work into the space before the following 2 dc"
                },
                {
                  "repeat": 9,
                  "sequence": [
                    {
                      "stitch": "dc",
                      "count": 7,
                      "into": "nextSpace"
                    },
                    {
                      "stitch": "sc",
                      "count": 1,
                      "into": "nextSpace",
                      "note": "skip the next 2 dc, then work into the space"
                    }
                  ]
                },
                {
                  "action": "join",
                  "note": "sl st to the top of the beginning ch-3"
                }
              ],
              "milestone": "Ten petals, each a 7-dc cluster separated by one sc",
              "sourceAmbiguity": "The source states the result as '10 petals of 7 tr' without a numeric total. 70 dc is derived from that: ten clusters of seven."
            }
          ],
          "finishing": [
            "Fasten off and weave in the ends."
          ]
        }
      ]
    },
    {
      "id": "granny-square",
      "name": "Basic Granny Square",
      "difficulty": "beginner",
      "terminology": "US",
      "estimatedMinutes": 30,
      "multiPiece": false,
      "worksIntoSpaces": true,
      "materials": {
        "yarn": [
          {
            "id": "main",
            "weight": "any",
            "colorLabel": "any colour",
            "approxYards": 40
          }
        ],
        "hook": {
          "sizeMm": 5,
          "sizeUS": "H-8",
          "note": "Or the size appropriate to your chosen yarn."
        },
        "notions": [
          "tapestry needle",
          "scissors"
        ]
      },
      "notes": [
        "This square is worked into chain spaces rather than into individual stitches.",
        "The starting ch-3 of each round counts as the first double crochet.",
        "Corners are the ch-2 spaces. Side spaces are the ch-1 spaces.",
        "Counts are given in double crochets. Chain spaces are not counted."
      ],
      "pieces": [
        {
          "id": "square",
          "name": "Square",
          "yarnRef": "main",
          "worksInRounds": true,
          "usesStitchMarker": false,
          "rounds": [
            {
              "number": 0,
              "label": "Foundation",
              "raw": "Ch 5 and join with a sl st to form a ring",
              "expectedCount": 0,
              "countUnit": "none",
              "steps": [
                {
                  "stitch": "ch",
                  "count": 5
                },
                {
                  "action": "join",
                  "note": "sl st into the first chain to form a ring"
                }
              ]
            },
            {
              "number": 1,
              "label": "R1",
              "raw": "Ch 3 (counts as 1st dc). In the ring work 2 dc, ch-2, [3 dc, ch-2] x3, sl st to top of starting ch-3",
              "expectedCount": 12,
              "countUnit": "dc",
              "steps": [
                {
                  "stitch": "ch",
                  "count": 3,
                  "countsAs": "dc",
                  "note": "counts as the first dc"
                },
                {
                  "stitch": "dc",
                  "count": 2,
                  "into": "ring"
                },
                {
                  "stitch": "ch",
                  "count": 2,
                  "note": "corner space"
                },
                {
                  "repeat": 3,
                  "sequence": [
                    {
                      "stitch": "dc",
                      "count": 3,
                      "into": "ring"
                    },
                    {
                      "stitch": "ch",
                      "count": 2,
                      "note": "corner space"
                    }
                  ]
                },
                {
                  "action": "join",
                  "note": "sl st to the top of the starting ch-3"
                }
              ],
              "worksInto": "ring",
              "structureNote": "4 groups of 3 dc separated by 4 ch-2 corner spaces"
            },
            {
              "number": 2,
              "label": "R2",
              "raw": "Sl st to next space. Ch 3, 2 dc, ch-2, 3 dc (1st corner). *ch-1, [3 dc, ch-2, 3 dc] in next corner* x3. Ch 1. Join with sl st",
              "expectedCount": 24,
              "countUnit": "dc",
              "steps": [
                {
                  "action": "slipToNextSpace"
                },
                {
                  "stitch": "ch",
                  "count": 3,
                  "countsAs": "dc",
                  "note": "counts as the first dc"
                },
                {
                  "stitch": "dc",
                  "count": 2,
                  "into": "corner"
                },
                {
                  "stitch": "ch",
                  "count": 2
                },
                {
                  "stitch": "dc",
                  "count": 3,
                  "into": "corner",
                  "note": "first corner complete"
                },
                {
                  "repeat": 3,
                  "sequence": [
                    {
                      "stitch": "ch",
                      "count": 1,
                      "note": "side space"
                    },
                    {
                      "stitch": "dc",
                      "count": 3,
                      "into": "corner"
                    },
                    {
                      "stitch": "ch",
                      "count": 2
                    },
                    {
                      "stitch": "dc",
                      "count": 3,
                      "into": "corner"
                    }
                  ]
                },
                {
                  "stitch": "ch",
                  "count": 1
                },
                {
                  "action": "join",
                  "note": "sl st to the top of the starting ch-3"
                }
              ],
              "structureNote": "4 corners of 6 dc each, separated by ch-1 side spaces"
            },
            {
              "number": 3,
              "label": "R3",
              "raw": "Sl st to next space, [ch 3, 2 dc, ch-2, 3 dc] in corner. *ch-1, 3 dc in next space, ch-1, [3 dc, ch-2, 3 dc] in next corner* x2, ch-1, 3 dc, ch-1, join",
              "expectedCount": 36,
              "countUnit": "dc",
              "steps": [
                {
                  "action": "slipToNextSpace"
                },
                {
                  "stitch": "ch",
                  "count": 3,
                  "countsAs": "dc",
                  "note": "counts as the first dc"
                },
                {
                  "stitch": "dc",
                  "count": 2,
                  "into": "corner"
                },
                {
                  "stitch": "ch",
                  "count": 2
                },
                {
                  "stitch": "dc",
                  "count": 3,
                  "into": "corner"
                },
                {
                  "repeat": 3,
                  "sequence": [
                    {
                      "stitch": "ch",
                      "count": 1
                    },
                    {
                      "stitch": "dc",
                      "count": 3,
                      "into": "nextSpace"
                    },
                    {
                      "stitch": "ch",
                      "count": 1
                    },
                    {
                      "stitch": "dc",
                      "count": 3,
                      "into": "corner"
                    },
                    {
                      "stitch": "ch",
                      "count": 2
                    },
                    {
                      "stitch": "dc",
                      "count": 3,
                      "into": "corner"
                    }
                  ]
                },
                {
                  "stitch": "ch",
                  "count": 1
                },
                {
                  "stitch": "dc",
                  "count": 3,
                  "into": "nextSpace"
                },
                {
                  "stitch": "ch",
                  "count": 1
                },
                {
                  "action": "join",
                  "note": "sl st to the top of the starting ch-3"
                }
              ],
              "structureNote": "4 corners of 6 dc, plus 4 side groups of 3 dc",
              "sourceAmbiguity": "The source reads 'repeat * to * twice'. Counting the dc confirms the starred section runs 3 times to reach 36 dc and 4 corners."
            },
            {
              "number": 4,
              "label": "R4 and beyond",
              "raw": "Sl st to next space. In each corner work [3 dc, ch-2, 3 dc]. In each side space work 3 dc, with ch-1 between clusters",
              "expectedCount": null,
              "countUnit": "dc",
              "steps": [],
              "generativeRule": {
                "type": "grannyExpansion",
                "cornerCluster": [
                  {
                    "stitch": "dc",
                    "count": 3
                  },
                  {
                    "stitch": "ch",
                    "count": 2
                  },
                  {
                    "stitch": "dc",
                    "count": 3
                  }
                ],
                "sideCluster": [
                  {
                    "stitch": "dc",
                    "count": 3
                  }
                ],
                "separator": [
                  {
                    "stitch": "ch",
                    "count": 1
                  }
                ],
                "sideGroupsPerEdgeFormula": "roundNumber - 2",
                "expectedDcFormula": "24 + (12 * (roundNumber - 2))",
                "note": "Each new round adds one more 3 dc side group per edge. Runtime can generate rounds indefinitely from this rule."
              }
            }
          ],
          "finishing": [
            "Fasten off and weave in all ends."
          ]
        }
      ]
    },
    {
      "id": "duckling",
      "name": "Duckling",
      "difficulty": "intermediate",
      "terminology": "US",
      "estimatedMinutes": 300,
      "multiPiece": true,
      "materials": {
        "yarn": [
          {
            "id": "cream",
            "weight": "worsted (4)",
            "colorLabel": "cream",
            "approxYards": 150
          },
          {
            "id": "gold",
            "weight": "worsted (4)",
            "colorLabel": "golden yellow",
            "approxYards": 40
          }
        ],
        "hook": {
          "sizeMm": 3.75,
          "sizeUS": "F-5"
        },
        "notions": [
          "polyester fiberfill",
          "yarn needle",
          "12mm safety eyes",
          "scissors",
          "sewing pins",
          "stitch markers"
        ]
      },
      "safetyNote": "Safety eyes are a choking hazard. For a toy intended for a child under three, embroider the eyes with yarn instead.",
      "notes": [
        "All pieces are worked in continuous rounds unless noted. Do not join or turn.",
        "Use a stitch marker to track the first stitch of each round.",
        "Work over your starting tails where you can to reduce weaving in later."
      ],
      "abbreviations": [
        "mr",
        "ch",
        "sc",
        "hdc",
        "inc",
        "dec",
        "sl"
      ],
      "pieces": [
        {
          "id": "head",
          "name": "Head",
          "yarnRef": "cream",
          "worksInRounds": true,
          "usesStitchMarker": true,
          "stuffing": "firm and even",
          "rounds": [
            {
              "number": 1,
              "label": "Round 1",
              "raw": "mr 6 [6]",
              "expectedCount": 6,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "mr",
                  "count": 1
                },
                {
                  "stitch": "sc",
                  "count": 6,
                  "into": "ring"
                }
              ],
              "worksInto": "magicRing"
            },
            {
              "number": 2,
              "label": "Round 2",
              "raw": "inc x6 [12]",
              "expectedCount": 12,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "inc",
                  "count": 6
                }
              ]
            },
            {
              "number": 3,
              "label": "Round 3",
              "raw": "(sc 1, inc) x6 [18]",
              "expectedCount": 18,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 1
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 4,
              "label": "Round 4",
              "raw": "(sc 2, inc) x6 [24]",
              "expectedCount": 24,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 2
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 5,
              "label": "Round 5",
              "raw": "(sc 3, inc) x6 [30]",
              "expectedCount": 30,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 3
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 6,
              "label": "Round 6",
              "raw": "(sc 4, inc) x6 [36]",
              "expectedCount": 36,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 4
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 7,
              "label": "Round 7",
              "raw": "(sc 5, inc) x6 [42]",
              "expectedCount": 42,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 5
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 8,
              "label": "Round 8",
              "raw": "(sc 6, inc) x6 [48]",
              "expectedCount": 48,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 6
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 9,
              "label": "Round 9",
              "raw": "(sc 7, inc) x6 [54]",
              "expectedCount": 54,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 7
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 10,
              "label": "Round 10",
              "raw": "(sc 8, inc) x6 [60]",
              "expectedCount": 60,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 8
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 11,
              "label": "Rounds 11-21",
              "raw": "sc around [60]",
              "expectedCount": 60,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 60
                }
              ],
              "milestone": "Insert safety eyes between rounds 17 and 18, 14 stitches apart",
              "milestoneOnIteration": 7,
              "repeatRound": 11
            },
            {
              "number": 22,
              "label": "Round 22",
              "raw": "(sc 8, dec) x6 [54]",
              "expectedCount": 54,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 8
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 23,
              "label": "Round 23",
              "raw": "(sc 7, dec) x6 [48]",
              "expectedCount": 48,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 7
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 24,
              "label": "Round 24",
              "raw": "(sc 6, dec) x6 [42]",
              "expectedCount": 42,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 6
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ],
              "milestone": "Begin stuffing the head now"
            },
            {
              "number": 25,
              "label": "Round 25",
              "raw": "(sc 5, dec) x6 [36]",
              "expectedCount": 36,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 5
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 26,
              "label": "Round 26",
              "raw": "(sc 4, dec) x6 [30]",
              "expectedCount": 30,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 4
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 27,
              "label": "Round 27",
              "raw": "(sc 3, dec) x6 [24]",
              "expectedCount": 24,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 3
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 28,
              "label": "Round 28",
              "raw": "(sc 2, dec) x6 [18]",
              "expectedCount": 18,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 2
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 29,
              "label": "Round 29",
              "raw": "(sc 1, dec) x6 [12]",
              "expectedCount": 12,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 1
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 30,
              "label": "Round 30",
              "raw": "dec x6 [6]",
              "expectedCount": 6,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "dec",
                  "count": 6
                }
              ],
              "milestone": "Make sure the head is firmly and evenly stuffed before closing"
            }
          ],
          "finishing": [
            "Fasten off and close the remaining hole."
          ]
        },
        {
          "id": "body",
          "name": "Body",
          "yarnRef": "cream",
          "worksInRounds": true,
          "usesStitchMarker": true,
          "stuffing": "firm",
          "rounds": [
            {
              "number": 1,
              "label": "Round 1",
              "raw": "mr 6 [6]",
              "expectedCount": 6,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "mr",
                  "count": 1
                },
                {
                  "stitch": "sc",
                  "count": 6,
                  "into": "ring"
                }
              ],
              "worksInto": "magicRing"
            },
            {
              "number": 2,
              "label": "Round 2",
              "raw": "inc x6 [12]",
              "expectedCount": 12,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "inc",
                  "count": 6
                }
              ]
            },
            {
              "number": 3,
              "label": "Round 3",
              "raw": "(sc 1, inc) x6 [18]",
              "expectedCount": 18,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 1
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 4,
              "label": "Round 4",
              "raw": "(sc 2, inc) x6 [24]",
              "expectedCount": 24,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 2
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 5,
              "label": "Round 5",
              "raw": "(sc 3, inc) x6 [30]",
              "expectedCount": 30,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 3
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 6,
              "label": "Round 6",
              "raw": "(sc 4, inc) x6 [36]",
              "expectedCount": 36,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 4
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 7,
              "label": "Round 7",
              "raw": "(sc 5, inc) x6 [42]",
              "expectedCount": 42,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 5
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 8,
              "label": "Round 8",
              "raw": "(sc 6, inc) x6 [48]",
              "expectedCount": 48,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 6
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 9,
              "label": "Rounds 9-14",
              "raw": "sc around [48]",
              "expectedCount": 48,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 48
                }
              ],
              "repeatRound": 6
            },
            {
              "number": 15,
              "label": "Round 15",
              "raw": "(sc 6, dec) x6 [42]",
              "expectedCount": 42,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 6
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 16,
              "label": "Round 16",
              "raw": "sc around [42]",
              "expectedCount": 42,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 42
                }
              ]
            },
            {
              "number": 17,
              "label": "Round 17",
              "raw": "(sc 5, dec) x6 [36]",
              "expectedCount": 36,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 5
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ],
              "milestone": "Begin stuffing the body now"
            },
            {
              "number": 18,
              "label": "Round 18",
              "raw": "sc around [36]",
              "expectedCount": 36,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 36
                }
              ]
            },
            {
              "number": 19,
              "label": "Round 19",
              "raw": "(sc 4, dec) x6 [30]",
              "expectedCount": 30,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 4
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 20,
              "label": "Rounds 20-21",
              "raw": "sc around [30]",
              "expectedCount": 30,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 30
                }
              ],
              "repeatRound": 2
            }
          ],
          "finishing": [
            "Fasten off leaving a long tail for sewing.",
            "The opening stays open for attaching the head."
          ]
        },
        {
          "id": "wings",
          "name": "Wings",
          "yarnRef": "cream",
          "worksInRounds": true,
          "usesStitchMarker": true,
          "stuffing": "light",
          "rounds": [
            {
              "number": 1,
              "label": "Round 1",
              "raw": "mr 4 [4]",
              "expectedCount": 4,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "mr",
                  "count": 1
                },
                {
                  "stitch": "sc",
                  "count": 4,
                  "into": "ring"
                }
              ],
              "worksInto": "magicRing"
            },
            {
              "number": 2,
              "label": "Round 2",
              "raw": "inc x4 [8]",
              "expectedCount": 8,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "inc",
                  "count": 4
                }
              ]
            },
            {
              "number": 3,
              "label": "Round 3",
              "raw": "(sc 1, inc) x4 [12]",
              "expectedCount": 12,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 4,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 1
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 4,
              "label": "Round 4",
              "raw": "sc around [12]",
              "expectedCount": 12,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 12
                }
              ]
            },
            {
              "number": 5,
              "label": "Round 5",
              "raw": "(sc 2, inc) x4 [16]",
              "expectedCount": 16,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 4,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 2
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 6,
              "label": "Round 6",
              "raw": "sc around [16]",
              "expectedCount": 16,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 16
                }
              ]
            },
            {
              "number": 7,
              "label": "Round 7",
              "raw": "(sc 3, inc) x4 [20]",
              "expectedCount": 20,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 4,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 3
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 8,
              "label": "Rounds 8-9",
              "raw": "sc around [20]",
              "expectedCount": 20,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 20
                }
              ],
              "repeatRound": 2
            }
          ],
          "finishing": [
            "Stuff lightly.",
            "Flatten the opening and sew it closed across the middle.",
            "Leave a long tail for attaching to the body."
          ],
          "makeCount": 2
        },
        {
          "id": "tail",
          "name": "Tail",
          "yarnRef": "cream",
          "worksInRounds": true,
          "usesStitchMarker": true,
          "stuffing": "light",
          "rounds": [
            {
              "number": 1,
              "label": "Round 1",
              "raw": "mr 6 [6]",
              "expectedCount": 6,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "mr",
                  "count": 1
                },
                {
                  "stitch": "sc",
                  "count": 6,
                  "into": "ring"
                }
              ],
              "worksInto": "magicRing"
            },
            {
              "number": 2,
              "label": "Round 2",
              "raw": "inc x6 [12]",
              "expectedCount": 12,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "inc",
                  "count": 6
                }
              ]
            },
            {
              "number": 3,
              "label": "Round 3",
              "raw": "sc around [12]",
              "expectedCount": 12,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 12
                }
              ]
            },
            {
              "number": 4,
              "label": "Round 4",
              "raw": "(sc 1, inc) x6 [18]",
              "expectedCount": 18,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 6,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 1
                    },
                    {
                      "stitch": "inc",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 5,
              "label": "Round 5",
              "raw": "sc around [18]",
              "expectedCount": 18,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 18
                }
              ]
            }
          ],
          "finishing": [
            "Stuff lightly.",
            "Flatten the opening and sew it closed across the middle.",
            "Leave a long tail for attaching to the body."
          ]
        },
        {
          "id": "beak",
          "name": "Beak",
          "yarnRef": "gold",
          "worksInRounds": true,
          "usesStitchMarker": true,
          "stuffing": "none",
          "rounds": [
            {
              "number": 0,
              "label": "Foundation",
              "raw": "ch 12",
              "expectedCount": 12,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "ch",
                  "count": 12
                }
              ]
            },
            {
              "number": 1,
              "label": "Round 1",
              "raw": "Starting in the 2nd ch from hook: sc 10, inc. Flip the work and sc 10, inc down the other side of the chain [24]",
              "expectedCount": 24,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 10,
                  "into": "foundationChain",
                  "note": "start in the 2nd chain from the hook"
                },
                {
                  "stitch": "inc",
                  "count": 1,
                  "into": "foundationChain"
                },
                {
                  "action": "flipWork",
                  "note": "turn the piece to see the unworked side of the chain"
                },
                {
                  "stitch": "sc",
                  "count": 10,
                  "into": "oppositeSideOfChain"
                },
                {
                  "stitch": "inc",
                  "count": 1,
                  "into": "oppositeSideOfChain"
                }
              ],
              "milestone": "You are now working in the round",
              "countBasis": "foundationChain"
            },
            {
              "number": 2,
              "label": "Rounds 2-3",
              "raw": "sc around [24]",
              "expectedCount": 24,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 24
                }
              ],
              "repeatRound": 2
            },
            {
              "number": 4,
              "label": "Round 4",
              "raw": "(sc 10, dec) x2 [22]",
              "expectedCount": 22,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 2,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 10
                    },
                    {
                      "stitch": "dec",
                      "count": 1
                    }
                  ]
                }
              ]
            },
            {
              "number": 5,
              "label": "Round 5",
              "raw": "sc around [22]",
              "expectedCount": 22,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 22
                }
              ]
            }
          ],
          "finishing": [
            "Fasten off leaving a long tail for sewing.",
            "Do not stuff. The beak should stay flat."
          ],
          "specialTechnique": "Worked around both sides of a foundation chain, which turns the chain into a flat oval."
        },
        {
          "id": "legs",
          "name": "Legs",
          "yarnRef": "gold",
          "worksInRounds": true,
          "usesStitchMarker": true,
          "stuffing": "light",
          "rounds": [
            {
              "number": 1,
              "label": "Round 1",
              "raw": "mr 6 [6]",
              "expectedCount": 6,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "mr",
                  "count": 1
                },
                {
                  "stitch": "sc",
                  "count": 6,
                  "into": "ring"
                }
              ],
              "worksInto": "magicRing"
            },
            {
              "number": 2,
              "label": "Round 2",
              "raw": "inc x6 [12]",
              "expectedCount": 12,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "inc",
                  "count": 6
                }
              ]
            },
            {
              "number": 3,
              "label": "Round 3",
              "raw": "(sc 1, hdc 2, sc 1 all in one stitch, then sc 1) x3, sc 6 [21]",
              "expectedCount": 21,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 3,
                  "sequence": [
                    {
                      "group": [
                        {
                          "stitch": "sc",
                          "count": 1
                        },
                        {
                          "stitch": "hdc",
                          "count": 2
                        },
                        {
                          "stitch": "sc",
                          "count": 1
                        }
                      ],
                      "into": "sameStitch",
                      "note": "all four stitches go into one stitch to form a toe"
                    },
                    {
                      "stitch": "sc",
                      "count": 1
                    }
                  ]
                },
                {
                  "stitch": "sc",
                  "count": 6
                }
              ],
              "milestone": "This round makes the toes"
            },
            {
              "number": 4,
              "label": "Round 4",
              "raw": "BLO, sc around [21]",
              "expectedCount": 21,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 21,
                  "loopMode": "BLO"
                }
              ],
              "loopMode": "BLO",
              "milestone": "Back loops only for this entire round"
            },
            {
              "number": 5,
              "label": "Round 5",
              "raw": "(sc 1, dec x2) x3, sc 6 [15]",
              "expectedCount": 15,
              "countUnit": "stitch",
              "steps": [
                {
                  "repeat": 3,
                  "sequence": [
                    {
                      "stitch": "sc",
                      "count": 1
                    },
                    {
                      "stitch": "dec",
                      "count": 2
                    }
                  ]
                },
                {
                  "stitch": "sc",
                  "count": 6
                }
              ]
            },
            {
              "number": 6,
              "label": "Round 6",
              "raw": "dec x5, sc 5 [10]",
              "expectedCount": 10,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "dec",
                  "count": 5
                },
                {
                  "stitch": "sc",
                  "count": 5
                }
              ]
            },
            {
              "number": 7,
              "label": "Rounds 7-10",
              "raw": "sc around [10]",
              "expectedCount": 10,
              "countUnit": "stitch",
              "steps": [
                {
                  "stitch": "sc",
                  "count": 10
                }
              ],
              "repeatRound": 4
            }
          ],
          "finishing": [
            "Stuff the foot lightly. Leave the leg mostly unstuffed so it sits flat against the body.",
            "Fasten off leaving a long tail for sewing."
          ],
          "makeCount": 2,
          "specialTechnique": "Round 3 forms the webbed toes by working four stitches into a single stitch. Round 4 uses back loops only to create a crisp fold at the ankle."
        }
      ],
      "assembly": [
        {
          "step": 1,
          "instruction": "Pin the beak to the front of the head, centred below and between the safety eyes.",
          "tip": "Pin everything before sewing anything. Position looks very different once the pieces are together."
        },
        {
          "step": 2,
          "instruction": "Sew the beak on around its full edge using the long tail.",
          "tip": "Keep the beak flat rather than letting it curl outward."
        },
        {
          "step": 3,
          "instruction": "Pin the head to the open top of the body and check that the beak faces forward before sewing.",
          "tip": "Sew all the way around the join so the head does not wobble."
        },
        {
          "step": 4,
          "instruction": "Pin the wings to either side of the body, roughly level with each other, flattened edge against the body."
        },
        {
          "step": 5,
          "instruction": "Pin the tail to the back of the body, angled slightly upward."
        },
        {
          "step": 6,
          "instruction": "Pin the legs to the underside of the body, spaced so the duckling can sit upright without tipping.",
          "tip": "Test it standing on a flat surface before you commit to sewing."
        },
        {
          "step": 7,
          "instruction": "Sew all remaining pieces on and weave in every end."
        }
      ]
    }
  ]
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
