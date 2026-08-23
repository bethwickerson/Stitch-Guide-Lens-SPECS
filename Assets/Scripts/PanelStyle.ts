// PanelStyle.ts
// Shared visual language for the Stitch Guide panels, plus the text-fitting
// helpers every label goes through.
//
// Design notes that drive these numbers:
//   * Specs displays are ADDITIVE - black renders as transparent. Contrast comes
//     from bright glyphs, not from a dark backplate, so plate colours here are
//     faint light washes that group content without trying to darken the world.
//   * Colour never carries meaning that size can carry instead. The counter is
//     plain white and simply the largest thing on the panel, so it survives being
//     read at a glance against any yarn colour.
//   * Sage is the ONLY hue in the interface - it marks the round/step indicator,
//     gaze hover, and the filled dwell ring. Everything else is neutral grey or
//     white on purpose: cool-grey tints used to read as a competing blue.
//   * Body face is Roboto Condensed (Fonts/Roboto Condensed.ttf) throughout. The
//     picker's Caveat wordmark is gone - the home screen now shows the logo
//     image instead - so Fonts/TitleFont.ttf is no longer referenced by any
//     script. The font is imported into Assets/ at author time, so nothing is
//     fetched at runtime and the Lens stays fully offline.
//   * Type sizes are in Lens Studio Text units, which are NOT cm. Calibrated by
//     measuring rendered glyph runs against the known 36 cm divider: one
//     character advances 0.0117-0.0129 x size, giving a cap height near
//     0.016 x size and a line height near 0.030 x size.
//
//     Two traps here, both of which produced wrong numbers before:
//       - Text.layoutRect is NOT a measurement. It reports a fixed authored box
//         (15 x 4.5) whatever the string or size is.
//       - CaptureRuntimeViewTool output is ANISOTROPIC when it frames a wide,
//         short object, so a vertical distance measured against a horizontal
//         ruler is off by the stretch factor. Measure widths, not heights.

/** Text units -> cm of line height. */
export const CM_PER_SIZE = 0.03

/**
 * Advance width of one character as a fraction of text size. Roboto Condensed is
 * narrow, so this is well below the ~0.0135 that suited Merriweather and DM Sans.
 * Rounded up from the measured value so the fitter errs toward wrapping early
 * rather than overflowing. RE-MEASURE if the body face is swapped again - a wider
 * face with this ratio would overflow its box instead of shrinking.
 */
export const CHAR_WIDTH_RATIO = 0.0110

/**
 * Edge length in cm of Meshes/UIQuad at scale 1. Every plate scale divides by
 * this, so if the plane preset is ever not a unit quad, this is the only fix.
 */
export const QUAD_UNIT_CM = 1

/**
 * Faux-bold strength (0-1) applied to every label as a same-colour outline.
 *
 * Fonts/DM Sans.ttf is a single static weight, so `Text.weight` does nothing -
 * that axis only exists on variable fonts or font collections. A same-colour
 * outline thickens the glyphs instead, which on an ADDITIVE Specs display also
 * means more emitted light per glyph. That is the thing that actually buys
 * legibility over yarn and fabric, since the panel cannot darken what is behind it.
 *
 * Set to 0 to render the font at its natural weight.
 */
export const INK_BOOST = 0.15

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

function rgba(r: number, g: number, b: number, a: number): vec4 {
  return new vec4(r, g, b, a)
}

export class Palette {
  /** Body copy and anything that must simply be read. */
  static primary(): vec4 {
    return rgba(1.0, 1.0, 1.0, 1.0)
  }
  /** Supporting labels - present, but never competing with the counter. */
  static muted(): vec4 {
    return rgba(0.78, 0.78, 0.78, 1.0)
  }
  /** Milestone callout copy. */
  static milestone(): vec4 {
    return rgba(1.0, 0.93, 0.74, 1.0)
  }
  /** Round total reconciled against expectedCount. Bright coral #FF7F63. */
  static confirmOk(): vec4 {
    return rgba(1.0, 0.498, 0.388, 1.0)
  }
  /**
   * Round total disagrees with expectedCount. Deep red #E5342B.
   *
   * This is deliberately NOT the warm orange it used to be. Once the match state
   * became coral, an orange warning was near-identical to it, which would have
   * quietly destroyed the one job this line has - telling "counts match" apart
   * from "counts do not match". The two states now differ in lightness and
   * saturation, not just hue, so they read apart at a glance.
   */
  static confirmWarn(): vec4 {
    return rgba(0.898, 0.204, 0.169, 1.0)
  }
  /**
   * Sage #86B48C - the single accent for this Lens. Used for the round/step
   * indicator, for gaze hover, and for the filled dwell-ring segments, so one
   * colour means "the system is responding to you".
   */
  static sage(): vec4 {
    return rgba(0.627, 0.812, 0.651, 1.0)
  }
  /** Round/step/placement indicator line. */
  static indicator(): vec4 {
    return Palette.sage()
  }
  /**
   * Text sitting on a bright plate. On additive optics this emits almost nothing,
   * so it reads as dark only while the scene behind the panel is darker than the
   * plate - see the Next Round row.
   */
  static onLight(): vec4 {
    return rgba(0.12, 0.14, 0.13, 1.0)
  }
  /** Dwell-zone label at rest. */
  static zoneIdle(): vec4 {
    return rgba(0.90, 0.90, 0.90, 1.0)
  }
  /** Dwell-zone label while gaze is inside it - matches the progress ring. */
  static zoneGaze(): vec4 {
    return Palette.sage()
  }
  /** Dwell-zone label on the activation flash. */
  static zoneFire(): vec4 {
    return rgba(1.0, 1.0, 1.0, 1.0)
  }
}

// ---------------------------------------------------------------------------
// Type scale
// ---------------------------------------------------------------------------

/**
 * Sizes chosen from the angle each element subtends at the 70 cm placement
 * distance. The counter lands near 2.6 degrees so it can be read at a glance
 * with the hands busy; supporting copy sits between 0.7 and 1.6 degrees.
 */
export class TypeSize {
  static counter: number = 155
  static stitchName: number = 104
  /**
   * Sized so every abbreviated round fits on ONE line at full size. The binding
   * case is "ch 1, turn, sc 15 (15)" at 22 characters, which is exactly what a
   * 27 cm box holds at this size - go higher and that row starts wrapping. The
   * one prose instruction in the library ("sc in 2nd ch from hook and across")
   * is longer than any abbreviation and shrinks to about 64 to stay on its line;
   * it is the only round that does, so it does not hold the others back.
   */
  static notation: number = 110
  /** Matches `confirm` on purpose - the two status lines share one voice. */
  static roundLabel: number = 59
  static confirm: number = 59
  /** Sized so the longest milestone in the library fits on one line. */
  static milestone: number = 62
  /** Every dwell-zone label shares one size, so the strip reads as one control set. */
  static zoneLabel: number = 80
  static pickerSubtitle: number = 49
  /**
   * Sized so the longest pattern name in the library fits on ONE line. A wrapped
   * name is what forced the old picker rows to be tall; keeping names to a single
   * line is what lets a compact card be compact.
   */
  static rowName: number = 70
  static rowMeta: number = 44
  /** "1 of 4 PATTERNS TO CHOOSE FROM" above the card. Secondary, so it is small. */
  static pickerCount: number = 48
  static placeHint: number = 69
  /**
   * Pattern name on the pinch-to-place screen. Smaller than the completion
   * headline because this screen carries a picture and a materials list too -
   * at completeTitle size the longest name takes two lines and squeezes both.
   */
  static placeTitle: number = 96
  /** Stitch-info body copy. */
  static infoBody: number = 52
  /**
   * Stitch name on the info panel. Smaller than the stepper's stitchName on
   * purpose - every cm the heading gives up goes to the image, which is the
   * thing the user opened this panel to see.
   */
  static infoName: number = 100
  /** Beginner-mode body copy: description, common mistake, substitution. */
  /** Pattern-complete headline. The only thing on the panel, so it can be loud. */
  static completeTitle: number = 130
  /** Finishing steps under the headline - prose, so it wraps over several lines. */
  static completeNote: number = 55
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

// Element POSITIONS and SIZES are authored in the scene, not here. An earlier
// version mirrored every y-coordinate and panel dimension in this file, and they
// silently went stale every time something moved in the scene - by the end they
// described a 32 cm panel with a divider that no longer existed.
//
// So these classes now hold ONLY the values scripts actually consume, which are
// the width budgets the text fitter needs. To read the geometry, grep
// .virtual-scene.json (VirtualScene `read`) - that is the single source of truth.

export class GuideLayout {
  /** Copy width inside the guide panel's margins. Drives the text fitter. */
  static textWidth: number = 27
  /**
   * Copy width inside the milestone bar. The bar is deliberately narrower than
   * the panel: a full-width bar sits in the panel's rounded corners and its own
   * square corners hide the curve, so the panel reads as square-topped whenever
   * a milestone is up.
   */
  static milestoneWidth: number = 26
}

export class PickerLayout {
  /**
   * Copy width inside a picker card. The cards carry no dwell ring any more - a
   * ring would promise that holding the gaze selects, which is the confusion the
   * two-stage flow removes - so copy is centred on the full card.
   */
  static rowTextWidth: number = 25
}

/** Radius and segment count shared by every dwell ring. */
export class RingSpec {
  static segments: number = 12
  static radius: number = 1.65
  /**
   * Chord length of one segment, at about 80% of the arc so ticks stay distinct.
   * Keep this at 0.8 * (2*pi*radius / segments) if the radius changes, or the
   * dash-to-gap ratio drifts and the ring stops reading as the same component.
   */
  static segmentWidth: number = 0.69
  static segmentThickness: number = 0.32
}

// ---------------------------------------------------------------------------
// Text fitting
// ---------------------------------------------------------------------------

export interface FittedText {
  text: string
  size: number
}

/** Greedy word wrap at a character budget. Never splits a word. */
function wrapWords(text: string, maxChars: number): string[] {
  if (maxChars < 1) {
    return [text]
  }
  const words = text.split(" ")
  const lines: string[] = []
  let line = ""
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    if (line.length === 0) {
      line = word
    } else if (line.length + 1 + word.length <= maxChars) {
      line = line + " " + word
    } else {
      lines.push(line)
      line = word
    }
  }
  if (line.length > 0) {
    lines.push(line)
  }
  return lines.length > 0 ? lines : [""]
}

/**
 * Wraps and, if needed, shrinks `text` so it fits `maxWidthCm` in at most
 * `maxLines` lines. Shrinking stops at `minSize`.
 *
 * If it still will not fit at `minSize`, the text OVERFLOWS its line budget
 * rather than being clipped. Dropping half a pattern name or a stitch count is
 * worse than an overlapping line: the user can still read overflowing text, but
 * they cannot know that clipped text was ever there.
 */
export function fitText(
  text: string,
  maxWidthCm: number,
  maxLines: number,
  baseSize: number,
  minSize: number
): FittedText {
  for (let size = baseSize; size >= minSize; size--) {
    const maxChars = Math.floor(maxWidthCm / (size * CHAR_WIDTH_RATIO))
    const lines = wrapWords(text, maxChars)
    if (lines.length <= maxLines) {
      return { text: lines.join("\n"), size: size }
    }
  }
  const maxChars = Math.floor(maxWidthCm / (minSize * CHAR_WIDTH_RATIO))
  return { text: wrapWords(text, maxChars).join("\n"), size: minSize }
}

// ---------------------------------------------------------------------------
// Text component helpers
// ---------------------------------------------------------------------------

/**
 * Sets a label's colour and its faux-bold weight together.
 *
 * The outline has to be recoloured whenever the fill is, or a zone label that
 * turns cyan on gaze would keep a stale outline in its old colour and read as a
 * fringe rather than as a heavier glyph.
 */
export function setInk(target: Text, color: vec4, boost: number): void {
  target.textFill.color = color
  if (boost <= 0) {
    target.outlineSettings.enabled = false
    return
  }
  target.outlineSettings.enabled = true
  target.outlineSettings.size = boost
  target.outlineSettings.fill.mode = TextFillMode.Solid
  target.outlineSettings.fill.color = color
}

/**
 * Applies a fitted string plus colour to a Text component in one call.
 *
 * `boost` defaults to the shared faux-bold. Pass 0 to render the face at its
 * natural weight - the only way to get anything LIGHTER than the default, since
 * the outline can add strokes but never subtract them.
 */
export function applyText(
  target: Text,
  value: string,
  color: vec4,
  maxWidthCm: number,
  maxLines: number,
  baseSize: number,
  minSize: number,
  boost: number = INK_BOOST
): void {
  const fitted = fitText(value, maxWidthCm, maxLines, baseSize, minSize)
  target.text = fitted.text
  target.size = fitted.size
  setInk(target, color, boost)
}

/**
 * Sets a fixed-size string plus colour, with no fitting pass.
 *
 * `boost` defaults to the shared faux-bold. Pass 0 for a script or handwriting
 * face, where thickening the strokes closes up the joins and muddies the letters.
 */
export function setText(
  target: Text,
  value: string,
  color: vec4,
  size: number,
  boost: number = INK_BOOST
): void {
  target.text = value
  target.size = size
  setInk(target, color, boost)
}

/** Centres a Text component on its own origin and stops it from wrapping itself. */
export function centerText(target: Text): void {
  target.horizontalAlignment = HorizontalAlignment.Center
  target.verticalAlignment = VerticalAlignment.Center
  target.horizontalOverflow = HorizontalOverflow.Overflow
  target.verticalOverflow = VerticalOverflow.Overflow
}

// ---------------------------------------------------------------------------
// Scene helpers
// ---------------------------------------------------------------------------

/** Direct child lookup by name. Returns null when absent. */
export function child(parent: SceneObject, name: string): SceneObject | null {
  const count = parent.getChildrenCount()
  for (let i = 0; i < count; i++) {
    const candidate = parent.getChild(i)
    if (candidate.name === name) {
      return candidate
    }
  }
  return null
}

/** Direct child lookup that also pulls its Text component. */
export function childText(parent: SceneObject, name: string): Text | null {
  const obj = child(parent, name)
  if (obj === null) {
    return null
  }
  const text = obj.getComponent("Component.Text") as Text
  return isNull(text) ? null : text
}
