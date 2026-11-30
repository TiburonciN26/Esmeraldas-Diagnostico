// Una visita tiene 1 o 2 "aplicaciones" (ej. baño de color y después
// rayitos), en el orden en que se hicieron. La 1 vive en las columnas de
// siempre de la visita; la 2, junta como JSON en la columna "aplicacion2"
// (vacía = una sola aplicación, que es como quedan los registros viejos).
// Toda aplicación lleva al menos una fórmula propia.

import { TIPO_SOLO_RAIZ, TIPOS_SOLO_MEDIOS, TIPO_TRES_MODOS } from '../data/constants'
import { calcularVisibilidad } from './visitaLogic'
import { normalizarFormula, errorDeFormula } from './formula'

const CAMPOS_RAIZ = ['formulaRaiz', 'oxidanteRaiz', 'onzasRaiz', 'tiempoRaiz', 'amonioRaiz']
const CAMPOS_MEDIOS = [
  'formulaMediosAPuntas',
  'oxidanteMediosAPuntas',
  'onzasMediosAPuntas',
  'tiempoMediosAPuntas',
  'amonioMediosAPuntas',
]
export const CAMPOS_APLICACION = [
  'tipoAplicacion',
  'decoloracionEtapa',
  ...CAMPOS_RAIZ,
  ...CAMPOS_MEDIOS,
]

// Filtros para los campos numéricos: lo que no es número no llega a
// escribirse. Las onzas admiten un decimal ("1.5" o "1,5").
export const soloEnteros = (valor) => valor.replace(/\D/g, '')

export function soloDecimal(valor) {
  const [entero, ...resto] = valor.replace(/[^\d.,]/g, '').split(/[.,]/)
  if (!resto.length) return entero
  return `${entero || '0'}${valor.match(/[.,]/)[0]}${resto.join('')}`
}

const ES_ENTERO = /^\d+$/
const ES_DECIMAL = /^\d+([.,]\d+)?$/

function tomarCampos(origen) {
  const out = {}
  for (const campo of CAMPOS_APLICACION) out[campo] = String(origen?.[campo] ?? '')
  return out
}

function tieneFormula(ap) {
  return Boolean(ap.formulaRaiz?.trim() || ap.formulaMediosAPuntas?.trim())
}

// Raíz y medios a puntas llevan la misma preparación: es "una sola fórmula
// para todo". El tiempo no cuenta, porque puede ser distinto en cada zona.
// Onzas y amonio sí: si difirieran y se tomaran como una sola, al guardar
// los de la raíz pisarían a los de medios a puntas.
export function mismaFormulaEnAmbas(ap) {
  return Boolean(
    ap.formulaRaiz.trim() &&
      CAMPOS_RAIZ.every((campo, i) => campo === 'tiempoRaiz' || ap[campo] === ap[CAMPOS_MEDIOS[i]])
  )
}

// Aplicación en blanco para el formulario. Lo que no está en
// CAMPOS_APLICACION es estado del formulario y no se guarda.
export function aplicacionVacia() {
  return {
    ...tomarCampos({}),
    formulaUnica: false,
    modoBanio: 'unica',
    segundoTiempo: false,
    tintesOcultos: {},
  }
}

// La aplicación 2 guardada en la visita, o null si no tiene.
export function leerAplicacion2(visita) {
  if (!visita?.aplicacion2) return null
  try {
    const datos = JSON.parse(visita.aplicacion2)
    return datos && typeof datos === 'object' ? tomarCampos(datos) : null
  } catch {
    return null
  }
}

// Lista de aplicaciones de una visita guardada (1 o 2).
export function aplicacionesDeVisita(visita) {
  const primera = tomarCampos(visita)
  const segunda = leerAplicacion2(visita)
  return segunda ? [primera, segunda] : [primera]
}

// "Baño de color + Rayitos" — para el historial y el detalle.
export function nombreTipos(visita) {
  return aplicacionesDeVisita(visita)
    .map((ap) => ap.tipoAplicacion)
    .filter(Boolean)
    .join(' + ')
}

// Estado de los botones de modo a partir de los datos guardados. "datos" son
// los campos de una aplicación ya cargados (al editar o al precargar).
function inferirBotones(ap) {
  const coincidenRaizYMedios = mismaFormulaEnAmbas(ap)

  // "Baño de color" se infiere mirando qué campos tienen contenido. 'raiz'
  // ya no tiene botón: queda solo para registros que se guardaron así (o
  // con raíz y medios distintos), para no alterar ni perder sus datos.
  if (ap.tipoAplicacion === TIPO_TRES_MODOS && tieneFormula(ap)) {
    let modoBanio = 'raiz'
    if (coincidenRaizYMedios) modoBanio = 'unica'
    else if (ap.formulaMediosAPuntas.trim() && !ap.formulaRaiz.trim()) modoBanio = 'medios'
    return { formulaUnica: false, modoBanio }
  }

  const flexible =
    ap.tipoAplicacion !== TIPO_SOLO_RAIZ &&
    !TIPOS_SOLO_MEDIOS.includes(ap.tipoAplicacion) &&
    ap.tipoAplicacion !== TIPO_TRES_MODOS
  return { formulaUnica: flexible && coincidenRaizYMedios, modoBanio: 'unica' }
}

// Aplicaciones listas para el formulario. Sin visita de origen (alta sin
// historial) arranca con una sola, en blanco.
export function aplicacionesParaFormulario(visita) {
  if (!visita) return [aplicacionVacia()]
  return aplicacionesDeVisita(visita).map((datos) => {
    const ap = { ...datos, ...inferirBotones(datos), tintesOcultos: {} }
    // Con una sola fórmula, "tiempoMediosAPuntas" es el segundo tiempo y es
    // opcional: si es igual al de la raíz no se muestra, para que al cambiar
    // el tiempo principal no quede el viejo en las puntas.
    const { unaParaTodo } = derivarFormula(ap)
    if (unaParaTodo && ap.tiempoMediosAPuntas === ap.tiempoRaiz) ap.tiempoMediosAPuntas = ''
    ap.segundoTiempo = unaParaTodo && ap.tiempoMediosAPuntas !== ''
    return ap
  })
}

// Qué filas de fórmula se ven y qué campos usa la principal, según el tipo
// de aplicación y los botones de modo.
export function derivarFormula(ap) {
  const vis = calcularVisibilidad(ap)
  // "Baño de color" tiene su propio selector de 3 modos (raiz/medios/unica);
  // Rayitos/Mechas/Iluminación siempre usan "única"; el resto de los tipos
  // flexibles usan el selector de 2 (formulaUnica).
  const esBanioColor = ap.tipoAplicacion === TIPO_TRES_MODOS
  const modoSoloRaiz = vis.soloRaiz || (esBanioColor && ap.modoBanio === 'raiz')
  const modoSoloMedios = vis.soloMedios || (esBanioColor && ap.modoBanio === 'medios')
  const modoUnica =
    vis.formulaUnicaFija || (esBanioColor ? ap.modoBanio === 'unica' : ap.formulaUnica)
  // La fila de medios a puntas APARTE solo existe para los tipos flexibles,
  // y solo si no se activó "única".
  const mostrarMediosAparte =
    vis.mediosBloque && !esBanioColor && !vis.formulaUnicaFija && !ap.formulaUnica
  // Una sola fórmula que cubre raíz y puntas: admite un segundo tiempo.
  const unaParaTodo = modoUnica && !modoSoloRaiz && !modoSoloMedios
  return {
    vis,
    esBanioColor,
    modoSoloRaiz,
    modoSoloMedios,
    modoUnica,
    unaParaTodo,
    mostrarMediosAparte,
  }
}

// Errores de una aplicación. Los campos condicionales solo se exigen
// mientras están a la vista.
export function validarAplicacion(ap) {
  const e = {}
  const { vis, modoSoloMedios, mostrarMediosAparte, unaParaTodo } = derivarFormula(ap)
  if (!ap.tipoAplicacion) e.tipoAplicacion = 'Elegí un tipo de aplicación.'
  const exigirLleno = (campo) => {
    if (!ap[campo].trim()) e[campo] = 'Este campo es obligatorio.'
  }
  // Atrapa registros viejos con texto, que llegan precargados sin pasar por
  // el filtro de escritura. Un campo vacío no se marca acá.
  const exigirNumero = (campo, formato = ES_ENTERO) => {
    const valor = ap[campo].trim()
    if (valor && !formato.test(valor)) e[campo] = 'Solo números.'
  }

  if (vis.decoloracion) {
    exigirLleno('decoloracionEtapa')
    exigirNumero('decoloracionEtapa')
  }

  const exigir = ([formula, oxidante, onzas, tiempo, amonio]) => {
    const errorFormula = errorDeFormula(ap[formula])
    if (errorFormula) e[formula] = errorFormula
    for (const campo of [oxidante, tiempo]) exigirLleno(campo)
    exigirNumero(oxidante)
    exigirNumero(onzas, ES_DECIMAL)
    exigirNumero(tiempo)
    if (!ap[amonio]) e[amonio] = 'Elegí si lleva amonio.'
  }
  if (unaParaTodo && ap.segundoTiempo) exigirNumero('tiempoMediosAPuntas')
  // La fila principal siempre se pide (raíz, o medios a puntas si es "solo
  // medios"); la de medios aparte, solo cuando de verdad hay dos.
  exigir(modoSoloMedios ? CAMPOS_MEDIOS : CAMPOS_RAIZ)
  if (mostrarMediosAparte) exigir(CAMPOS_MEDIOS)
  return e
}

// Antes de guardar, vacía los campos ocultos para no persistir datos que
// "no aplican".
export function limpiarAplicacion(ap) {
  const { vis, modoSoloRaiz, modoSoloMedios, modoUnica } = derivarFormula(ap)
  const limpia = tomarCampos(ap)
  limpia.formulaRaiz = normalizarFormula(limpia.formulaRaiz)
  limpia.formulaMediosAPuntas = normalizarFormula(limpia.formulaMediosAPuntas)
  if (!vis.decoloracion) limpia.decoloracionEtapa = ''
  const vaciar = (campos) => campos.forEach((campo) => (limpia[campo] = ''))
  if (modoSoloRaiz) vaciar(CAMPOS_MEDIOS)
  else if (modoSoloMedios) vaciar(CAMPOS_RAIZ)
  else if (modoUnica) {
    // Una sola fórmula para todo el cabello: se guarda igual en ambos lados,
    // salvo el tiempo de las puntas si se agregó uno propio. Sin el segundo
    // tiempo a la vista, lo que haya quedado ahí no se guarda.
    const tiempoPuntas = ap.segundoTiempo ? limpia.tiempoMediosAPuntas.trim() : ''
    CAMPOS_RAIZ.forEach((campo, i) => (limpia[CAMPOS_MEDIOS[i]] = limpia[campo]))
    if (tiempoPuntas) limpia.tiempoMediosAPuntas = tiempoPuntas
  }
  return limpia
}

// Los campos de aplicaciones tal como se mandan al backend.
export function camposParaGuardar(apps) {
  const [primera, segunda] = apps.map(limpiarAplicacion)
  return { ...primera, aplicacion2: segunda ? JSON.stringify(segunda) : '' }
}
