import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'

const IssueMap = lazy(() => import('./IssueMap'))
export type Coordinates = { latitude: number; longitude: number }
type Props = { value: Coordinates | null; onChange: (value: Coordinates, immediate?: boolean) => void;
  onClear: () => void; error: string }

export default function IssueLocation({ value, onChange, onClear, error }: Props) {
  const [showMap, setShowMap] = useState(false)
  const [device, setDevice] = useState<(Coordinates & { accuracy: number }) | null>(null)
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  const [manual, setManual] = useState({ latitude: '', longitude: '' })
  const request = useRef(0)
  const selection = useRef(onChange)
  useEffect(() => { selection.current = onChange }, [onChange])
  const select = useCallback((point: Coordinates) => {
    request.current++
    setLocating(false)
    setMessage('')
    selection.current(point)
  }, [])
  const onUnavailable = useCallback(() => setUnavailable(true), [])

  useEffect(() => {
    const depart = () => { request.current++ }
    window.addEventListener('pagehide', depart)
    return () => {
      window.removeEventListener('pagehide', depart)
      depart()
    }
  }, [])

  function locate() {
    if (!navigator.geolocation) {
      setMessage('Device location is unavailable. Select a point on the map or enter known coordinates.')
      return
    }
    const current = ++request.current
    setLocating(true)
    setMessage('')
    navigator.geolocation.getCurrentPosition(position => {
      if (request.current !== current) return
      const { latitude, longitude, accuracy } = position.coords
      setDevice({ latitude, longitude, accuracy })
      setShowMap(true)
      setLocating(false)
      selection.current({ latitude, longitude }, true)
    }, failure => {
      if (request.current !== current) return
      setMessage(failure.code === 1
        ? 'Location permission was denied. Select a point on the map or enter known coordinates.'
        : failure.code === 3
          ? 'Location detection timed out. Try again or select a point on the map.'
          : 'Device location could not be obtained. Select a point on the map or enter known coordinates.')
      setLocating(false)
    }, { timeout: 10_000, maximumAge: 0 })
  }

  return <section className="complaint-enrichment" aria-labelledby="complaint-location-label">
    <h3 id="complaint-location-label">Issue location <small>Required</small></h3>
    <p>Changing the issue location replaces Address, City and PIN code, including edits. Selected coordinates are sent to Geoapify for address suggestions. You can edit the results.</p>
    <p className="complaint-lookup-attribution">Address suggestions by <a href="https://www.geoapify.com/">Geoapify</a>
      {' · '}<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></p>
    <div className="complaint-extra-actions">
      <button type="button" disabled={locating} onClick={locate}>Use Current Location</button>
      <button type="button" onClick={() => { setUnavailable(false); setShowMap(!showMap) }}>
        {showMap ? 'Close Map' : 'Open Map'}
      </button>
    </div>
    {locating && <p role="status">Detecting your location…</p>}
    {message && <p role="status">{message}</p>}
    {device && <p>Current device location · accurate to about {Math.round(device.accuracy)} m.</p>}
    {showMap && <Suspense fallback={<p role="status">Loading map…</p>}>
      <IssueMap issue={value} device={device} onSelect={select} onUnavailable={onUnavailable} unavailable={unavailable} />
    </Suspense>}
    {unavailable && <p role="status">Map tiles are unavailable. Use a device fix or enter known coordinates.</p>}
    <details>
      <summary>Enter known coordinates</summary>
      <div className="complaint-extra-actions">
        <label>Latitude <input type="number" step="any" min="-90" max="90" value={manual.latitude}
          onChange={event => setManual(previous => ({ ...previous, latitude: event.target.value }))} /></label>
        <label>Longitude <input type="number" step="any" min="-180" max="180" value={manual.longitude}
          onChange={event => setManual(previous => ({ ...previous, longitude: event.target.value }))} /></label>
        <button type="button" onClick={() => {
          const latitude = Number(manual.latitude)
          const longitude = Number(manual.longitude)
          if (!manual.latitude.trim() || !manual.longitude.trim() || !Number.isFinite(latitude) ||
              !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
            setMessage('Enter a latitude from −90 to 90 and longitude from −180 to 180.')
            return
          }
          setMessage('')
          select({ latitude, longitude })
        }}>Confirm Issue Location</button>
      </div>
    </details>
    {error && <p role="alert" className="error">{error}</p>}
    {value && <p>Selected issue location · {value.latitude.toFixed(6)}, {value.longitude.toFixed(6)}{' '}
      <button type="button" onClick={() => { request.current++; setLocating(false); onClear() }}>Clear Issue Location</button>
    </p>}
  </section>
}
