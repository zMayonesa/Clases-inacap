import { useEffect, useState } from 'react'
import { fmt } from '../core/calculations'
import type { Circuit } from '../board/components'
import { beltEnd, beltSpeed, canPick, conveyorStep, newConveyor, pick, pickupEnd, pickupStart } from './conveyor'
import { Readings } from '../ui/common'

export function ConveyorLab({c}:{c:Circuit}) {
  const [s,S]=useState(newConveyor),[run,R]=useState(false),[fault,F]=useState(false),[em,E]=useState(false)
  const cmd={emergency:em,sensorFault:fault}
  useEffect(()=>{
    if(!run) return
    const timer=window.setInterval(()=>S(old=>conveyorStep(c,old,{emergency:em,sensorFault:fault},.1)),100)
    return ()=>clearInterval(timer)
  },[run,c,em,fault])
  const rpm=beltSpeed(c,s), ready=canPick(c,s), lost=s.position!==null && s.position>pickupEnd
  const x=(metres:number)=>36+metres/beltEnd*460
  return <section className="panel conveyor-lab">
    <h2>Celda de alimentación y recogida</h2>
    <p>Pulsa marcha y avanza el reloj. La velocidad del motor desplaza la pieza. SQ1 abre el mando al entrar en la zona de recogida y el eje sigue por inercia. Puedes ordenar la recogida cuando baja de 15 rpm.</p>
    <svg viewBox="0 0 540 160" role="img" aria-label={'Cinta transportadora. '+(s.position===null?'Sin pieza':fmt(s.position,2)+' m')+'. SQ1 '+(s.detected?'activo':'libre')}>
      <rect x={x(pickupStart)} y="46" width={x(pickupEnd)-x(pickupStart)} height="61" fill="var(--accent-bg)" stroke="var(--accent)" strokeDasharray="5 3"/>
      <path d="M24 108H516" stroke="var(--muted)" strokeWidth="4"/>
      <rect x="21" y="110" width="498" height="29" rx="14" fill="var(--soft)" stroke="var(--muted)" strokeWidth="2"/>
      {[36,102,168,234,300,366,432,503].map(cx=><g key={cx} transform={'translate('+cx+' 124) rotate('+(s.sim.motors[Object.keys(s.sim.motors)[0]]?.angle||0)+')'}>
        <circle r="9" fill="none" stroke="var(--muted)"/><path d="M-7 0H7" stroke="var(--accent)"/></g>)}
      <path d={'M'+x(pickupStart)+' 83v-41h-16'} fill="none" stroke={s.detected?'var(--accent)':'var(--muted)'} strokeWidth="3"/>
      <text x={x(pickupStart)-12} y="32" fill="var(--text)">SQ1 · {s.detected?'activo':'libre'}</text>
      {s.position!==null && <g transform={'translate('+x(s.position)+' 107)'}><rect x="-14" y="-30" width="28" height="29" rx="2" fill="#f0ae64"/><path d="M-7 -23L7 -9" stroke="#704515" strokeWidth="2"/></g>}
      <text x="24" y="49" fill="var(--muted)">Entrada</text>
    </svg>
    <Readings items={[[ 'Pieza', s.position===null?'Retirada':fmt(s.position,2)+' m'],['Eje',fmt(rpm,0)+' rpm'],['Recogidas',String(s.picked)],['Reloj',fmt(s.sim.time,1)+' s']]}/>
    <p role="status">{lost?'La pieza rebasó la zona de recogida. Comprueba el sensor y el mando antes de reiniciar.':ready?'Pieza detenida en posición. La recogida está habilitada.':s.position===null?'Transferencia completada. Puedes cargar otra pieza.':s.detected?'SQ1 detecta la pieza. Espera la parada del eje.':'La pieza espera la orden o avanza hacia SQ1.'}</p>
    <div className="inline">
      <button onClick={()=>S(old=>conveyorStep(c,conveyorStep(c,old,{...cmd,march:true},0),cmd,0))}>Pulso de marcha S1</button>
      <button onClick={()=>R(!run)} aria-pressed={run}>{run?'Pausar cinta':'Ejecutar reloj de cinta'}</button>
      <button disabled={run} onClick={()=>S(old=>conveyorStep(c,old,cmd,1))}>Avanzar cinta 1 s</button>
      <button disabled={!ready} onClick={()=>S(old=>pick(c,old,cmd))}>Retirar pieza</button>
      <button disabled={s.position!==null} onClick={()=>S(old=>conveyorStep(c,{...old,position:0},cmd,0))}>Cargar siguiente pieza</button>
    </div>
    <div className="inline">
      <button aria-pressed={em} onClick={()=>{E(!em);S(old=>conveyorStep(c,old,{...cmd,emergency:!em},0))}}>{em?'Liberar emergencia de cinta':'Activar emergencia de cinta'}</button>
      <label><input type="checkbox" checked={fault} onChange={e=>{const f=e.target.checked;F(f);S(old=>conveyorStep(c,old,{...cmd,sensorFault:f},0))}}/> Simular SQ1 sin detección</label>
      <button onClick={()=>{R(false);F(false);E(false);S(newConveyor())}}>Reiniciar celda</button>
    </div>
    <details><summary>Modelo de la cinta</summary><p>Longitud de 1,20 m. A 1440 rpm se desplaza a 0,26 m/s, sin patinamiento. SQ1 detecta entre 0,80 y 1,08 m. La recogida representa la señal de transferencia de una pinza. La práctica modela el transporte y su mando eléctrico.</p></details>
  </section>
}
