import { useEffect, useRef } from 'react'
import { circleMarker, divIcon, map, marker, tileLayer } from 'leaflet'
import type { CircleMarker, Map as LeafletMap, Marker } from 'leaflet'
import type { Coordinates } from './issue-location'
import 'leaflet/dist/leaflet.css'

type Props = {
  issue: Coordinates | null
  device: Coordinates | null
  onSelect: (location: Coordinates) => void
  onUnavailable: () => void
  unavailable: boolean
}

export default function IssueMap({ issue, device, onSelect, onUnavailable, unavailable }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const instance = useRef<LeafletMap | null>(null)
  const issueMarker = useRef<Marker | null>(null)
  const deviceMarker = useRef<CircleMarker | null>(null)

  useEffect(() => {
    if (!container.current) return
    const url = import.meta.env.VITE_COMPLAINT_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    if (!url) {
      onUnavailable()
      return
    }
    const layer = map(container.current).setView([21.1458, 79.0882], 12)
    instance.current = layer
    layer.on('click', event => onSelect({ latitude: event.latlng.lat, longitude: event.latlng.wrap().lng }))
    tileLayer(url, {
      attribution: import.meta.env.VITE_COMPLAINT_TILE_ATTRIBUTION
        ?? '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
      referrerPolicy: 'strict-origin',
      keepBuffer: 0,
      updateWhenIdle: true,
    }).on('tileerror', onUnavailable).addTo(layer)
    return () => {
      instance.current = null
      issueMarker.current = null
      deviceMarker.current = null
      layer.remove()
    }
  }, [onSelect, onUnavailable])

  useEffect(() => {
    if (!instance.current) return
    issueMarker.current?.remove()
    deviceMarker.current?.remove()
    issueMarker.current = issue ? marker([issue.latitude, issue.longitude], {
      draggable: true,
      title: 'Selected issue location',
      icon: divIcon({ className: 'complaint-issue-pin', iconSize: [24, 24], iconAnchor: [12, 12] }),
    }).on('dragend', event => {
      const point = (event.target as Marker).getLatLng().wrap()
      onSelect({ latitude: point.lat, longitude: point.lng })
    }).addTo(instance.current) : null
    deviceMarker.current = device ? circleMarker([device.latitude, device.longitude], { color: '#205cb0', radius: 6 })
      .bindTooltip('Current device location').addTo(instance.current) : null
  }, [device, issue, onSelect])

  useEffect(() => {
    if (device) instance.current?.panTo([device.latitude, device.longitude])
  }, [device])

  return <>
    <div className="complaint-map" ref={container} aria-label="Issue location map" />
    {!unavailable && <button type="button" onClick={() => {
      const center = instance.current?.getCenter().wrap()
      if (center) onSelect({ latitude: center.lat, longitude: center.lng })
    }}>Select Map Center</button>}
  </>
}
