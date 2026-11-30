import { useLayoutEffect, useRef, useState } from 'react'

const DURACION_MS = 320
const CURVA = 'cubic-bezier(0.4, 0, 0.2, 1)'

// Muestra u oculta su contenido deslizando la altura (o el ancho, con
// "horizontal"). Solo anima cuando "abierto" cambia: lo que ya viene
// abierto al montarse (p. ej. editar una visita con dos aplicaciones)
// aparece directo.
//
// Al cerrar sigue mostrando el último contenido que tuvo abierto, así el
// padre puede borrar sus datos en el acto sin cortar la animación.
//
// Tiene que ir dentro de un contenedor flex (en columna, o en fila con
// "horizontal"): el "gap" de ese contenedor se anima junto con el tamaño,
// para que no quede un salto al aparecer o desaparecer.
export default function Plegable({ abierto, horizontal = false, children }) {
  const [presente, setPresente] = useState(abierto)
  const ref = useRef(null)
  const animacionRef = useRef(null)
  const anteriorRef = useRef(abierto)
  const contenidoRef = useRef(children)
  if (abierto) contenidoRef.current = children
  if (abierto && !presente) setPresente(true)

  useLayoutEffect(() => {
    if (anteriorRef.current === abierto) return
    anteriorRef.current = abierto
    const el = ref.current
    if (!el) return

    const medida = horizontal ? 'width' : 'height'
    const [antes, despues] = horizontal
      ? ['marginLeft', 'marginRight']
      : ['marginTop', 'marginBottom']
    // El margen negativo compensa el gap mientras el tamaño es 0. Va del
    // lado en el que hay un hermano (el primer hijo no tiene gap antes).
    const margen = el.previousElementSibling ? antes : despues
    const estiloPadre = getComputedStyle(el.parentElement)
    const gap = parseFloat(horizontal ? estiloPadre.columnGap : estiloPadre.rowGap) || 0
    const cerrado = { [medida]: '0px', opacity: 0, [margen]: `${-gap}px` }
    const abiertoDel = () => ({
      [medida]: `${horizontal ? el.offsetWidth : el.offsetHeight}px`,
      opacity: 1,
      [margen]: '0px',
    })

    // Si se interrumpe a mitad de camino, arranca desde donde está.
    let desde
    if (animacionRef.current) {
      const actual = getComputedStyle(el)
      desde = { [medida]: actual[medida], opacity: actual.opacity, [margen]: actual[margen] }
      animacionRef.current.cancel()
    } else {
      desde = abierto ? cerrado : abiertoDel()
    }
    const hasta = abierto ? abiertoDel() : cerrado

    el.inert = !abierto
    el.style.overflow = 'hidden'
    const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const animacion = el.animate([desde, hasta], {
      duration: sinMovimiento ? 0 : DURACION_MS,
      easing: CURVA,
      fill: 'forwards',
    })
    animacionRef.current = animacion
    animacion.onfinish = () => {
      animacionRef.current = null
      if (abierto) {
        // Se suelta el tamaño fijo y el recorte (no tapar el foco).
        animacion.cancel()
        el.style.overflow = ''
      } else {
        setPresente(false)
      }
    }
  }, [abierto, horizontal])

  if (!presente) return null
  return (
    <div className={`plegable ${horizontal ? 'plegable--horizontal' : ''}`} ref={ref}>
      {abierto ? children : contenidoRef.current}
    </div>
  )
}
