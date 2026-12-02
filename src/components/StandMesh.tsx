import { Edges } from '@react-three/drei'
import type { Item } from '../lib/types'
import { itemSheen, standDesign } from '../lib/types'
import { sheenProps } from '../lib/materials'

/**
 * A speaker stand: bottom plate, shaft, and top plate. The item's width and depth are the
 * bottom plate; its height runs to the top of the top plate. Local origin is the bottom center.
 */
export function StandMesh({ item, selected }: { item: Item; selected: boolean }) {
  const { width: w, height: h, depth: d, color } = item
  const s = standDesign(item)
  const baseT = Math.min(Math.max(0.05, s.baseThickness), h / 3)
  const topT = Math.min(Math.max(0.05, s.topThickness), h / 3)
  const shaftH = Math.max(0.05, h - baseT - topT)
  const sheen = itemSheen(item)
  const mat = <meshPhysicalMaterial key={sheen} color={color} {...sheenProps(sheen, 0.45)} />

  return (
    <group>
      {/* Invisible bounding box: catches clicks around the shaft and shows the selection outline */}
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[Math.max(w, s.topWidth), h, Math.max(d, s.topDepth)]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        {selected && <Edges color="#ffffff" lineWidth={1.5} />}
      </mesh>
      <mesh position={[0, baseT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, baseT, d]} />
        {mat}
      </mesh>
      <mesh position={[0, baseT + shaftH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[s.shaftWidth, shaftH, s.shaftDepth]} />
        {mat}
      </mesh>
      <mesh position={[0, h - topT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[s.topWidth, topT, s.topDepth]} />
        {mat}
      </mesh>
    </group>
  )
}
