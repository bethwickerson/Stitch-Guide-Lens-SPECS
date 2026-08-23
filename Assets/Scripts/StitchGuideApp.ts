// StitchGuideApp.ts
// Orchestrator for the Stitch Guide Lens. Owns the three-phase flow and the
// pattern walker; the panels only present what it hands them.
//
//   Picking  - the pattern list is up, dwell (or pinch) chooses one
//   Placing  - the guide panel follows the gaze, a pinch anchors it
//   Guiding  - the panel is anchored, dwell zones and pinch drive the walker
//
// Everything here is on-device: head gaze from the camera transform, pinch from
// SIK hand tracking, pattern content from the compiled-in data module. No network
// calls, no remote assets, no speech recognition.

import { HandInputData } from "SpectaclesInteractionKit.lspkg/Providers/HandInputData/HandInputData"
import WorldCameraFinderProvider from "SpectaclesInteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
import { getPatterns } from "../Data/CrochetData"
import { PatternProgress, ProgressSnapshot } from "./PatternEngine"
import { PatternPicker } from "./PatternPicker"
import { Palette, TypeSize, centerText, child, childText, setText } from "./PanelStyle"
import { StitchGuidePanel } from "./StitchGuidePanel"

type Phase = "picking" | "placing" | "guiding"

/** Seconds the picker keeps re-facing the user while head tracking settles. */
const PICKER_SETTLE_SECONDS = 0.6

/** Seconds after a phase change during which pinches are swallowed, so one
 *  pinch cannot both choose a pattern and anchor the panel. */
const PHASE_LOCK_SECONDS = 0.35

/** In the editor a click stands in for a pinch; a longer hold is a gaze drag. */
const EDITOR_TAP_MAX_SECONDS = 0.25

@component
export class StitchGuideApp extends BaseScriptComponent {
  @input
  @hint("The pattern picker panel's script component.")
  picker!: PatternPicker

  @input
  @hint("The guide panel's script component.")
  panel!: StitchGuidePanel

  @input
  @hint("How far in front of the user each panel sits, in cm.")
  placeDistanceCm: number = 70

  @input
  @hint(
    "Preview/demo only: skip the picker and open this pattern index with the panel already anchored. -1 shows the picker normally."
  )
  debugStartPattern: number = -1

  private camera!: WorldCameraFinderProvider
  private phase: Phase = "picking"
  private progress: PatternProgress | null = null

  private pickerRoot: SceneObject | null = null
  private panelRoot: SceneObject | null = null
  private placeHint: SceneObject | null = null
  private placeHintText: Text | null = null

  private elapsed: number = 0
  private phaseLock: number = 0

  private editorMode: boolean = false
  private touchDownAt: number = -1

  /**
   * Where the walker was when the info panel opened.
   *
   * Snapshotted as data rather than trusted to stay put: RESUME returning the
   * user to the wrong stitch would cost them a recount from the last round they
   * remember, which is the worst failure this panel has.
   */
  private savedAt: ProgressSnapshot | null = null

  onAwake(): void {
    this.camera = WorldCameraFinderProvider.getInstance()
    this.editorMode = global.deviceInfoSystem.isEditor()

    const owner = this.getSceneObject()
    this.pickerRoot = child(owner, "PatternPicker")
    this.panelRoot = child(owner, "GuidePanel")
    this.placeHint = child(owner, "PlaceHint")
    if (this.placeHint !== null) {
      this.placeHintText = this.placeHint.getComponent("Component.Text") as Text
      if (!isNull(this.placeHintText)) {
        centerText(this.placeHintText)
        setText(
          this.placeHintText,
          "PINCH TO PLACE THE PANEL",
          Palette.zoneGaze(),
          TypeSize.placeHint
        )
      }
    }

    if (!this.picker || !this.panel) {
      print("StitchGuideApp: picker/panel inputs are not wired - check the scene.")
      return
    }

    this.enterPicking()

    this.createEvent("UpdateEvent").bind(() => this.onUpdate())

    // SIK hand events and cross-component subscriptions bind in OnStartEvent.
    this.createEvent("OnStartEvent").bind(() => {
      this.picker.onSelect.add((index: number) => this.choosePattern(index))
      this.panel.onNext.add(() => this.step("next"))
      this.panel.onBack.add(() => this.step("back"))
      this.panel.onNextRound.add(() => this.onBottomRow())
      this.panel.onHelp.add(() => this.openInfo())
      this.panel.onResume.add(() => this.closeInfo())
      this.bindPinch()

      if (this.debugStartPattern >= 0) {
        this.choosePattern(this.debugStartPattern)
        this.faceUser(this.panelRoot!)
        this.anchorPanel()
      }
    })
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  private bindPinch(): void {
    const hands = HandInputData.getInstance()
    const left = hands.getHand("left")
    const right = hands.getHand("right")
    left.onPinchDown.add(() => this.onPinch())
    right.onPinchDown.add(() => this.onPinch())

    if (this.editorMode) {
      // Raw hand events do not fire in the editor. A quick click mocks a pinch;
      // press-and-hold is reserved for driving the gaze ray (see GazeDwellZone).
      this.createEvent("TouchStartEvent").bind(() => {
        this.touchDownAt = getTime()
      })
      this.createEvent("TouchEndEvent").bind(() => {
        if (this.touchDownAt >= 0 && getTime() - this.touchDownAt <= EDITOR_TAP_MAX_SECONDS) {
          this.onPinch()
        }
        this.touchDownAt = -1
      })
    }
  }

  private onPinch(): void {
    if (this.phaseLock > 0) {
      return
    }

    if (this.phase === "picking") {
      // A pinch on the picker resolves the same way a dwell does: only the
      // arrows and CONFIRM act. A pinch on the card does nothing, because the
      // card is not a control - it is just what is currently selected.
      const zone = this.picker.gazedZone()
      if (zone !== null) {
        zone.activateNow()
      }
      return
    }

    if (this.phase === "placing") {
      this.anchorPanel()
      return
    }

    // Guiding: a pinch aimed at a dwell zone triggers that zone, otherwise it
    // advances one stitch. While the info panel is up the stepper is frozen, so
    // a pinch off the RESUME row does nothing rather than advancing behind it.
    const zone = this.panel.gazedZone()
    if (zone !== null) {
      zone.activateNow()
      return
    }
    if (this.panel.isShowingInfo) {
      return
    }
    this.step("next")
  }

  // -------------------------------------------------------------------------
  // Phases
  // -------------------------------------------------------------------------

  private enterPicking(): void {
    this.phase = "picking"
    this.phaseLock = PHASE_LOCK_SECONDS
    this.elapsed = 0
    if (this.pickerRoot !== null) {
      this.pickerRoot.enabled = true
    }
    if (this.panelRoot !== null) {
      this.panelRoot.enabled = false
    }
    if (this.placeHint !== null) {
      this.placeHint.enabled = false
    }
  }

  private choosePattern(index: number): void {
    const patterns = getPatterns()
    if (index < 0 || index >= patterns.length) {
      return
    }
    this.progress = new PatternProgress(patterns[index])

    this.phase = "placing"
    this.phaseLock = PHASE_LOCK_SECONDS

    if (this.pickerRoot !== null) {
      this.pickerRoot.enabled = false
    }
    if (this.panelRoot !== null) {
      this.panelRoot.enabled = true
    }
    if (this.placeHint !== null) {
      this.placeHint.enabled = true
    }

    // The strip stays off while the panel is glued to the gaze, or NEXT would
    // fire the moment the panel appeared under the user's gaze.
    this.panel.setStripEnabled(false)
    // While placing, the panel introduces the pattern rather than showing round
    // 1 - nothing has been worked yet, and this is the only moment the user is
    // looking for the materials list.
    this.savedAt = null
    this.panel.closeInfo()
    this.panel.renderPlacing(patterns[index])
  }

  private anchorPanel(): void {
    this.phase = "guiding"
    this.phaseLock = PHASE_LOCK_SECONDS
    if (this.placeHint !== null) {
      this.placeHint.enabled = false
    }
    this.panel.setStripEnabled(true)
    // Anchoring is what starts the pattern, so this is where the panel swaps
    // from the introduction to round 1.
    if (this.progress !== null) {
      this.panel.render(this.progress)
    }
  }

  /**
   * The bottom row is "next round" while the pattern is running and "choose new
   * pattern" once it is finished, so one zone drives two actions and the walker's
   * own state decides which.
   */
  private onBottomRow(): void {
    if (this.progress !== null && this.progress.isComplete) {
      this.restart()
      return
    }
    this.step("round")
  }

  /**
   * Back to the picker for a fresh pattern.
   *
   * The guide panel keeps its anchor - re-entering `placing` would make the user
   * pinch it into the world again, and they only wanted a different pattern. The
   * picker re-faces the user on the way in, so it lands wherever they are looking
   * now rather than where they were standing when the Lens started.
   */
  private restart(): void {
    this.progress = null
    this.panel.setStripEnabled(false)
    this.enterPicking()
  }

  /** The ? was dwelled: show how to work the stitch in hand. */
  private openInfo(): void {
    if (this.progress === null || this.panel.isShowingInfo) {
      return
    }
    this.savedAt = this.progress.snapshot()
    this.panel.openInfo(this.progress)
  }

  /** RESUME: back to the stepper, on the exact stitch the user left. */
  private closeInfo(): void {
    if (this.progress === null) {
      return
    }
    if (this.savedAt !== null) {
      this.progress.restore(this.savedAt)
      this.savedAt = null
    }
    this.panel.closeInfo()
    this.panel.render(this.progress)
  }

  private step(action: "next" | "back" | "round"): void {
    if (this.progress === null) {
      return
    }
    if (action === "next") {
      this.progress.next()
    } else if (action === "back") {
      this.progress.back()
    } else {
      this.progress.nextRound()
    }
    this.panel.render(this.progress)
  }

  // -------------------------------------------------------------------------
  // Frame loop
  // -------------------------------------------------------------------------

  private onUpdate(): void {
    const dt = getDeltaTime()
    this.elapsed += dt
    if (this.phaseLock > 0) {
      this.phaseLock -= dt
    }

    if (this.phase === "picking") {
      // Keep re-facing only while tracking settles, then leave it in world space
      // so the list does not swim around with the user's head.
      if (this.elapsed <= PICKER_SETTLE_SECONDS && this.pickerRoot !== null) {
        this.faceUser(this.pickerRoot)
      }
      return
    }

    if (this.phase === "placing") {
      if (this.panelRoot !== null) {
        this.faceUser(this.panelRoot)
      }
      if (this.placeHint !== null) {
        this.faceUser(this.placeHint, this.placeDistanceCm * 0.82, -14)
      }
    }
  }

  // -------------------------------------------------------------------------
  // Placement
  // -------------------------------------------------------------------------

  /**
   * Parks `target` on the gaze ray at `distance`, turned to face the user.
   *
   * Lens Studio's Transform.forward is the +Z axis and content is readable from
   * its +Z side, so the panel's +Z must point back at the camera - hence
   * lookAt(cameraPosition - panelPosition).
   */
  private faceUser(target: SceneObject, distance?: number, verticalOffsetCm?: number): void {
    const cameraTransform = this.camera.getTransform()
    const origin = cameraTransform.getWorldPosition()
    const gaze = cameraTransform.back
    const reach = distance !== undefined ? distance : this.placeDistanceCm

    let position = origin.add(gaze.uniformScale(reach))
    if (verticalOffsetCm !== undefined) {
      position = position.add(cameraTransform.up.uniformScale(verticalOffsetCm))
    }

    const toCamera = origin.sub(position)
    if (toCamera.length < 1e-4) {
      return
    }
    const facing = toCamera.normalize()

    // Straight up or straight down would make the world-up reference degenerate.
    const up = Math.abs(facing.y) > 0.98 ? vec3.forward() : vec3.up()

    const transform = target.getTransform()
    transform.setWorldPosition(position)
    transform.setWorldRotation(quat.lookAt(facing, up))
  }
}
