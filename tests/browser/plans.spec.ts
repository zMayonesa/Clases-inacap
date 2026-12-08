import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { planList } from '../../src/plans/lessons'

test('Los quince planos se abren y la maniobra estrella exporta sus hojas y su ensayo', async ({page})=>{
  await page.goto('./#/planos')
  await expect(page.locator('.plan-entry')).toHaveCount(planList.length)
  for(const entry of planList){
    await page.goto('./#/plano/'+entry.id)
    await expect(page.locator('main h1')).toHaveText(entry.title)
    await expect(page.locator('.plan-scroll svg')).toHaveAttribute('data-layer','mando')
  }
  await page.goto('./#/plano/estrella')
  await page.getByRole('button',{name:'Fuerza',exact:true}).click()
  await page.getByLabel('Instante de la secuencia').selectOption('5')
  await expect(page.locator('.plan-scroll [data-component="kd"]')).toHaveAttribute('data-active','1')
  const event=page.waitForEvent('download')
  await page.getByRole('button',{name:'Descargar hoja SVG'}).click()
  const svg=await readFile((await (await event).path())!,'utf8')
  expect(svg).toContain('M1.V1')
  const csv=page.waitForEvent('download')
  await page.getByRole('button',{name:'Descargar ensayo CSV'}).click()
  expect(await readFile((await (await csv).path())!,'utf8')).toContain('Después de 3 s')
  await page.getByRole('button',{name:'Guardar medición en mi informe'}).click()
  await expect(page.getByText('Medición agregada al informe de la práctica.')).toBeVisible()
  await page.emulateMedia({media:'print'})
  await expect(page.locator('.plan-print figure')).toHaveCount(2)
  expect((await page.pdf({preferCSSPageSize:true})).subarray(0,4).toString()).toBe('%PDF')
})
test('La cinta mueve una pieza, detecta la posición y espera una orden tras la recogida',async({page})=>{
  await page.goto('./#/plano/cinta')
  const cell=page.locator('.conveyor-lab')
  await cell.getByRole('button',{name:'Pulso de marcha S1'}).click()
  const tick=cell.getByRole('button',{name:'Avanzar cinta 1 s'})
  for(let i=0;i<10;i++) await tick.click()
  await cell.getByRole('button',{name:'Retirar pieza'}).click()
  await cell.getByRole('button',{name:'Cargar siguiente pieza'}).click()
  await tick.click()
  await expect(cell.getByRole('img')).toHaveAccessibleName(/0 m.*libre/)
})
