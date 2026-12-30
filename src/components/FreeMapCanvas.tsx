import L from 'leaflet';
import { useEffect, useRef } from 'react';
import {
  BANGLADESH_CENTER,
  getCategoryColor,
  getDistrictName,
  getPinSvg,
  getSeverityColor,
} from '../lib/constants';
import type { DistrictInfo, IncidentRecord, Language } from '../types';

interface FreeMapCanvasProps {
  positionedIncidents: { ev: IncidentRecord; lat: number; lng: number }[];
  visibleIncidents: IncidentRecord[];
  districts: DistrictInfo[];
  mapLayerMode: 'both' | 'pins' | 'hotspots';
  isDark: boolean;
  lang: Language;
  camera: { lat: number; lng: number; zoom: number; key: string };
  onSelectIncident: (inc: IncidentRecord) => void;
  onSelectDistrict: (districtId: string) => void;
}

const OSM_PRIMARY_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const CARTO_LIGHT_FALLBACK = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
const CARTO_DARK_FALLBACK = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';

export function FreeMapCanvas({
  positionedIncidents,
  visibleIncidents,
  districts,
  mapLayerMode,
  isDark,
  lang,
  camera,
  onSelectIncident,
  onSelectDistrict,
}: FreeMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const hotspotLayerRef = useRef<L.LayerGroup | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const lastCameraKeyRef = useRef('');

  const onSelectIncidentRef = useRef(onSelectIncident);
  onSelectIncidentRef.current = onSelectIncident;
  const onSelectDistrictRef = useRef(onSelectDistrict);
  onSelectDistrictRef.current = onSelectDistrict;

  // Initialize Leaflet map once with OpenStreetMap
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [BANGLADESH_CENTER[0], BANGLADESH_CENTER[1]],
      zoom: 7,
      minZoom: 6,
      maxZoom: 19,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    hotspotLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      hotspotLayerRef.current = null;
      markerLayerRef.current = null;
    };
  }, []);

  // Load OpenStreetMap tiles (with CARTO fallback if OSM is temporarily blocked)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    const tilePane = map.getPane('tilePane');
    let switchedToFallback = false;

    if (tilePane) {
      tilePane.style.filter = isDark
        ? 'invert(100%) hue-rotate(180deg) brightness(92%) contrast(90%)'
        : '';
    }

    const layer = L.tileLayer(OSM_PRIMARY_URL, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    layer.on('tileerror', () => {
      if (switchedToFallback || !mapRef.current) return;
      switchedToFallback = true;
      mapRef.current.removeLayer(layer);
      const pane = mapRef.current.getPane('tilePane');
      if (pane) pane.style.filter = '';
      const fallback = L.tileLayer(isDark ? CARTO_DARK_FALLBACK : CARTO_LIGHT_FALLBACK, {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19,
      });
      fallback.addTo(mapRef.current);
      tileLayerRef.current = fallback;
    });

    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [isDark]);

  // Camera pan/zoom updates (avoid flyTo on initial mount or zero-size container)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !camera.key || camera.key === lastCameraKeyRef.current) return;
    lastCameraKeyRef.current = camera.key;

    if (camera.key === 'init') return;
    if (
      !Number.isFinite(camera.lat) ||
      !Number.isFinite(camera.lng) ||
      !Number.isFinite(camera.zoom)
    ) {
      return;
    }

    map.invalidateSize();
    const size = map.getSize();
    const target: L.LatLngExpression = [camera.lat, camera.lng];
    if (!size || size.x <= 0 || size.y <= 0) {
      map.setView(target, camera.zoom, { animate: false });
      return;
    }

    try {
      map.flyTo(target, camera.zoom, { duration: 0.6 });
    } catch {
      map.setView(target, camera.zoom, { animate: false });
    }
  }, [camera.lat, camera.lng, camera.zoom, camera.key]);

  // Render district hotspot circles
  useEffect(() => {
    const group = hotspotLayerRef.current;
    if (!group) return;
    group.clearLayers();

    const enabled = mapLayerMode === 'hotspots' || mapLayerMode === 'both';
    if (!enabled) return;

    const strong = mapLayerMode === 'hotspots';
    const statsByDistrict: Record<string, { count: number; maxSev: number }> = {};
    for (const ev of visibleIncidents) {
      const cur = statsByDistrict[ev.districtId] ?? { count: 0, maxSev: 0 };
      cur.count += 1;
      cur.maxSev = Math.max(cur.maxSev, ev.severity);
      statsByDistrict[ev.districtId] = cur;
    }

    for (const dist of districts) {
      const st = statsByDistrict[dist.id];
      if (!st || !Number.isFinite(dist.lat) || !Number.isFinite(dist.lng)) continue;
      const color = getSeverityColor(st.maxSev, isDark);
      const radius = Math.min(46000, 9000 + Math.sqrt(st.count) * 7800);

      const circle = L.circle([dist.lat, dist.lng], {
        radius,
        color,
        opacity: strong ? 0.68 : 0.32,
        weight: strong ? 1.6 : 0.9,
        fillColor: color,
        fillOpacity: strong ? 0.25 : 0.11,
        interactive: strong,
      });

      if (strong) {
        circle.on('click', () => onSelectDistrictRef.current(dist.id));
        const tip = document.createElement('span');
        tip.textContent = `${lang === 'bn' ? dist.name : dist.nameEn}: ${st.count}`;
        circle.bindTooltip(tip, { direction: 'top' });
      }
      circle.addTo(group);
    }
  }, [visibleIncidents, districts, mapLayerMode, isDark, lang]);

  // Render SVG incident pins
  useEffect(() => {
    const group = markerLayerRef.current;
    if (!group) return;
    group.clearLayers();

    const enabled = mapLayerMode === 'pins' || mapLayerMode === 'both';
    if (!enabled) return;

    for (const { ev, lat, lng } of positionedIncidents) {
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const size = ev.severity >= 4 ? 22 : ev.severity === 3 ? 18 : 15;
      const color = getCategoryColor(ev.primaryCategory, isDark);
      const icon = L.divIcon({
        className: '',
        html: `<div class="cs-marker-pin" style="color:${color};width:${size}px;height:${size}px;filter:drop-shadow(0 1px 2px rgba(0,0,0,0.34))">${getPinSvg(ev.primaryCategory, size)}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([lat, lng], {
        icon,
        zIndexOffset: ev.severity * 100,
      });

      // XSS-safe DOM tooltip using textContent only
      const tipEl = document.createElement('div');
      tipEl.style.maxWidth = '220px';
      const metaEl = document.createElement('div');
      metaEl.style.fontSize = '11px';
      metaEl.style.opacity = '0.75';
      metaEl.textContent = `${ev.dateLabel} · ${getDistrictName(ev, lang)}`;
      const titleEl = document.createElement('div');
      titleEl.style.fontSize = '12.5px';
      titleEl.style.fontWeight = '600';
      titleEl.style.whiteSpace = 'normal';
      titleEl.textContent = ev.summary;
      tipEl.appendChild(metaEl);
      tipEl.appendChild(titleEl);
      marker.bindTooltip(tipEl, { direction: 'top', offset: [0, -Math.round(size / 2)] });

      marker.on('click', () => {
        onSelectIncidentRef.current(ev);
      });
      marker.addTo(group);
    }
  }, [positionedIncidents, mapLayerMode, isDark, lang]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full z-0"
      aria-label="Bangladesh interactive crime map"
    />
  );
}
