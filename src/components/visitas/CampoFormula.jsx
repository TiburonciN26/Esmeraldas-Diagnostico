// Campo Fórmula: "30gr 6.5 +" sobre un solo renglón, donde el "+" suma un
// segundo tinte (ver utils/formula para cómo se guarda).

import { Plus, X } from 'lucide-react'
import { MAX_TINTES, leerFormula, escribirFormula, cabeEnTinte } from '../../utils/formula'
import { soloDecimal } from '../../utils/aplicaciones'
import { AutoGrowInput } from '../ui/Field'
import Plegable from '../ui/Plegable'

// Un tinte: gramos (con "gr" ya escrito) y tono. Cada número ocupa solo su
// ancho; vacío deja lugar para 3 caracteres.
function Tinte({ tinte, numero, id, error, onCambio }) {
  const numeroDe = (nombre, rotulo, idCampo) => (
    <AutoGrowInput
      id={idCampo}
      className={`campo-formula__numero campo-formula__numero--${nombre}`}
      minChars={tinte[nombre] ? 1 : 3}
      inputMode="decimal"
      autoComplete="off"
      aria-label={`${rotulo}, tinte ${numero}`}
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={error ? `${id}-error` : undefined}
      value={tinte[nombre]}
      onChange={(e) => {
        const valor = soloDecimal(e.target.value)
        // Pasado el máximo se ignora lo escrito, sin recortar lo que había.
        if (cabeEnTinte(valor)) onCambio({ ...tinte, [nombre]: valor })
      }}
    />
  )

  return (
    <div className="campo-formula__tinte">
      <div
        className="campo-formula__gramos"
        onClick={(e) => e.currentTarget.querySelector('input').focus()}
      >
        {numeroDe('gramos', 'Gramos', numero === 1 ? id : `${id}-gramos2`)}
        <span className="campo-formula__unidad">gr</span>
      </div>
      {numeroDe('tono', 'Tono', `${id}-tono${numero}`)}
    </div>
  )
}

// "oculto" es el segundo tinte que se cerró con la "X": vuelve al abrirlo de
// nuevo. Mientras está cerrado no forma parte de la fórmula, así que no se
// valida ni se guarda.
export default function CampoFormula({ id, value, error, oculto, onChange, onOcultar }) {
  const tintes = leerFormula(value)

  // Fórmula de una visita anterior escrita libremente: se muestra y se guarda
  // tal cual, salvo que se pida escribirla con los campos nuevos.
  if (!tintes) {
    return (
      <div className="formula-anterior">
        <span className="formula-anterior__texto">{value}</span>
        <button type="button" className="formula-anterior__cambiar" onClick={() => onChange('')}>
          Escribir de nuevo
        </button>
      </div>
    )
  }

  const cambiar = (indice, tinte) =>
    onChange(escribirFormula(tintes.map((t, i) => (i === indice ? tinte : t))))

  // Tocar el renglón fuera de los números lleva a la primera casilla vacía.
  const enfocar = (e) => {
    if (e.target !== e.currentTarget) return
    const casillas = [...e.currentTarget.querySelectorAll('input')]
    const destino = casillas.find((c) => !c.value) || casillas[casillas.length - 1]
    destino.focus()
  }

  return (
    <div className={`campo-formula ${error ? 'campo-formula--error' : ''}`} onClick={enfocar}>
      <Tinte
        tinte={tintes[0]}
        numero={1}
        id={id}
        error={error}
        onCambio={(t) => cambiar(0, t)}
      />
      {/* El botón "+" y el segundo tinte se deslizan a la vez. */}
      <Plegable abierto={tintes.length < MAX_TINTES} horizontal>
        <button
          type="button"
          className="campo-formula__agregar"
          title="Agregar un segundo tinte"
          aria-label="Agregar un segundo tinte"
          onClick={() =>
            onChange(escribirFormula([...tintes, oculto || { gramos: '', tono: '' }]))
          }
        >
          <Plus size={14} strokeWidth={3} aria-hidden="true" />
        </button>
      </Plegable>
      <Plegable abierto={tintes.length > 1} horizontal>
        {tintes[1] && (
          <div className="campo-formula__segundo">
            <span className="campo-formula__mas" aria-hidden="true">
              +
            </span>
            <Tinte
              tinte={tintes[1]}
              numero={2}
              id={id}
              error={error}
              onCambio={(t) => cambiar(1, t)}
            />
            <button
              type="button"
              className="tiempo-quitar campo-formula__quitar"
              title="Quitar el segundo tinte"
              aria-label="Quitar el segundo tinte"
              onClick={() => {
                const { gramos, tono } = tintes[1]
                onOcultar(escribirFormula(tintes.slice(0, 1)), gramos || tono ? tintes[1] : null)
              }}
            >
              <X size={12} strokeWidth={3.5} aria-hidden="true" />
            </button>
          </div>
        )}
      </Plegable>
    </div>
  )
}
