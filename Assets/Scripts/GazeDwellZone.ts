// GazeDwellZone.ts
// One head-gaze dwell target: a rectangle in panel space that fires after the
// user holds their gaze on it, with a radial progress ring that fills while they
// hold and empties the instant they look away.
//
// Gaze here is HEAD gaze - the ray straight out of the Specs camera. It needs no
// eye tracking, no network, and no hand tracking, which is what makes it the
// primary input for a hands-busy task.
//
// In the EDITOR the mouse stands in for head gaze, because the preview camera
// does not move on its own. Two separate pieces of pointer state are needed, and
// collapsing them into one causes real bugs:
//
//   pointerPosition - PERSISTS after the mouse is released. A click has to leave a
//     target behind, or releasing would snap the ray back to the panel centre
//     before the pinch resolves, and every button would act as "next".
//   pointerHeld - true only while the button is down. Dwell may only accumulate
//     while held, so letting go stops the fill instead of parking the ray on one
//     zone and firing it on repeat.
//
// On device neither is used: gaze is the camera ray and dwell needs no hold.
//
// Expected child objects (found by name, so nothing needs Inspector wiring):
//   Plate  - RenderMeshVisual backing the zone
//   Label  - Text, the zone's caption
//   Meta   - Text, optional second line (used by the pattern picker rows)
//   Ring   - empty container; the progress segments are generated into it at
//            runtime so RingSpec stays the only place the ring is described
//   Bar    - alternative to Ring: a single quad that fills left to right. Author
//            it at its FULL width; the zone scales it down from there. Used by
//            the Next Round row, where a circle would not suit a wide row.
//
// A zone uses whichever of Ring / Bar it finds, so one component serves both the
// circular arrow buttons and the bar-style row.

import WorldCameraFinderProvider from "SpectaclesInteractionKit.lspkg/Providers/CameraProvider/WorldCameraFinderProvider"
import Event from "SpectaclesInteractionKit.lspkg/Utils/Event"
import {
  INK_BOOST,
  QUAD_UNIT_CM,
  Palette,
  RingSpec,
  centerText,
  child,
  childText,
  setInk,
} from "./PanelStyle"

/** How long the activation flash stays on the label. */
const FLASH_SECONDS = 0.18

/**
 * Editor safety net: a single mouse hold cannot drive dwell for longer than this.
 * A synthesised pinch can deliver TouchStart with no matching TouchEnd, which
 * would otherwise leave the ray pinned to one zone, firing every cooldown.
 * Far longer than any deliberate hold, short enough to bound the damage.
 */
const EDITOR_MAX_HOLD_SECONDS = 15

@component
export class GazeDwellZone extends BaseScriptComponent {
  @input
  @hint("Zone width in cm, in panel-local space.")
  widthCm: number = 17

  @input
  @hint("Zone height in cm, in panel-local space.")
  heightCm: number = 4.6

  @input
  @hint("Milliseconds of held gaze required to fire.")
  dwellMs: number = 700

  @input
  @hint("Milliseconds after firing during which gaze is ignored, so a lingering look cannot double-fire.")
  cooldownMs: number = 400

  @input
  @hint("Text size for the Label child.")
  labelSize: number = 15

  @input
  @hint(
    "Label sits on a bright plate, so keep it dark and do not recolour it on gaze - the progress bar carries the gaze feedback instead."
  )
  labelDark: boolean = false

  @input
  @hint(
    "Plate grows by this factor while gaze is inside the zone. Set to 1 to keep the plate a constant size - use that where several zones sit side by side and should read as equal-sized boxes."
  )
  hoverPlateScale: number = 1.05

  @input
  @hint("Unit quad mesh used for the progress ring segments.")
  ringMesh!: RenderMesh

  @input
  @hint("Material for a filled progress ring segment.")
  ringMaterial!: Material

  @input
  @hint("Material for an unfilled progress ring segment - the always-visible track.")
  ringTrackMaterial!: Material

  @input
  @hint(
    "Ring radius in panel-local cm. 0 uses the shared RingSpec radius. Set this per zone where one control should read larger than the rest - the dash chord and thickness scale with it, so the ring keeps the same dash rhythm at any size."
  )
  ringRadiusCm: number = 0

  @input
  @hint(
    "Report gaze but never fire. Use for anything the user needs to LOOK at to read - a zone that activates on gaze cannot be browsed, because reading it and choosing it are the same gesture."
  )
  hoverOnly: boolean = false

  /** Fires once per completed dwell, and once per pinch routed through activateNow(). */
  public onActivate: Event<void> = new Event<void>()

  private camera!: WorldCameraFinderProvider
  private plate: SceneObject | null = null
  private plateBaseScale: vec3 = new vec3(1, 1, 1)
  private label: Text | null = null
  private meta: Text | null = null
  private segments: SceneObject[] = []
  private segmentVisuals: RenderMeshVisual[] = []

  // Bar-mode progress. Captured from the authored transform so the bar can be
  // laid out entirely in the scene and still grow from its left edge.
  private bar: SceneObject | null = null
  private barFullWidth: number = 0
  private barLeftEdge: number = 0
  private barBase: vec3 = new vec3(1, 1, 1)
  private barBaseY: number = 0
  private barBaseZ: number = 0

  private heldSeconds: number = 0
  private cooldownRemaining: number = 0
  private flashRemaining: number = 0
  private gazing: boolean = false
  private litSegments: number = -1

  /**
   * A zone that appears directly under the user's gaze must not start banking
   * dwell time straight away - otherwise the panel materialises in front of the
   * user and immediately fires. The zone arms only once it has seen the gaze
   * OUTSIDE it, which makes a deliberate look-away-and-back the entry gesture.
   */
  private armed: boolean = false

  // Editor-only pointer state. See the header for why these are two fields.
  private editorMode: boolean = false
  private pointerSeen: boolean = false
  private pointerHeld: boolean = false
  private pointerHeldSince: number = 0
  private pointerPosition: vec2 = new vec2(0.5, 0.5)

  onAwake(): void {
    this.camera = WorldCameraFinderProvider.getInstance()
    this.editorMode = global.deviceInfoSystem.isEditor()

    this.collectChildren()

    this.createEvent("UpdateEvent").bind(() => this.onUpdate())
    this.createEvent("OnEnableEvent").bind(() => this.resetDwell())

    if (this.editorMode) {
      this.createEvent("TouchStartEvent").bind((e) => {
        this.pointerSeen = true
        this.pointerHeld = true
        this.pointerHeldSince = getTime()
        this.pointerPosition = e.getTouchPosition()
      })
      this.createEvent("TouchMoveEvent").bind((e) => {
        this.pointerPosition = e.getTouchPosition()
      })
      this.createEvent("TouchEndEvent").bind(() => {
        this.pointerHeld = false
      })
    }
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  /** True while the gaze ray is inside this zone's rectangle, as of the last frame. */
  get isGazing(): boolean {
    return this.gazing
  }

  /**
   * Recomputes containment right now instead of reusing the cached per-frame
   * value. Click routing uses this so it cannot depend on whether UpdateEvent
   * happened to run between the press and the release.
   */
  isGazedNow(): boolean {
    return this.gazeInside()
  }

  /**
   * Changes the label copy and leaves the size alone.
   *
   * Use this rather than setLabel() wherever the size is authored on the zone -
   * passing a size from a caller would mean a second copy of that number living
   * in a script, free to drift away from what the scene actually says.
   */
  setLabelText(value: string): void {
    if (this.label === null) {
      return
    }
    this.label.text = value
  }

  setLabel(value: string, size: number): void {
    if (this.label === null) {
      return
    }
    this.label.text = value
    this.label.size = size
  }

  setMeta(value: string, size: number): void {
    if (this.meta === null) {
      return
    }
    this.meta.text = value
    this.meta.size = size
  }

  /** Fires the zone immediately. Used by the secondary pinch path. */
  activateNow(): void {
    if (this.hoverOnly) {
      return
    }
    this.fire()
  }

  // -------------------------------------------------------------------------
  // Setup
  // -------------------------------------------------------------------------

  private collectChildren(): void {
    const owner = this.getSceneObject()

    this.plate = child(owner, "Plate")
    if (this.plate !== null) {
      this.plateBaseScale = this.plate.getTransform().getLocalScale()
    }

    this.label = childText(owner, "Label")
    if (this.label !== null) {
      centerText(this.label)
      this.label.size = this.labelSize
      setInk(this.label, this.restLabelColor(), INK_BOOST)
    }

    this.meta = childText(owner, "Meta")
    if (this.meta !== null) {
      centerText(this.meta)
      setInk(this.meta, Palette.muted(), INK_BOOST)
    }

    const ring = child(owner, "Ring")
    if (ring !== null) {
      this.buildRing(ring)
    }
    this.litSegments = 0

    this.bar = child(owner, "Bar")
    if (this.bar !== null) {
      const t = this.bar.getTransform()
      this.barBase = t.getLocalScale()
      const pos = t.getLocalPosition()
      this.barFullWidth = this.barBase.x
      this.barLeftEdge = pos.x - this.barFullWidth * 0.5
      this.barBaseY = pos.y
      this.barBaseZ = pos.z
      this.bar.enabled = false
    }
  }

  /**
   * Lays RingSpec.segments tangential ticks around a circle, starting at the top
   * and running clockwise. Each tick is a unit quad scaled to an arc chord, so
   * the lit run reads as a filling arc rather than a row of dots.
   *
   * Runtime rotations are in radians (the Editor API uses degrees).
   */
  private buildRing(ring: SceneObject): void {
    if (isNull(this.ringMesh) || isNull(this.ringMaterial)) {
      print("GazeDwellZone on " + this.getSceneObject().name + ": ring mesh/material not wired.")
      return
    }

    // Meshes/UIQuad lies in the XZ plane (its Y extent is zero), so every quad
    // needs a +90 degree turn about X to stand up in the panel's XY plane. That
    // also means the quad's "height" is authored along Z, not Y.
    const stand = quat.angleAxis(Math.PI / 2, vec3.right())

    // A per-zone radius scales the dash chord and thickness with it, so a bigger
    // ring is the same component drawn larger rather than a ring of stretched-out
    // ticks with the wrong dash-to-gap ratio.
    const radius = this.ringRadiusCm > 0 ? this.ringRadiusCm : RingSpec.radius
    const dashScale = radius / RingSpec.radius
    const segmentWidth = RingSpec.segmentWidth * dashScale
    const segmentThickness = RingSpec.segmentThickness * dashScale

    const count = RingSpec.segments
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2
      const segment = global.scene.createSceneObject("Seg" + i)
      segment.setParent(ring)

      const transform = segment.getTransform()
      transform.setLocalPosition(
        new vec3(Math.sin(angle) * radius, Math.cos(angle) * radius, 0)
      )
      // Stand the quad up first, then spin it around the ring so the tick stays
      // tangential to the arc.
      transform.setLocalRotation(quat.angleAxis(-angle, vec3.forward()).multiply(stand))
      transform.setLocalScale(
        new vec3(segmentWidth / QUAD_UNIT_CM, 1, segmentThickness / QUAD_UNIT_CM)
      )

      const visual = segment.createComponent("Component.RenderMeshVisual") as RenderMeshVisual
      visual.mesh = this.ringMesh
      visual.clearMaterials()
      visual.addMaterial(this.ringTrackMaterial)

      this.segments.push(segment)
      this.segmentVisuals.push(visual)
    }
  }

  // -------------------------------------------------------------------------
  // Gaze
  // -------------------------------------------------------------------------

  /**
   * Intersects the gaze ray with this zone's plane and reports whether the hit
   * lands inside the zone rectangle.
   *
   * Lens Studio's Transform.forward is the +Z axis, so a panel authored to face
   * the viewer has its viewer-facing normal at `forward`, and the camera's actual
   * view direction is `back`.
   */
  private gazeInside(): boolean {
    const cameraTransform = this.camera.getTransform()
    const origin = cameraTransform.getWorldPosition()

    let direction: vec3
    if (this.editorMode && this.pointerSeen) {
      // Persistent: the last place the mouse pointed is where the user is "looking".
      const target = this.camera.screenSpaceToWorldSpace(
        this.pointerPosition.x,
        this.pointerPosition.y,
        100
      )
      direction = target.sub(origin).normalize()
    } else {
      direction = cameraTransform.back
    }

    const zoneTransform = this.getTransform()
    const center = zoneTransform.getWorldPosition()
    const rotation = zoneTransform.getWorldRotation()
    const normal = rotation.multiplyVec3(new vec3(0, 0, 1))
    const right = rotation.multiplyVec3(new vec3(1, 0, 0))
    const up = rotation.multiplyVec3(new vec3(0, 1, 0))

    const denominator = direction.dot(normal)
    if (Math.abs(denominator) < 1e-5) {
      return false
    }
    const distance = center.sub(origin).dot(normal) / denominator
    if (distance <= 0) {
      return false
    }

    const hit = origin.add(direction.uniformScale(distance))
    const offset = hit.sub(center)
    const u = offset.dot(right)
    const v = offset.dot(up)

    // widthCm/heightCm describe the zone in PANEL-LOCAL cm, but u and v are world
    // distances, so the extents have to be taken through the world scale. Without
    // this the hit rectangle stays at its authored size while the visuals shrink
    // with the panel, and the button fires from outside its own outline.
    const scale = zoneTransform.getWorldScale()
    return (
      Math.abs(u) <= this.widthCm * 0.5 * scale.x && Math.abs(v) <= this.heightCm * 0.5 * scale.y
    )
  }

  // -------------------------------------------------------------------------
  // Frame loop
  // -------------------------------------------------------------------------

  private onUpdate(): void {
    const dt = getDeltaTime()

    if (this.flashRemaining > 0) {
      this.flashRemaining -= dt
      if (this.flashRemaining <= 0 && this.label !== null) {
        setInk(this.label, this.activeLabelColor(this.gazing), INK_BOOST)
      }
    }

    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining -= dt
      // Still track hover so the zone does not look dead, but bank no progress.
      this.setGazing(this.gazeInside())
      this.setRingProgress(0)
      this.heldSeconds = 0
      return
    }

    const inside = this.gazeInside()
    this.setGazing(inside)

    if (!inside) {
      // Gaze left the zone: the ring empties immediately, no decay. Seeing the
      // gaze outside is also what arms the zone for the first time.
      this.armed = true
      this.heldSeconds = 0
      this.setRingProgress(0)
      return
    }

    if (!this.armed) {
      // Gaze has been resting here since the zone appeared - ignore it.
      this.setRingProgress(0)
      return
    }

    if (!this.canAccumulate()) {
      // Editor: pointing at a zone is not the same as holding on it.
      this.heldSeconds = 0
      this.setRingProgress(0)
      return
    }

    this.heldSeconds += dt
    const dwellSeconds = Math.max(this.dwellMs, 1) / 1000
    const progress = this.heldSeconds / dwellSeconds
    this.setRingProgress(progress)

    if (progress >= 1) {
      this.fire()
    }
  }

  private fire(): void {
    this.heldSeconds = 0
    this.cooldownRemaining = Math.max(this.cooldownMs, 0) / 1000
    this.flashRemaining = FLASH_SECONDS
    this.setRingProgress(0)
    if (this.label !== null && !this.labelDark) {
      setInk(this.label, Palette.zoneFire(), INK_BOOST)
    }
    this.onActivate.invoke()
  }

  /**
   * On device, gazing IS dwelling. In the editor the mouse must be held down, so
   * that merely leaving the pointer over a button does not advance the pattern.
   */
  private canAccumulate(): boolean {
    if (this.hoverOnly) {
      return false
    }
    if (!this.editorMode) {
      return true
    }
    return this.pointerHeld && getTime() - this.pointerHeldSince < EDITOR_MAX_HOLD_SECONDS
  }

  /** Colour for the label at rest. Dark labels never change, on gaze or on fire. */
  private restLabelColor(): vec4 {
    return this.labelDark ? Palette.onLight() : Palette.zoneIdle()
  }

  private activeLabelColor(inside: boolean): vec4 {
    if (this.labelDark) {
      return Palette.onLight()
    }
    return inside ? Palette.zoneGaze() : Palette.zoneIdle()
  }

  private resetDwell(): void {
    this.heldSeconds = 0
    this.cooldownRemaining = 0
    this.flashRemaining = 0
    this.armed = false
    this.setGazing(false)
    this.setRingProgress(0)
  }

  private setGazing(inside: boolean): void {
    if (inside === this.gazing) {
      return
    }
    this.gazing = inside

    if (this.label !== null && this.flashRemaining <= 0) {
      setInk(this.label, this.activeLabelColor(inside), INK_BOOST)
    }
    if (this.plate !== null && this.hoverPlateScale !== 1) {
      const factor = inside ? this.hoverPlateScale : 1
      // The plate quad is turned +90 degrees about X, so its visible height lives
      // on Z and Y is the degenerate thickness axis. Scaling X and Y would stretch
      // the plate sideways and never touch its height.
      this.plate
        .getTransform()
        .setLocalScale(
          new vec3(
            this.plateBaseScale.x * factor,
            this.plateBaseScale.y,
            this.plateBaseScale.z * factor
          )
        )
    }
  }

  /**
   * Swaps segment materials so the lit run reads as a filling arc against an
   * always-visible dim track. The track is what tells the user the zone is a
   * dwell target before they ever look at it.
   */
  private setRingProgress(progress: number): void {
    const clamped = progress < 0 ? 0 : progress > 1 ? 1 : progress

    // Ring mode: swap segment materials so the lit run reads as a filling arc.
    // Guarded by a memo because this touches materials, unlike the bar.
    const total = this.segmentVisuals.length
    if (total > 0) {
      let lit = Math.floor(clamped * total)
      if (lit > total) {
        lit = total
      }
      if (lit !== this.litSegments) {
        this.litSegments = lit
        for (let i = 0; i < total; i++) {
          const visual = this.segmentVisuals[i]
          visual.clearMaterials()
          visual.addMaterial(i < lit ? this.ringMaterial : this.ringTrackMaterial)
        }
      }
    }

    // Bar mode: scale from the authored full width and shift so the left edge
    // stays put, which is what makes it read as filling rather than growing out
    // of its own centre.
    //
    // The bar sits INSIDE its bright plate and carries the sage accent, so gaze
    // feedback is the same colour here as on every dwell ring. Sage is darker
    // than the white plate, so it cannot out-glow it - it reads by HUE against a
    // neutral plate rather than by brightness, which is the one contrast axis
    // still available once the backdrop is already the brightest thing around.
    if (this.bar !== null) {
      const width = this.barFullWidth * clamped
      const transform = this.bar.getTransform()
      transform.setLocalScale(new vec3(Math.max(width, 0.0001), this.barBase.y, this.barBase.z))
      transform.setLocalPosition(
        new vec3(this.barLeftEdge + width * 0.5, this.barBaseY, this.barBaseZ)
      )
      this.bar.enabled = clamped > 0
    }
  }
}
