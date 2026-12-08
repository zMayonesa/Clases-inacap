import { library, type Circuit, type Part, type Wire } from '../board/components'
import { Nodes } from '../board/engine'
import { Draft, pitch, type Figure, type Sheet, type SymbolKind } from './drawing'

export function sameLayout(a: Circuit, reference: Circuit) {
  if (a.parts.length !== reference.parts.length || a.wires.length !== reference.wires.length) return false
  const parts = new Map(reference.parts.map((p) => [p.id, p]))
  if (a.parts.some((p) => parts.get(p.id)?.kind !== p.kind || parts.get(p.id)?.link !== p.link)) return false
  const key = (w: Wire) => [w.layer, ...[w.a, w.b].sort()].join('|')
  const wires = new Set(reference.wires.map(key))
  return a.wires.every((w) => wires.has(key(w)))
}
export function circuitsNets(c: Circuit) {
  const graph = new Nodes()
  for (const w of c.wires) graph.join(w.a, w.b)
  const names = new Map<string, string>()
  const pins = new Map<string, string>()
  for (const pin of [...new Set(c.wires.flatMap((w) => [w.a, w.b]))].sort()) {
    const key = graph.root(pin)
    if (!names.has(key)) names.set(key, 'N' + String(names.size + 1).padStart(2, '0'))
    pins.set(pin, names.get(key)!)
  }
  return pins
}
type Piece = Pick<Figure, 'kind' | 'top' | 'bottom'> & { part: Part; layer: Sheet['layer'] }
function representations(c: Circuit) {
  const pieces: Piece[] = []
  for (const part of c.parts) {
    const kind = part.kind
    function add(shape: SymbolKind, top: string[], bottom: string[], layer?: Sheet['layer']) {
      const pins = new Set([...top, ...bottom].map((p) => part.id + '.' + p))
      const wires = c.wires.filter((w) => pins.has(w.a) || pins.has(w.b))
      pieces.push({ part, kind: shape, top, bottom, layer: layer ?? (wires.some((w) => w.layer === 'fuerza') ? 'fuerza' : 'mando') })
    }
    if (kind === 'contactor' || kind === 'thermal' || kind === 'breaker' || kind === 'isolator') {
      if (kind === 'contactor') add('coil', ['A1'], ['A2'], 'mando')
      if (kind === 'thermal') add('contact', ['95'], ['96'], 'mando')
      add(kind === 'thermal' ? 'thermal3' : 'switch3', ['1', '3', '5'], ['2', '4', '6'], 'fuerza')
    } else if (kind === 'drive') {
      add('drive', ['R', 'S', 'T'], ['U', 'V', 'W'], 'fuerza')
      add('device', ['RUN'], ['COM'], 'mando')
    } else if (kind === 'motor' || kind === 'motor6') {
      add('motor', kind === 'motor' ? ['U', 'V', 'W'] : ['U1', 'V1', 'W1'], kind === 'motor' ? [] : ['U2', 'V2', 'W2'], 'fuerza')
    } else if (kind === 'three') add('device', [], ['L1', 'L2', 'L3'], 'fuerza')
    else if (kind === 'dc' || kind === 'mono') add('device', [], library[kind].pins)
    else if (kind === 'rcd') add('device', ['L', 'N'], ['Ls', 'Ns'])
    else if (kind === 'limit') add('device', ['11'], ['12', '14'])
    else {
      const [a, b] = library[kind].pins
      const shape = kind === 'lamp' ? 'lamp' : ['timer', 'relay'].includes(kind) ? 'coil' :
        ['auxNO', 'auxNC', 'start', 'stop', 'emergency', 'select'].includes(kind) ? 'contact' : 'device'
      add(shape, [a], [b])
    }
  }
  return pieces
}
// Las flechas con el mismo código designan un único nodo eléctrico, incluso entre hojas.
export function projectSheets(c: Circuit): Sheet[] {
  const codes = circuitsNets(c), pieces = representations(c), sheets: Sheet[] = []
  for (const layer of ['mando', 'fuerza'] as const) {
    const subset = pieces.filter((p) => p.layer === layer)
    for (let offset = 0; offset < subset.length; offset += 6) {
      const batch = subset.slice(offset, offset + 6)
      const d = new Draft(layer, 930, 145 + Math.ceil(batch.length / 2) * 194)
      batch.forEach(({ part, kind, top, bottom }, index) => {
        const x = 155 + (index % 2) * 445, y = 187 + Math.floor(index / 2) * 194
        d.symbol(part.id, kind, x, y, top, bottom)
        for (const [pins, sign] of [[top, -1], [bottom, 1]] as const) {
          pins.forEach((pin, i) => {
            const name = part.id + '.' + pin, net = codes.get(name)
            if (!net) return
            const arrow = d.point('@ext-' + name, x + i * pitch, y + sign * 67)
            d.wire(name, arrow)
            d.sheet.references.push({ from: arrow, to: '@red-' + net, label: net, up: sign < 0 })
          })
        }
      })
      sheets.push(d.sheet)
    }
  }
  return sheets
}
