import { useMemo, useRef, useState } from 'react'
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, CircuitBoard, Download, Maximize2, Printer, ScanLine, ZoomIn } from 'lucide-react'
import { library, type Circuit, type Part } from '../board/components'
import { WireTable } from '../board/Schematic'
import { planCircuit, planList, readings, type PlanId } from './lessons'
import { makeSheets, deviceName, planNumber, type Sheet } from './drawing'
import { circuitsNets, projectSheets, sameLayout } from './project'
import { csvTrace, traceTrial, type Sample } from './trials'
import { closed, SheetView } from './SheetView'
import { ConveyorLab } from './ConveyorLab'
import { Head, LinkBtn } from '../ui/common'
import { Quiz } from '../ui/Assess'
import { download, useRecords } from '../ui/hooks'
import { change } from '../core/storage'
import { fmt } from '../core/calculations'
import { emptyWork } from '../core/grading'
import { findLab } from '../content/labs'
import './plans.css'

const home = '#/planos'
const source = 'https://canalplc.blogspot.com/p/cadesimu.html'
const palettes = ['Mando','Motores','Protección','Celda y proceso'] as const
const numberOf = (id: PlanId) => planNumber(id,planList)
export function PlanCatalog() {
  const [group,G] = useState('Todos')
  const matches = planList.filter(p=>group==='Todos' || readings[p.id].group===group)
  return <>
    <Head title="Planos para CADe SIMU" back="#/laboratorios" where="Laboratorio virtual"
      desc="Escoge una maniobra para leer sus contactos, seguir la corriente de mando y reproducir cada conexión en CADe SIMU."/>
    <div className="plan-filter" aria-label="Familia del circuito">{['Todos',...palettes].map(g=>
      <button key={g} aria-pressed={group===g} onClick={()=>G(g)}>{g}</button>)}</div>
    <div className="plan-index">{matches.map(({id,title})=><a className="panel plan-entry" href={'#/plano/'+id} key={id}>
      <div className="plate-signature"><CircuitBoard size={21}/><span>{numberOf(id)}</span></div>
      <div><small>{readings[id].group}</small><h2>{title}</h2>
        <span>{planCircuit(id).parts.some(p=>p.kind==='three')?'Mando y fuerza':'Mando de 24 V'}</span></div>
      <ArrowRight size={18}/></a>)}</div>
    <p className="plan-source">Planos didácticos de la academia. En el programa de escritorio puedes dibujarlos y guardar tu proyecto nativo. <a href={source} target="_blank" rel="noreferrer">Ayuda del autor de CADe SIMU</a></p>
  </>
}
function stateValue(p: Part, frame: Sample) {
  const s=frame.sim
  if (p.kind.startsWith('motor')) return fmt(s.motors[p.id]?.speed || 0,0)+' rpm'
  if (p.kind==='thermal') return s.tripped[p.id]?'Disparado':'Armado'
  if (p.kind==='timer') return (s.coils[p.id]?'Q=1':'Q=0')+' · '+fmt(s.timers[p.id]||0,1)+' s'
  if (p.kind==='lamp') return s.lamps[p.id]?'Encendido':'Apagado'
  if (p.kind==='contactor' || p.kind==='relay') return s.coils[p.id]?'Activa':'Reposo'
  if (p.kind==='drive') return (p.value??50)+' Hz de consigna'
  return closed(p,frame)?'Cerrado':'Abierto'
}
function sampleParts(c:Circuit) {
  return c.parts.filter(p=>['contactor','relay','timer','lamp','thermal','motor','motor6','limit','select'].includes(p.kind))
}
function StageTable({c,frames,index,setIndex}:{c:Circuit;frames:Sample[];index:number;setIndex:(n:number)=>void}) {
  return <div className="table-wrap plan-table" tabIndex={0} role="region" aria-label="Matriz de estados desplazable">
    <table><caption>Estados medidos en cada instante del ensayo</caption><thead><tr><th scope="col">Elemento</th>
      {frames.map((f,i)=><th scope="col" key={i}><button aria-pressed={i===index} aria-label={f.label+' a '+fmt(f.sim.time,1)+' segundos'} onClick={()=>setIndex(i)}>{fmt(f.sim.time,1)} s</button></th>)}
    </tr></thead><tbody>{sampleParts(c).map(p=><tr key={p.id}><th scope="row">{p.tag}</th>
      {frames.map((f,i)=><td className={i===index?'on-sample':''} key={i}>{stateValue(p,f)}</td>)}
    </tr>)}</tbody></table></div>
}
function saveSvg(el:SVGSVGElement, filename:string, sheet:Sheet) {
  const clone=el.cloneNode(true) as SVGSVGElement
  clone.setAttribute('xmlns','http://www.w3.org/2000/svg')
  clone.setAttribute('width',String(sheet.width)); clone.setAttribute('height',String(sheet.height))
  clone.setAttribute('role','img')
  clone.querySelectorAll('[tabindex]').forEach(n=>{n.removeAttribute('tabindex');n.removeAttribute('role')})
  download(filename,new XMLSerializer().serializeToString(clone),'image/svg+xml;charset=utf-8')
}
type Project = {name:string;practice:string;circuit:Circuit}
export function PlanPage({id:raw,slot}:{id:string;slot?:string}) {
  const data=useRecords(), entry=planList.find(p=>p.id===raw)
  if(!entry) return <Head title="Plano no encontrado" back={home} where="Todos los planos"/>
  const project=slot ? data['board:'+slot] as Project|undefined : undefined
  if(slot && slot!==raw && (!project || project.practice!==raw)) return <Head title="Proyecto no disponible en este navegador" back={home} where="Todos los planos" desc="Puedes abrir tu circuito después de importar el respaldo o el proyecto desde el tablero."/>
  return <PlanDetail id={entry.id} title={entry.title} slot={slot} project={project}/>
}
function PlanDetail({id,title,slot,project}:{id:PlanId;title:string;slot?:string;project?:Project}) {
  const [repaired,repair]=useState(false), [page,P]=useState(0), [index,I]=useState(0), [zoom,Z]=useState(0)
  const [inspect,inspectPart]=useState(''), [saved,S]=useState(''), [busy,B]=useState(false)
  const holder=useRef<HTMLDivElement>(null), lesson=readings[id], number=numberOf(id)
  const canonical=useMemo(()=>planCircuit(id,repaired),[id,repaired])
  const c=project?.circuit ?? canonical
  const developed=useMemo(()=>sameLayout(c,canonical) || (id==='diagnostico' && sameLayout(c,planCircuit(id,true))),[c,canonical,id])
  const sheets=useMemo(()=>developed ? makeSheets(c) : projectSheets(c),[developed,c])
  const frames=useMemo(()=>traceTrial(c,id),[c,id]), nets=useMemo(()=>circuitsNets(c),[c])
  const f=frames[Math.min(index,frames.length-1)], current=Math.min(page,Math.max(0,sheets.length-1)), sheet=sheets[current]
  const name=project?.name || title, back=id==='bombeo'?'#/proyecto':'#/tablero/'+id+(slot && slot!==id?'/'+slot:'')
  const work=id==='bombeo'?'proyecto-5':id
  const lab=findLab(id)
  const part=c.parts.find(p=>p.id===inspect) || c.parts.find(p=>p.tag===lesson.focus) || c.parts[0]
  const sheetLabel=(s:Sheet,i:number)=>{
    const count=sheets.filter(x=>x.layer===s.layer).length
    return (s.layer==='mando'?'Mando':'Fuerza')+(count>1?' '+(sheets.slice(0,i+1).filter(x=>x.layer===s.layer).length):'')
  }
  const folio=(i:number)=>(i+1)+'/'+sheets.length
  function changeSheet(n:number) { P(n); holder.current?.scrollTo(0,0) }
  async function record() {
    if(busy) return
    B(true)
    const line=number+' · '+name+' · '+f.label+' · '+fmt(f.sim.time,1)+' s · '+sampleParts(c).map(p=>p.tag+' '+stateValue(p,f)).join(' · ')
    try {
      await change('work:'+work,emptyWork,w=>({...w,state:'En curso',updated:new Date().toISOString(),fields:{...w.fields,results:[w.fields.results,line].filter(Boolean).join('\n')}}))
      S('Medición agregada al informe de la práctica.')
    } catch {S('El registro no pudo guardarse. Puedes descargar el ensayo en CSV.')}
    finally {B(false)}
  }
  return <>
    <Head back={home} where="Todos los planos para CADe SIMU" title={name}
      desc={slot?'Plano del proyecto abierto en el tablero.':'Plano de referencia para construir la maniobra en CADe SIMU.'}/>
    <div className="plan-context"><span>{number} · {lesson.group}</span>
      <a href={back}>{id==='bombeo'?'Abrir estación de bombeo':'Abrir tablero editable'} <ArrowRight size={15}/></a>
      {slot && <a href={'#/plano/'+id}>Consultar plano de referencia</a>}
      {!slot && id!=='bombeo' && <a href={'#/lab/'+id}>Guía de laboratorio</a>}</div>
    {id==='diagnostico' && !slot && <div className="plan-filter" aria-label="Variante de diagnóstico">{['Con avería','Reparado'].map((t,i)=><button key={t} aria-pressed={Number(repaired)===i} onClick={()=>{repair(!!i);S('')}}>{t}</button>)}</div>}
    {!sheets.length ? <section className="panel"><h2>El proyecto está vacío</h2><p>Agrega componentes y cables en el editor para generar sus hojas de conexiones.</p><LinkBtn href={back}>Volver al tablero</LinkBtn></section> : <>
      <section className="panel plan-viewer" aria-label="Plano eléctrico">
        <div className="plan-toolbar">
          <div className="plan-filter" aria-label="Hojas del plano">{sheets.map((s,i)=><button key={i} aria-pressed={i===current} onClick={()=>changeSheet(i)}>{sheetLabel(s,i)}</button>)}</div>
          <div className="plan-zoom"><button aria-label="Ajustar plano a la pantalla" aria-pressed={zoom===1} onClick={()=>Z(1)}><Maximize2 size={17}/></button>
            <button aria-label="Ampliar plano" onClick={()=>Z(zoom===2?0:2)} aria-pressed={zoom===2}><ZoomIn size={18}/></button></div>
        </div>
        <div className="plan-scroll" role="region" aria-label="Lámina desplazable" tabIndex={0} ref={holder}>
          <div style={{width:zoom===1?'100%':zoom===2?'max(100%, '+Math.round(sheet.width*1.4)+'px)':'max(100%, '+Math.round(sheet.width*.85)+'px)'}}>
            <SheetView sheet={sheet} c={c} frame={f} title={name} number={number} folio={folio(current)} selected={part?.link||part?.id} onSelect={inspectPart}/>
          </div>
        </div>
        <div className="plan-key"><span><i className="wire-normal"/>Conductor</span><span><i className="wire-powered"/>Con potencial activo</span><span>● Unión</span><span>○ Borne</span></div>
        <p className="plan-caption">{developed ? 'Toca un símbolo para localizar sus contactos asociados. En un cruce sin punto, los conductores siguen separados.' : 'Plano desarrollado por bornes. Dos flechas con el mismo código N pertenecen al mismo nodo, incluso entre hojas. Un borne sin flecha queda libre.'}</p>
        <div className="plan-reader">
          <label>Componente del plano<select value={part?.id||''} onChange={e=>inspectPart(e.target.value)}>
            {c.parts.map(p=><option key={p.id} value={p.id}>{p.tag} · {library[p.kind].name}</option>)}
          </select></label>
          {part && <div><b>{deviceName(c,part.id)} · {library[part.kind].name}</b><p>{library[part.kind].description}{part.link?' En CADe SIMU usa el mismo nombre que la bobina '+deviceName(c,part.id)+'.':''}</p></div>}
        </div>
        <div className="inline plan-export"><button onClick={()=>{const svg=holder.current?.querySelector('svg');if(svg) saveSvg(svg,number+'-'+id+'-'+sheet.layer+'-'+(current+1)+'.svg',sheet)}}><Download size={16}/>Descargar hoja SVG</button>
          <button onClick={()=>window.print()}><Printer size={16}/>Imprimir planos / PDF</button></div>
      </section>
      <section className="panel plan-trial">
        <h2>Ensayo paso a paso</h2>
        <p>Selecciona una maniobra y observa los contactos en el plano. Cada instante se calcula con el motor eléctrico de la academia y el cableado mostrado.</p>
        <div className="trial-controls"><button aria-label="Instante anterior" disabled={!index} onClick={()=>I(index-1)}><ChevronLeft size={20}/></button>
          <label>Instante de la secuencia<select value={index} onChange={e=>I(Number(e.target.value))}>{frames.map((s,i)=><option key={i} value={i}>{fmt(s.sim.time,1)} s · {s.label}</option>)}</select></label>
          <button aria-label="Instante siguiente" disabled={index===frames.length-1} onClick={()=>I(index+1)}><ChevronRight size={20}/></button></div>
        <div className="trial-readings" aria-live="polite">{sampleParts(c).map(p=><span key={p.id}><small>{p.tag}</small><b>{stateValue(p,f)}</b></span>)}</div>
        <details><summary>Matriz de estados del ensayo</summary><StageTable c={c} frames={frames} index={index} setIndex={I}/></details>
        <div className="inline plan-export"><button onClick={()=>download(number+'-'+id+'-ensayo.csv',csvTrace(c,frames),'text/csv;charset=utf-8')}><Download size={16}/>Descargar ensayo CSV</button>
          <button disabled={busy} onClick={record}><BookOpen size={16}/>Guardar medición en mi informe</button>
          <a href={'#/trabajo/'+work}>Ver informe</a></div><p role="status">{saved}</p>
      </section>
      {id==='cinta' && <ConveyorLab c={c}/>}
      <section className="panel prose"><h2>Cómo dibujarlo en CADe SIMU</h2>
        <p>{lesson.read}</p><ol><li>Abre un esquema nuevo en el programa de escritorio. Inserta las alimentaciones de la hoja y coloca los símbolos de sus bibliotecas.</li>
          <li>{lesson.assemble}</li><li>Une cada borne con la herramienta de conductores. Asigna el mismo nombre a la bobina, sus auxiliares y sus polos. Usa las referencias de la lámina para distinguir dispositivos.</li>
          <li>{lesson.inspect}</li></ol>
        <p>Los números de borne de la academia se leen dentro de cada símbolo. Dos auxiliares del mismo dispositivo pueden tener un marcado distinto en tu biblioteca. Comprueba su función NA o NC y sus conexiones.</p>
        <p>Guarda tu dibujo en el formato nativo desde CADe SIMU. Las hojas SVG y PDF de esta academia sirven como referencia de montaje virtual. <a href={source} target="_blank" rel="noreferrer">Manual del autor</a></p>
      </section>
      <details className="panel"><summary>Lista de bornes y conductores del plano</summary><WireTable c={c}/>
        {!developed && <div className="table-wrap"><table><caption>Identificación de las redes en las hojas</caption><thead><tr><th>Nodo</th><th>Bornes unidos por conductor</th></tr></thead><tbody>{[...new Set(nets.values())].map(net=><tr key={net}><th>{net}</th><td>{[...nets].filter(([,n])=>n===net).map(([v])=>{const [p,t]=v.split('.');return (c.parts.find(x=>x.id===p)?.tag||p)+'.'+t}).join(' · ')}</td></tr>)}</tbody></table></div>}
      </details>
      <Quiz id={'plano-'+id} title="Comprueba tu lectura del plano" items={[{q:lesson.prediction,course:'maquinas',index:lab?.lesson??2}]}/>
      <div className="plan-print print-document">{sheets.map((s,i)=><figure key={i} className={s.width/s.height>1.18?'wide':'tall'}>
        <SheetView c={c} frame={f} sheet={s} title={name} number={number} folio={folio(i)}/></figure>)}</div>
    </>}
  </>
}
