import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { pinIcon, TILES, ATTRIBUTION } from './MapView.jsx';
import { useUI } from '../context/UIContext.jsx';
import Icon from './Icons.jsx';

/**
 * Owner-side map picker: click the map to drop a pin, or type an address and press "Find on map".
 * Reports { lat, lng } through onChange. Optional: owners may leave the map empty.
 */
export default function LocationPicker({ lat, lng, onChange, query }) {
  const { toast } = useUI();
  const ref = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const changeRef = useRef(onChange);
  const [busy, setBusy] = useState(false);
  changeRef.current = onChange;

  const hasPoint = typeof lat === 'number' && typeof lng === 'number';

  useEffect(() => {
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView(hasPoint ? [lat, lng] : [30.3753, 69.3451], hasPoint ? 14 : 5);
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    map.on('click', (e) => changeRef.current({ lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) }));
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keep the marker in sync with the lat/lng props
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (hasPoint) {
      if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
      else markerRef.current = L.marker([lat, lng], { icon: pinIcon }).addTo(map);
      map.setView([lat, lng], Math.max(map.getZoom(), 14));
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [lat, lng, hasPoint]);

  const find = async () => {
    const q = (query || '').trim();
    if (q.length < 3) return toast('Type the location above first', 'error');
    setBusy(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!data.length) toast('Could not find that place. Click the map to place the pin.', 'error');
      else onChange({ lat: Number(Number(data[0].lat).toFixed(6)), lng: Number(Number(data[0].lon).toFixed(6)) });
    } catch {
      toast('Map search failed. Click the map to place the pin.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: '0.6rem' }}>
      <div className="row">
        <button type="button" className="btn btn-outline btn-sm" onClick={find} disabled={busy}>
          <Icon name="search" size={14} /> {busy ? 'Searching…' : 'Find location on map'}
        </button>
        {hasPoint && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange({ lat: null, lng: null })}>
            Remove pin
          </button>
        )}
        <span className="hint">
          {hasPoint ? `Pin at ${lat}, ${lng}` : 'Optional — click the map to drop a pin so tenants can see it on the map view.'}
        </span>
      </div>
      <div ref={ref} className="map-box" style={{ height: 300 }} />
    </div>
  );
}
