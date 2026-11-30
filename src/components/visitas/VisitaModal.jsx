import { useEffect, useRef, useState } from 'react'
import {
  FlaskConical,
  Calendar,
  Palette,
  Banknote,
  FileText,
  Camera,
  Check,
  Plus,
  Eraser,
} from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { useConfirm, useAlert } from '../../context/ConfirmContext'
import { useToast } from '../../context/ToastContext'
import { createVisita, updateVisita, visitaVacia, generarIdVisita } from '../../services'
import { PORCENTAJE_CANAS, LARGO_CABELLO } from '../../data/constants'
import { hoyISO } from '../../utils/date'
import {
  CAMPOS_APLICACION,
  aplicacionVacia,
  aplicacionesParaFormulario,
  validarAplicacion,
  camposParaGuardar,
} from '../../utils/aplicaciones'
import { comprimirImagen } from '../../utils/image'
import Modal from '../ui/Modal'
import Button from '../ui/Button'
import Plegable from '../ui/Plegable'
import BloqueAplicacion from './BloqueAplicacion'
import { Field, TextInput, TextArea, Select } from '../ui/Field'

// Campos que se copian desde la última visita al crear una nueva.
// (No se copian "fecha" -> hoy, "fotoResultado" -> vacía, ni "nota" -> vacía:
// la nota es específica de cada visita, no algo que tenga sentido repetir.)
const CAMPOS_PRECARGA = [
  ...CAMPOS_APLICACION,
  'aplicacion2',
  'colorObtenido',
  'porcentajeCanas',
  'largoCabello',
  'precio',
]

// La dueña combina como mucho dos aplicaciones en una visita.
const MAX_APLICACIONES = 2

export default function VisitaModal() {
  const { visitaModal, closeVisitaModal, aplicarVisitaGuardada, clienteDetalle } = useApp()
  const confirmar = useConfirm()
  const alertar = useAlert()
  const toast = useToast()
  const { open, clienteId, visitaId, visita } = visitaModal
  const esEdicion = Boolean(visitaId)
  // Solo para el subtítulo del header ("Cliente: ..."). clienteDetalle es
  // del cliente actualmente ABIERTO en Detalle de cliente — coincide con
  // clienteId salvo el instante en que este modal todavía está montado
  // mientras se navega a otro lado; el chequeo evita mostrar el nombre de
  // otro cliente en ese instante.
  const nombreCliente =
    clienteDetalle.cliente?.id === clienteId ? clienteDetalle.cliente.nombreCompleto : null

  const [form, setForm] = useState({ ...visitaVacia })
  // 1 o 2 aplicaciones, en el orden en que se hacen (ver utils/aplicaciones).
  // Sus campos viven acá y no en "form", que tiene los datos generales; se
  // juntan recién al guardar.
  const [apps, setApps] = useState(() => [aplicacionVacia()])
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [errors, setErrors] = useState({})
  const [errorFoto, setErrorFoto] = useState(null)
  // Snapshot del formulario recién cargado, para detectar cambios sin guardar.
  const inicialRef = useRef(null)
  // Id de la visita nueva, generado una sola vez al abrir el modal para alta
  // (ver el useEffect de abajo) y reusado en todos los reintentos de ESE
  // guardado — así un timeout de red seguido de reintentar manualmente no
  // crea una visita duplicada (ver generarIdVisita en visitasService.js).
  const nuevaVisitaIdRef = useRef(null)

  // Al abrir, decidir precarga con los datos que ya llegaron por contexto
  // (sin pedirlos al backend):
  // - Edición: la visita puntual pasada por openEditarVisita.
  // - Alta con historial: copiar la última visita (menos fecha y foto).
  // - Alta sin historial: formulario vacío con la fecha de hoy.
  useEffect(() => {
    if (!open) return
    setErrors({})
    setSaveError(null)
    setErrorFoto(null)

    const datos = esEdicion
      ? { ...visitaVacia, ...(visita || {}) }
      : { ...visitaVacia, fecha: hoyISO() }
    if (!esEdicion && visita) {
      for (const campo of CAMPOS_PRECARGA) datos[campo] = visita[campo] ?? ''
    }

    setForm(datos)
    const aplicaciones = aplicacionesParaFormulario(esEdicion || visita ? datos : null)
    setApps(aplicaciones)
    inicialRef.current = JSON.stringify([datos, aplicaciones])
    if (!esEdicion) nuevaVisitaIdRef.current = generarIdVisita()
  }, [open, visitaId, esEdicion, visita])

  const set = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }))
  const cambiarAplicacion = (indice, cambios) =>
    setApps((lista) => lista.map((ap, i) => (i === indice ? { ...ap, ...cambios } : ap)))

  const agregarAplicacion = () => setApps((lista) => [...lista, aplicacionVacia()])

  const quitarAplicacion = async () => {
    const segunda = apps[1]
    const tieneDatos = CAMPOS_APLICACION.some((campo) => segunda[campo])
    if (tieneDatos && !(await confirmar('¿Quitar la segunda aplicación? Se pierden sus datos.'))) return
    setApps((lista) => lista.slice(0, 1))
    setErrors((e) => ({ ...e, aplicaciones: e.aplicaciones?.slice(0, 1) }))
    // Quitar un bloque en blanco no borra nada: no hace falta avisar.
    if (tieneDatos) toast('Segunda aplicación quitada exitosamente D:')
  }

  // Todos los campos son obligatorios excepto Nota y Foto — los de cada
  // aplicación solo se exigen mientras están a la vista (ver
  // validarAplicacion).
  const validar = () => {
    const e = {}
    if (!form.porcentajeCanas) e.porcentajeCanas = 'Elegí el % de canas.'
    if (!form.colorObtenido.trim()) e.colorObtenido = 'Este campo es obligatorio.'
    if (!form.largoCabello) e.largoCabello = 'Elegí el largo del cabello.'
    if (!form.fecha) e.fecha = 'La fecha es obligatoria.'
    if (form.precio !== '' && Number(form.precio) < 0) e.precio = 'No puede ser negativo.'
    const porAplicacion = apps.map(validarAplicacion)
    const aplicacionesOk = porAplicacion.every((errores) => Object.keys(errores).length === 0)
    const generalesOk = Object.keys(e).length === 0
    setErrors({ ...e, aplicaciones: porAplicacion })
    return generalesOk && aplicacionesOk
  }

  // Comprime la foto elegida (máx. 1280px, JPEG) y la deja como data URL
  // local. La subida real a Drive ocurre recién al guardar la visita
  // (visitasService la detecta y la reemplaza por la URL definitiva).
  const handleFoto = async (e) => {
    const file = e.target.files?.[0]
    // Sin esto, tras quitar o limpiar no se podría volver a elegir el mismo
    // archivo (no dispara onChange).
    e.target.value = ''
    if (!file) return
    setErrorFoto(null)
    try {
      const dataUrl = await comprimirImagen(file)
      set('fotoResultado', dataUrl)
    } catch (err) {
      console.error('Error procesando la foto:', err)
      setErrorFoto('No se pudo procesar esa imagen.')
    }
  }

  const handleGuardar = async () => {
    if (!validar()) return
    setSaving(true)
    setSaveError(null)
    // camposParaGuardar vacía lo que no aplica y arma "aplicacion2".
    const datos = { ...form, ...camposParaGuardar(apps) }

    try {
      // Editar modifica ESA visita; alta siempre crea un registro nuevo (la
      // última visita no se toca). Ambas devuelven { visita, cliente }: la
      // fila final de la visita (con foto ya subida a Drive) y la fila de
      // cliente con "tiposAplicados" recalculado (ver Code.gs) — se
      // aplican directo al estado en memoria, sin volver a pedir el cliente
      // completo ni la lista de Home.
      const { visita: visitaGuardada, cliente: clienteActualizado } = esEdicion
        ? await updateVisita(visitaId, datos)
        : await createVisita(clienteId, nuevaVisitaIdRef.current, datos)

      aplicarVisitaGuardada(visitaGuardada, clienteActualizado)
      closeVisitaModal()
      // Un backend sin publicar descarta "aplicacion2" sin dar error: se
      // avisa en vez de dar por guardado algo que se perdió.
      if (datos.aplicacion2 && !visitaGuardada.aplicacion2) {
        await alertar(
          'La visita se guardó SIN la segunda aplicación: falta publicar la nueva versión del servidor. Cuando esté publicada, editá esta visita y volvé a cargarla.'
        )
        return
      }
      toast(
        esEdicion ? 'Visita actualizada exitosamente :D' : 'Visita registrada exitosamente :D'
      )
    } catch (err) {
      console.error('Error guardando la visita:', err)
      setSaveError(
        err.message?.includes('aplicacion2')
          ? err.message
          : 'No se pudo guardar. Revisá tu conexión e intentá de nuevo.'
      )
    } finally {
      setSaving(false)
    }
  }

  // Vacía el formulario para cargar una visita distinta sin borrar a mano lo
  // precargado de la anterior. La fecha vuelve a hoy. Solo pide confirmación
  // si se escribió algo desde que se abrió (o desde la última limpieza): lo
  // precargado se recupera cerrando y volviendo a abrir.
  const limpiarCampos = async () => {
    const sucio = JSON.stringify([form, apps]) !== inicialRef.current
    if (sucio && !(await confirmar('¿Limpiar todos los campos? Se pierde lo que escribiste.'))) return
    const datos = { ...visitaVacia, fecha: hoyISO() }
    const aplicaciones = [aplicacionVacia()]
    setForm(datos)
    setApps(aplicaciones)
    setErrors({})
    setSaveError(null)
    setErrorFoto(null)
    // El formulario en blanco pasa a ser la referencia: cerrarlo así no
    // pregunta por cambios sin guardar.
    inicialRef.current = JSON.stringify([datos, aplicaciones])
    toast('Campos limpiados exitosamente :D')
  }

  // Cierra pidiendo confirmación si hay cambios sin guardar (evita perder
  // datos por un Escape o un clic accidental en el fondo).
  const cerrarConGuardia = async () => {
    const sucio = inicialRef.current !== null && JSON.stringify([form, apps]) !== inicialRef.current
    if (sucio && !(await confirmar('Hay cambios sin guardar. ¿Descartar esta visita?'))) return
    closeVisitaModal()
  }

  return (
    <Modal
      open={open}
      arriba
      kicker="Registro de visita"
      title={esEdicion ? 'Editar visita' : 'Nueva visita'}
      subtitle={
        nombreCliente ? (
          <>
            Cliente: <strong>{nombreCliente}</strong>
          </>
        ) : undefined
      }
      headerIcon={<FlaskConical size={19} strokeWidth={2.25} aria-hidden="true" />}
      onClose={cerrarConGuardia}
      footer={
        <>
          {/* Solo en el alta: en edición vaciaría una visita ya guardada.
              Va al extremo izquierdo (btn--start). */}
          {!esEdicion && (
            <Button
              variant="ghost"
              className="btn--start"
              onClick={limpiarCampos}
              disabled={saving}
            >
              <Eraser size={16} strokeWidth={2.25} aria-hidden="true" />
              <span>
                Limpiar<span className="btn__texto"> campos</span>
              </span>
            </Button>
          )}
          <Button variant="ghost" onClick={cerrarConGuardia} disabled={saving}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            className="btn--sin-borde-rosa"
            onClick={handleGuardar}
            disabled={saving}
          >
            <Check size={18} strokeWidth={2.5} aria-hidden="true" />
            {saving ? 'Guardando…' : 'Guardar visita'}
          </Button>
        </>
      }
    >
      {saveError && (
        <div className="form-error" role="alert">
          {saveError}
        </div>
      )}

      {/* Sección 1: datos generales de la visita. */}
      <div className="visita-seccion visita-seccion--parametros">
        <h3 className="seccion__titulo">1. Datos de la visita</h3>
        {/* Todos los <select> obligatorios llevan placeholder ("Elegir…"):
            un <select> sin opción vacía siempre muestra la primera como si
            ya estuviera elegida — si el usuario la quiere de verdad, no
            puede "reseleccionarla" (no dispara onChange si no cambia el
            valor), así que el campo quedaría atascado en vacío. */}
        <div className="grupo-datos">
          <Field label="% de canas" required error={errors.porcentajeCanas} htmlFor="v-canas">
            <Select
              id="v-canas"
              className="select--corto"
              options={PORCENTAJE_CANAS.map((p) => ({ value: p, label: `${p}%` }))}
              placeholder="Elegir…"
              value={form.porcentajeCanas}
              error={errors.porcentajeCanas}
              onChange={(e) => set('porcentajeCanas', e.target.value)}
            />
          </Field>

          <Field label="Largo del cabello" required error={errors.largoCabello} htmlFor="v-largo">
            <Select
              id="v-largo"
              options={LARGO_CABELLO}
              placeholder="Elegir…"
              value={form.largoCabello}
              error={errors.largoCabello}
              onChange={(e) => set('largoCabello', e.target.value)}
            />
          </Field>

          <Field
            icon={<Calendar size={14} strokeWidth={2.25} />}
            label="Fecha"
            required
            error={errors.fecha}
            htmlFor="v-fecha"
          >
            <TextInput
              id="v-fecha"
              type="date"
              value={form.fecha}
              error={errors.fecha}
              onChange={(e) => set('fecha', e.target.value)}
            />
          </Field>
        </div>
      </div>

      {/* Sección 2: un bloque por aplicación (tipo + fórmula). */}
      <div className="visita-seccion visita-seccion--formulas">
        <h3 className="seccion__titulo">{apps.length > 1 ? '2. Aplicaciones' : '2. Aplicación'}</h3>
        <BloqueAplicacion
          ap={apps[0]}
          numero={1}
          dos={apps.length > 1}
          errores={errors.aplicaciones?.[0]}
          onCambio={(cambios) => cambiarAplicacion(0, cambios)}
        />
        {/* La segunda y su botón se deslizan a la vez, en sentido opuesto. */}
        <Plegable abierto={apps.length > 1}>
          {apps[1] && (
            <BloqueAplicacion
              ap={apps[1]}
              numero={2}
              dos
              errores={errors.aplicaciones?.[1]}
              onCambio={(cambios) => cambiarAplicacion(1, cambios)}
              onQuitar={quitarAplicacion}
            />
          )}
        </Plegable>
        <Plegable abierto={apps.length < MAX_APLICACIONES}>
          <button type="button" className="aplicacion-agregar" onClick={agregarAplicacion}>
            <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
            Agregar segunda aplicación
          </button>
        </Plegable>
      </div>

      {/* Sección 3: resultado, notas y cobro. Sin título, mismo criterio
          que las secciones 1 y 2. */}
      <div className="visita-seccion visita-seccion--resultado">
        <h3 className="seccion__titulo">3. Resultado</h3>
        <div className="resultado-grid">
        <div className="resultado-grid__datos">
        <div className="form-row">
          <Field
            icon={<Palette size={14} strokeWidth={2.25} />}
            label="Color obtenido"
            required
            error={errors.colorObtenido}
            htmlFor="v-color"
          >
            <TextInput
              id="v-color"
              value={form.colorObtenido}
              error={errors.colorObtenido}
              onChange={(e) => set('colorObtenido', e.target.value)}
            />
          </Field>

          <Field
            icon={<Banknote size={14} strokeWidth={2.25} />}
            label="Precio"
            error={errors.precio}
            htmlFor="v-precio"
          >
            <div className={`input-con-prefijo ${errors.precio ? 'input-con-prefijo--error' : ''}`}>
              <span className="input-con-prefijo__prefijo">S/.</span>
              <TextInput
                id="v-precio"
                type="number"
                inputMode="numeric"
                min="0"
                value={form.precio}
                error={errors.precio}
                onChange={(e) => set('precio', e.target.value)}
              />
            </div>
          </Field>
        </div>

        <Field icon={<FileText size={14} strokeWidth={2.25} />} label="Nota" htmlFor="v-nota">
          <TextArea
            id="v-nota"
            rows={4}
            placeholder="Algo para recordar la próxima vez…"
            value={form.nota}
            onChange={(e) => set('nota', e.target.value)}
          />
        </Field>
        </div>

        <Field
          icon={<Camera size={14} strokeWidth={2.25} />}
          label="Foto del resultado"
          htmlFor="v-foto"
          error={errorFoto}
        >
          <div className="foto-zona">
            {/* Input real oculto (.sr-only, no display:none: sigue en el
                tab order) — el botón visible es el <label> de abajo, así
                se puede controlar el texto ("Tomar foto" en celular/
                tablet). capture="environment" salta directo a la cámara
                trasera en celular; en desktop el navegador lo ignora. */}
            <input
              type="file"
              id="v-foto"
              accept="image/*"
              capture="environment"
              className="foto-input sr-only"
              onChange={handleFoto}
            />
            {form.fotoResultado ? (
              <div className="foto-preview">
                <img className="foto-preview__img" src={form.fotoResultado} alt="Resultado" />
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <label htmlFor="v-foto" className="btn btn--ghost btn--sm">
                    Cambiar foto
                  </label>
                  <Button variant="danger" size="sm" onClick={() => set('fotoResultado', '')}>
                    Quitar foto
                  </Button>
                </div>
              </div>
            ) : (
              <label htmlFor="v-foto" className="foto-boton">
                <Camera size={28} strokeWidth={1.75} aria-hidden="true" />
                <span className="foto-boton__texto foto-boton__texto--movil">Tomar foto</span>
                <span className="foto-boton__texto foto-boton__texto--desktop">Seleccionar archivo</span>
                <span className="field__hint">Opcional</span>
              </label>
            )}
          </div>
        </Field>
        </div>
      </div>
    </Modal>
  )
}
