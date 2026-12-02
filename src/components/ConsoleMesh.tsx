import { useEffect, useMemo } from 'react'
import { Edges } from '@react-three/drei'
import * as THREE from 'three'
import type { Item } from '../lib/types'
import { consoleDesign, isFacadeFinish, isSlatFinish, itemSheen, woodEntry } from '../lib/types'
import { sheenProps } from '../lib/materials'
import { useStore } from '../lib/store'
import { buildSlatGeometry } from '../lib/panel'
import type { PanelDesign } from '../lib/types'
import { WOOD_TILE, tiled, woodTexture } from '../lib/textures'
import { facadeTexture } from '../lib/facades'

const INTERIOR = '#151312'
const HANDLE = '#0b0b0b'
const PLINTH = '#0e0e0e'
const TOP_THICKNESS = 0.75
const DOOR_THICKNESS = 0.75
const RELIEF = 0.25
/** Wood frame left around an Elements facade panel */
const FACADE_BORDER = 0.6

function slatSpec(pattern: 'horizontal' | 'vertical', slatWidth: number, slatGap: number, wood: PanelDesign['wood'], color: string): PanelDesign {
  return {
    pattern,
    slatDirection: 'up-right',
    finish: 'color',
    wood,
    edgeFinish: 'color',
    edgeWood: wood,
    edgeWidth: 0,
    edgeColor: color,
    slatWidth,
    slatGap,
    slatRelief: RELIEF,
    slatColor: color,
  }
}

/**
 * A media console: carcass, separate top slab, evenly divided front doors, an optional
 * black plinth, and a door finish: plain, wood slats, or an Elements facade (Weave,
 * Constellation, Tune) set into a wood frame. Wood finishes veneer the whole body.
 * Local origin is the bottom center with the front facing +z.
 */
export function ConsoleMesh({ item, selected }: { item: Item; selected: boolean }) {
  const { width: w, height: h, depth: d, color } = item
  const design = consoleDesign(item)
  const slatted = isSlatFinish(design.finish)
  const facade = isFacadeFinish(design.finish)
  const woody = slatted || facade
  const slatSides = slatted && design.sides === 'slats'
  const entry = woodEntry(design.wood)
  const wood = entry.color
  const grain = entry.grain
  const tv = useStore((s) => s.textureVersion)
  const plinth = Math.min(Math.max(0, design.plinth), h * 0.5)
  const topT = Math.min(Math.max(0.25, design.topThickness ?? TOP_THICKNESS), h * 0.4)
  const bodyH = h - topT - plinth
  const gap = Math.max(0, design.doorGap)
  const doors = Math.max(0, Math.round(design.doors))
  // Optional face frame: side stiles and a bottom rail that the doors sit inside
  const frame = doors > 0 ? Math.min(Math.max(0, design.frameWidth ?? 0), w / 4, bodyH / 3) : 0
  const doorH = Math.max(0.5, bodyH - frame - 2 * gap)
  const doorW = doors > 0 ? (w - 2 * frame - (doors + 1) * gap) / doors : 0
  const doorY = plinth + frame + gap + doorH / 2
  const sideInset = slatSides ? RELIEF : 0
  const carcassW = w - 2 * sideInset
  const carcassD = d - (doors > 0 ? DOOR_THICKNESS : 0)
  // Slat direction can differ between the outer doors and the inner ones
  const outerH = design.finish === 'slats-horizontal' || design.finish === 'slats-mixed-hv'
  const innerH = design.finish === 'slats-horizontal' || design.finish === 'slats-mixed-vh'
  const needH = slatted && (outerH || innerH)
  const needV = slatted && (!outerH || !innerH)
  const { slatWidth, slatGap, wood: woodId } = design

  // ---- slats ----
  const doorSlatsH = useMemo(
    () => (needH && doorW > 0.5 ? buildSlatGeometry(doorW, doorH, slatSpec('horizontal', slatWidth, slatGap, woodId, wood), RELIEF) : null),
    [needH, doorW, doorH, slatWidth, slatGap, woodId, wood],
  )
  const doorSlatsV = useMemo(
    () => (needV && doorW > 0.5 ? buildSlatGeometry(doorW, doorH, slatSpec('vertical', slatWidth, slatGap, woodId, wood), RELIEF) : null),
    [needV, doorW, doorH, slatWidth, slatGap, woodId, wood],
  )
  // Slatted sides follow the outer doors
  const sideSlats = useMemo(
    () => (slatSides ? buildSlatGeometry(carcassD, doorH, slatSpec(outerH ? 'horizontal' : 'vertical', slatWidth, slatGap, woodId, wood), RELIEF) : null),
    [slatSides, carcassD, doorH, outerH, slatWidth, slatGap, woodId, wood],
  )
  useEffect(() => () => doorSlatsH?.dispose(), [doorSlatsH])
  useEffect(() => () => doorSlatsV?.dispose(), [doorSlatsV])
  useEffect(() => () => sideSlats?.dispose(), [sideSlats])
  // Grain runs along the slats, so horizontal and vertical slats each get their own map.
  const slatMaps = useMemo(() => {
    void tv // wood textures are rebuilt when a swatch loads
    if (!slatted) return null
    const base = woodTexture(wood, grain)
    const v = tiled(base, 1, 1, WOOD_TILE.w, WOOD_TILE.h)
    const hz = tiled(base, 1, 1, WOOD_TILE.w, WOOD_TILE.h)
    hz.rotation = Math.PI / 2
    return { h: hz, v }
  }, [slatted, wood, grain, tv])
  // Tiled textures are clones sharing a cached base image; they are deliberately not disposed.
  // Disposing one clone while another is in use can leave the survivor pointing at a deleted
  // GPU texture (it then renders white), and the base images are cached for the page's lifetime anyway.

  // ---- veneer maps for the body (sides, back, top) ----
  const veneer = useMemo(() => {
    void tv // wood textures are rebuilt when a swatch loads
    if (!woody) return null
    const base = woodTexture(wood, grain)
    const side = tiled(base, carcassD, bodyH, WOOD_TILE.w, WOOD_TILE.h)
    const back = tiled(base, carcassW, bodyH, WOOD_TILE.w, WOOD_TILE.h)
    const top = tiled(base, w, d, WOOD_TILE.w, WOOD_TILE.h)
    top.rotation = Math.PI / 2 // grain runs along the length of the top
    top.center.set(0.5, 0.5)
    const door = tiled(base, doorW, doorH, WOOD_TILE.w, WOOD_TILE.h)
    const stile = tiled(base, Math.max(frame, 0.1), bodyH, WOOD_TILE.w, WOOD_TILE.h)
    const rail = tiled(base, w, Math.max(frame, 0.1), WOOD_TILE.w, WOOD_TILE.h)
    rail.rotation = Math.PI / 2
    rail.center.set(0.5, 0.5)
    return { side, back, top, door, stile, rail }
  }, [woody, wood, grain, carcassD, bodyH, carcassW, w, d, doorW, doorH, frame, tv])

  // ---- Elements facade panel ----
  const facadeW = Math.max(0.5, doorW - 2 * FACADE_BORDER)
  const facadeH = Math.max(0.5, doorH - 2 * FACADE_BORDER)
  const facadeMap = useMemo(() => {
    void tv // facade masks and wood textures are rebuilt when photos load
    if (!facade) return null
    const tile = facadeTexture(design.finish, wood, grain, design.patternScale, facadeH)
    if (!tile) return null
    const t = tile.texture.clone()
    t.repeat.set(facadeW / tile.tileW, facadeH / tile.tileH)
    t.needsUpdate = true
    return t
  }, [facade, design.finish, wood, grain, design.patternScale, facadeW, facadeH, tv])

  const sheen = itemSheen(item)
  const S = (r: number) => sheenProps(sheen, r)
  const topColor = design.topColor ?? color
  const topIsVeneer = design.topColor === null && veneer !== null
  const sideMaterial = (i: number) =>
    veneer && !slatSides ? (
      <meshPhysicalMaterial key={`veneer${i}-${sheen}`} attach={`material-${i}`} map={veneer.side} color="#ffffff" {...S(0.55)} />
    ) : (
      <meshPhysicalMaterial key={`plain${i}-${sheen}`} attach={`material-${i}`} color={slatSides ? INTERIOR : color} {...S(0.7)} />
    )
  const bodyMaterial = (i: number, map: THREE.Texture | null) =>
    map ? (
      <meshPhysicalMaterial key={`veneer${i}-${sheen}`} attach={`material-${i}`} map={map} color="#ffffff" {...S(0.55)} />
    ) : (
      <meshPhysicalMaterial key={`plain${i}-${sheen}`} attach={`material-${i}`} color={color} {...S(0.7)} />
    )
  const slatMaterial = (horizontal: boolean) => (
    <meshPhysicalMaterial key={`slat-${horizontal ? 'h' : 'v'}-${wood}-${sheen}`} map={horizontal ? slatMaps?.h : slatMaps?.v} color="#ffffff" {...S(0.6)} />
  )
  const frameMaterial = (map: 'stile' | 'rail') =>
    veneer ? (
      <meshPhysicalMaterial key={`frame-${map}-${wood}-${sheen}`} map={veneer[map]} color="#ffffff" {...S(0.55)} />
    ) : (
      <meshPhysicalMaterial key={`frame-plain-${sheen}`} color={color} {...S(0.7)} />
    )
  const doorFace = slatted ? INTERIOR : color

  return (
    <group>
      {/* Invisible bounding box for hit-testing and the selection outline */}
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        {selected && <Edges color="#ffffff" lineWidth={1.5} />}
      </mesh>
      {/* Plinth, recessed on all sides */}
      {plinth > 0 && (
        <mesh position={[0, plinth / 2, -0.5]} castShadow receiveShadow>
          <boxGeometry args={[Math.max(0.5, w - 2), plinth, Math.max(0.5, d - 2)]} />
          <meshStandardMaterial color={PLINTH} roughness={0.8} />
        </mesh>
      )}
      {/* Carcass */}
      <mesh position={[0, plinth + bodyH / 2, -(d - carcassD) / 2]} castShadow receiveShadow>
        <boxGeometry args={[carcassW, bodyH, carcassD]} />
        {sideMaterial(0)}
        {sideMaterial(1)}
        {bodyMaterial(2, veneer?.top ?? null)}
        {bodyMaterial(3, veneer?.top ?? null)}
        <meshStandardMaterial attach="material-4" color={INTERIOR} roughness={0.9} />
        {bodyMaterial(5, veneer?.back ?? null)}
      </mesh>
      {/* Top slab */}
      <mesh position={[0, h - topT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, topT, d]} />
        {topIsVeneer ? (
          <meshPhysicalMaterial key={`top-veneer-${sheen}`} map={veneer!.top} color="#ffffff" {...S(0.5)} />
        ) : (
          <meshPhysicalMaterial key={`top-color-${sheen}`} color={topColor} {...S(design.topColor ? 0.25 : 0.6)} />
        )}
      </mesh>
      {/* Face frame: side stiles and a bottom rail, flush with the door fronts */}
      {frame > 0 && (
        <group position={[0, plinth, d / 2 - DOOR_THICKNESS / 2]}>
          <mesh position={[-w / 2 + frame / 2, bodyH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[frame, bodyH, DOOR_THICKNESS]} />
            {frameMaterial('stile')}
          </mesh>
          <mesh position={[w / 2 - frame / 2, bodyH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[frame, bodyH, DOOR_THICKNESS]} />
            {frameMaterial('stile')}
          </mesh>
          <mesh position={[0, frame / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[w - 2 * frame, frame, DOOR_THICKNESS]} />
            {frameMaterial('rail')}
          </mesh>
        </group>
      )}
      {/* Doors */}
      {doors > 0 &&
        doorW > 0.5 &&
        Array.from({ length: doors }, (_, i) => {
          const x = -w / 2 + frame + gap + doorW / 2 + i * (doorW + gap)
          const y = doorY
          const horizontal = i === 0 || i === doors - 1 ? outerH : innerH
          const doorSlats = horizontal ? doorSlatsH : doorSlatsV
          return (
            <group key={i} position={[x, y, 0]}>
              {facade && veneer ? (
                <>
                  {/* Wood door with the facade panel set slightly into its face */}
                  <mesh position={[0, 0, d / 2 - DOOR_THICKNESS / 2]} castShadow receiveShadow>
                    <boxGeometry args={[doorW, doorH, DOOR_THICKNESS]} />
                    {[0, 1, 2, 3, 4, 5].map((f) => (
                      <meshPhysicalMaterial key={`door${f}-${wood}-${sheen}`} attach={`material-${f}`} map={veneer.door} color="#ffffff" {...S(0.55)} />
                    ))}
                  </mesh>
                  {facadeMap && (
                    <mesh position={[0, 0, d / 2 + 0.01]}>
                      <planeGeometry args={[facadeW, facadeH]} />
                      <meshStandardMaterial key={`facade-${design.finish}-${wood}`} map={facadeMap} color="#ffffff" roughness={0.6} />
                    </mesh>
                  )}
                </>
              ) : (
                <mesh position={[0, 0, d / 2 - DOOR_THICKNESS / 2 - (slatted ? RELIEF / 2 : 0)]} castShadow receiveShadow>
                  <boxGeometry args={[doorW, doorH, DOOR_THICKNESS - (slatted ? RELIEF : 0)]} />
                  <meshPhysicalMaterial key={`m-${sheen}`} color={doorFace} {...S(slatted ? 0.9 : 0.65)} />
                </mesh>
              )}
              {slatted && doorSlats && (
                <mesh key={horizontal ? 'slats-h' : 'slats-v'} geometry={doorSlats} position={[0, 0, d / 2 - RELIEF]} castShadow receiveShadow>
                  {slatMaterial(horizontal)}
                </mesh>
              )}
              {/* Handle strip near the top of each door */}
              {design.handles !== false && (
                <mesh position={[0, doorH / 2 - 0.9, d / 2 + 0.06]}>
                  <boxGeometry args={[Math.min(doorW * 0.35, 8), 0.35, 0.12]} />
                  <meshStandardMaterial color={HANDLE} roughness={0.4} metalness={0.4} />
                </mesh>
              )}
            </group>
          )
        })}
      {/* Slatted sides, extruded outward to the full width */}
      {sideSlats && (
        <>
          <mesh
            geometry={sideSlats}
            position={[w / 2 - RELIEF, doorY, -(d - carcassD) / 2]}
            rotation={[0, Math.PI / 2, 0]}
            castShadow
            receiveShadow
          >
            {slatMaterial(outerH)}
          </mesh>
          <mesh
            geometry={sideSlats}
            position={[-w / 2 + RELIEF, doorY, -(d - carcassD) / 2]}
            rotation={[0, -Math.PI / 2, 0]}
            castShadow
            receiveShadow
          >
            {slatMaterial(outerH)}
          </mesh>
        </>
      )}
    </group>
  )
}
