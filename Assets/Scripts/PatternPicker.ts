// PatternPicker.ts
// Launch screen: a scrolling carousel of pattern cards with two-stage selection.
//
// WHY TWO STAGES. With head-gaze dwell as the only input, a card that activates
// on gaze cannot be read - looking at it long enough to take in the name and the
// difficulty IS the activation gesture, so browsing the list would start a
// pattern by accident. So the cards never activate. They are hoverOnly, and
// starting a pattern takes a deliberate dwell on the CONFIRM row, far enough
// from the card that no amount of reading can reach it.
//
// With ONE card in the window there is nothing to choose between, so the visible
// pattern is always the selected one - no gaze needed, and CONFIRM is always
// live. The card's title stays white rather than turning sage: sage is the colour
// of "responding to you", and a card that is simply the only option is not
// responding to anything.
//
// Expected child objects (found by name): Logo, PatternCount,
//   ScrollTrack (dots are generated)
// Each card is a plain SceneObject - NOT a dwell zone - with children:
//   PlateCompact, PlateOpen, Label, Meta
//
// The cards were dwell zones while gaze drove selection. They are not any more,
// and the component had to go: GazeDwellZone recolours its own Label child on
// gaze, so it painted the title sage on top of whatever the card writer set. A
// card that is permanently selected is not a control, and pretending otherwise
// cost us the one colour rule this interface has.

import Event from "SpectaclesInteractionKit.lspkg/Utils/Event"
import { Pattern, difficultyLabel, difficultyRank, getPatterns } from "../Data/CrochetData"
import { GazeDwellZone } from "./GazeDwellZone"
import {
  GuideLayout,
  Palette,
  PickerLayout,
  TypeSize,
  applyText,
  centerText,
  child,
  childText,
} from "./PanelStyle"

@component
export class PatternPicker extends BaseScriptComponent {
  @input
  @hint(
    "One card slot per visible row of the carousel, top to bottom. Slots are windows onto the pattern list, not patterns - the arrows scroll the list through them."
  )
  cards: SceneObject[] = []

  @input
  @hint("Scrolls the carousel toward the start of the list.")
  arrowBack!: GazeDwellZone

  @input
  @hint("Scrolls the carousel toward the end of the list.")
  arrowNext!: GazeDwellZone

  @input
  @hint("The CONFIRM row. The only control here that starts a pattern.")
  confirmRow!: GazeDwellZone

  @input
  @hint("Unit quad used for each position dot.")
  dotMesh!: RenderMesh

  @input
  @hint("Material for the dot of the pattern currently on screen.")
  dotOnMaterial!: Material

  @input
  @hint("Material for the dots of the patterns not on screen.")
  dotOffMaterial!: Material

  @input
  @hint("Diameter of one position dot in panel-local cm.")
  dotSizeCm: number = 0.7

  @input
  @hint("Centre-to-centre spacing between position dots, in panel-local cm.")
  dotSpacingCm: number = 2

  /** Fires with the index of the chosen pattern in the SORTED list. */
  public onSelect: Event<number> = new Event<number>()

  private patterns: Pattern[] = []
  private count: Text | null = null

  private trackRoot: SceneObject | null = null
  private dots: RenderMeshVisual[] = []

  /** Index into `patterns` shown in card slot 0. */
  private windowStart: number = 0
  /** Index into `patterns` that CONFIRM will start: always the visible card. */
  private focusIndex: number = 0

  onAwake(): void {
    // Easiest first, so the pattern a beginner wants is on screen at launch
    // without touching the arrows. Sorted once here; every index in this class
    // and in onSelect refers to THIS order, not the order in the data file.
    this.patterns = sortByDifficulty(getPatterns())

    const owner = this.getSceneObject()
    this.count = childText(owner, "PatternCount")
    if (this.count !== null) {
      centerText(this.count)
    }

    // ScrollTrack is an unscaled holder; the dots are built into it from the
    // pattern count so adding a pattern to the data adds a dot with no scene work.
    this.trackRoot = child(owner, "ScrollTrack")

    // The cards and the CONFIRM row are CHILDREN of this object, so their
    // GazeDwellZone instances do not exist yet during this onAwake - reaching for
    // their methods here throws "undefined is not a function". Everything that
    // touches a zone, including the first paint, waits for OnStartEvent.
    this.createEvent("OnStartEvent").bind(() => {
      if (this.arrowBack) {
        this.arrowBack.onActivate.add(() => this.scroll(-1))
      }
      if (this.arrowNext) {
        this.arrowNext.onActivate.add(() => this.scroll(1))
      }
      if (this.confirmRow) {
        this.confirmRow.onActivate.add(() => this.confirmFocus())
      }
      for (let i = 0; i < this.cards.length; i++) {
        const card = this.cards[i]
        if (card) {
          prepareCard(card)
        }
      }
      this.buildDots()
      this.paint()
    })
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /**
   * The zone a pinch should act on, or null.
   *
   * Cards are absent from this on purpose: a pinch aimed at a card focuses it
   * through the same path a gaze does, never selects it.
   */
  gazedZone(): GazeDwellZone | null {
    const candidates = [this.confirmRow, this.arrowBack, this.arrowNext]
    for (let i = 0; i < candidates.length; i++) {
      const zone = candidates[i]
      if (zone && zone.getSceneObject().enabled && zone.isGazedNow()) {
        return zone
      }
    }
    return null
  }

  /** Which pattern a slot is showing, or -1 when the slot is past the end. */
  private patternForSlot(slot: number): number {
    const index = this.windowStart + slot
    return index < this.patterns.length ? index : -1
  }

  private get lastWindowStart(): number {
    const last = this.patterns.length - this.cards.length
    return last > 0 ? last : 0
  }

  private focusVisible(): boolean {
    return (
      this.focusIndex >= this.windowStart &&
      this.focusIndex < this.windowStart + this.cards.length
    )
  }

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  /**
   * Scrolls the window by a full page - one whole set of slots, not one card.
   *
   * The last page is CLAMPED rather than allowed to run past the end, so a list
   * that is not a whole number of pages ends on a window overlapping the
   * previous one rather than showing a half-empty page.
   *
   * Whatever lands in the window becomes the selection, so CONFIRM can never be
   * armed for a pattern the user cannot see.
   */
  private scroll(direction: number): void {
    const last = this.lastWindowStart
    if (last <= 0) {
      return
    }
    const page = this.cards.length > 0 ? this.cards.length : 1
    let next = this.windowStart + direction * page
    if (next < 0) {
      next = 0
    } else if (next > last) {
      next = last
    }
    if (next === this.windowStart) {
      return
    }
    this.windowStart = next
    this.paint()
  }

  private confirmFocus(): void {
    if (this.focusIndex < 0 || this.focusIndex >= this.patterns.length) {
      return
    }
    if (!this.focusVisible()) {
      return
    }
    this.onSelect.invoke(this.focusIndex)
  }

  // -------------------------------------------------------------------------
  // Painting
  // -------------------------------------------------------------------------

  private paint(): void {
    // The window IS the selection. Anything scrolled into view is what CONFIRM
    // will start, so there is no state to lose and nothing to gaze at first.
    this.focusIndex = this.windowStart

    for (let slot = 0; slot < this.cards.length; slot++) {
      const card = this.cards[slot]
      if (!card) {
        continue
      }
      const index = this.patternForSlot(slot)

      if (index < 0) {
        // Fewer patterns left than slots: hide the spare rather than leaving a
        // stale card the user could focus.
        card.enabled = false
        continue
      }

      card.enabled = true
      paintCard(card, this.patterns[index])
    }

    this.paintCount()
    this.paintArrows()
    this.paintTrack()
    this.paintConfirm()
  }

  /**
   * "3 of 4 PATTERNS TO CHOOSE FROM" - where you are in the list and how much of
   * it there is, which the dots alone cannot say once there are more than a
   * handful. Counts the WINDOW position, so it tracks the arrows.
   */
  private paintCount(): void {
    if (this.count === null) {
      return
    }
    const total = this.patterns.length
    const line =
      total === 1
        ? "1 PATTERN TO CHOOSE FROM"
        : this.windowStart + 1 + " of " + total + " PATTERNS TO CHOOSE FROM"
    applyText(
      this.count,
      line,
      Palette.sage(),
      GuideLayout.textWidth,
      1,
      TypeSize.pickerCount,
      30
    )
  }

  /** Arrows only exist while there is more list than window. */
  private paintArrows(): void {
    const last = this.lastWindowStart
    if (this.arrowBack) {
      this.arrowBack.getSceneObject().enabled = last > 0 && this.windowStart > 0
    }
    if (this.arrowNext) {
      this.arrowNext.getSceneObject().enabled = last > 0 && this.windowStart < last
    }
  }

  /**
   * One dot per pattern, laid out centred in the track.
   *
   * Dots are honest now that a single card is shown and the window advances one
   * pattern at a time: there is exactly one position per pattern, so the count
   * of dots is the length of the list and the lit one is where you are. (With a
   * multi-slot window they would have lied - the reachable windows would not
   * divide evenly and the last one would overlap its neighbour.)
   */
  private buildDots(): void {
    if (this.trackRoot === null || isNull(this.dotMesh) || isNull(this.dotOffMaterial)) {
      return
    }
    const total = this.patterns.length
    // Meshes/UIQuad lies in the XZ plane, so each dot needs standing up into the
    // panel's XY plane.
    const stand = quat.angleAxis(Math.PI / 2, vec3.right())
    const span = (total - 1) * this.dotSpacingCm
    const left = -span * 0.5

    for (let i = 0; i < total; i++) {
      const dot = global.scene.createSceneObject("Dot" + i)
      dot.setParent(this.trackRoot)
      const transform = dot.getTransform()
      transform.setLocalPosition(new vec3(left + i * this.dotSpacingCm, 0, 0))
      transform.setLocalRotation(stand)
      transform.setLocalScale(new vec3(this.dotSizeCm, 1, this.dotSizeCm))

      const visual = dot.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      visual.mesh = this.dotMesh
      visual.clearMaterials()
      visual.addMaterial(this.dotOffMaterial)
      this.dots.push(visual)
    }
  }

  /** Lights the dot for the pattern on screen. */
  private paintTrack(): void {
    if (this.trackRoot === null) {
      return
    }
    // A single-pattern list has nowhere to go, so the indicator is noise.
    this.trackRoot.enabled = this.patterns.length > this.cards.length

    if (isNull(this.dotOnMaterial) || isNull(this.dotOffMaterial)) {
      return
    }
    for (let i = 0; i < this.dots.length; i++) {
      const lit = i >= this.windowStart && i < this.windowStart + this.cards.length
      const visual = this.dots[i]
      visual.clearMaterials()
      visual.addMaterial(lit ? this.dotOnMaterial : this.dotOffMaterial)
    }
  }

  /**
   * CONFIRM is always live now. The old inert "Look at a pattern" state existed
   * to stop a dwell starting something the user had not chosen - with a single
   * card there is nothing else it could start, so the prompt was telling them to
   * do something that no longer has any effect.
   */
  private paintConfirm(): void {
    if (!this.confirmRow) {
      return
    }
    this.confirmRow.hoverOnly = false
    this.confirmRow.setLabelText("Start Pattern")
  }
}

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------

/**
 * Easiest first. Ties keep their order in the data file, which is a deliberate
 * editorial ordering rather than something to re-sort alphabetically.
 */
function sortByDifficulty(patterns: Pattern[]): Pattern[] {
  const sorted: Pattern[] = []
  for (let i = 0; i < patterns.length; i++) {
    sorted.push(patterns[i])
  }
  // Insertion sort: the list is short and this is stable, unlike Array.sort in
  // some engines.
  for (let i = 1; i < sorted.length; i++) {
    const item = sorted[i]
    const rank = difficultyRank(item.difficulty)
    let j = i - 1
    while (j >= 0 && difficultyRank(sorted[j].difficulty) > rank) {
      sorted[j + 1] = sorted[j]
      j--
    }
    sorted[j + 1] = item
  }
  return sorted
}

// ---------------------------------------------------------------------------
// Card rendering
// ---------------------------------------------------------------------------

/** One-time centring so paintCard only has to deal with copy. */
function prepareCard(card: SceneObject): void {
  const parts = [childText(card, "Label"), childText(card, "Meta")]
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    if (part !== null) {
      centerText(part)
    }
  }
}

/**
 * Writes a pattern into the card.
 *
 * The card is always the selected one, so it always wears the brighter plate.
 * The title stays WHITE though - sage is reserved for "the interface is
 * responding to you", and a permanent state is not a response.
 */
function paintCard(card: SceneObject, pattern: Pattern): void {
  const owner = card

  const plateCompact = child(owner, "PlateCompact")
  const plateOpen = child(owner, "PlateOpen")
  if (plateCompact !== null) {
    plateCompact.enabled = false
  }
  if (plateOpen !== null) {
    plateOpen.enabled = true
  }

  const label = childText(owner, "Label")
  if (label !== null) {
    applyText(
      label,
      pattern.name,
      Palette.primary(),
      PickerLayout.rowTextWidth,
      2,
      TypeSize.rowName,
      50
    )
  }

  const meta = childText(owner, "Meta")
  if (meta !== null) {
    const roundWord = pieceCountWord(pattern)
    const line =
      difficultyLabel(pattern.difficulty).toUpperCase() +
      "  ·  " +
      pattern.estimatedMinutes +
      " MIN  ·  " +
      roundWord
    applyText(
      meta,
      line,
      Palette.muted(),
      PickerLayout.rowTextWidth,
      1,
      TypeSize.rowMeta,
      26
    )
  }
}

/**
 * "8 ROUNDS", "3 ROWS", or "6 PIECES" for a multi-piece pattern, where a round
 * count off the first piece would be meaningless.
 */
function pieceCountWord(pattern: Pattern): string {
  const pieces = pattern.pieces
  if (pattern.multiPiece === true && pieces.length > 1) {
    return pieces.length + " PIECES"
  }
  if (pieces.length === 0) {
    return ""
  }
  const piece = pieces[0]
  const noun = piece.worksInRounds === false ? "ROWS" : "ROUNDS"
  return piece.rounds.length + " " + noun
}
