import { speakerMountPatch, useProject, useSelectedItem, useStore } from '../lib/store'
import { DEFAULT_CONSOLE, DEFAULT_SPEAKER, baseDesign, doorwayDesign, itemSheen, consoleDesign, isFacadeFinish, isFloorItem, isPlatform, isSlatFinish, panelDesign, speakerDesign, standDesign, typeInfo } from '../lib/types'
import { WoodSelect } from './WoodSelect'
import type { StandDesign, BaseDesign, ConsoleDesign, ConsoleFinish, DoorwayDesign, PanelDesign, PanelPattern, Sheen, SlatDirection, SpeakerDesign } from '../lib/types'
import { PRESETS, isSizePreset, presetLook } from '../lib/presets'
import { doorwayConflicts, edges, findSupport, measure } from '../lib/geometry'
import { formatInches } from '../lib/units'
import { Check, DimInput, Field } from './inputs'

export function Inspector() {
  const project = useProject()
  const item = useSelectedItem()
  const { updateItem, removeItem, duplicateItem, mirrorItem, centerItem, alignWithBase, toggleHidden, addStandFor } = useStore()

  if (!project || !item) {
    return (
      <aside className="inspector">
        <section>
          <h2>Selection</h2>
          <p className="muted">Click an object in the scene or list to edit it. Drag objects to move them.</p>
          <p className="muted">Keys: arrows nudge by one grid step (Shift for 4×). Delete removes. H hides or shows. M toggles the tape measure. Escape deselects.</p>
          <p className="muted">Dragging a floor item carries whatever is stacked on it. Hold Alt/Option to drag it alone.</p>
        </section>
      </aside>
    )
  }

  const floor = isFloorItem(item)
  const e = edges(item)
  const m = measure(item, project)
  const hasRiders = isPlatform(item.type) && project.items.some((o) => findSupport(o, project.items)?.id === item.id)
  const onBase = !!m.restingOn && isPlatform(m.restingOn.type)
  const set = (patch: Parameters<typeof updateItem>[1]) => updateItem(item.id, patch)
  const isPanel = item.type === 'panel'
  const design = panelDesign(item)
  const setDesign = (patch: Partial<PanelDesign>) => set({ panel: { ...design, ...patch } })
  const isConsole = item.type === 'console'
  const cons = consoleDesign(item)
  const setCons = (patch: Partial<ConsoleDesign>) => set({ console: { ...cons, ...patch } })
  const isSpeaker = item.type === 'speaker'
  const spk = speakerDesign(item)
  const setSpk = (patch: Partial<SpeakerDesign>) => set({ speaker: { ...spk, ...patch } })
  const isBase = item.type === 'base'
  const isStand = item.type === 'stand'
  const stand = standDesign(item)
  const setStand = (patch: Partial<StandDesign>) => set({ stand: { ...stand, ...patch } })
  const isDoorway = item.type === 'doorway'
  const door = doorwayDesign(item)
  const setDoor = (patch: Partial<DoorwayDesign>) => set({ doorway: { ...door, ...patch } })
  const conflicts = doorwayConflicts(item, project.items)
  const intruders = isDoorway ? project.items.filter((o) => doorwayConflicts(o, project.items).some((dw) => dw.id === item.id)) : []
  const base = baseDesign(item)
  const setBase = (patch: Partial<BaseDesign>) => set({ base: { ...base, ...patch } })

  return (
    <aside className="inspector">
      <section>
        <h2>{typeInfo(item.type).label}</h2>
        <Field label="Name"><input type="text" value={item.name} onChange={(ev) => set({ name: ev.target.value })} /></Field>
        <Check label="Hidden (kept in project, left out of the scene)" checked={!!item.hidden} onChange={() => toggleHidden(item.id)} />
        <Field label="Preset">
          <select
            value=""
            onChange={(ev) => {
              const p = PRESETS[item.type][parseInt(ev.target.value, 10)]
              if (!p) return
              const look = presetLook(p)
              set({
                ...(isSizePreset(p) ? { width: p.width, height: p.height, depth: p.depth } : {}),
                ...(look.console ? { console: { ...DEFAULT_CONSOLE, ...item.console, ...look.console } } : {}),
                ...(look.speaker ? { speaker: { ...DEFAULT_SPEAKER, ...item.speaker, ...look.speaker } } : {}),
                // A preset that changes where the speaker lives also moves it there.
                ...(look.speaker?.mount && look.speaker.mount !== spk.mount
                  ? (() => {
                      const patch = speakerMountPatch(item, look.speaker.mount, project.wall)
                      return { ...patch, speaker: { ...patch.speaker!, ...look.speaker, ...(look.speaker.mount === 'wall' ? { plinthHeight: 0 } : {}) } }
                    })()
                  : {}),
                ...(look.color ? { color: look.color } : {}),
                ...(look.sheen ? { sheen: look.sheen } : {}),
              })
            }}
          >
            <option value="">Apply a preset…</option>
            {PRESETS[item.type].some(isSizePreset) && (
              <optgroup label="Sizes">
                {PRESETS[item.type].map((p, i) => (isSizePreset(p) ? <option key={p.label} value={i}>{p.label}</option> : null))}
              </optgroup>
            )}
            {PRESETS[item.type].some((p) => !isSizePreset(p)) && (
              <optgroup label="Finishes">
                {PRESETS[item.type].map((p, i) => (!isSizePreset(p) ? <option key={p.label} value={i}>{p.label}</option> : null))}
              </optgroup>
            )}
          </select>
        </Field>
        <Field label={isPanel ? 'Background color' : isConsole ? 'Body color' : isSpeaker ? 'Cabinet color' : isDoorway ? 'Casing color' : 'Color'}><input type="color" value={item.color} onChange={(ev) => set({ color: ev.target.value })} /></Field>
        {['speaker', 'stand', 'console', 'base', 'panel', 'subwoofer', 'rack'].includes(item.type) && (
          <Field label="Sheen" hint="Gloss is a piano-style lacquer over the chosen finish">
            <select value={itemSheen(item)} onChange={(ev) => set({ sheen: ev.target.value as Sheen })}>
              <option value="satin">Satin</option>
              <option value="gloss">High gloss</option>
            </select>
          </Field>
        )}
      </section>

      {isConsole && (
        <section>
          <h2>Console design</h2>
          <Field label="Doors">
            <input type="number" min={0} max={12} step={1} value={cons.doors} onChange={(ev) => setCons({ doors: Math.max(0, Math.min(12, parseInt(ev.target.value, 10) || 0)) })} />
          </Field>
          <Field label="Door reveal" hint="Gap between and around the doors"><DimInput value={cons.doorGap} min={0} onChange={(v) => setCons({ doorGap: v })} /></Field>
          <Field label="Face frame" hint="Width of side stiles and a bottom rail around the doors. 0 for doors that cover the whole front."><DimInput value={cons.frameWidth ?? 0} min={0} onChange={(v) => setCons({ frameWidth: v })} /></Field>
          <Check label="Door handles" checked={cons.handles !== false} onChange={(v) => setCons({ handles: v })} />
          <Field label="Finish">
            <select
              value={cons.finish}
              onChange={(ev) => {
                const finish = ev.target.value as ConsoleFinish
                // Elements facades ship on a short black plinth; keep whatever the user set otherwise.
                const plinth = isFacadeFinish(finish) && !isFacadeFinish(cons.finish) && cons.plinth === 0 ? 2.5 : cons.plinth
                setCons({ finish, plinth })
              }}
            >
              <option value="plain">Plain doors</option>
              <optgroup label="Slats">
                <option value="slats-horizontal">Horizontal wood slats</option>
                <option value="slats-vertical">Vertical wood slats</option>
                <option value="slats-mixed-hv">Outer horizontal, inner vertical</option>
                <option value="slats-mixed-vh">Outer vertical, inner horizontal</option>
              </optgroup>
              <optgroup label="Elements facades">
                <option value="weave">Weave</option>
                <option value="constellation">Constellation</option>
                <option value="tune">Tune</option>
              </optgroup>
            </select>
          </Field>
          {cons.finish !== 'plain' && (
            <Field label="Wood"><WoodSelect value={cons.wood} onChange={(wood) => setCons({ wood })} /></Field>
          )}
          {isSlatFinish(cons.finish) && (
            <>
              <Field label="Slat width"><DimInput value={cons.slatWidth} min={0.125} onChange={(v) => setCons({ slatWidth: v })} /></Field>
              <Field label="Slat spacing"><DimInput value={cons.slatGap} min={0} onChange={(v) => setCons({ slatGap: v })} /></Field>
              <Field label="Sides">
                <select value={cons.sides} onChange={(ev) => setCons({ sides: ev.target.value as ConsoleDesign['sides'] })}>
                  <option value="veneer">Solid veneer</option>
                  <option value="slats">Slats</option>
                </select>
              </Field>
            </>
          )}
          {isFacadeFinish(cons.finish) && (
            <Field label="Pattern scale" hint="1 is the standard size of the facade pattern">
              <input type="number" min={0.5} max={2} step={0.1} value={cons.patternScale} onChange={(ev) => setCons({ patternScale: Math.min(2, Math.max(0.5, parseFloat(ev.target.value) || 1)) })} />
            </Field>
          )}
          <Field label="Plinth height" hint="Recessed black base under the cabinet, counted in the total height. Set 0 and add a console base for a sideboard."><DimInput value={cons.plinth} min={0} onChange={(v) => setCons({ plinth: v })} /></Field>
          <Field label="Top thickness"><DimInput value={cons.topThickness ?? 0.75} min={0.25} onChange={(v) => setCons({ topThickness: v })} /></Field>
          <Field label="Top color">
            <span className="top-color">
              <input type="color" value={cons.topColor ?? item.color} disabled={cons.topColor === null} onChange={(ev) => setCons({ topColor: ev.target.value })} />
              <label className="check" title="Match the body: veneer for wood finishes, body color otherwise">
                <input type="checkbox" checked={cons.topColor === null} onChange={(ev) => setCons({ topColor: ev.target.checked ? null : item.color })} />
                <span>Match</span>
              </label>
            </span>
          </Field>
        </section>
      )}

      {isDoorway && (
        <section>
          <h2>Doorway</h2>
          <Check label="Casing (trim around the opening)" checked={door.casing} onChange={(v) => setDoor({ casing: v })} />
          {door.casing && (
            <Field label="Casing width"><DimInput value={door.casingWidth} min={0.25} onChange={(v) => setDoor({ casingWidth: v })} /></Field>
          )}
          <p className="muted">The opening is cut through the wall; the baseboard stops at the casing. Drag along the wall, or Mirror to copy it to the other side.</p>
          {intruders.length > 0 && (
            <p className="error">In the doorway: {intruders.map((o) => o.name).join(', ')}</p>
          )}
        </section>
      )}

      {isSpeaker && (
        <section>
          <h2>Speaker design</h2>
          <Field label="Placement" hint="On-wall speakers hang on the wall and move freely up, down, and sideways">
            <select value={spk.mount} onChange={(ev) => set(speakerMountPatch(item, ev.target.value as SpeakerDesign['mount'], project.wall))}>
              <option value="floor">Floor or furniture</option>
              <option value="wall">On wall</option>
            </select>
          </Field>
          <Field label="Finish">
            <select value={spk.finish} onChange={(ev) => setSpk({ finish: ev.target.value as SpeakerDesign['finish'] })}>
              <option value="plain">Plain (cabinet color)</option>
              <option value="wood">Wood veneer</option>
            </select>
          </Field>
          {spk.finish === 'wood' && (
            <Field label="Wood"><WoodSelect value={spk.wood} onChange={(wood) => setSpk({ wood })} /></Field>
          )}
          <Check label="Grill cover" checked={spk.grill} onChange={(v) => setSpk({ grill: v })} />
          {spk.grill && (
            <>
              <Field label="Grill color"><input type="color" value={spk.grillColor} onChange={(ev) => setSpk({ grillColor: ev.target.value })} /></Field>
              <Field label="Grill border" hint="Cabinet edge left showing around the grill"><DimInput value={spk.grillBorder} min={0} onChange={(v) => setSpk({ grillBorder: v })} /></Field>
              <Field label="Grill coverage (%)" hint="How far down from the top the grill reaches; the rest shows the cabinet finish">
                <input type="number" min={1} max={100} step={1} value={spk.grillCoverage ?? 100} onChange={(ev) => setSpk({ grillCoverage: Math.min(100, Math.max(1, parseFloat(ev.target.value) || 100)) })} />
              </Field>
            </>
          )}
          {spk.mount !== 'wall' && (
            <Field label="Plinth height" hint="Recessed black base under the cabinet. 0 for none."><DimInput value={spk.plinthHeight} min={0} onChange={(v) => setSpk({ plinthHeight: v })} /></Field>
          )}
        </section>
      )}

      {isStand && (
        <section>
          <h2>Stand</h2>
          <Field label="Base plate thickness"><DimInput value={stand.baseThickness} min={0.125} onChange={(v) => setStand({ baseThickness: v })} /></Field>
          <Field label="Shaft width"><DimInput value={stand.shaftWidth} min={0.25} onChange={(v) => setStand({ shaftWidth: v })} /></Field>
          <Field label="Shaft depth"><DimInput value={stand.shaftDepth} min={0.25} onChange={(v) => setStand({ shaftDepth: v })} /></Field>
          <Field label="Top plate width"><DimInput value={stand.topWidth} min={0.5} onChange={(v) => setStand({ topWidth: v })} /></Field>
          <Field label="Top plate depth"><DimInput value={stand.topDepth} min={0.5} onChange={(v) => setStand({ topDepth: v })} /></Field>
          <Field label="Top plate thickness"><DimInput value={stand.topThickness} min={0.125} onChange={(v) => setStand({ topThickness: v })} /></Field>
          <p className="muted">Drop a speaker over the stand and it sits on the top plate. Releasing either one centers them. Moving the stand carries the speaker; hold Alt/Option while dragging to move it alone.</p>
        </section>
      )}

      {isBase && (
        <section>
          <h2>Base frame</h2>
          <Field label="Member thickness" hint="Width of a frame member as seen from the front"><DimInput value={base.thickness} min={0.25} onChange={(v) => setBase({ thickness: v })} /></Field>
          <Field label="Member depth" hint="Front-to-back depth of the posts and top rails"><DimInput value={base.memberDepth} min={0.25} onChange={(v) => setBase({ memberDepth: v })} /></Field>
          <p className="muted">Drop a console over the base and it rests on top. Releasing either one centers them. Moving the base carries the console; hold Alt/Option while dragging to move it alone.</p>
        </section>
      )}

      {isPanel && (
        <section>
          <h2>Panel design</h2>
          <Field label="Pattern">
            <select value={design.pattern} onChange={(ev) => setDesign({ pattern: ev.target.value as PanelPattern })}>
              <option value="solid">Solid</option>
              <option value="vertical">Slats · vertical</option>
              <option value="horizontal">Slats · horizontal</option>
              <option value="diagonal">Slats · diagonal</option>
            </select>
          </Field>
          {design.pattern === 'diagonal' && (
            <Field label="Direction" hint="Mirror a panel to flip this and form a chevron">
              <select value={design.slatDirection} onChange={(ev) => setDesign({ slatDirection: ev.target.value as SlatDirection })}>
                <option value="up-right">Up to the right ⟋</option>
                <option value="up-left">Up to the left ⟍</option>
              </select>
            </Field>
          )}
          <Field label="Edge banding" hint="Width of the border strip around the front. 0 for none."><DimInput value={design.edgeWidth} min={0} onChange={(v) => setDesign({ edgeWidth: v })} /></Field>
          {design.edgeWidth > 0 && (
            <>
              <Field label="Edge finish">
                <select value={design.edgeFinish} onChange={(ev) => setDesign({ edgeFinish: ev.target.value as PanelDesign['edgeFinish'] })}>
                  <option value="color">Painted color</option>
                  <option value="wood">Wood grain</option>
                </select>
              </Field>
              {design.edgeFinish === 'wood' ? (
                <Field label="Edge wood" hint="Veneers the banding and the panel edges, like a wood frame"><WoodSelect value={design.edgeWood} onChange={(edgeWood) => setDesign({ edgeWood })} /></Field>
              ) : (
                <Field label="Edge color"><input type="color" value={design.edgeColor} onChange={(ev) => setDesign({ edgeColor: ev.target.value })} /></Field>
              )}
            </>
          )}
          {design.pattern !== 'solid' && (
            <>
              <Field label="Slat finish">
                <select value={design.finish} onChange={(ev) => setDesign({ finish: ev.target.value as PanelDesign['finish'] })}>
                  <option value="color">Painted color</option>
                  <option value="wood">Wood grain</option>
                </select>
              </Field>
              {design.finish === 'wood' ? (
                <Field label="Slat wood"><WoodSelect value={design.wood} onChange={(wood) => setDesign({ wood })} /></Field>
              ) : (
                <Field label="Slat color"><input type="color" value={design.slatColor} onChange={(ev) => setDesign({ slatColor: ev.target.value })} /></Field>
              )}
              <Field label="Slat width"><DimInput value={design.slatWidth} min={0.125} onChange={(v) => setDesign({ slatWidth: v })} /></Field>
              <Field label="Slat spacing"><DimInput value={design.slatGap} min={0} onChange={(v) => setDesign({ slatGap: v })} /></Field>
              <Field label="Slat relief" hint="How far the slats stand out from the background"><DimInput value={design.slatRelief} min={0} onChange={(v) => setDesign({ slatRelief: v })} /></Field>
            </>
          )}
        </section>
      )}

      <section>
        <h2>Size</h2>
        <Field label={isStand ? 'Base plate width' : 'Width'}><DimInput value={item.width} min={0.25} onChange={(v) => set({ width: v })} /></Field>
        <Field label="Height"><DimInput value={item.height} min={0.25} onChange={(v) => set({ height: v })} /></Field>
        {!isDoorway && <Field label={isStand ? 'Base plate depth' : 'Depth'}><DimInput value={item.depth} min={0.25} onChange={(v) => set({ depth: v })} /></Field>}
      </section>

      <section>
        <h2>Position</h2>
        <Field label="Center from left"><DimInput value={item.x} onChange={(v) => set({ x: v })} /></Field>
        <Field label="Left edge"><DimInput value={e.left} onChange={(v) => set({ x: v + (item.x - e.left) })} /></Field>
        <Field label="Right edge"><DimInput value={e.right} onChange={(v) => set({ x: v - (e.right - item.x) })} /></Field>
        {isDoorway ? null : floor ? (
          <>
            <Field label="Back from wall" hint="Distance from the wall face to the back of the object"><DimInput value={e.back} min={0} onChange={(v) => set({ z: v + (item.z - e.back) })} /></Field>
            <Field label="Bottom elevation"><DimInput value={item.y} onChange={() => {}} disabled title="Floor items rest on the floor or on the object beneath them" /></Field>
          </>
        ) : (
          <>
            <Field label="Bottom elevation"><DimInput value={item.y} min={0} onChange={(v) => set({ y: v })} /></Field>
            <Field label="Center elevation"><DimInput value={item.y + item.height / 2} onChange={(v) => set({ y: v - item.height / 2 })} /></Field>
            <Field label="Mount gap" hint={isPanel ? 'Space between the wall and the back of the panel' : 'Space between the back of the item and the wall, or a panel behind it'}><DimInput value={item.mountGap} min={0} onChange={(v) => set({ mountGap: v })} /></Field>
          </>
        )}
        {!isDoorway && (
          <Field label="Rotation (°)">
            <input type="number" step={1} value={item.rotation} onChange={(ev) => set({ rotation: parseFloat(ev.target.value) || 0 })} />
          </Field>
        )}
      </section>

      <section>
        <h2>Measurements</h2>
        {conflicts.length > 0 && (
          <p className="error">Overlaps doorway: {conflicts.map((o) => o.name).join(', ')}</p>
        )}
        <dl className="measures">
          <dt>Gap to wall left</dt><dd className={m.leftGap < 0 ? 'bad' : ''}>{formatInches(m.leftGap)}</dd>
          <dt>Gap to wall right</dt><dd className={m.rightGap < 0 ? 'bad' : ''}>{formatInches(m.rightGap)}</dd>
          {m.leftNeighbor && (<><dt>Gap to {m.leftNeighbor.item.name}</dt><dd className={m.leftNeighbor.gap < 0 ? 'bad' : ''}>{formatInches(m.leftNeighbor.gap)}</dd></>)}
          {m.rightNeighbor && (<><dt>Gap to {m.rightNeighbor.item.name}</dt><dd className={m.rightNeighbor.gap < 0 ? 'bad' : ''}>{formatInches(m.rightNeighbor.gap)}</dd></>)}
          <dt>Top elevation</dt><dd>{formatInches(m.top)}</dd>
          <dt>Front from wall</dt><dd>{formatInches(m.front)}</dd>
          <dt>Offset from wall center</dt><dd>{formatInches(item.x - project.wall.width / 2)}</dd>
          {floor && <><dt>Resting on</dt><dd>{m.restingOn ? m.restingOn.name : 'Floor'}</dd></>}
        </dl>
      </section>

      <section>
        <h2>Actions</h2>
        <div className="row buttons">
          <button onClick={() => centerItem(item.id)} title="Center on the wall">Center</button>
          {hasRiders && <button onClick={() => alignWithBase(item.id)} title="Center this under what is resting on it">Center under</button>}
          {onBase && <button onClick={() => alignWithBase(item.id)} title="Center this on what it rests on">Center on {m.restingOn!.type === 'stand' ? 'stand' : 'base'}</button>}
          {isSpeaker && floor && !m.restingOn && <button onClick={() => addStandFor(item.id)} title="Add a stand under this speaker, sized to it">Add stand</button>}
          <button onClick={() => mirrorItem(item.id)} title="Duplicate mirrored across the wall centerline">Mirror</button>
          <button onClick={() => duplicateItem(item.id)}>Duplicate</button>
        </div>
        <div className="row buttons">
          <button className="danger" onClick={() => removeItem(item.id)}>Delete</button>
        </div>
      </section>
    </aside>
  )
}
