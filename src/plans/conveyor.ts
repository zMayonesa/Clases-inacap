import { initial, step, type Simulation } from '../board/engine'
import type { Circuit } from '../board/components'

export const pickupStart = .80, pickupEnd = 1.08, beltEnd = 1.20
export type Conveyor = { position: number | null; sim: Simulation; picked: number; detected: boolean }
export type Controls = { march?: boolean; stop?: boolean; emergency?: boolean; sensorFault?: boolean }
export const newConveyor = (): Conveyor => ({ position: 0, sim: initial(), picked: 0, detected: false })
function devices(c: Circuit) {
  const byTag = (tag: string, fallback: string) => c.parts.find((p) => p.tag === tag)?.id ?? fallback
  return { motor: byTag('M1','m'), limit: byTag('SQ1','sq'), q: byTag('QF','q'), start: byTag('S1','start'), stop: byTag('S0','stop'), em: byTag('SE','em') }
}
export function beltSpeed(c: Circuit, state: Conveyor) {
  return state.sim.motors[devices(c).motor]?.speed || 0
}
export function conveyorStep(c: Circuit, state: Conveyor, cmd: Controls, dt: number): Conveyor {
  // Integra con pasos cortos para detectar el borde de una pieza incluso al avanzar un segundo.
  if (dt > .1) {
    const ticks = Math.ceil(dt / .1)
    let next = state
    for (let i=0;i<ticks;i++) next=conveyorStep(c,next,cmd,dt/ticks)
    return next
  }
  const d=devices(c), detect=(x: number|null)=> x!==null && x>=pickupStart && x<=pickupEnd && !cmd.sensorFault
  const inputs={active:{[d.q]:true,[d.limit]:detect(state.position),[d.start]:!!cmd.march,[d.stop]:!!cmd.stop,[d.em]:!!cmd.emergency},load:1}
  let sim=step(c,state.sim,inputs,dt)
  const rpm=sim.motors[d.motor]?.speed || 0
  const position=state.position===null ? null : Math.max(0,Math.min(beltEnd,state.position+dt*.26*(beltSpeed(c,state)+rpm)/(2*1440)))
  const detected=detect(position)
  if(detected !== inputs.active[d.limit]) {
    inputs.active[d.limit]=detected
    sim=step(c,sim,inputs,0)
  }
  return { ...state,position,detected,sim }
}
export function canPick(c: Circuit,state: Conveyor) {
  return state.position!==null && state.position>=pickupStart && state.position<=pickupEnd && Math.abs(beltSpeed(c,state))<15
}
export function pick(c: Circuit,s: Conveyor,cmd: Controls) {
  return canPick(c,s) ? conveyorStep(c,{...s,position:null,picked:s.picked+1},cmd,0) : s
}
