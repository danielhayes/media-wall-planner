import type { Sheen } from './types'

/**
 * Material props for a surface at the given sheen. Gloss is a clearcoat lacquer over the
 * base finish; it needs the scene's environment map to show reflections, so it gets a
 * much higher envMapIntensity than satin surfaces (the scene env runs at 0.2 overall).
 */
export function sheenProps(sheen: Sheen, roughness: number) {
  return sheen === 'gloss'
    ? { roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 5 }
    : { roughness, metalness: 0, clearcoat: 0, clearcoatRoughness: 0, envMapIntensity: 1 }
}
