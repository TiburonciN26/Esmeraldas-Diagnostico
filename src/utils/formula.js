// Una fórmula son 1 o 2 tintes, cada uno con gramos y tono. Se guarda como
// texto en la columna de siempre ("30gr 6.5 + 30gr 5.65"), así el backend,
// el historial y el detalle no cambian.

export const MAX_TINTES = 2
const MAX_DIGITOS = 3

// Si se puede seguir escribiendo en gramos o tono: hasta 3 cifras, sin
// contar el punto decimal ("120", "6.5", "5.65").
export function cabeEnTinte(valor) {
  const cifras = valor.replace(/\D/g, '').length
  return cifras < MAX_DIGITOS || (cifras === MAX_DIGITOS && !/[.,]$/.test(valor))
}

// "30gr 6.5", y también como se escribía a mano: "30 g 6.5", "30 grs. 6,5".
// Los dos números son opcionales para poder representar uno a medio llenar.
const TINTE = /^\s*(\d+(?:[.,]\d*)?)?\s*(?:gramos|grs|gr|g)\.?\s*(\d+(?:[.,]\d*)?)?\s*$/i

const tinteVacio = (t) => !t.gramos && !t.tono

// Los tintes de un texto guardado, o null si es una fórmula escrita
// libremente que no entra en esta estructura.
export function leerFormula(texto) {
  if (!texto.trim()) return [{ gramos: '', tono: '' }]
  const partes = texto.split('+')
  if (partes.length > MAX_TINTES) return null
  const tintes = partes.map((parte) => {
    const m = parte.match(TINTE)
    return m && { gramos: m[1] || '', tono: m[2] || '' }
  })
  return tintes.every(Boolean) ? tintes : null
}

// Mientras se escribe, un segundo tinte vacío queda como "… + gr": así el
// propio texto recuerda que está abierto.
export function escribirFormula(tintes) {
  if (tintes.length === 1 && tinteVacio(tintes[0])) return ''
  return tintes.map((t) => `${t.gramos}gr ${t.tono}`.trim()).join(' + ')
}

// Forma final para guardar: sin tintes vacíos. El texto libre queda igual.
export function normalizarFormula(texto) {
  const tintes = leerFormula(texto)
  if (!tintes) return texto
  const llenos = tintes.filter((t) => !tinteVacio(t))
  return llenos.length ? escribirFormula(llenos) : ''
}

// Mensaje de error de un campo fórmula, o null si está bien. El texto libre
// de visitas anteriores se acepta tal cual.
export function errorDeFormula(texto) {
  if (!normalizarFormula(texto)) return 'Este campo es obligatorio.'
  const llenos = (leerFormula(texto) || []).filter((t) => !tinteVacio(t))
  if (llenos.some((t) => !t.gramos || !t.tono)) return 'Faltan los gramos o el tono.'
  // Un número a medio escribir, como "6."
  if (llenos.some((t) => /[.,]$/.test(t.gramos) || /[.,]$/.test(t.tono))) {
    return 'Hay un número incompleto.'
  }
  return null
}
