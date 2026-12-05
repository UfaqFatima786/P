import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { money } from '../lib/format.js';

export const pinIcon = L.divIcon({
  className: 'map-pin',
  html: '<span></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -26],
});

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Shows properties that have lat/lng as pins. Clicking a popup link opens the property. */
export default function MapView({ items, height = 520 }) {
  const ref = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView([30.3753, 69.3451], 5);
    L.tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Popup links navigate inside the SPA instead of reloading the page.
    const onClick = (e) => {
      const a = e.target.closest('a[data-nav]');
      if (a) {
        e.preventDefault();
        navigate(a.getAttribute('data-nav'));
      }
    };
    const el = ref.current;
    el.addEventListener('click', onClick);
    return () => {
      el.removeEventListener('click', onClick);
      map.remove();
      mapRef.current = null;
    };
  }, [navigate]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const points = [];
    items.forEach((p) => {
      if (typeof p.lat !== 'number' || typeof p.lng !== 'number') return;
      const cover = p.images && p.images[0] ? `<img src="${esc(p.images[0].url)}" alt="" />` : '';
      const html = `
        <div class="map-popup">
          ${cover}
          <strong>${esc(p.title)}</strong>
          <div>${esc(money(p.rent))} / month</div>
          <div class="muted">${esc(p.location)}</div>
          <a href="/properties/${esc(p._id)}" data-nav="/properties/${esc(p._id)}">View details →</a>
        </div>`;
      L.marker([p.lat, p.lng], { icon: pinIcon, title: p.title }).bindPopup(html).addTo(layer);
      points.push([p.lat, p.lng]);
    });
    if (points.length === 1) map.setView(points[0], 14);
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
  }, [items]);

  return <div ref={ref} className="map-box" style={{ height }} role="region" aria-label="Map of properties" />;
}
