import { practices, template, type PracticeId } from '../board/practices'
import { stationCircuit } from '../core/station'
import { choose, type Question } from '../content/schema'

export type PlanId = PracticeId | 'bombeo'
type Reading = {
  group: 'Mando' | 'Motores' | 'Protección' | 'Celda y proceso'
  focus: string
  read: string
  assemble: string
  inspect: string
  prediction: Question
}
export const readings: Record<PlanId, Reading> = {
  pulso: {
    group: 'Mando', focus: 'KA', read: 'Recorre el camino de +24 V a 0 V. S0 conduce en reposo. S1 necesita presión para completar el trayecto hasta A1.',
    assemble: 'Coloca la fuente continua, el pulsador de paro NC, el de marcha NA y la bobina KA. Cablea 11–12 en serie con 13–14 y lleva A2 al retorno.',
    inspect: 'Mantén S1 y después suéltalo. Si KA continúa activa, busca un puente alrededor de S1.',
    prediction: choose('Al soltar S1 con S0 en reposo, ¿qué ocurre con KA?', ['Queda retenida', 'Pierde la alimentación', 'Invierte la polaridad'], 1, 'S1 abre el único camino hacia A1. En este circuito no hay contacto auxiliar en paralelo.'),
  },
  retencion: {
    group: 'Mando', focus: 'KM1', read: 'La corriente de mando puede llegar a A1 por S1 o por el auxiliar KM1. Ambas ramas nacen después de S0 y se reúnen antes de la bobina.',
    assemble: 'Dibuja la bobina KM1 y un contacto auxiliar NA también llamado KM1. Motiva por qué el puente de retención empieza en la salida 12 del paro.',
    inspect: 'Suelta S1 antes de pulsar S0. El primer gesto mantiene KM1 y el segundo la libera.',
    prediction: choose('¿Dónde debe comenzar la rama de retención?', ['Antes de S0', 'En el retorno de A2', 'Después de S0'], 2, 'S0 debe cortar tanto la marcha inicial como la alimentación por el auxiliar.'),
  },
  directo: {
    group: 'Motores', focus: 'KM1', read: 'La bobina KM1 aparece en mando y sus tres polos en fuerza. Las bobinas nominales de esta práctica son de 24 V. La red de fuerza es de 400 V entre líneas.',
    assemble: 'Dibuja los tres caminos L1/L2/L3 por QF, KM1 y FR hacia U/V/W. En otra zona monta el paro, la protección y la retención. Asigna KM1 a la bobina y a sus contactos.',
    inspect: 'Comprueba que los tres polos cierran juntos. Registra la velocidad inmediatamente después de marchar y cuatro segundos más tarde.',
    prediction: choose('¿Qué magnitud tarda en alcanzar su valor de régimen al cerrar KM1?', ['La velocidad del eje', 'El número de fases', 'El número de pares de polos'], 0, 'El campo aparece al aplicar las tres fases. La inercia hace que el eje acelere gradualmente.'),
  },
  mando: {
    group: 'Motores', focus: 'QF', read: 'G1 alimenta la bobina y G2 entrega energía al motor. Sigue ambas fuentes por separado y localiza el único elemento que une sus funciones por accionamiento, KM1.',
    assemble: 'Haz el circuito de mando con su fuente de 24 V. Cablea aparte QF y los tres polos. El interruptor QF de este ejercicio actúa exclusivamente en fuerza.',
    inspect: 'Con KM1 retenido abre QF. Observa la bobina, la alimentación del motor y la caída gradual de las rpm.',
    prediction: choose('Con KM1 retenido, ¿qué sucede al abrir solamente QF?', ['Cae la alimentación de G1', 'KM1 continúa activo y el motor pierde el campo', 'Se invierte la secuencia de fases'], 1, 'La rama de mando conserva 24 V. QF abre los tres conductores de fuerza.'),
  },
  inversion: {
    group: 'Motores', focus: 'KM2', read: 'KM1 conserva el orden de las líneas. KM2 intercambia las dos primeras fases antes de FR. Los cruces de líneas sin punto mantienen conductores independientes.',
    assemble: 'Alimenta ambos contactores desde QF. En el ramal KM2 lleva 2 a FR.3, 4 a FR.1 y 6 a FR.5. Dibuja los dos retenedores y los auxiliares NC cruzados.',
    inspect: 'Ordena avance, paro y, con el eje detenido, retroceso. Anota el signo de la velocidad en cada régimen.',
    prediction: choose('¿Qué cambio eléctrico invierte el giro?', ['Intercambiar dos fases', 'Intercambiar las tres cíclicamente', 'Subir la frecuencia manteniendo la secuencia'], 0, 'Permutar dos fases invierte la sucesión del campo. Una permutación cíclica conserva su sentido.'),
  },
  enclavamiento: {
    group: 'Protección', focus: 'KM2', read: 'El NC de KM2 está en la rama de KM1. El NC de KM1 está en la de KM2. Cada contacto impide que la orden contraria alcance su bobina.',
    assemble: 'Identifica con KM1 el auxiliar NC situado delante de S2 y con KM2 el que está delante de S1. Mantén la retención de cada rama después de su enclavamiento.',
    inspect: 'Mientras KM1 esté retenido, pulsa S2 y lee ambas bobinas. Para cambiar de sentido libera primero la retención con S0.',
    prediction: choose('Con KM1 retenido, ¿qué impide el cierre de KM2 al pulsar S2?', ['El piloto', 'El deslizamiento del motor', 'El NC de KM1 en la segunda rama'], 2, 'El contacto 21–22 asociado a KM1 abre la alimentación de A1 de KM2.'),
  },
  estrella: {
    group: 'Motores', focus: 'KMY', read: 'KM1 alimenta los principios U1, V1 y W1. KMY reúne los tres finales en un punto común. KMD los reconecta a los principios de otras bobinas. Sigue las flechas de reenvío en fuerza.',
    assemble: 'Usa motor de seis bornes. Une 2–4–6 de KMY. En KMD devuelve 2 a V1, 4 a W1 y 6 a U1. Ajusta KT a 3 s y coloca los NC de KMD y KMY en las ramas opuestas.',
    inspect: 'Observa antes y después de 3 s. KMY cae y KMD toma el relevo. El modelo usa conmutación lógica ideal y la aplicación industrial requiere validar los tiempos de transición.',
    prediction: choose('Al cumplirse el retardo, ¿qué pareja debe quedar energizada?', ['KMY y KMD', 'KM1 y KMD', 'KT y KMY como únicos actuadores'], 1, 'KM1 mantiene la línea. El NC temporizado abre la estrella y el NA habilita triángulo con su enclavamiento.'),
  },
  tiempo: {
    group: 'Mando', focus: 'KT', read: 'La bobina de KT recibe tensión en paralelo con KM1. El contacto NA temporizado de otra rama se cierra después de tres segundos de alimentación continua.',
    assemble: 'Elige retardo a la conexión, ajusta 3 s y asigna KT tanto al temporizador como a su contacto temporizado. Conecta H1 por X1–X2.',
    inspect: 'Observa el piloto antes y después del retardo. En el tablero, pulsa paro antes de 3 s y comprueba que el siguiente intento comienza de cero.',
    prediction: choose('Si paras a los 2 s y vuelves a marchar, ¿cuánto espera H1?', ['1 s', 'Se enciende de inmediato', '3 s completos'], 2, 'El TON de la práctica se reinicia al desaparecer la alimentación de su entrada.'),
  },
  piloto: {
    group: 'Mando', focus: 'H1', read: 'La rama de H1 empieza en el positivo y pasa por un auxiliar de KM1. El piloto informa del estado del contactor incluso después de soltar S1.',
    assemble: 'Usa un auxiliar NA para retención y otro NA para señalización. Ambos llevan el nombre KM1 en CADe SIMU. Conecta el segundo en serie con H1.',
    inspect: 'Compara S1 y H1 después de soltar marcha. El pulsador vuelve a reposo mientras el piloto sigue encendido.',
    prediction: choose('En este plano H1 encendida confirma…', ['La posición del auxiliar de KM1', 'Que el eje tiene exactamente 1440 rpm', 'Que las tres fases llegan al motor'], 0, 'H1 está alimentada por el auxiliar. La velocidad y la tensión de fuerza necesitan medidas propias.'),
  },
  termico: {
    group: 'Protección', focus: 'FR', read: 'FR observa la corriente por sus tres vías de fuerza. Su NC 95–96 pertenece al mismo relé y está antes de la retención. Cuando dispara, abre el permiso de marcha.',
    assemble: 'Inserta el relé térmico tripolar en fuerza y el contacto auxiliar NC FR en mando. En el tablero interno eleva la carga al 220 % después de llegar al régimen.',
    inspect: 'Anota qué cae al disparar. Baja la carga, rearma FR y verifica que todavía hace falta S1 para arrancar.',
    prediction: choose('¿Qué provoca el rearme de FR después de disparar?', ['Arranca siempre', 'Restituye el permiso y espera otra marcha', 'Invierte el giro'], 1, 'Al disparar se liberó KM1 y se abrió su auxiliar de retención. Restablecer 95–96 solo vuelve a habilitar la rama.'),
  },
  emergencia: {
    group: 'Protección', focus: 'SE', read: 'SE es un NC enclavado antes de las ramas de marcha. Su apertura interrumpe la retención. Esta maniobra educativa representa la lógica de parada de un solo canal.',
    assemble: 'Coloca la seta NC en serie con S0 y FR. La liberación manual restituye el contacto. Separa esa acción de la nueva orden de marcha.',
    inspect: 'En régimen actúa SE. Libérala sin pulsar S1. Observa bobina abierta y velocidad decreciente por inercia.',
    prediction: choose('¿Qué debe suceder al liberar SE?', ['El motor arranca para recuperar tiempo', 'Se puentea FR', 'El circuito queda disponible y espera S1'], 2, 'La memoria eléctrica se perdió al caer KM1. Liberar la seta no cierra el auxiliar de retención.'),
  },
  variador: {
    group: 'Motores', focus: 'V1', read: 'R/S/T son entradas de red. U/V/W son salidas de frecuencia ajustable. El mando cierra únicamente el contacto seco entre RUN y COM del variador.',
    assemble: 'Identifica los bornes equivalentes de la biblioteca disponible. Ajusta 25 Hz. Si tu edición carece de ese bloque, realiza el ensayo cuantitativo en el tablero interno y dibuja su interfaz con bornes etiquetados.',
    inspect: 'Con dos pares de polos calcula 60 × 25 / 2 = 750 rpm síncronas. El modelo de la academia aplica 4 % de deslizamiento y llega a 720 rpm.',
    prediction: choose('Con 25 Hz y dos pares de polos, la velocidad síncrona es…', ['750 rpm', '720 rpm', '1500 rpm'], 0, 'nₛ = 60 f / p = 750 rpm. Las 720 rpm son la estimación del eje bajo el deslizamiento del modelo.'),
  },
  diagnostico: {
    group: 'Protección', focus: 'M1', read: 'La plantilla deja sin conductor la entrada W del motor. Compara los tres caminos desde FR y verifica qué referencias siguen energizadas aunque el eje esté detenido.',
    assemble: 'Reproduce primero el conductor abierto. Prueba marcha. Reconecta FR.6 con M1.W y repite con las demás condiciones idénticas.',
    inspect: 'Cambia entre «Con avería» y «Reparado». Compara la misma orden y las rpm. Para corregir tu tablero guarda el conductor en el editor.',
    prediction: choose('Si KM1 retiene y M1.W está al aire, ¿qué distingue la avería?', ['No llega 24 V a A1', 'El eje no forma campo trifásico en el modelo', 'Hay inversión correcta'], 1, 'El lazo de mando está cerrado. Sin tres fases distintas el modelo no genera campo giratorio.'),
  },
  cinta: {
    group: 'Celda y proceso', focus: 'SQ1', read: 'Una pieza llega al punto de recogida. El final de carrera SQ1 abre 11–12, cae KM1 y se detiene el accionamiento. La recogida libera el sensor para el siguiente ciclo.',
    assemble: 'Dibuja el NC de SQ1 antes de la retención. En CADe SIMU acciona manualmente el final de carrera para representar la llegada de la pieza. En la celda virtual la propia posición acciona SQ1.',
    inspect: 'Frena con la pieza frente a SQ1. Retira la pieza y verifica que la siguiente espera. Si puenteas SQ1 en tu proyecto, detecta la pérdida de parada.',
    prediction: choose('Al retirar la pieza que accionaba SQ1, ¿qué orden inicia el siguiente avance?', ['El mero cierre de SQ1', 'Una nueva marcha por S1', 'El disparo de FR'], 1, 'La llegada abrió SQ1 y rompió la retención. El contacto vuelve a cerrar, pero KM1 necesita otra orden.'),
  },
  bombeo: {
    group: 'Celda y proceso', focus: 'KA1', read: 'KA1 memoriza la habilitación. Su auxiliar y LIC-101 gobiernan KM1. Así el control de nivel puede parar y reanudar el bombeo mientras siga presente el permiso.',
    assemble: 'Nombra KA1 a la bobina de permiso y a sus dos contactos. Cablea el contacto de demanda LIC-101 en serie con el segundo auxiliar y KM1. En el proyecto integrador, la demanda se calcula con umbrales de 30 y 70 L.',
    inspect: 'Abre LIC-101 con KA1 retenido. KM1 cae y KA1 se mantiene. Vuelve a cerrar demanda y observa que la bomba arranca mientras se conserva el permiso.',
    prediction: choose('Cuando el estanque alcanza 70 L, ¿qué estado corresponde?', ['KA1 habilitado y KM1 abierto', 'KM1 retenido por S1 directamente', 'FR disparado'], 0, 'LIC-101 retira demanda al alcanzar el límite superior. No se pierde el permiso KA1.'),
  },
}
export const planList: { id: PlanId; title: string }[] = [
  ...practices.map(([id, title]) => ({ id, title })),
  { id: 'bombeo', title: 'Estación de bombeo por nivel' },
]
export function planCircuit(id: PlanId, repaired = false) {
  return id === 'bombeo' ? stationCircuit() : template(id === 'diagnostico' && repaired ? 'directo' : id)
}
