import test from 'node:test'
import assert from 'node:assert/strict'
import { library, type Circuit } from '../src/board/components'
import { Nodes } from '../src/board/engine'
import { planCircuit, planList } from '../src/plans/lessons'
import { makeSheets, type Sheet } from '../src/plans/drawing'
import { circuitsNets, projectSheets, sameLayout } from '../src/plans/project'
import { csvTrace, traceTrial } from '../src/plans/trials'

function checkTopology(c: Circuit, sheets: Sheet[]) {
  const drawn = new Nodes(), terminals = new Set<string>(), expected = new Nodes()
  for (const s of sheets) {
    for (const f of s.figures) {
      const p = c.parts.find((p) => p.id === f.part)!
      for (const pin of [...f.top, ...f.bottom]) {
        assert.ok(library[p.kind].pins.includes(pin))
        terminals.add(f.part + '.' + pin)
      }
    }
    for (const w of s.wires) {
      drawn.join(w.a,w.b)
      let last = s.points[w.a]
      for (const point of [...w.via,s.points[w.b]]) {
        assert.ok(point && last && (point[0]===last[0] || point[1]===last[1]), 'Trazo ortogonal '+w.a+' / '+w.b)
        last=point
      }
    }
    for (const link of s.references) drawn.join(link.from,link.to)
  }
  for (const w of c.wires) {
    assert.ok(terminals.has(w.a) && terminals.has(w.b), 'Falta un borne de '+w.a+' / '+w.b)
    expected.join(w.a,w.b)
  }
  for (const a of terminals) for (const b of terminals)
    assert.equal(drawn.root(a)===drawn.root(b),expected.root(a)===expected.root(b), a+' / '+b)
}
for (const {id} of planList) test('Equivalencia eléctrica de las hojas de '+id, () => {
  const c=planCircuit(id)
  checkTopology(c,makeSheets(c))
  checkTopology(c,projectSheets(c))
})
test('Fase abierta, reparación, cable libre y proyectos propios conservan su topología', () => {
  const broken=planCircuit('diagnostico'), fixed=planCircuit('diagnostico',true)
  checkTopology(fixed,makeSheets(fixed))
  assert.equal(sameLayout(broken,fixed),false)
  assert.equal(traceTrial(broken,'diagnostico').some(f=>f.sim.motors.m.target),false)
  assert.ok(traceTrial(fixed,'diagnostico').some(f=>f.sim.motors.m.speed>1000))
  const newCircuit=structuredClone(fixed)
  newCircuit.wires.push({id:'otra',a:'q.2',b:'m.W',layer:'fuerza'})
  assert.equal(sameLayout(newCircuit,fixed),false)
  assert.equal(circuitsNets(newCircuit).get('q.2'),circuitsNets(newCircuit).get('m.W'))
  checkTopology(newCircuit,projectSheets(newCircuit))
  assert.deepEqual(projectSheets({parts:[],wires:[]}),[])
  const allKinds = { parts: Object.entries(library).map(([kind, def], i) => ({id:'p'+i,kind:kind as keyof typeof library,tag:def.glyph,x:0,y:0})),wires:[] }
  const symbols=projectSheets(allKinds).flatMap((sheet)=>sheet.figures)
  for (const p of allKinds.parts) assert.deepEqual(new Set(symbols.filter(f=>f.part===p.id).flatMap(f=>[...f.top,...f.bottom])),new Set(library[p.kind].pins))
})
test('Secuencias del plano muestran resultados medidos y exportables', () => {
  const star=planCircuit('estrella'), trace=traceTrial(star,'estrella')
  assert.equal(trace.find(f=>f.label==='Antes de 3 s')?.sim.motors.m.mode,'Estrella')
  assert.equal(trace.find(f=>f.label==='Después de 3 s')?.sim.motors.m.mode,'Triángulo')
  assert.ok(trace.every(f=>!(f.sim.coils.ky && f.sim.coils.kd)))
  assert.match(csvTrace(star,trace),/M1 \(rpm\)/)
  const pump=traceTrial(planCircuit('bombeo'),'bombeo')
  const drop=pump.find(f=>f.label==='Retirar demanda')!
  assert.ok(drop.sim.coils.ka && !drop.sim.coils.km)
  const over=traceTrial(planCircuit('termico'),'termico')
  assert.ok(over.find(f=>f.label==='Disparo de FR')?.sim.tripped.fr)
})
