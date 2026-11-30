// Botones chicos para elegir cómo va la fórmula según el tipo de aplicación.
// Van pegados a la derecha del <select>, porque dependen de lo elegido ahí.

import { Check } from 'lucide-react'

// opciones: [{ valor, texto, ayuda }]
export default function ModoFormula({ rotulo, opciones, value, onChange }) {
  return (
    <div className="modo-formula field--cond" role="group" aria-label={rotulo}>
      {opciones.map((op) => (
        <button
          key={String(op.valor)}
          type="button"
          className={`modo-formula__btn ${value === op.valor ? 'modo-formula__btn--activo' : ''}`}
          aria-pressed={value === op.valor}
          title={op.ayuda}
          onClick={() => onChange(op.valor)}
        >
          {op.texto}
          {value === op.valor && (
            <Check className="modo-formula__check" size={14} strokeWidth={3.5} aria-hidden="true" />
          )}
        </button>
      ))}
    </div>
  )
}
