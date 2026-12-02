import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { FloorDesign, Guide, Item, ItemType, Measurement, Project, SnapSettings, Wall } from './types'
import { DEFAULT_BASE, DEFAULT_CONSOLE, DEFAULT_DOORWAY, DEFAULT_PANEL, DEFAULT_SPEAKER, DEFAULT_STAND, floorDesign, isFloorItem, isPlatform, typeInfo } from './types'
import { findSupport, footprintArea, restingOn, settle } from './geometry'
import { PRESETS, isSizePreset, presetDims } from './presets'

export type ViewName = 'top' | 'front' | 'iso'
export type Projection = 'perspective' | 'orthographic'

function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

export const DEFAULT_SNAP: SnapSettings = {
  enabled: true,
  grid: 1,
  centerline: true,
  objectCenters: true,
  edges: true,
  threshold: 1.5,
}

export function defaultWall(): Wall {
  return {
    width: 144,
    height: 96,
    color: '#d9d4c7',
    trimColor: '#f4f2ec',
    baseboard: { enabled: true, height: 5.25, depth: 0.75 },
    crown: { enabled: false, height: 4.5, depth: 3 },
  }
}

export function newItem(type: ItemType, overrides: Partial<Item> = {}): Item {
  const preset = presetDims(PRESETS[type].find(isSizePreset) ?? PRESETS[type][0])
  return {
    id: uid(),
    type,
    name: typeInfo(type).label,
    width: preset.width,
    height: preset.height,
    depth: preset.depth,
    color: typeInfo(type).color,
    x: 72,
    y: 0,
    z: 20,
    rotation: 0,
    mountGap: type === 'panel' || type === 'doorway' ? 0 : 2,
    ...(type === 'panel' ? { panel: { ...DEFAULT_PANEL } } : {}),
    ...(type === 'base' ? { base: { ...DEFAULT_BASE } } : {}),
    ...(type === 'stand' ? { stand: { ...DEFAULT_STAND } } : {}),
    ...(type === 'console' ? { console: { ...DEFAULT_CONSOLE } } : {}),
    ...(type === 'speaker' ? { speaker: { ...DEFAULT_SPEAKER } } : {}),
    ...(type === 'doorway' ? { doorway: { ...DEFAULT_DOORWAY } } : {}),
    ...overrides,
  }
}

/**
 * The item changes that go with moving a speaker between the floor and the wall. On the
 * wall it sits flush, square to the wall, with no plinth, at roughly seated ear height
 * unless it already had an elevation.
 */
export function speakerMountPatch(item: Item, mount: 'floor' | 'wall', wall: Wall): Partial<Item> {
  const design = { ...DEFAULT_SPEAKER, ...item.speaker, mount }
  if (mount === 'floor') return { speaker: design }
  const wasWall = item.speaker?.mount === 'wall'
  const y = wasWall || item.y > 1 ? item.y : Math.max(0, Math.min(wall.height - item.height, 42 - item.height / 2))
  return { speaker: { ...design, plinthHeight: 0 }, mountGap: wasWall ? item.mountGap : 0, rotation: 0, y }
}

function sampleProject(): Project {
  const wall = defaultWall()
  const tv = presetDims(PRESETS.tv[3])
  const console = presetDims(PRESETS.console[1])
  const spk = presetDims(PRESETS.speaker[0])
  const sub = presetDims(PRESETS.subwoofer[1])
  const panelW = 24
  const panelH = 72
  const items: Item[] = [
    newItem('panel', { name: 'Left panel', width: panelW, height: panelH, depth: 1, x: 72 - panelW / 2, y: 12, panel: { ...DEFAULT_PANEL, pattern: 'diagonal', slatDirection: 'up-right' } }),
    newItem('panel', { name: 'Right panel', width: panelW, height: panelH, depth: 1, x: 72 + panelW / 2, y: 12, panel: { ...DEFAULT_PANEL, pattern: 'diagonal', slatDirection: 'up-left' } }),
    newItem('console', { name: 'Media console', ...console, x: 72, z: 0.75 + console.depth / 2 }),
    newItem('tv', { name: '65" TV', ...tv, x: 72, y: 30 }),
    newItem('speaker', { name: 'Left speaker', ...spk, x: 72 - console.width / 2 + spk.width / 2 + 2, z: 0.75 + spk.depth / 2 + 2 }),
    newItem('speaker', { name: 'Right speaker', ...spk, x: 72 + console.width / 2 - spk.width / 2 - 2, z: 0.75 + spk.depth / 2 + 2 }),
    newItem('subwoofer', { name: 'Subwoofer', ...sub, x: 72 - console.width / 2 - sub.width / 2 - 6, z: 0.75 + sub.depth / 2 }),
  ]
  const now = Date.now()
  return {
    id: uid(),
    name: 'Living room',
    createdAt: now,
    updatedAt: now,
    wall,
    floorDepth: 72,
    snap: { ...DEFAULT_SNAP },
    toeIn: 0,
    items: settle(items, wall),
  }
}

export type PendingAction = { kind: 'new' } | { kind: 'open' } | { kind: 'recent'; id: string } | { kind: 'legacy'; id: string }

interface State {
  /** The one open project. The file on disk is the source of truth; this is the working copy. */
  project: Project | null
  /** Unsaved changes since the last open or save */
  dirty: boolean
  /** Name of the file the project was opened from or saved to */
  fileName: string | null
  /** Recent-list id of that file, used to find its handle after a reload */
  fileId: string | null
  /** Projects carried over from the browser-storage version, until exported or discarded */
  legacyProjects: Project[]
  fileError: string | null
  /** An action waiting on the user to deal with unsaved changes */
  pending: PendingAction | null
  recentVersion: number
  selectedId: string | null
  dragging: boolean
  guides: Guide[]
  projection: Projection
  viewRequest: { view: ViewName; n: number }
  showMeasurements: boolean
  showLabels: boolean
  showShadows: boolean
  showGrid: boolean
  showDims: boolean
  /** Bumped when a wood swatch image finishes loading so meshes rebuild their textures */
  textureVersion: number
  /** Tape measure tool active */
  measureMode: boolean
  selectedMeasurementId: string | null

  newProject: () => void
  openProject: (project: Project, fileName: string | null, fileId: string | null) => void
  markSaved: (fileName: string, fileId: string | null) => void
  setFileError: (msg: string | null) => void
  setPending: (p: PendingAction | null) => void
  bumpRecent: () => void
  removeLegacy: (id: string) => void
  discardLegacy: () => void
  updateProject: (patch: Partial<Pick<Project, 'floorDepth' | 'snap' | 'toeIn'>>) => void
  updateWall: (patch: Partial<Wall>) => void
  updateSnap: (patch: Partial<SnapSettings>) => void
  updateFloor: (patch: Partial<FloorDesign>) => void

  addItem: (type: ItemType, presetIndex?: number) => void
  /**
   * `carry` controls what moves along with a floor item: a Set of ids, `false` for nothing,
   * or undefined to carry whatever is currently resting on it.
   */
  updateItem: (id: string, patch: Partial<Item>, carry?: Set<string> | false) => void
  /** Center a base under what rests on it, or center an item on the base it rests on. */
  alignWithBase: (id: string) => void
  removeItem: (id: string) => void
  toggleHidden: (id: string) => void
  duplicateItem: (id: string) => void
  /** Put a new stand under a floor-standing speaker, sized to it, and seat the speaker on top */
  addStandFor: (id: string) => void
  mirrorItem: (id: string) => void
  centerItem: (id: string) => void
  applyToeIn: (degrees: number) => void

  select: (id: string | null) => void
  setDragging: (dragging: boolean) => void
  setGuides: (guides: Guide[]) => void
  requestView: (view: ViewName) => void
  setProjection: (p: Projection) => void
  toggleMeasurements: () => void
  toggleLabels: () => void
  toggleShadows: () => void
  toggleGrid: () => void
  toggleDims: () => void
  bumpTextures: () => void
  setMeasureMode: (on: boolean) => void
  addMeasurement: (a: Measurement['a'], b: Measurement['b']) => void
  removeMeasurement: (id: string) => void
  updateMeasurement: (id: string, patch: Partial<Measurement>) => void
  clearMeasurements: () => void
  selectMeasurement: (id: string | null) => void
}

export const useStore = create<State>()(
  persist(
    (set, get) => {
      const mutate = (fn: (p: Project) => Partial<Project> | void) =>
        set((s) => {
          if (!s.project) return {}
          const patch = fn(s.project) ?? {}
          const next: Project = { ...s.project, ...patch, updatedAt: Date.now() }
          next.items = settle(next.items, next.wall, next.floorDepth)
          return { project: next, dirty: true }
        })

      return {
        project: sampleProject(),
        dirty: false,
        fileName: null,
        fileId: null,
        legacyProjects: [],
        fileError: null,
        pending: null,
        recentVersion: 0,
        selectedId: null,
        dragging: false,
        guides: [],
        projection: 'perspective',
        viewRequest: { view: 'iso', n: 0 },
        showMeasurements: true,
        showLabels: true,
        showShadows: true,
        showGrid: true,
        showDims: true,
        textureVersion: 0,
        measureMode: false,
        selectedMeasurementId: null,

        newProject: () => {
          const now = Date.now()
          const p: Project = {
            id: uid(),
            name: 'Untitled wall',
            createdAt: now,
            updatedAt: now,
            wall: defaultWall(),
            floorDepth: 72,
            snap: { ...DEFAULT_SNAP },
            toeIn: 0,
            items: [],
          }
          set({ project: p, dirty: false, fileName: null, fileId: null, selectedId: null, selectedMeasurementId: null, fileError: null, pending: null })
        },
        openProject: (project, fileName, fileId) =>
          set({ project, dirty: false, fileName, fileId, selectedId: null, selectedMeasurementId: null, fileError: null, pending: null }),
        markSaved: (fileName, fileId) =>
          set((s) => ({ dirty: false, fileName, fileId, project: s.project ? { ...s.project, name: fileName.replace(/\.json$/i, '') } : s.project })),
        setFileError: (fileError) => set({ fileError }),
        setPending: (pending) => set({ pending }),
        bumpRecent: () => set((s) => ({ recentVersion: s.recentVersion + 1 })),
        removeLegacy: (id) => set((s) => ({ legacyProjects: s.legacyProjects.filter((p) => p.id !== id) })),
        discardLegacy: () => set({ legacyProjects: [] }),
        updateProject: (patch) => mutate(() => patch),
        updateWall: (patch) => mutate((p) => ({ wall: { ...p.wall, ...patch } })),
        updateSnap: (patch) => mutate((p) => ({ snap: { ...p.snap, ...patch } })),
        updateFloor: (patch) => mutate((p) => ({ floor: { ...floorDesign(p), ...patch } })),

        addItem: (type, presetIndex = 0) => {
          const preset = PRESETS[type][presetIndex] ?? PRESETS[type][0]
          const p = get().project
          if (!p) return
          const count = p.items.filter((i) => i.type === type).length
          // A finish preset has no size: use the type's first size preset for dimensions.
          const sizeSource = isSizePreset(preset) ? preset : (PRESETS[type].find(isSizePreset) ?? preset)
          const dims = presetDims(sizeSource)
          const item = newItem(type, {
            ...dims,
            ...(preset.console ? { console: { ...DEFAULT_CONSOLE, ...preset.console } } : {}),
            ...(preset.speaker ? { speaker: { ...DEFAULT_SPEAKER, ...preset.speaker } } : {}),
            ...(preset.color ? { color: preset.color } : {}),
            ...(preset.sheen ? { sheen: preset.sheen } : {}),
            name: count ? `${typeInfo(type).label} ${count + 1}` : typeInfo(type).label,
            x: type === 'doorway' ? Math.min(p.wall.width / 2, dims.width / 2 + 12) : p.wall.width / 2,
            y: type === 'tv' || type === 'panel' ? Math.max(0, p.wall.height / 2 - dims.height / 2) : 0,
            z: (p.wall.baseboard.enabled ? p.wall.baseboard.depth : 0) + dims.depth / 2,
          })
          if (preset.speaker?.mount === 'wall') Object.assign(item, speakerMountPatch({ ...item, speaker: { ...item.speaker!, mount: 'floor' } }, 'wall', p.wall))
          mutate((pr) => ({ items: [...pr.items, item] }))
          set({ selectedId: item.id })
        },
        updateItem: (id, patch, carry) =>
          mutate((p) => {
            const src = p.items.find((i) => i.id === id)
            if (!src) return
            // Moving a floor item carries along whatever is stacked on it.
            const dx = patch.x !== undefined ? patch.x - src.x : 0
            const dz = patch.z !== undefined ? patch.z - src.z : 0
            const carried =
              !(dx || dz) || !isFloorItem(src) || carry === false ? new Set<string>() : (carry ?? restingOn(id, p.items))
            return {
              items: p.items.map((i) =>
                i.id === id ? { ...i, ...patch } : carried.has(i.id) ? { ...i, x: i.x + dx, z: i.z + dz } : i,
              ),
            }
          }),
        removeItem: (id) => {
          mutate((p) => ({ items: p.items.filter((i) => i.id !== id) }))
          set((s) => (s.selectedId === id ? { selectedId: null } : {}))
        },
        toggleHidden: (id) => mutate((p) => ({ items: p.items.map((i) => (i.id === id ? { ...i, hidden: !i.hidden } : i)) })),
        addStandFor: (id) => {
          const p = get().project
          const spk = p?.items.find((i) => i.id === id)
          if (!p || !spk || spk.type !== 'speaker' || !isFloorItem(spk)) return
          const preset = presetDims(PRESETS.stand[0])
          const count = p.items.filter((i) => i.type === 'stand').length
          const stand = newItem('stand', {
            name: count ? `Speaker stand ${count + 1}` : 'Speaker stand',
            width: Math.max(preset.width, Math.min(spk.width, 14)),
            depth: Math.max(preset.depth, Math.min(spk.depth, 16)),
            height: preset.height,
            x: spk.x,
            z: spk.z,
            rotation: spk.rotation,
            stand: {
              ...DEFAULT_STAND,
              // Top plate a little smaller than the speaker so it tucks underneath
              topWidth: Math.max(4, Math.round(spk.width * 0.85 * 4) / 4),
              topDepth: Math.max(4, Math.round(spk.depth * 0.85 * 4) / 4),
            },
          })
          mutate((pr) => ({ items: [...pr.items, stand] }))
          get().alignWithBase(id)
          set({ selectedId: stand.id })
        },
        duplicateItem: (id) => {
          let copyId: string | null = null
          mutate((p) => {
            const src = p.items.find((i) => i.id === id)
            if (!src) return
            const copy: Item = { ...src, id: uid(), name: `${src.name} copy`, x: src.x + src.width + 2 }
            copyId = copy.id
            return { items: [...p.items, copy] }
          })
          if (copyId) set({ selectedId: copyId })
        },
        mirrorItem: (id) => {
          let copyId: string | null = null
          mutate((p) => {
            const src = p.items.find((i) => i.id === id)
            if (!src) return
            const name = /left/i.test(src.name)
              ? src.name.replace(/left/i, (m) => (m[0] === 'L' ? 'Right' : 'right'))
              : /right/i.test(src.name)
                ? src.name.replace(/right/i, (m) => (m[0] === 'R' ? 'Left' : 'left'))
                : `${src.name} (mirrored)`
            const copy: Item = { ...src, id: uid(), name, x: p.wall.width - src.x, rotation: -src.rotation }
            if (copy.panel) {
              // A mirrored diagonal runs the other way, so two mirrored panels form a chevron.
              copy.panel = { ...copy.panel, slatDirection: copy.panel.slatDirection === 'up-right' ? 'up-left' : 'up-right' }
            }
            copyId = copy.id
            return { items: [...p.items, copy] }
          })
          if (copyId) set({ selectedId: copyId })
        },
        alignWithBase: (id) =>
          mutate((p) => {
            const item = p.items.find((i) => i.id === id)
            if (!item || !isFloorItem(item)) return
            if (isPlatform(item.type)) {
              // Center the base or stand under the largest thing resting on it, leaving that thing where it is.
              const riders = p.items.filter((o) => findSupport(o, p.items)?.id === id)
              if (!riders.length) return
              const top = riders.reduce((a, b) => (footprintArea(b) > footprintArea(a) ? b : a))
              return { items: p.items.map((i) => (i.id === id ? { ...i, x: top.x, z: top.z } : i)) }
            }
            const support = findSupport(item, p.items)
            if (!support || !isPlatform(support.type)) return
            const dx = support.x - item.x
            const dz = support.z - item.z
            const carried = restingOn(id, p.items)
            return {
              items: p.items.map((i) =>
                i.id === id ? { ...i, x: support.x, z: support.z } : carried.has(i.id) ? { ...i, x: i.x + dx, z: i.z + dz } : i,
              ),
            }
          }),
        centerItem: (id) => mutate((p) => ({ items: p.items.map((i) => (i.id === id ? { ...i, x: p.wall.width / 2 } : i)) })),
        applyToeIn: (degrees) =>
          mutate((p) => ({
            toeIn: degrees,
            items: p.items.map((i) => {
              // Toe-in is for speakers standing in the room (and the stands under them);
              // on-wall speakers stay square to the wall.
              if ((i.type !== 'speaker' && i.type !== 'stand') || !isFloorItem(i)) return i
              const mid = p.wall.width / 2
              const rotation = i.x < mid - 1e-6 ? degrees : i.x > mid + 1e-6 ? -degrees : 0
              return { ...i, rotation }
            }),
          })),

        select: (id) => set({ selectedId: id }),
        setDragging: (dragging) => set({ dragging }),
        setGuides: (guides) => set({ guides }),
        requestView: (view) => set((s) => ({ viewRequest: { view, n: s.viewRequest.n + 1 } })),
        setProjection: (projection) =>
          set((s) => ({ projection, viewRequest: { view: s.viewRequest.view, n: s.viewRequest.n + 1 } })),
        toggleMeasurements: () => set((s) => ({ showMeasurements: !s.showMeasurements })),
        toggleLabels: () => set((s) => ({ showLabels: !s.showLabels })),
        toggleShadows: () => set((s) => ({ showShadows: !s.showShadows })),
        toggleGrid: () => set((s) => ({ showGrid: !s.showGrid })),
        toggleDims: () => set((s) => ({ showDims: !s.showDims })),
        bumpTextures: () => set((s) => ({ textureVersion: s.textureVersion + 1 })),
        setMeasureMode: (on) => set({ measureMode: on, selectedMeasurementId: null, ...(on ? { selectedId: null } : {}) }),
        addMeasurement: (a, b) => {
          const m: Measurement = { id: uid(), a, b }
          mutate((p) => ({ measurements: [...(p.measurements ?? []), m] }))
          set({ selectedMeasurementId: m.id, showDims: true })
        },
        updateMeasurement: (id, patch) =>
          mutate((p) => ({ measurements: (p.measurements ?? []).map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
        removeMeasurement: (id) => {
          mutate((p) => ({ measurements: (p.measurements ?? []).filter((m) => m.id !== id) }))
          set((s) => (s.selectedMeasurementId === id ? { selectedMeasurementId: null } : {}))
        },
        clearMeasurements: () => {
          mutate(() => ({ measurements: [] }))
          set({ selectedMeasurementId: null })
        },
        selectMeasurement: (id) => set({ selectedMeasurementId: id, ...(id ? { selectedId: null } : {}) }),
      }
    },
    {
      name: 'media-wall-planner',
      version: 2,
      // Version 1 kept every project in browser storage. Carry the open one over as the
      // working copy and keep the rest in a legacy list so they can be exported to files.
      migrate: (persisted, version) => {
        const old = persisted as Record<string, unknown>
        if (version >= 2) return old
        const projects = (old.projects ?? {}) as Record<string, Project>
        const currentId = old.currentId as string | null
        const current = currentId ? (projects[currentId] ?? null) : null
        const { projects: _p, currentId: _c, ...prefs } = old
        void _p
        void _c
        return {
          ...prefs,
          project: current,
          dirty: current !== null,
          fileName: null,
          fileId: null,
          legacyProjects: Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt),
        }
      },
      partialize: (s) => ({
        project: s.project,
        dirty: s.dirty,
        fileName: s.fileName,
        fileId: s.fileId,
        legacyProjects: s.legacyProjects,
        projection: s.projection,
        showMeasurements: s.showMeasurements,
        showLabels: s.showLabels,
        showShadows: s.showShadows,
        showGrid: s.showGrid,
        showDims: s.showDims,
      }),
    },
  ),
)

export function useProject(): Project | null {
  return useStore((s) => s.project)
}

export function useSelectedItem(): Item | null {
  return useStore((s) => s.project?.items.find((i) => i.id === s.selectedId) ?? null)
}
