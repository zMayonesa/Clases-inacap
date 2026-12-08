import type { Circuit } from '../board/components'
import type { PlanId } from './lessons'

export type Point = [number, number]
export type SymbolKind = 'contact' | 'coil' | 'lamp' | 'switch3' | 'thermal3' | 'motor' | 'drive' | 'terminal' | 'device'
export type Figure = {
  part: string; kind: SymbolKind; x: number; y: number; top: string[]; bottom: string[]; label?: string
}
export type Stroke = { a: string; b: string; via: Point[] }
export type Sheet = {
  layer: 'mando' | 'fuerza'; width: number; height: number; points: Record<string, Point>
  figures: Figure[]; wires: Stroke[]; references: { from: string; to: string; label: string; up?: boolean }[]
}
export const pitch = 74
export class Draft {
  sheet: Sheet
  constructor(layer: Sheet['layer'], width: number, height: number) {
    this.sheet = { layer, width, height, points: {}, figures: [], wires: [], references: [] }
  }
  point(id: string, x: number, y: number) {
    this.sheet.points[id] = [x, y]
    return id
  }
  wire(a: string, b: string, ...via: Point[]) {
    const [x1, y1] = this.sheet.points[a], [x2, y2] = this.sheet.points[b]
    if (!via.length && x1 !== x2 && y1 !== y2) via.push([x2, y1])
    this.sheet.wires.push({ a, b, via })
  }
  symbol(part: string, kind: SymbolKind, x: number, y: number, top: string[], bottom: string[], label?: string) {
    const h = Math.max(top.length, bottom.length) > 1 || kind === 'drive' || kind === 'motor' ? 30 : 24
    top.forEach((p, i) => this.point(part + '.' + p, x + pitch * i, y - h))
    bottom.forEach((p, i) => this.point(part + '.' + p, x + pitch * i, y + h))
    this.sheet.figures.push({ part, kind, x, y, top, bottom, label })
  }
  terminal(part: string, pin: string, x: number, y: number, label: string) {
    this.point(part + '.' + pin, x, y)
    this.sheet.figures.push({ part, kind: 'terminal', x, y, top: [pin], bottom: [], label })
  }
}
function control(c: Circuit): Sheet {
  const has = (id: string) => c.parts.some((p) => p.id === id)
  const rev = has('km2'), star = has('ky'), pump = has('ka')
  const w = star ? 940 : rev || has('signal') || has('vfd') || pump ? 790 : 590
  const d = new Draft('mando', w, 0), x = 120
  const supplyY = 108
  const plus: number[] = [], returns: number[] = []
  function railTap(rail: '+' | '0', at: number) {
    const list = rail === '+' ? plus : returns
    if (!list.includes(at)) list.push(at)
    return d.point('@' + rail + at, at, rail === '+' ? supplyY : 1000)
  }
  function contact(id: string, at: number, y: number, top: string, bottom: string, from: string) {
    d.symbol(id, 'contact', at, y, [top], [bottom])
    d.wire(from, id + '.' + top)
    return id + '.' + bottom
  }
  let lowest = 0
  function load(id: string, at: number, y: number, from: string, lamp = false) {
    const [a, b] = lamp ? ['X1', 'X2'] : ['A1', 'A2']
    d.symbol(id, lamp ? 'lamp' : 'coil', at, y, [a], [b])
    d.wire(from, id + '.' + a)
    d.wire(id + '.' + b, railTap('0', at))
    lowest = Math.max(lowest, y + 72)
  }
  let common = contact('stop', x, 170, '11', '12', railTap('+', x)), last = 170
  if (has('em')) {
    common = contact('em', x, last += 83, '11', '12', common)
    common = contact('fr', x, last += 83, '95', '96', common)
  }
  if (has('sq')) common = contact('sq', x, last += 83, '11', '12', common)
  const branchY = last + 48
  const feed = d.point('@seguro', x, branchY)
  d.wire(common, feed)
  function latch(at: number, y: number, start: string, hold: string, from: string) {
    const upper = d.point('@arriba' + start, at, y - 41)
    d.wire(from, upper)
    const end = contact(start, at, y, '13', '14', upper)
    const lower = d.point('@salida' + start, at, y + 41)
    d.wire(end, lower)
    if (has(hold)) {
      const aux = contact(hold, at + 133, y, '13', '14', upper)
      d.wire(aux, lower, [at + 133, y + 41])
    }
    return lower
  }
  const startY = branchY + (rev ? 144 : 65)
  let forward = feed
  if (rev) forward = contact('lockB', x, branchY + 50, '21', '22', feed)
  const retained = latch(x, startY, 'start', 'hold', forward)
  let busEnd = retained
  if (has('hold') && (star || has('kt'))) {
    const join = d.point('@retencion', x+133, startY+41)
    const tail = d.sheet.wires.find(w => w.a === 'hold.14' && w.b === retained)!
    tail.b = join
    tail.via = []
    d.wire(join, retained)
    busEnd = join
  }
  function branch(at: number) {
    const tap = d.point('@rama'+at, at, startY+41)
    d.wire(busEnd, tap)
    busEnd = tap
    return tap
  }
  load(pump ? 'ka' : 'km', x, startY + 113, retained)
  if (rev) {
    const reverse = contact('lockA', 480, branchY + 50, '21', '22', feed)
    load('km2', 480, startY + 113, latch(480, startY, 'back', 'hold2', reverse))
  }
  if (has('kt')) load('kt', 351, startY + 113, branch(351))
  if (star) {
    for (const [at, timer, lock, coil, top, bottom] of [
      [535, 'before', 'lockd', 'ky', '21', '22'],
      [753, 'after', 'locky', 'kd', '13', '14'],
    ] as const) {
      const t = contact(timer, at, startY + 113, top, bottom, branch(at))
      const k = contact(lock, at, startY + 196, '21', '22', t)
      load(coil, at, startY + 279, k)
    }
  }
  if (has('signal')) {
    const lamp = contact('signal', 568, 170, '13', '14', railTap('+', 568))
    load('lamp', 568, startY + 113, lamp, true)
  }
  if (pump) {
    const permit = contact('ready', 470, branchY + 65, '13', '14', feed)
    const demand = contact('demand', 470, branchY + 148, '13', '14', permit)
    load('km', 470, branchY + 231, demand)
  }
  if (has('vfd')) {
    d.terminal('vfd', 'RUN', 555, 178, 'V1 · RUN')
    const run = contact('enable', 555, 265, '13', '14', 'vfd.RUN')
    d.terminal('vfd', 'COM', 555, 365, 'V1 · COM')
    d.wire(run, 'vfd.COM')
  }
  for (const [r, taps, y, name] of [['+', plus, supplyY, 'G1 · +24 V'], ['0', returns, lowest, 'G1 · 0 V']] as const) {
    d.terminal('ps', r, 39, y, name)
    let previous = 'ps.' + r
    for (const at of taps.sort((a, b) => a - b)) {
      const id = d.point('@' + r + at, at, y)
      d.wire(previous, id)
      previous = id
    }
  }
  d.sheet.height = lowest + 73
  return d.sheet
}
function power(c: Circuit): Sheet {
  const has = (id: string) => c.parts.some((p) => p.id === id)
  const rev = has('km2'), star = has('ky'), broken = !c.wires.some((w) => w.a === 'fr.6' && /^m\.W1?$/.test(w.b))
  const d = new Draft('fuerza', rev || star ? 840 : 584, star ? 836 : 622)
  const x = 189, second = 559, In = ['1', '3', '5'], Out = ['2', '4', '6']
  const triple = (device: string, kind: SymbolKind, at: number, y: number, a = In, b = Out) =>
    d.symbol(device, kind, at, y, a, b)
  const pos = (at: number, i: number) => at + i * pitch
  const tails = (dev: string, pins: string[]) => pins.map((p) => dev + '.' + p)
  const link = (a: string[], b: string[]) => a.forEach((p, i) => d.wire(p, b[i]))
  for (const [i, phase] of ['L1', 'L2', 'L3'].entries()) d.terminal('red', phase, pos(x, i), 112, phase)
  triple('q', 'switch3', x, 180)
  link(tails('red', ['L1', 'L2', 'L3']), tails('q', In))
  const upstream = has('vfd') ? 'vfd' : 'km'
  const top = has('vfd') ? ['R', 'S', 'T'] : In
  const bottom = has('vfd') ? ['U', 'V', 'W'] : Out
  triple(upstream, has('vfd') ? 'drive' : 'switch3', x, 310, top, bottom)
  triple('fr', 'thermal3', x, 435)
  if (rev) {
    triple('km2', 'switch3', second, 310)
    for (let i = 0; i < 3; i++) {
      const tap = d.point('@alimentacion' + i, pos(x, i), 230 + 15 * i)
      d.wire('q.' + Out[i], tap)
      d.wire(tap, 'km.' + In[i])
      d.wire(tap, 'km2.' + In[i])
      const bus = d.point('@motor' + i, pos(x, i), 360 + i * 14)
      d.wire('km.' + Out[i], bus)
      const crossed = [1, 0, 2][i]
      d.wire('km2.' + Out[crossed], bus, [pos(second, crossed), 360 + i * 14])
      d.wire(bus, 'fr.' + In[i])
    }
  } else {
    link(tails('q', Out), tails(upstream, top))
    link(tails(upstream, bottom), tails('fr', In))
  }
  const start = star ? ['U1', 'V1', 'W1'] : ['U', 'V', 'W']
  const end = star ? ['U2', 'V2', 'W2'] : []
  triple('m', 'motor', x, 540, start, end)
  for (let i = 0; i < 3; i++) {
    if (i !== 2 || !broken) d.wire('fr.' + Out[i], 'm.' + start[i])
  }
  if (star) {
    triple('ky', 'switch3', x, 673)
    triple('kd', 'switch3', second, 673)
    for (let i = 0; i < 3; i++) {
      const split = d.point('@final' + i, pos(x, i), 590 + i * 16)
      d.wire('m.' + end[i], split)
      d.wire(split, 'ky.' + In[i])
      d.wire(split, 'kd.' + In[i])
      const starPoint = d.point('@estrella' + i, pos(x, i), 746)
      d.wire('ky.' + Out[i], starPoint)
      if (i) d.wire('@estrella' + (i - 1), starPoint)
      const arrow = d.point('@retorno' + i, pos(second, i), 739)
      d.wire('kd.' + Out[i], arrow)
      const returnsTo = start[(i + 1) % 3]
      d.sheet.references.push({ from: arrow, to: 'm.' + returnsTo, label: 'M1.' + returnsTo })
    }
  }
  return d.sheet
}
export function makeSheets(c: Circuit): Sheet[] {
  return c.parts.some((p) => p.id === 'red') ? [control(c), power(c)] : [control(c)]
}
export function isNC(part: string, circuit: Circuit) {
  const p = circuit.parts.find((v) => v.id === part)
  return !!p && ['stop', 'emergency', 'auxNC', 'limit', 'thermal'].includes(p.kind)
}
export function deviceName(c: Circuit, id: string) {
  const p = c.parts.find((x) => x.id === id)
  return (p?.link && c.parts.find((x) => x.id === p.link)?.tag) || p?.tag || id
}
export function planNumber(id: PlanId, ids: readonly { id: PlanId }[]) {
  return 'AR-' + String(ids.findIndex((entry) => entry.id === id) + 1).padStart(2, '0')
}
