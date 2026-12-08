import type { Circuit } from '../board/components'
import { initial, step, type Inputs, type Simulation } from '../board/engine'
import { planCircuit, type PlanId } from './lessons'

export type Sample = { label: string; sim: Simulation; active: Record<string, boolean>; load: number }
export function traceTrial(c: Circuit, id: PlanId): Sample[] {
  const guide = planCircuit(id)
  const ref = (name: string) => {
    const model = guide.parts.find((x) => x.id === name)
    return c.parts.find((x) => x.id === name && x.kind === model?.kind)?.id ??
      c.parts.find((x) => x.kind === model?.kind && x.tag === model?.tag)?.id
  }
  const input: Inputs = { active: {}, load: 1 }
  function set(name: string, active: boolean) {
    const key = ref(name)
    if (key) input.active[key] = active
  }
  let sim = initial()
  const frames: Sample[] = []
  function sample(label: string, seconds: number) {
    for (let i = 0; i < Math.round(seconds * 10); i++) sim = step(c, sim, input, .1)
    frames.push({ label, sim, active: { ...input.active }, load: input.load })
  }
  set('demand', true)
  sample('Reposo', .1)
  if (ref('q')) {
    set('q', true)
    sample('Cerrar QF', .1)
  }
  set('start', true)
  sample('Pulsar S1', .2)
  set('start', false)
  sample('Soltar S1', .3)
  if (id === 'tiempo' || id === 'estrella') {
    sample('Antes de 3 s', 1.5)
    sample('Después de 3 s', 2)
  } else if (id === 'inversion' || id === 'enclavamiento') {
    set('back', true)
    sample('Intentar S2 en avance', .2)
    set('back', false)
    set('stop', true)
    sample('Parar hasta reposo', 7)
    set('stop', false)
    set('back', true)
    sample('Pulsar S2', .2)
    set('back', false)
    sample('Marcha inversa', 4)
  } else if (id === 'termico') {
    sample('Régimen', 5)
    input.load = 2.2
    sample('Carga al 220 %', .4)
    sample('Disparo de FR', 7)
    input.load = 1
    const fr = ref('fr')
    input.reset = fr ? [fr] : []
    sample('Rearmar FR', .1)
    delete input.reset
  } else if (id === 'emergencia') {
    sample('En marcha', 4)
    set('em', true)
    sample('Accionar SE', .1)
    set('em', false)
    sample('Liberar SE', 2)
  } else if (id === 'mando') {
    sample('En marcha', 4)
    set('q', false)
    sample('Abrir QF', .3)
  } else if (id === 'cinta' || id === 'bombeo') {
    sample('En marcha', 4)
    const isCell = id === 'cinta'
    set(isCell ? 'sq' : 'demand', isCell)
    sample(isCell ? 'Accionar SQ1' : 'Retirar demanda', .2)
    set(isCell ? 'sq' : 'demand', !isCell)
    sample(isCell ? 'Liberar SQ1' : 'Restituir demanda', 1)
  } else if (c.parts.some((p) => p.kind.startsWith('motor'))) sample('Tras 4 s', 4)
  set('stop', true)
  sample('Pulsar S0', .2)
  return frames
}
function channels(c: Circuit) {
  return c.parts.filter((p) => ['contactor', 'relay', 'timer', 'lamp', 'thermal', 'motor', 'motor6'].includes(p.kind))
}
export function csvTrace(c: Circuit, frames: Sample[]) {
  const parts = channels(c)
  // CSV con comillas y separador local, también para referencias escritas por el usuario.
  const cell = (value: string | number) => {
    const s = String(value)
    return '"' + (/^[=+@\-]/.test(s) && typeof value === 'string' ? "'" : '') + s.replaceAll('"', '""') + '"'
  }
  const heading = ['Tiempo (s)', 'Maniobra', 'Carga (%)', ...parts.map((p) => p.tag + (p.kind.startsWith('motor') ? ' (rpm)' : p.kind === 'thermal' ? ' (disparo)' : ' (salida)'))]
  const rows = frames.map(({ sim, label, load }) => [Number(sim.time.toFixed(2)), label, Math.round(load * 100), ...parts.map((p) =>
    p.kind.startsWith('motor') ? Number((sim.motors[p.id]?.speed || 0).toFixed(1)) :
    Number(!!(p.kind === 'thermal' ? sim.tripped[p.id] : p.kind === 'lamp' ? sim.lamps[p.id] : sim.coils[p.id])) )])
  return '\uFEFF' + [heading, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')
}
