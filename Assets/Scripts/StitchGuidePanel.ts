// StitchGuidePanel.ts
// The floating guide panel. Owns nothing but presentation: it reads a
// PatternProgress and writes text, and it forwards its three dwell zones'
// activations out as named events.
//
// Expected child objects (found by name):
//   Backdrop, Milestone (-> Plate, Label), RoundLabel, Notation, StitchName,
//   Counter, Confirm, CompleteTitle, CompleteNote, DwellStrip,
//   InfoName, InfoImage, InfoDesc, PlaceImage

import Event from "SpectaclesInteractionKit.lspkg/Utils/Event"
import { GazeDwellZone } from "./GazeDwellZone"
import { Pattern, Stitch, getStitch } from "../Data/CrochetData"
import { GuideStep, PatternProgress, RoundTally } from "./PatternEngine"
import {
  GuideLayout,
  Palette,
  TypeSize,
  applyText,
  centerText,
  child,
  childText,
} from "./PanelStyle"

/**
 * The shopping list for a pattern, as one wrappable line.
 *
 * Joined with separators rather than newlines because applyText does its own
 * wrapping from a character budget; pre-inserted line breaks would fight it.
 */
function materialsLine(pattern: Pattern): string {
  const materials = pattern.materials
  const parts: string[] = []

  const hook = materials.hook
  let hookText = hook.sizeMm + " mm hook"
  if (hook.sizeUS !== undefined) {
    hookText = hookText + " (" + hook.sizeUS + ")"
  }
  parts.push(hookText)

  const yarns = materials.yarn
  if (yarns.length > 0) {
    let colors = ""
    for (let i = 0; i < yarns.length; i++) {
      colors = colors + (i > 0 ? ", " : "") + yarns[i].colorLabel
    }
    parts.push(yarns[0].weight + " yarn in " + colors)
  }

  const notions = materials.notions
  for (let i = 0; i < notions.length; i++) {
    parts.push(notions[i])
  }

  let line = ""
  for (let i = 0; i < parts.length; i++) {
    line = line + (i > 0 ? "  ·  " : "") + parts[i]
  }
  return line
}

/**
 * The stitch an ACTION step is actually worked with, where there is one.
 *
 * Joining a round and slipping along to the next space are both slip stitches -
 * the patterns' own notes say "sl st" - so the info panel can teach them from
 * the slip stitch entry. turn, flipWork and the piece-level actions have no
 * stitch equivalent and get their note instead.
 */
function actionStitchId(action: string | null): string {
  if (action === "join" || action === "slipToNextSpace") {
    return "sl"
  }
  return ""
}

/**
 * What the info panel says about a step.
 *
 * For an action, the step's own note leads: "sl st into the first chain to form
 * a ring" says WHERE, which the stitch entry cannot, and the stitch description
 * then says HOW. A plain stitch step needs no note - its description is already
 * about the stitch in hand.
 */
function infoDescription(step: GuideStep, stitch: Stitch | null, teaches: Stitch | null): string {
  const parts: string[] = []
  if (stitch === null && step.note !== null && step.note.length > 0) {
    parts.push(step.note)
  }
  if (teaches !== null) {
    parts.push(teaches.description)
  }
  if (parts.length === 0) {
    return "No stitch guide for this step."
  }
  let line = ""
  for (let i = 0; i < parts.length; i++) {
    line = line + (i > 0 ? "  ·  " : "") + parts[i]
  }
  return line
}

/** Resolves an alias such as "ss" to the stitch id it stands for, e.g. "sl". */
function canonicalStitchId(id: string): string {
  if (id.length === 0) {
    return ""
  }
  const stitch = getStitch(id)
  return stitch !== null ? stitch.id : id
}

/** Turns a data-side `into` value into something a human reads on the panel. */
function intoPhrase(into: string | null): string {
  if (into === null) {
    return ""
  }
  switch (into) {
    case "ring":
      return "into the ring"
    case "sameStitch":
      return "same stitch again"
    case "foundationChain":
      return "into the foundation chain"
    case "magicRing":
      return "into the magic ring"
    default:
      return "into " + into
  }
}

@component
export class StitchGuidePanel extends BaseScriptComponent {
  @input
  @hint("The BACK dwell zone in the bottom strip.")
  zoneBack!: GazeDwellZone

  @input
  @hint("The NEXT dwell zone in the bottom strip.")
  zoneNext!: GazeDwellZone

  @input
  @hint("The Next Round row at the bottom of the panel.")
  zoneNextRound!: GazeDwellZone

  @input
  @hint("The ? icon in the top right. Opens the stitch info panel on dwell.")
  zoneHelp!: GazeDwellZone

  @input
  @hint("The RESUME row on the info panel.")
  zoneResume!: GazeDwellZone

  @input
  @hint(
    "Stitch ids, one per image, in the same order as stitchImages. 'sc', 'dec', and so on."
  )
  stitchImageIds: string[] = []

  @input
  @hint("One image per stitch type, in the same order as stitchImageIds.")
  stitchImages: Texture[] = []

  @input
  @hint(
    "Pattern ids, one per finished-piece image, in the same order as patternImages."
  )
  patternImageIds: string[] = []

  @input
  @hint("A photo of the finished piece per pattern, in the same order as patternImageIds.")
  patternImages: Texture[] = []

  @input
  @hint("Description y (panel-local cm) when an image is shown above it.")
  descYWithImage: number = -5.9

  @input
  @hint(
    "Description y when this stitch has no image yet. It moves up to fill the space rather than leaving a hole where the picture would go."
  )
  descYNoImage: number = 3.5

  public onNext: Event<void> = new Event<void>()
  public onBack: Event<void> = new Event<void>()
  public onNextRound: Event<void> = new Event<void>()
  public onHelp: Event<void> = new Event<void>()
  public onResume: Event<void> = new Event<void>()

  private milestoneRoot: SceneObject | null = null
  private milestoneLabel: Text | null = null
  private roundLabel: Text | null = null
  private notation: Text | null = null
  private stitchName: Text | null = null
  private counter: Text | null = null
  private confirm: Text | null = null
  private completeTitle: Text | null = null
  private completeNote: Text | null = null
  private strip: SceneObject | null = null
  private completing: boolean = false

  private infoName: Text | null = null
  private infoDesc: Text | null = null
  private infoImage: SceneObject | null = null
  private infoImageVisual: RenderMeshVisual | null = null
  private showingInfo: boolean = false

  private placeImage: SceneObject | null = null
  private placeImageVisual: RenderMeshVisual | null = null

  onAwake(): void {
    const owner = this.getSceneObject()

    this.milestoneRoot = child(owner, "Milestone")
    if (this.milestoneRoot !== null) {
      this.milestoneLabel = childText(this.milestoneRoot, "Label")
      this.milestoneRoot.enabled = false
    }

    this.roundLabel = childText(owner, "RoundLabel")
    this.notation = childText(owner, "Notation")
    this.stitchName = childText(owner, "StitchName")
    this.counter = childText(owner, "Counter")
    this.confirm = childText(owner, "Confirm")
    this.completeTitle = childText(owner, "CompleteTitle")
    this.completeNote = childText(owner, "CompleteNote")
    this.infoName = childText(owner, "InfoName")
    this.infoDesc = childText(owner, "InfoDesc")
    this.placeImage = child(owner, "PlaceImage")
    if (this.placeImage !== null) {
      const pv = this.placeImage.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
      this.placeImageVisual = isNull(pv) ? null : pv
      this.placeImage.enabled = false
    }

    this.infoImage = child(owner, "InfoImage")
    if (this.infoImage !== null) {
      const visual = this.infoImage.getComponent("Component.RenderMeshVisual") as RenderMeshVisual
      this.infoImageVisual = isNull(visual) ? null : visual
    }
    this.strip = child(owner, "DwellStrip")

    this.showCompletion(false)
    this.showInfo(false)

    if (this.stitchImageIds.length !== this.stitchImages.length) {
      print(
        "StitchGuidePanel: stitchImageIds has " +
          this.stitchImageIds.length +
          " entries but stitchImages has " +
          this.stitchImages.length +
          " - the lists pair by index, so the extras are unreachable."
      )
    }

    const labels = [
      this.milestoneLabel,
      this.roundLabel,
      this.notation,
      this.stitchName,
      this.counter,
      this.confirm,
      this.completeTitle,
      this.completeNote,
      this.infoName,
      this.infoDesc,
    ]
    for (let i = 0; i < labels.length; i++) {
      const label = labels[i]
      if (label !== null) {
        centerText(label)
      }
    }

    // SIK-style events are bound in OnStartEvent so the zones have finished
    // their own onAwake before anything subscribes.
    this.createEvent("OnStartEvent").bind(() => {
      if (this.zoneBack) {
        this.zoneBack.onActivate.add(() => this.onBack.invoke())
      }
      if (this.zoneNext) {
        this.zoneNext.onActivate.add(() => this.onNext.invoke())
      }
      if (this.zoneNextRound) {
        this.zoneNextRound.onActivate.add(() => this.onNextRound.invoke())
      }
      if (this.zoneHelp) {
        this.zoneHelp.onActivate.add(() => this.onHelp.invoke())
      }
      if (this.zoneResume) {
        this.zoneResume.onActivate.add(() => this.onResume.invoke())
      }
    })
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /** Hides the dwell strip while the panel is still being positioned. */
  setStripEnabled(enabled: boolean): void {
    if (this.strip !== null) {
      this.strip.enabled = enabled
    }
  }

  /**
   * The zone the pinch should act on, or null to fall through to "advance one
   * stitch". Uses live containment rather than each zone's cached per-frame flag,
   * so a quick click resolves against where the user actually pointed.
   */
  gazedZone(): GazeDwellZone | null {
    // isGazedNow() is pure geometry - a hidden zone still reports a hit, so the
    // enabled check has to happen here or a pinch aimed at where BACK used to be
    // would still step backwards on the completion screen.
    const candidates = [
      this.zoneNext,
      this.zoneBack,
      this.zoneNextRound,
      this.zoneHelp,
      this.zoneResume,
    ]
    for (let i = 0; i < candidates.length; i++) {
      const zone = candidates[i]
      if (zone && zone.getSceneObject().enabled && zone.isGazedNow()) {
        return zone
      }
    }
    return null
  }

  /** Repaints every field from the walker's current position. */
  render(progress: PatternProgress): void {
    if (this.showingInfo) {
      // The info panel is up because the user asked for it. Nothing repaints
      // over it until they press RESUME.
      return
    }
    if (progress.isComplete) {
      this.renderComplete(progress)
      return
    }
    if (this.completing) {
      this.showCompletion(false)
    this.showInfo(false)

    if (this.stitchImageIds.length !== this.stitchImages.length) {
      print(
        "StitchGuidePanel: stitchImageIds has " +
          this.stitchImageIds.length +
          " entries but stitchImages has " +
          this.stitchImages.length +
          " - the lists pair by index, so the extras are unreachable."
      )
    }
    }

    const round = progress.round
    const step = progress.current
    const width = GuideLayout.textWidth

    this.renderMilestone(round.milestone)

    // Round identity, then repeat position and placement hint only when they
    // have something to say. repeatLabel() is empty outside a bracketed repeat,
    // so joining blindly would leave a stray separator.
    if (this.roundLabel !== null) {
      const parts: string[] = []
      // Which piece, when there is more than one to lose track of.
      const piece = progress.pieceLabel()
      if (piece.length > 0) {
        parts.push(piece)
      }
      parts.push(progress.roundLabel().toUpperCase())
      const rep = progress.repeatLabel()
      if (rep.length > 0) {
        parts.push(rep)
      }
      // Only appears on steps the counter cannot register, so there is always
      // something on screen that changes when the user advances.
      const stepPos = progress.stepLabel()
      if (stepPos.length > 0) {
        parts.push(stepPos)
      }
      const phrase = intoPhrase(step.into)
      if (phrase.length > 0) {
        parts.push(phrase.toUpperCase())
      }
      // The CURRENT colour, not the piece's starting colour. Six rounds worked
      // in the wrong colour cannot be undone, so on any multi-colour pattern it
      // is worth a slot on the busiest line of the panel.
      if (progress.multiColor) {
        const color = progress.colorLabel()
        if (color.length > 0) {
          parts.push(color.toUpperCase())
        }
      }
      applyText(
        this.roundLabel,
        parts.join("  ·  "),
        Palette.indicator(),
        width,
        1,
        TypeSize.roundLabel,
        38
      )
    }

    // Raw notation is shown verbatim - it is what the user's printed pattern says.
    //
    // ONE line, and the fitter shrinks anything too long to hold it. A 2-line
    // budget was tried so the library's one prose instruction ("sc in 2nd ch from
    // hook and across") could wrap at full size instead of shrinking - but at
    // TypeSize.notation a two-line block is about 5 cm tall against the 5.4 cm
    // between the round label and the stitch name, and it collided with both.
    // Letting that single row shrink on its own is the cheaper trade: every
    // abbreviated round still renders at full size.
    if (this.notation !== null) {
      applyText(this.notation, round.raw, Palette.primary(), width, 1, TypeSize.notation, 55)
    }

    // The stitch name carries no faux-bold: it is already the second-largest
    // thing on the panel, and at this size the extra strokes read as heaviness
    // rather than as emphasis. On additive optics thinner glyphs do emit less
    // light, so keep an eye on this one if the panel ever moves further away.
    if (this.stitchName !== null) {
      applyText(this.stitchName, step.name, Palette.primary(), width, 1, TypeSize.stitchName, 70, 0)
    }

    if (this.counter !== null) {
      applyText(
        this.counter,
        progress.counterLabel(),
        Palette.primary(),
        width - 2,
        1,
        TypeSize.counter,
        120
      )
    }

    this.renderConfirm(progress)
  }

  // -------------------------------------------------------------------------
  // Field rendering
  // -------------------------------------------------------------------------


  private renderMilestone(milestone: string | undefined): void {
    if (this.milestoneRoot === null) {
      return
    }
    const has = milestone !== undefined && milestone !== null && milestone.length > 0
    this.milestoneRoot.enabled = has
    if (has && this.milestoneLabel !== null) {
      applyText(
        this.milestoneLabel,
        (milestone as string).toUpperCase(),
        Palette.milestone(),
        GuideLayout.milestoneWidth - 3,
        1,
        TypeSize.milestone,
        50
      )
    }
  }

  /**
   * Round-end reconciliation. The counted total is derived from each stitch's
   * `produces`; this line either confirms it against the round's expectedCount
   * or flags the gap.
   */
  private renderConfirm(progress: PatternProgress): void {
    if (this.confirm === null) {
      return
    }

    if (progress.isComplete) {
      applyText(
        this.confirm,
        "PATTERN COMPLETE",
        Palette.confirmOk(),
        GuideLayout.textWidth,
        1,
        TypeSize.confirm,
        40
      )
      this.confirm.getSceneObject().enabled = true
      return
    }

    if (!progress.atRoundEnd) {
      this.confirm.getSceneObject().enabled = false
      return
    }

    const tally: RoundTally = progress.tally
    let message: string
    let color: vec4

    if (tally.unverifiable) {
      // A generative round (the granny square past R3) has no declared total to
      // reconcile against, so there is nothing to confirm or flag.
      this.confirm.getSceneObject().enabled = false
      return
    }

    if (tally.matches) {
      message = "ROUND COMPLETE  ·  " + tally.counted + " OF " + tally.expected
      if (tally.excluded > 0) {
        message = message + "  ·  " + tally.excluded + " NOT COUNTED"
      }
      color = Palette.confirmOk()
    } else {
      message =
        "CHECK COUNT  ·  " + tally.counted + " WORKED, PATTERN SAYS " + tally.expected
      color = Palette.confirmWarn()
    }

    // A joined-rounds piece closes every round with a join and a chain 1. That
    // is a real action the user has to take at exactly this moment, so it rides
    // on the round-end line rather than waiting for the next step.
    const join = progress.joinPrompt()
    if (join.length > 0) {
      message = message + "  ·  " + join
    }

    applyText(this.confirm, message, color, GuideLayout.textWidth, 1, TypeSize.confirm, 40)
    this.confirm.getSceneObject().enabled = true
  }

  // -------------------------------------------------------------------------
  // Completion screen
  // -------------------------------------------------------------------------

  /**
   * The pattern is finished, so the panel stops being a stepper.
   *
   * Everything that describes a position in the pattern goes away - there is no
   * current stitch left to describe - along with BACK and NEXT, which have
   * nowhere to go. What remains is the headline, the pattern's own finishing
   * steps, and the bottom row, relabelled to send the user back to the picker.
   */
  private renderComplete(progress: PatternProgress): void {
    this.showCompletion(true)
    // The completion screen borrows the same two texts, but the finished-piece
    // photo belongs to the place screen only.
    if (this.placeImage !== null) {
      this.placeImage.enabled = false
    }

    if (this.completeTitle !== null) {
      applyText(
        this.completeTitle,
        "PATTERN COMPLETE",
        Palette.confirmOk(),
        GuideLayout.textWidth,
        1,
        TypeSize.completeTitle,
        80
      )
    }

    if (this.completeNote !== null) {
      // Finishing steps are whole sentences in the data, so they read as prose
      // rather than as the panel's usual shouted status lines.
      const finishing = progress.pattern.finishing
      applyText(
        this.completeNote,
        finishing.join(" "),
        Palette.muted(),
        GuideLayout.textWidth,
        6,
        TypeSize.completeNote,
        40
      )
    }

    if (this.zoneNextRound) {
      this.zoneNextRound.setLabelText("Choose New Pattern")
    }
  }

  /** True while the panel is showing a big message rather than a stitch. */
  get showingMessage(): boolean {
    return this.completing
  }

  /**
   * The panel while the user is still placing it in the world.
   *
   * This is the moment to say WHAT they are about to make and WHAT they need to
   * hand, not to show a stitch instruction - the panel is still moving with
   * their head and round 1 has not started. Reuses the completion screen's two
   * text objects, so the panel has one big-message layout serving three states
   * rather than three near-identical layouts.
   */
  renderPlacing(pattern: Pattern): void {
    this.showCompletion(true)

    if (this.completeTitle !== null) {
      applyText(
        this.completeTitle,
        pattern.name,
        Palette.primary(),
        GuideLayout.textWidth,
        2,
        TypeSize.placeTitle,
        60
      )
    }

    // The finished piece, between the name and the shopping list: this is the
    // one screen where "what am I about to make" is the whole question.
    this.applyPatternImage(pattern.id)

    if (this.completeNote !== null) {
      applyText(
        this.completeNote,
        materialsLine(pattern),
        Palette.muted(),
        GuideLayout.textWidth,
        4,
        TypeSize.completeNote,
        36
      )
    }
  }

  /** Points the place-screen quad at this pattern's photo, or hides it. */
  private applyPatternImage(patternId: string): void {
    if (this.placeImage === null) {
      return
    }
    const texture = this.lookupPatternImage(patternId)
    if (texture === null || this.placeImageVisual === null) {
      this.placeImage.enabled = false
      return
    }
    this.placeImage.enabled = true
    this.placeImageVisual.mainPass.baseTex = texture
  }

  private lookupPatternImage(patternId: string): Texture | null {
    if (patternId.length === 0) {
      return null
    }
    const count = Math.min(this.patternImageIds.length, this.patternImages.length)
    for (let i = 0; i < count; i++) {
      if (this.patternImageIds[i] === patternId) {
        const texture = this.patternImages[i]
        return isNull(texture) ? null : texture
      }
    }
    return null
  }

  // -------------------------------------------------------------------------
  // Stitch info panel
  // -------------------------------------------------------------------------

  /**
   * Shows how to work the current stitch, in place of the stepper.
   *
   * The panel is REPLACED rather than added to. At 51 degrees of FOV with the
   * user's head tilted down at their work there is no lateral room for a second
   * surface, and the panel is already at its vertical limit - so the notation,
   * the stitch name, the counter and the milestone bar all step aside and come
   * back untouched on RESUME.
   *
   * Nothing here opens by itself. The user asked for it by looking at the ?, so
   * it can afford to take the whole panel.
   */
  openInfo(progress: PatternProgress): void {
    const step = progress.current
    const stitch = getStitch(step.stitchId)
    // Some ACTIONS are worked as a stitch even though they carry no stitch id,
    // so they borrow that stitch's description and diagram rather than showing
    // an empty panel.
    const teaches = stitch !== null ? stitch : getStitch(actionStitchId(step.action))
    this.showInfo(true)

    if (this.infoName !== null) {
      applyText(
        this.infoName,
        stitch !== null ? stitch.name : step.name,
        Palette.primary(),
        GuideLayout.textWidth,
        2,
        TypeSize.infoName,
        60,
        0
      )
    }

    if (this.infoDesc !== null) {
      applyText(
        this.infoDesc,
        infoDescription(step, stitch, teaches),
        Palette.muted(),
        GuideLayout.textWidth,
        3,
        TypeSize.infoBody,
        34
      )
    }

    this.applyStitchImage(teaches !== null ? teaches.id : "")
  }

  /**
   * Points the image quad at this stitch's picture, or hides it.
   *
   * A missing image hides the quad rather than leaving the previous stitch's
   * picture up - showing the wrong diagram is worse than showing none, since the
   * user would work from it.
   */
  private applyStitchImage(stitchId: string): void {
    if (this.infoImage === null) {
      return
    }
    const texture = this.lookupImage(stitchId)
    const has = texture !== null && this.infoImageVisual !== null
    this.infoImage.enabled = has

    // No picture yet for this stitch, so the description takes the space instead
    // of sitting below an empty frame.
    if (this.infoDesc !== null) {
      const transform = this.infoDesc.getSceneObject().getTransform()
      const at = transform.getLocalPosition()
      transform.setLocalPosition(
        new vec3(at.x, has ? this.descYWithImage : this.descYNoImage, at.z)
      )
    }

    if (!has) {
      return
    }
    // One quad shares one material, so assigning the texture in place is safe -
    // there is no second user to recolour by accident.
    this.infoImageVisual.mainPass.baseTex = texture
  }

  /**
   * Finds a stitch's image, matching through the library's ALIASES.
   *
   * A pattern may spell a slip stitch "sl" or "ss", and either spelling can end
   * up in a step or in the inspector list. Both sides are resolved to the
   * canonical stitch id before comparing, so one image serves every spelling
   * instead of an alias silently showing no picture.
   */
  private lookupImage(stitchId: string): Texture | null {
    const wanted = canonicalStitchId(stitchId)
    if (wanted.length === 0) {
      return null
    }
    const count = Math.min(this.stitchImageIds.length, this.stitchImages.length)
    for (let i = 0; i < count; i++) {
      if (canonicalStitchId(this.stitchImageIds[i]) === wanted) {
        const texture = this.stitchImages[i]
        return isNull(texture) ? null : texture
      }
    }
    return null
  }

  /** True while the info panel has the stepper's place. */
  get isShowingInfo(): boolean {
    return this.showingInfo
  }

  /** Closes the info panel. The caller restores the walker position. */
  closeInfo(): void {
    this.showInfo(false)
  }

  /**
   * Swaps the panel between the stepper and the info panel.
   *
   * BACK, NEXT, Next Round and the ? all go away while info is up: advancing
   * blind behind a full-panel takeover is how a user loses their place, and RESUME
   * is the only way out.
   */
  private showInfo(on: boolean): void {
    this.showingInfo = on

    // Assigned, not merely cleared - these have to come BACK on close.
    const stepFields = [this.roundLabel, this.notation, this.stitchName, this.counter]
    for (let i = 0; i < stepFields.length; i++) {
      const field = stepFields[i]
      if (field !== null) {
        field.getSceneObject().enabled = !on
      }
    }

    // The confirm line and milestone bar are conditional even in the stepper, so
    // closing hands them back to renderConfirm/renderMilestone rather than
    // forcing them on.
    if (on) {
      if (this.confirm !== null) {
        this.confirm.getSceneObject().enabled = false
      }
      if (this.milestoneRoot !== null) {
        this.milestoneRoot.enabled = false
      }
    }

    const infoFields = [this.infoName, this.infoDesc]
    for (let i = 0; i < infoFields.length; i++) {
      const field = infoFields[i]
      if (field !== null) {
        field.getSceneObject().enabled = on
      }
    }
    if (this.infoImage !== null && !on) {
      this.infoImage.enabled = false
    }

    if (this.zoneBack) {
      this.zoneBack.getSceneObject().enabled = !on
    }
    if (this.zoneNext) {
      this.zoneNext.getSceneObject().enabled = !on
    }
    if (this.zoneNextRound) {
      this.zoneNextRound.getSceneObject().enabled = !on
    }
    if (this.zoneHelp) {
      this.zoneHelp.getSceneObject().enabled = !on
    }
    if (this.zoneResume) {
      this.zoneResume.getSceneObject().enabled = on
    }
  }

  /** Swaps the panel between stepping and the big-message states. */
  private showCompletion(on: boolean): void {
    this.completing = on

    const stepFields = [this.roundLabel, this.notation, this.stitchName, this.counter]
    for (let i = 0; i < stepFields.length; i++) {
      const field = stepFields[i]
      if (field !== null) {
        field.getSceneObject().enabled = !on
      }
    }
    if (this.milestoneRoot !== null && on) {
      this.milestoneRoot.enabled = false
    }
    if (this.confirm !== null && on) {
      this.confirm.getSceneObject().enabled = false
    }
    if (this.completeTitle !== null) {
      this.completeTitle.getSceneObject().enabled = on
    }
    if (this.completeNote !== null) {
      this.completeNote.getSceneObject().enabled = on
    }
    if (this.placeImage !== null && !on) {
      this.placeImage.enabled = false
    }
    if (this.zoneBack) {
      this.zoneBack.getSceneObject().enabled = !on
    }
    if (this.zoneNext) {
      this.zoneNext.getSceneObject().enabled = !on
    }
    if (!on && this.zoneNextRound) {
      this.zoneNextRound.setLabelText("Next Round")
    }
  }
}
