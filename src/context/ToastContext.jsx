import { createContext, useCallback, useContext, useRef, useState } from 'react'

// Cápsula breve con el resultado de una acción (ej. "Cliente registrado
// exitosamente :D"): verde si salió bien, incluidas las eliminaciones, y
// roja con { error: true }. role="status" + aria-live="polite" (no "alert")
// porque no interrumpe: el lector de pantalla la anuncia sin cortar lo que
// esté leyendo.
const ToastContext = createContext(null)

const DURACION_MS = 2400
const DURACION_ERROR_MS = 3800
// Tiene que coincidir con la animación toast-out de index.css.
const SALIDA_MS = 220

export function ToastProvider({ children }) {
  const [aviso, setAviso] = useState(null)
  const [saliendo, setSaliendo] = useState(false)
  const timersRef = useRef([])
  // Cambia en cada aviso, para que uno nuevo vuelva a animar la entrada
  // aunque todavía esté visible el anterior.
  const idRef = useRef(0)

  const showToast = useCallback((texto, { error = false } = {}) => {
    timersRef.current.forEach(clearTimeout)
    const duracion = error ? DURACION_ERROR_MS : DURACION_MS
    idRef.current += 1
    setSaliendo(false)
    setAviso({ id: idRef.current, texto, error })
    timersRef.current = [
      setTimeout(() => setSaliendo(true), duracion),
      setTimeout(() => setAviso(null), duracion + SALIDA_MS),
    ]
  }, [])

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      {aviso && (
        <div
          key={aviso.id}
          className={`toast ${aviso.error ? 'toast--error' : ''} ${saliendo ? 'toast--saliendo' : ''}`}
          role="status"
          aria-live="polite"
        >
          {aviso.texto}
        </div>
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>')
  return ctx
}
