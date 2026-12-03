import { useEffect, useRef, useState } from 'react'

type Props = { files: File[]; onChange: (files: File[]) => void; onChecking: (checking: boolean) => void; error?: string }
const maxBytes = 5 * 1024 * 1024
const supported = 'image/jpeg,image/png'

function Preview({ file }: { file: File }) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    if (ref.current) ref.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <img ref={ref} alt={'Preview of ' + file.name} />
}

async function validate(file: File) {
  if (file.size > maxBytes) throw new Error('Each photo must be at most 5 MiB.')
  const signature = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => signature[index] === byte)
  const jpeg = signature[0] === 255 && signature[1] === 216 && signature[2] === 255
  if (!png && !jpeg) throw new Error('Choose a JPEG or PNG photo.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    if (image.naturalWidth * image.naturalHeight > 24_000_000) throw new Error('Photos must be at most 24 megapixels.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function EvidencePicker({ files, onChange, onChecking, error }: Props) {
  const [message, setMessage] = useState('')
  const [camera, setCamera] = useState(false)
  const [checking, setChecking] = useState(false)
  const nativeInput = useRef<HTMLInputElement>(null)
  const replaceInput = useRef<HTMLInputElement>(null)
  const replaceAt = useRef(0)
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const lifetime = useRef(0)
  const cameraRequest = useRef(0)

  function stopTracks() {
    cameraRequest.current++
    stream.current?.getTracks().forEach(track => track.stop())
    stream.current = null
  }

  useEffect(() => {
    const depart = () => {
      lifetime.current++
      stopTracks()
    }
    window.addEventListener('pagehide', depart)
    return () => {
      window.removeEventListener('pagehide', depart)
      depart()
      onChecking(false)
    }
  }, [onChecking])

  useEffect(() => {
    if (camera && video.current && stream.current) video.current.srcObject = stream.current
  }, [camera])

  async function select(incoming: File[], replace?: number) {
    if (incoming.length === 0) return
    const current = lifetime.current
    const next = replace === undefined ? [...files, ...incoming] : files.map((file, index) =>
      index === replace ? incoming[0] : file)
    if (next.length > 5 || next.reduce((size, file) => size + file.size, 0) > 25 * 1024 * 1024) {
      setMessage('Choose up to 5 photos and 25 MiB combined.')
      return
    }
    setChecking(true)
    onChecking(true)
    try {
      await Promise.all(incoming.map(validate))
      if (lifetime.current !== current) return
      setMessage('')
      onChange(next)
    } catch (failure) {
      if (lifetime.current === current) {
        setMessage(failure instanceof Error && failure.name !== 'EncodingError'
          ? failure.message : 'This photo could not be opened.')
      }
    } finally {
      if (lifetime.current === current) {
        setChecking(false)
        onChecking(false)
      }
    }
  }

  async function startCamera() {
    if (navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches
        && nativeInput.current && 'capture' in nativeInput.current) {
      nativeInput.current.click()
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage('Camera unavailable. You can upload an existing photo.')
      return
    }
    setMessage('')
    const request = ++cameraRequest.current
    setCamera(true)
    try {
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      if (cameraRequest.current !== request) {
        next.getTracks().forEach(track => track.stop())
        return
      }
      stream.current = next
      if (video.current) video.current.srcObject = next
    } catch {
      if (cameraRequest.current === request) {
        setCamera(false)
        setMessage('Camera access unavailable. You can upload an existing photo.')
      }
    }
  }

  function capture() {
    const preview = video.current
    if (!preview?.videoWidth || !preview.videoHeight) {
      setMessage('Camera is still starting.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = preview.videoWidth
    canvas.height = preview.videoHeight
    canvas.getContext('2d')?.drawImage(preview, 0, 0)
    stopTracks()
    setCamera(false)
    const current = lifetime.current
    canvas.toBlob(blob => {
      if (blob && lifetime.current === current) void select([new File([blob], 'camera-photo.jpg', { type: 'image/jpeg' })])
    }, 'image/jpeg', 0.9)
  }

  return <section className="complaint-enrichment" aria-labelledby="complaint-photo-label">
    <h3 id="complaint-photo-label">Photographic evidence <small>Required</small></h3>
    <p>JPEG or PNG. 1–5 photos, up to 5 MiB each.</p>
    <p role="status">{files.length}/5 photos added</p>
    <div className="complaint-extra-actions">
      <button type="button" disabled={checking || files.length >= 5 || camera} onClick={() => void startCamera()}>
        <span aria-hidden="true">▣ </span>Take Photo
      </button>
      <label className="complaint-upload"><span aria-hidden="true">↑&nbsp;</span>Upload Images <input type="file" accept={supported} multiple disabled={checking || files.length >= 5}
        onChange={event => { void select(Array.from(event.target.files ?? [])); event.target.value = '' }} /></label>
    </div>
    <input ref={nativeInput} type="file" accept={supported} capture="environment" hidden
      onChange={event => { void select(Array.from(event.target.files ?? [])); event.target.value = '' }} />
    <input ref={replaceInput} type="file" accept={supported} hidden
      onChange={event => { void select(Array.from(event.target.files ?? []), replaceAt.current); event.target.value = '' }} />
    {camera && <div className="complaint-camera">
      <video ref={video} autoPlay playsInline muted aria-label="Camera preview" />
      <button type="button" onClick={capture}>Capture Photo</button>
      <button type="button" onClick={() => { stopTracks(); setCamera(false) }}>Close Camera</button>
    </div>}
    {checking && <p role="status">Checking photos…</p>}
    {(message || error) && <p className="error" role="alert">{message || error}</p>}
    {files.length > 0 && <ul className="complaint-previews">
      {files.map((file, index) => <li key={index}><Preview file={file} />
        <button type="button" disabled={checking} aria-label={'Remove photo ' + (index + 1)}
          onClick={() => { setMessage(''); onChange(files.filter((_, position) => index !== position)) }}>Remove</button>
        <button type="button" disabled={checking} aria-label={'Replace photo ' + (index + 1)}
          onClick={() => { replaceAt.current = index; replaceInput.current?.click() }}>Replace</button>
      </li>)}
    </ul>}
  </section>
}
