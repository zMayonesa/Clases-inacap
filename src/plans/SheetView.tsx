import { useId } from 'react'
import type { Circuit, Part } from '../board/components'
import { library } from '../board/components'
import { Nodes } from '../board/engine'
import { deviceName, isNC, pitch, type Figure, type Sheet } from './drawing'
import type { Sample } from './trials'

const ink = '#243744', paper = '#fffef8', energized = '#a8361c'
const vectorStyle = `
.cad-sheet-art { background:#fffef8; color:#243744; font:14px Arial,sans-serif }
.cad-sheet-art text { fill:#243744; font-family:Arial,sans-serif }
.cad-sheet-art .rule {fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.cad-sheet-art .tag {font-size:16px;font-weight:700;paint-order:stroke;stroke:#fffef8;stroke-width:4px;stroke-linejoin:round}
.cad-sheet-art .pin-num {font:12px monospace;fill:#495a62;paint-order:stroke;stroke:#fffef8;stroke-width:3px}
.cad-sheet-art .minor {font-size:12px;fill:#42605e}
.cad-sheet-art .folio {font:12px monospace;fill:#3a5c57}
.cad-sheet-art .selected-box,.cad-sheet-art .part-unit:focus-visible .touch-box {fill:#e2f2eb;stroke:#167760;stroke-width:1.5;stroke-dasharray:5 3}
.cad-sheet-art .part-unit[role=button] {cursor:pointer}
`
export function closed(p: Part, frame: Sample) {
  const { sim, active } = frame
  switch (p.kind) {
    case 'stop': case 'emergency': case 'limit': return !active[p.id]
    case 'start': case 'select': return !!active[p.id]
    case 'auxNO': return !!sim.coils[p.link || '']
    case 'auxNC': return !sim.coils[p.link || '']
    case 'breaker': case 'isolator': return !!active[p.id] && !sim.tripped[p.id]
    case 'fuse': case 'rcd': case 'thermal': return !sim.tripped[p.id]
    case 'timer': return (sim.timers[p.id] || 0) > 0
    case 'lamp': return !!sim.lamps[p.id]
    case 'motor': case 'motor6': return !!sim.motors[p.id]?.target
    default: return !!sim.coils[p.id]
  }
}
function terminalMarks(f: Figure, sheet: Sheet) {
  return [...f.top, ...f.bottom].map(pin => {
    const [x,y] = sheet.points[f.part + '.' + pin]
    return <g key={pin}><circle cx={x} cy={y} r="2.7" fill={paper} stroke="currentColor" strokeWidth="1.5" />
      <text className="pin-num" textAnchor="end" x={x-8} y={y + (f.top.includes(pin) ? -2 : 10)}>{pin}</text></g>
  })
}
function DrawSymbol({ f, p, c, frame, sheet, selected, onSelect }: {
  f: Figure; p: Part; c: Circuit; frame: Sample; sheet: Sheet; selected?: string; onSelect?: (id: string) => void
}) {
  const { x, y, kind } = f, tag = deviceName(c, p.id), n = Math.max(f.top.length, f.bottom.length), span = (n-1)*pitch
  const straight = closed(p, frame), coil = kind === 'coil', contact = kind === 'contact', poles = kind === 'switch3' || kind === 'thermal3'
  const active = contact ? (isNC(p.id, c) ? !straight : straight) : (p.kind === 'thermal' ? !!frame.sim.tripped[p.id] : straight)
  const selectedDevice = (p.link || p.id) === selected
  const descriptor = kind === 'contact' && p.kind === 'thermal' ? 'Contacto térmico' : coil && p.kind === 'contactor' ? 'Bobina' : poles && p.kind === 'contactor' ? 'Polos de fuerza' : library[p.kind].name
  const normal = isNC(p.id,c) ? 'NC' : 'NA'
  const point = (dx: number, dy: number) => (x + dx) + ' ' + (y + dy)
  const baseLine = (dx1: number, dy1: number, dx2: number, dy2: number) => <line x1={x+dx1} y1={y+dy1} x2={x+dx2} y2={y+dy2} className="rule" />
  const h = n > 1 || kind === 'motor' || kind === 'drive' ? 30 : 24
  const value = p.kind === 'timer' && coil ? (p.value ?? 3) + ' s · TON' : p.kind === 'drive' && kind==='drive' ? (p.value ?? 50) + ' Hz' : ''
  return <g className="part-unit" data-component={p.id} data-role={kind} data-active={active ? '1':'0'}
    role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined}
    aria-label={onSelect ? tag + ' · ' + descriptor + ' (' + p.tag + ')' : undefined}
    onClick={onSelect && (()=>onSelect(p.id))}
    onKeyDown={onSelect && ((e)=>{if(e.key==='Enter' || e.key===' '){e.preventDefault();onSelect(p.id)}})}
    style={{color: active ? energized : ink}}>
    <title>{tag + ' · ' + descriptor}</title>
    <rect className={selectedDevice ? 'selected-box' : 'touch-box'} x={x-23} y={y-26} width={span+48} height="52" rx="4" fill="transparent" />
    {kind === 'terminal' ? <>
      <circle cx={x} cy={y} r="4" stroke="currentColor" strokeWidth="2" fill={paper}/>
      <text x={x} y={y-11} className="folio" textAnchor={f.part==='ps' ? 'start':'middle'}>{f.label}</text>
    </> : <>
      {contact && <>
        {baseLine(0,-24,0,-10)}{baseLine(0,10,0,24)}
        <path className="rule" d={'M'+point(0,10)+' L'+point(straight ? 0 : -15,-10)}/>
        <circle cx={x} cy={y-10} r="2.2" fill="currentColor" />
        {['start','stop','select','emergency','limit'].includes(p.kind) &&
          <path className="rule" strokeDasharray="2 3" d={'M'+point(-9,0)+' h-14'}/>}
        {(p.kind==='start'||p.kind==='stop') && baseLine(-23,-6,-23,6)}
        {p.kind==='emergency' && <path className="rule" d={'M'+point(-22,-8)+' q-12 8 0 16 z'}/>}
        {p.kind==='limit' && <circle cx={x-23} cy={y-2} r="4" stroke="currentColor" fill={paper}/>}
        {c.parts.some((v)=>v.id===p.link && v.kind==='timer') && <path d={'M'+point(-18,-8)+'q12 8 0 16'} className="rule"/>}
      </>}
      {coil && <>{baseLine(0,-24,0,-15)}{baseLine(0,15,0,24)}
        <rect x={x-13} y={y-15} width="26" height="30" stroke="currentColor" strokeWidth="2.2" fill={active ? '#ffe7d5' : paper}/>
        {p.kind==='timer' && <path d={'M'+point(-7,-9)+'h14l-14 18h14z'} className="rule"/>}</>}
      {kind==='lamp' && <>{baseLine(0,-24,0,-14)}{baseLine(0,14,0,24)}
        <circle cx={x} cy={y} r="14" stroke="currentColor" strokeWidth="2.2" fill={active ? '#ffd66a' : paper}/>
        <path className="rule" d={'M'+point(-9,-9)+'l18 18 M'+point(9,-9)+'l-18 18'}/></>}
      {poles && <>
        {kind==='switch3' && <path d={'M'+point(0,2)+'h'+span} stroke="currentColor" fill="none" strokeDasharray="4 4"/>}
        {f.top.map((pin,i) => <g key={pin} transform={'translate('+i*pitch+' 0)'}>
          {baseLine(0,-30,0,-11)}{baseLine(0,11,0,30)}
          {kind==='thermal3' ? <><rect x={x-8} y={y-13} width="16" height="26" stroke="currentColor" strokeWidth="1.8" fill={paper}/>
            <path className="rule" d={'M'+point(0,-12)+'v7h-4v10h4v7'}/></> :
            <><path className="rule" d={'M'+point(0,11)+'L'+point(straight?0:-13,-11)}/>
            {['breaker','isolator'].includes(p.kind) && <path className="rule" d={'M'+point(-5,-16)+'l10 10m0 -10l-10 10'}/>}</>}
        </g>)}</>}
      {kind==='motor' && <>
        <rect x={x-20} y={y-23} width={span+40} height="46" rx="10" fill={paper} stroke="currentColor" strokeWidth="2"/>
        {f.top.map((pin,i)=><g key={pin} transform={'translate('+i*pitch+' 0)'}>{baseLine(0,-30,0,-23)}
          {f.bottom.length>0 && <>{baseLine(0,-23,0,-11)}<path className="rule" d={'M'+point(0,-11)+'q15 3 0 7q15 3 0 7q15 3 0 7v13'}/>{baseLine(0,23,0,30)}</>}</g>)}
        {!f.bottom.length && <text textAnchor="middle" className="tag" x={x+span/2} y={y+6}>M 3~</text>}</>}
      {(kind==='drive'||kind==='device') && <>
        <rect x={x-19} y={y-18} width={span+38} height="36" rx="3" stroke="currentColor" strokeWidth="2" fill={paper}/>
        {f.top.map((pin,i)=><g key={pin}>{baseLine(i*pitch,-h,i*pitch,-18)}</g>)}
        {f.bottom.map((pin,i)=><g key={pin}>{baseLine(i*pitch,18,i*pitch,h)}</g>)}
        <text x={x+span/2} y={y+5} textAnchor="middle" className="folio">{kind==='drive'?'~ / ~':library[p.kind].glyph}</text></>}
      {terminalMarks(f, sheet)}
      <text className="tag" x={poles||kind==='motor'||kind==='drive'||kind==='device' ? x-34 : x+24}
        textAnchor={poles||kind==='motor'||kind==='drive'||kind==='device'?'end':'start'} y={y-1}>{tag}</text>
      {contact && <text className="minor" x={x+25} y={y+15}>{normal}{p.link && p.tag!==tag ? ' · '+(p.id==='hold'||p.id==='hold2'?'retención':p.id==='enable'?'RUN':p.id==='signal'?'piloto':p.id==='ready'?'permiso':'aux.') : ''}</text>}
      {value && <text className="minor" x={kind==='drive'?x-34:x+24} textAnchor={kind==='drive'?'end':'start'} y={y+17}>{value}</text>}
    </>}
  </g>
}
export function SheetView({sheet, c, frame, title, number, folio, selected, onSelect}: {
  sheet: Sheet; c: Circuit; frame: Sample; title: string; number: string; folio: string
  selected?: string; onSelect?: (id:string)=>void
}) {
  const uid=useId(), {width, height} = sheet
  const nodes=new Nodes(), ends=new Map<string,number>(), pins=new Map(c.parts.map(p=>[p.id,p]))
  for (const w of c.wires) nodes.join(w.a,w.b)
  for (const {a,b} of sheet.wires) {
    nodes.join(a,b)
    ends.set(a,(ends.get(a)||0)+1); ends.set(b,(ends.get(b)||0)+1)
  }
  for(const r of sheet.references) nodes.join(r.from,r.to)
  const liveWires=new Set(frame.sim.live)
  const liveRoots=new Set(c.wires.filter(w=>liveWires.has(w.id)).map(w=>nodes.root(w.a)))
  return <svg xmlns="http://www.w3.org/2000/svg" className="cad-sheet-art" role={onSelect?'group':'img'}
    aria-labelledby={uid} viewBox={'0 0 '+width+' '+height} data-layer={sheet.layer}>
    <title id={uid}>{title} · circuito de {sheet.layer} · {frame.label}</title>
    <desc>Los puntos llenos indican empalmes. Un cruce sin punto conserva los circuitos separados. Los bornes se identifican junto al símbolo y en la lista de conexiones.</desc>
    <style>{vectorStyle}</style>
    <rect width={width} height={height} fill={paper}/><rect x="11" y="11" width={width-22} height={height-22} fill="none" stroke="#8a9e99"/>
    <text x="28" y="35" className="folio">{number} / {sheet.layer.toUpperCase()}</text>
    <text x="28" y="59" className="tag">{title.length>51?title.slice(0,48)+'…':title}</text>
    <text x={width-26} y="35" textAnchor="end" className="folio">HOJA {folio}</text>
    <line x1="12" x2={width-12} y1="74" y2="74" stroke="#8a9e99"/>
    {sheet.wires.map((w,i)=>{
      const p=[sheet.points[w.a],...w.via,sheet.points[w.b]].map(v=>v.join(',')).join(' ')
      const live=liveRoots.has(nodes.root(w.a))
      return <g key={i} data-wire="" data-live={live ? '1':'0'}><polyline points={p} fill="none" stroke={paper} strokeWidth="6"/>
        <polyline points={p} fill="none" stroke={live?energized:ink} strokeWidth={live?2.8:2} strokeLinejoin="round"/></g>
    })}
    {[...ends].filter(([,degree])=>degree>=3).map(([id])=><circle key={id} cx={sheet.points[id][0]} cy={sheet.points[id][1]} r="4"
      fill={liveRoots.has(nodes.root(id))?energized:ink}/>)}
    {sheet.figures.map((f,i)=><DrawSymbol key={i} f={f} c={c} p={pins.get(f.part)!} frame={frame} sheet={sheet} selected={selected} onSelect={onSelect}/>)}
    {sheet.references.map(r=>{
      const [x,y]=sheet.points[r.from], sign=r.up?-1:1
      return <g key={r.from}><path d={'M'+(x-4)+' '+(y-5*sign)+'l4 '+(5*sign)+'l4 '+(-5*sign)} fill="none" stroke={ink} strokeWidth="2"/>
        <text x={x} y={y+(r.up?-9:17)} textAnchor="middle" className="folio">{r.label}</text></g>
    })}
    <line x1="12" x2={width-12} y1={height-41} y2={height-41} stroke="#8a9e99"/>
    <text x="27" y={height-22} className="folio">{frame.label} · {frame.sim.time.toFixed(1)} s</text>
    <text x={width-26} y={height-22} textAnchor="end" className="folio">ACADEMIA AR</text>
  </svg>
}
