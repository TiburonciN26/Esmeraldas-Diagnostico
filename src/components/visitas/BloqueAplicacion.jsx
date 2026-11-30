// Un bloque de aplicación del formulario de visita: en la primera fila el
// tipo (rótulo, lista y botones de modo en una línea) y la decoloración si
// corresponde; debajo, la(s) fila(s) de fórmula.

import { Layers, Sparkles, Scissors, Paintbrush, Timer, Plus, X } from 'lucide-react'
import { TIPOS_APLICACION } from '../../data/constants'
import { derivarFormula, soloEnteros, soloDecimal } from '../../utils/aplicaciones'
import { Field, TextInput, AutoGrowInput, Select } from '../ui/Field'
import Plegable from '../ui/Plegable'
import ModoFormula from './ModoFormula'
import CampoFormula from './CampoFormula'

// Opciones de los botones de modo (ver ModoFormula).
const OPCIONES_BANIO = [
  { valor: 'medios', texto: 'Medios a puntas', ayuda: 'Solo medios a puntas' },
  { valor: 'unica', texto: 'Todo', ayuda: 'Todo el cabello, con una sola fórmula' },
]
const OPCIONES_FLEXIBLE = [
  { valor: false, texto: '2 fórmulas', ayuda: 'Fórmula distinta para raíz y medios a puntas' },
  { valor: true, texto: '1 fórmula', ayuda: 'La misma fórmula para todo el cabello' },
]

// Checkboxes "Sí"/"No" excluyentes para si la fórmula lleva amonio — van
// pegados al título de cada campo Fórmula (ver labelExtra de Field).
// Clickear la opción ya marcada la desmarca (vuelve a "sin elegir"), para
// poder corregir un clic accidental sin elegir la otra primero.
function AmonioToggle({ valor, onChange, idBase, error }) {
  return (
    <div className={`amonio-toggle ${error ? 'amonio-toggle--error' : ''}`} role="group" aria-label="Amonio">
      <span className="amonio-toggle__label">Amonio</span>
      <label className="amonio-toggle__opcion" htmlFor={`${idBase}-amonio-si`}>
        <input
          type="checkbox"
          id={`${idBase}-amonio-si`}
          checked={valor === 'si'}
          onChange={() => onChange(valor === 'si' ? '' : 'si')}
        />
        Sí
      </label>
      <label className="amonio-toggle__opcion" htmlFor={`${idBase}-amonio-no`}>
        <input
          type="checkbox"
          id={`${idBase}-amonio-no`}
          checked={valor === 'no'}
          onChange={() => onChange(valor === 'no' ? '' : 'no')}
        />
        No
      </label>
    </div>
  )
}

// Valor corto con su unidad pegada ("Vol 20", "2 oz", "30 Min"). Con
// prefijo, el input mide lo que mide su contenido; con sufijo, ocupa el
// hueco que queda antes de la unidad (ver .input-con-prefijo--sufijo). Un
// clic en cualquier parte del renglón lo enfoca.
function CampoUnidad({ prefijo, sufijo, error, value, ...props }) {
  return (
    <div
      className={`input-con-prefijo ${sufijo ? 'input-con-prefijo--sufijo' : ''} ${error ? 'input-con-prefijo--error' : ''}`}
      onClick={(e) => e.currentTarget.querySelector('input').focus()}
    >
      {prefijo && <span className="input-con-prefijo__prefijo">{prefijo}</span>}
      <AutoGrowInput
        minChars={value ? 1 : 2}
        value={value}
        error={error}
        {...props}
      />
      {sufijo && <span className="input-con-prefijo__sufijo">{sufijo}</span>}
    </div>
  )
}

// Fórmula (+ Amonio) | Oxígenta | Onzas | Tiempo. "zona" elige los campos:
// 'Raiz' o 'MediosAPuntas'. Con "tiempoPuntas" (una sola fórmula para todo)
// permite agregar un segundo tiempo, opcional, para las puntas.
function FilaFormula({
  ap,
  zona,
  titulo,
  icono,
  idBase,
  errores,
  onCambio,
  tiempoPuntas,
  className = '',
}) {
  const campo = (nombre) => `${nombre}${zona}`
  const formula = campo('formula')
  const oxidante = campo('oxidante')
  const onzas = campo('onzas')
  const tiempo = campo('tiempo')
  const amonio = campo('amonio')
  // Una sola fórmula para todo, todavía sin segundo tiempo.
  const sinSegundoTiempo = tiempoPuntas && !ap.segundoTiempo
  const conSegundoTiempo = tiempoPuntas && ap.segundoTiempo

  // Quita el segundo tinte de la fórmula y lo recuerda por si se reabre.
  // "tinte" es null si estaba vacío.
  const ocultarTinte = (valor, tinte) => {
    const tintesOcultos = { ...ap.tintesOcultos }
    if (tinte) tintesOcultos[formula] = tinte
    else delete tintesOcultos[formula]
    onCambio({ [formula]: valor, tintesOcultos })
  }

  return (
    <div
      className={`formula-row ${tiempoPuntas ? 'formula-row--una' : ''} ${
        conSegundoTiempo ? 'formula-row--dos-tiempos' : ''
      } ${className}`}
    >
      <Field
        icon={icono}
        label={titulo}
        required
        error={errores[formula]}
        htmlFor={`${idBase}-formula`}
        labelExtra={
          <AmonioToggle
            valor={ap[amonio]}
            onChange={(v) => onCambio({ [amonio]: v })}
            idBase={idBase}
            error={errores[amonio]}
          />
        }
      >
        <CampoFormula
          id={`${idBase}-formula`}
          value={ap[formula]}
          error={errores[formula]}
          oculto={ap.tintesOcultos[formula]}
          onChange={(valor) => onCambio({ [formula]: valor })}
          onOcultar={ocultarTinte}
        />
      </Field>

      <Field label="Oxígenta" required error={errores[oxidante]} htmlFor={`${idBase}-oxidante`}>
        <CampoUnidad
          prefijo="Vol"
          id={`${idBase}-oxidante`}
          inputMode="numeric"
          value={ap[oxidante]}
          error={errores[oxidante]}
          onChange={(e) => onCambio({ [oxidante]: soloEnteros(e.target.value) })}
        />
      </Field>

      <Field label="Onzas" error={errores[onzas]} htmlFor={`${idBase}-onzas`}>
        <CampoUnidad
          sufijo="oz"
          id={`${idBase}-onzas`}
          inputMode="decimal"
          value={ap[onzas]}
          error={errores[onzas]}
          onChange={(e) => onCambio({ [onzas]: soloDecimal(e.target.value) })}
        />
      </Field>

      <Field
        icon={<Timer size={14} strokeWidth={2.25} />}
        label={sinSegundoTiempo ? 'Tiempo' : zona === 'Raiz' ? 'Tiempo R.' : 'Tiempo M.A'}
        required
        error={errores[tiempo]}
        htmlFor={`${idBase}-tiempo`}
        labelExtra={
          sinSegundoTiempo ? (
            <button
              type="button"
              className="tiempo-agregar"
              title="Agregar un segundo tiempo para medios a puntas"
              aria-label="Agregar un segundo tiempo para medios a puntas"
              onClick={() => onCambio({ segundoTiempo: true })}
            >
              <Plus size={14} strokeWidth={3} aria-hidden="true" />
              <Timer size={16} strokeWidth={2.25} aria-hidden="true" />
            </button>
          ) : undefined
        }
      >
        <CampoUnidad
          sufijo="Min"
          id={`${idBase}-tiempo`}
          inputMode="numeric"
          value={ap[tiempo]}
          error={errores[tiempo]}
          onChange={(e) => onCambio({ [tiempo]: soloEnteros(e.target.value) })}
        />
      </Field>

      {/* Queda montado aunque esté oculto, para poder deslizarse también al
          cerrarse (oculto no recibe foco ni clics). */}
      {tiempoPuntas && (
        <div className={`segundo-tiempo ${conSegundoTiempo ? '' : 'segundo-tiempo--oculto'}`}>
          <Field
            label="Tiempo M.A"
            error={conSegundoTiempo ? errores.tiempoMediosAPuntas : undefined}
            htmlFor={`${idBase}-tiempo-puntas`}
            labelExtra={
              <button
                type="button"
                className="tiempo-quitar"
                title="Quitar el segundo tiempo"
                aria-label="Quitar el segundo tiempo"
                // El valor se conserva por si se reabre; cerrado no se guarda
                // (ver limpiarAplicacion).
                onClick={() => onCambio({ segundoTiempo: false })}
              >
                <X size={12} strokeWidth={3.5} aria-hidden="true" />
              </button>
            }
          >
            <CampoUnidad
              sufijo="Min"
              id={`${idBase}-tiempo-puntas`}
              inputMode="numeric"
              value={ap.tiempoMediosAPuntas}
              error={conSegundoTiempo ? errores.tiempoMediosAPuntas : undefined}
              onChange={(e) => onCambio({ tiempoMediosAPuntas: soloEnteros(e.target.value) })}
            />
          </Field>
        </div>
      )}
    </div>
  )
}

// numero: 1 o 2. dos: hay dos aplicaciones. onCambio recibe solo los campos
// que cambiaron.
export default function BloqueAplicacion({ ap, numero, dos, errores = {}, onCambio, onQuitar }) {
  const { vis, esBanioColor, modoSoloMedios, modoUnica, unaParaTodo, mostrarMediosAparte } =
    derivarFormula(ap)
  const id = `v-ap${numero}`

  // Botones al lado del tipo: 2 opciones para "Baño de color" y para el
  // resto de los tipos flexibles, o nada si todavía no se eligió tipo (sin
  // esto, "vis.mediosBloque" da true con el tipo vacío) o si el tipo no
  // tiene nada para elegir.
  let botonesZona = null
  if (esBanioColor) {
    botonesZona = (
      <ModoFormula
        rotulo="Dónde se aplica"
        opciones={OPCIONES_BANIO}
        value={ap.modoBanio}
        onChange={(modoBanio) => onCambio({ modoBanio })}
      />
    )
  } else if (ap.tipoAplicacion && vis.mediosBloque && !vis.formulaUnicaFija) {
    botonesZona = (
      <ModoFormula
        rotulo="Cantidad de fórmulas"
        opciones={OPCIONES_FLEXIBLE}
        value={ap.formulaUnica}
        onChange={(formulaUnica) => onCambio({ formulaUnica })}
      />
    )
  }

  return (
    <div className="aplicacion">
      <Plegable abierto={dos}>
        <div className="aplicacion__cabecera">
          <span className="aplicacion__titulo">Aplicación {numero}</span>
          {onQuitar && (
            <button type="button" className="aplicacion__quitar" onClick={onQuitar}>
              <X size={14} strokeWidth={2.5} aria-hidden="true" />
              Quitar
            </button>
          )}
        </div>
      </Plegable>

      <div className="aplicacion__datos">
        <Field
          icon={<Layers size={14} strokeWidth={2.25} />}
          label="Tipo de aplicación:"
          required
          error={errores.tipoAplicacion}
          htmlFor={`${id}-tipo`}
        >
          <div className="tipo-con-modo">
            <Select
              id={`${id}-tipo`}
              className="select--ajustado"
              options={TIPOS_APLICACION}
              placeholder="Elegir…"
              value={ap.tipoAplicacion}
              error={errores.tipoAplicacion}
              onChange={(e) => onCambio({ tipoAplicacion: e.target.value })}
            />
            {botonesZona}
          </div>
        </Field>

        {/* Condicional: decoloración - etapa, en la misma fila que el tipo */}
        {vis.decoloracion && (
          <div className="aplicacion__decoloracion field--cond">
            <Field
              icon={<Sparkles size={14} strokeWidth={2.25} />}
              label="Decoloración — etapa:"
              required
              error={errores.decoloracionEtapa}
              htmlFor={`${id}-decol`}
            >
              <TextInput
                id={`${id}-decol`}
                inputMode="numeric"
                value={ap.decoloracionEtapa}
                error={errores.decoloracionEtapa}
                onChange={(e) => onCambio({ decoloracionEtapa: soloEnteros(e.target.value) })}
              />
            </Field>
          </div>
        )}
      </div>

      {/* Fila principal: raíz, salvo "solo medios". Con "fórmula única"
          cambia el título y los campos siguen siendo los de raíz. */}
      <FilaFormula
        ap={ap}
        zona={modoSoloMedios ? 'MediosAPuntas' : 'Raiz'}
        titulo={modoSoloMedios || modoUnica ? 'Fórmula' : 'Fórmula raíz'}
        icono={
          modoSoloMedios ? (
            <Paintbrush size={14} strokeWidth={2.25} />
          ) : (
            <Scissors size={14} strokeWidth={2.25} />
          )
        }
        idBase={`${id}-principal`}
        tiempoPuntas={unaParaTodo}
        errores={errores}
        onCambio={onCambio}
      />
      {mostrarMediosAparte && (
        <FilaFormula
          ap={ap}
          zona="MediosAPuntas"
          titulo="Fórmula medios a puntas"
          icono={<Paintbrush size={14} strokeWidth={2.25} />}
          idBase={`${id}-medios`}
          errores={errores}
          onCambio={onCambio}
          className="field--cond"
        />
      )}
    </div>
  )
}
