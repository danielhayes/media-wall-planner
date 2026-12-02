import type { ConsoleDesign, ItemType, Sheen, SpeakerDesign } from './types'

export interface Preset {
  label: string
  /** Size presets set dimensions; finish presets leave them out and only change the look */
  width?: number
  height?: number
  depth?: number
  /** Console presets can also set doors, facade, wood, and plinth */
  console?: Partial<ConsoleDesign>
  speaker?: Partial<SpeakerDesign>
  color?: string
  sheen?: Sheen
}

export function isSizePreset(p: Preset): p is Preset & { width: number; height: number; depth: number } {
  return p.width !== undefined && p.height !== undefined && p.depth !== undefined
}

/** Approximate typical dimensions (W x H x D, inches). Edit after picking. */
export const PRESETS: Record<ItemType, Preset[]> = {
  tv: [
    { label: '43" TV', width: 38.2, height: 22.3, depth: 2.5 },
    { label: '50" TV', width: 44.1, height: 25.5, depth: 2.6 },
    { label: '55" TV', width: 48.5, height: 28.0, depth: 2.6 },
    { label: '65" TV', width: 57.1, height: 32.8, depth: 2.7 },
    { label: '75" TV', width: 65.9, height: 37.9, depth: 2.8 },
    { label: '77" TV', width: 67.8, height: 39.0, depth: 2.3 },
    { label: '83" TV', width: 73.0, height: 42.1, depth: 2.4 },
    { label: '85" TV', width: 74.5, height: 42.9, depth: 2.9 },
    { label: '98" TV', width: 86.0, height: 49.5, depth: 3.5 },
  ],
  panel: [
    { label: 'Slat panel 24 × 96', width: 24, height: 96, depth: 1 },
    { label: 'Slat panel 48 × 96', width: 48, height: 96, depth: 1 },
    { label: 'Half panel 24 × 48', width: 24, height: 48, depth: 1 },
    { label: 'Full sheet 48 × 96', width: 48, height: 96, depth: 0.75 },
    { label: 'Wide accent 96 × 48', width: 96, height: 48, depth: 1 },
  ],
  console: [
    { label: '60" console', width: 60, height: 22, depth: 16 },
    { label: '70" console', width: 70, height: 24, depth: 16 },
    { label: '80" console', width: 80, height: 26, depth: 18 },
    { label: '96" low console', width: 96, height: 20, depth: 16 },
    { label: 'BDI Elements 4-door · Weave', width: 82.5, height: 24, depth: 20, console: { doors: 4, finish: 'weave', wood: 'natural-walnut', plinth: 2.5, topColor: null } },
    { label: 'BDI Elements 4-door · Constellation', width: 82.5, height: 24, depth: 20, console: { doors: 4, finish: 'constellation', wood: 'toasted-walnut', plinth: 2.5, topColor: null } },
    { label: 'BDI Elements 4-door · Tune', width: 82.5, height: 24, depth: 20, console: { doors: 4, finish: 'tune', wood: 'washed-oak', plinth: 2.5, topColor: null } },
    {
      label: 'Furnitech Oliver · Ebony',
      width: 81.5,
      height: 21.7,
      depth: 21.7,
      console: { doors: 4, finish: 'slats-mixed-hv', wood: 'ebony-oak', sides: 'veneer', slatWidth: 0.7, slatGap: 0.5, doorGap: 0.25, plinth: 2, topColor: null, topThickness: 2.5, frameWidth: 1.75, handles: false },
    },
    { label: 'BDI Corridor 4-door · slats', width: 79.5, height: 21, depth: 20, console: { doors: 4, finish: 'slats-horizontal', wood: 'natural-walnut', plinth: 0, topColor: '#111111' } },
  ],
  stand: [
    { label: '24" stand', width: 10, height: 24, depth: 12 },
    { label: '20" stand', width: 10, height: 20, depth: 12 },
    { label: '28" stand', width: 10, height: 28, depth: 12 },
    { label: '32" stand', width: 11, height: 32, depth: 13 },
  ],
  base: [
    { label: '60" base', width: 60, height: 4.75, depth: 20 },
    { label: '48" base', width: 48, height: 4.75, depth: 20 },
    { label: '72" base', width: 72, height: 4.75, depth: 20 },
    { label: '60" tall base', width: 60, height: 8, depth: 20 },
  ],
  rack: [
    { label: '12U rack', width: 21.5, height: 24, depth: 22 },
    { label: '20U rack', width: 21.5, height: 38, depth: 22 },
    { label: '30U rack', width: 21.5, height: 56, depth: 24 },
    { label: '42U rack', width: 23.6, height: 78.7, depth: 39.4 },
  ],
  speaker: [
    { label: 'Small bookshelf', width: 7, height: 12, depth: 10, speaker: { mount: 'floor' } },
    { label: 'Large bookshelf', width: 8.5, height: 15, depth: 12, speaker: { mount: 'floor' } },
    { label: 'Slim tower', width: 8, height: 40, depth: 12, speaker: { mount: 'floor' } },
    { label: 'Large tower', width: 11, height: 45, depth: 16, speaker: { mount: 'floor' } },
    { label: 'Heritage floorstander', width: 25.3, height: 38.1, depth: 15.5, speaker: { mount: 'floor' } },
    { label: 'Center channel', width: 24, height: 8, depth: 12 },
    { label: 'Soundbar', width: 45, height: 2.5, depth: 4.5 },
    { label: 'Small on-wall', width: 9, height: 14, depth: 4, speaker: { mount: 'wall' } },
    { label: 'Large on-wall', width: 13, height: 28, depth: 5, speaker: { mount: 'wall' } },
    { label: 'Piano Black', color: '#0a0a0a', sheen: 'gloss', speaker: { finish: 'plain' } },
    { label: 'Piano White', color: '#f1efe9', sheen: 'gloss', speaker: { finish: 'plain' } },
    { label: 'Piano Dark Walnut', sheen: 'gloss', speaker: { finish: 'wood', wood: 'chocolate-walnut' } },
    { label: 'Piano Medium Walnut', sheen: 'gloss', speaker: { finish: 'wood', wood: 'american-walnut' } },
  ],
  doorway: [
    { label: '36" × 80" door', width: 36, height: 80, depth: 4.5 },
    { label: '32" × 80" door', width: 32, height: 80, depth: 4.5 },
    { label: '30" × 80" door', width: 30, height: 80, depth: 4.5 },
    { label: '36" × 96" tall door', width: 36, height: 96, depth: 4.5 },
    { label: '48" × 80" cased opening', width: 48, height: 80, depth: 4.5 },
    { label: '60" × 80" double door', width: 60, height: 80, depth: 4.5 },
    { label: '72" × 80" double door', width: 72, height: 80, depth: 4.5 },
  ],
  subwoofer: [
    { label: '10" sub', width: 14, height: 15, depth: 15 },
    { label: '12" sub', width: 16, height: 17, depth: 17 },
    { label: '15" sub', width: 20, height: 22, depth: 22 },
    { label: '18" sub', width: 24, height: 26, depth: 26 },
  ],
}

/** Just the size of a preset, for spreading into an item */
export function presetDims(p: Preset) {
  return { width: p.width ?? 12, height: p.height ?? 12, depth: p.depth ?? 12 }
}

/** The look a preset carries (finish, color, sheen), without its dimensions */
export function presetLook(p: Preset) {
  return {
    ...(p.console ? { console: p.console } : {}),
    ...(p.speaker ? { speaker: p.speaker } : {}),
    ...(p.color ? { color: p.color } : {}),
    ...(p.sheen ? { sheen: p.sheen } : {}),
  }
}
