import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Copy, Download, ExternalLink, Layers, LocateFixed, MapPin, Share2, Trash2, Upload } from 'lucide-react';
import { pickLang, stageLabel } from '../i18n/labels';
import {
  ACQUISITION_STAGES,
  type LandParcel,
  type LandProject,
  type Language,
  type LatLngPoint,
  type ParcelGisMeta,
} from '../types/landAcquisition';
import { formatAreaPerchesAndSqM, generateKmlFromPolygon, parseKmlString } from '../utils/kmlParser';

interface ParcelMapAndKmlViewProps {
  lang: Language;
  projects: LandProject[];
  parcels: LandParcel[];
  gisMap: Record<string, ParcelGisMeta>;
  selectedParcelId: string | null;
  onSelectParcel: (parcelId: string) => void;
  onUpdateParcelPolygon: (parcelId: string, polygon: LatLngPoint[], centroid: LatLngPoint, areaSqM: number, kmlName: string) => void;
  onClearParcelPolygon: (parcelId: string) => void;
  canEdit: boolean;
  defaultCenter?: [number, number];
}

const MATARA_CENTER: [number, number] = [5.9485, 80.5353];

type MapLayerMode = 'hybrid' | 'satellite' | 'roadmap';

function stageHexColor(stageCode: string): string {
  if (stageCode === '17_HANDOVER' || stageCode === '16_SECTION_38') return '#10b981';
  if (stageCode === '15_COMPENSATION' || stageCode === '14_SECTION_17_AWARD' || stageCode === '13_VALUATION') return '#7c3aed';
  if (stageCode === '05_SECTION_4' || stageCode === '06_OBJECTION_INQUIRY' || stageCode === '12_SECTION_10') return '#d97706';
  return '#64748b';
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function ParcelMapAndKmlView({
  lang,
  projects,
  parcels,
  gisMap,
  selectedParcelId,
  onSelectParcel,
  onUpdateParcelPolygon,
  onClearParcelPolygon,
  canEdit,
  defaultCenter = MATARA_CENTER,
}: ParcelMapAndKmlViewProps) {
  const [mapTypeId, setMapTypeId] = useState<MapLayerMode>('hybrid');
  const [kmlText, setKmlText] = useState('');
  const [kmlError, setKmlError] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const baseLayersRef = useRef<L.TileLayer[]>([]);
  const vectorGroupRef = useRef<L.FeatureGroup | null>(null);
  const layerByParcelIdRef = useRef<Record<string, { polygon?: L.Polygon; marker: L.CircleMarker }>>({});
  const onSelectRef = useRef(onSelectParcel);
  onSelectRef.current = onSelectParcel;

  const selectedParcel = useMemo(
    () => parcels.find((p) => p.id === selectedParcelId) || parcels[0] || null,
    [parcels, selectedParcelId]
  );
  const selectedMeta = selectedParcel ? gisMap[selectedParcel.id] : undefined;
  const selectedProject = selectedParcel
    ? projects.find(
        (pr) =>
          pr.id === selectedParcel.project_id ||
          (Boolean(pr.project_code) &&
            (selectedParcel.project_code || '').trim().toLowerCase() === pr.project_code.trim().toLowerCase())
      )
    : undefined;
  const selectedStage = selectedParcel
    ? ACQUISITION_STAGES.find((s) => s.code === selectedParcel.current_status)
    : undefined;

  // Initialize Leaflet map instance once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: defaultCenter,
      zoom: 15,
      zoomControl: true,
    });

    const vectorGroup = L.featureGroup().addTo(map);
    mapInstanceRef.current = map;
    vectorGroupRef.current = vectorGroup;

    // Ensure proper sizing after mount inside glass container
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      vectorGroupRef.current = null;
      baseLayersRef.current = [];
      layerByParcelIdRef.current = {};
    };
  }, []);

  // Switch free OpenStreetMap / Esri Satellite tile layers without API keys
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    for (const tl of baseLayersRef.current) {
      map.removeLayer(tl);
    }
    baseLayersRef.current = [];

    if (mapTypeId === 'roadmap') {
      const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);
      baseLayersRef.current = [osm];
    } else if (mapTypeId === 'satellite') {
      const esriSat = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
        }
      ).addTo(map);
      baseLayersRef.current = [esriSat];
    } else {
      const esriSat = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          attribution: 'Tiles &copy; Esri & OpenStreetMap',
        }
      ).addTo(map);
      const esriRoads = L.tileLayer(
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          opacity: 0.85,
        }
      ).addTo(map);
      const esriLabels = L.tileLayer(
        'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 19,
          opacity: 0.9,
        }
      ).addTo(map);
      baseLayersRef.current = [esriSat, esriRoads, esriLabels];
    }
  }, [mapTypeId]);

  // Render parcel polygons and centroid markers onto Leaflet vector group
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = vectorGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    layerByParcelIdRef.current = {};

    for (const parcel of parcels) {
      const meta = gisMap[parcel.id];
      if (!meta?.centroid) continue;

      const isSelected = parcel.id === selectedParcel?.id;
      const color = stageHexColor(parcel.current_status);
      const stageDef = ACQUISITION_STAGES.find((s) => s.code === parcel.current_status);
      const parcelTitle = parcel.parcel_id || parcel.parcel_number || parcel.id;
      const areaLabel = meta.areaSqMeters
        ? formatAreaPerchesAndSqM(meta.areaSqMeters)
        : parcel.land_extent || '—';

      const sourceLabel = meta.kmlSourceName === 'GPS (location)'
        ? pickLang(lang, 'GPS ඛණ්ඩාංක (location)', 'GPS (location)', 'GPS (location)')
        : meta.kmlSourceName
          ? `KML: ${meta.kmlSourceName}`
          : pickLang(lang, 'තාවකාලික ස්ථානය (KML/GPS නොමැත)', 'தற்காலிக இடம் (KML/GPS இல்லை)', 'Placeholder (No KML/GPS)');
      const sourceColor = meta.kmlSourceName ? '#047857' : '#b45309';

      const boundariesLine = [
        parcel.boundary_north ? `${pickLang(lang, 'උ', 'வ', 'N')}: ${parcel.boundary_north}` : '',
        parcel.boundary_east ? `${pickLang(lang, 'නැ', 'கி', 'E')}: ${parcel.boundary_east}` : '',
        parcel.boundary_south ? `${pickLang(lang, 'ද', 'தெ', 'S')}: ${parcel.boundary_south}` : '',
        parcel.boundary_west ? `${pickLang(lang, 'බ', 'மே', 'W')}: ${parcel.boundary_west}` : '',
      ]
        .filter(Boolean)
        .join(' · ');

      const popupHtml = `
        <div style="min-width:190px;font-family:Plus Jakarta Sans,Noto Sans Sinhala,sans-serif;font-size:12px;line-height:1.45;color:#1e1b4b;">
          <div style="font-weight:700;font-family:IBM Plex Mono,monospace;color:#4c1d95;">${escapeHtml(parcelTitle)}</div>
          <div style="color:#475569;margin-top:2px;">${escapeHtml(parcel.GnDivision || '—')} · ${escapeHtml(areaLabel)}</div>
          <div style="margin-top:4px;font-weight:600;color:${color};">${escapeHtml(stageLabel(lang, stageDef))}</div>
          ${boundariesLine ? `<div style="margin-top:3px;font-size:10px;color:#334155;">${escapeHtml(boundariesLine)}</div>` : ''}
          <div style="margin-top:3px;font-size:10px;font-weight:600;color:${sourceColor};">${escapeHtml(sourceLabel)}</div>
        </div>
      `;

      let poly: L.Polygon | undefined;
      if (meta.polygon && meta.polygon.length >= 3) {
        const latLngs: L.LatLngExpression[] = meta.polygon.map((pt) => [pt.lat, pt.lng]);
        poly = L.polygon(latLngs, {
          color: isSelected ? '#fbbf24' : color,
          weight: isSelected ? 3 : 1.75,
          opacity: 0.95,
          fillColor: color,
          fillOpacity: isSelected ? 0.5 : 0.28,
        });
        poly.bindPopup(popupHtml);
        poly.on('click', () => {
          onSelectRef.current(parcel.id);
        });
        poly.addTo(group);
      }

      const marker = L.circleMarker([meta.centroid.lat, meta.centroid.lng], {
        radius: isSelected ? 7 : 5,
        color: isSelected ? '#fbbf24' : '#ffffff',
        weight: isSelected ? 2.5 : 1.5,
        fillColor: color,
        fillOpacity: 0.95,
      });
      marker.bindPopup(popupHtml);
      marker.bindTooltip(parcelTitle, {
        direction: 'top',
        offset: [0, -6],
      });
      marker.on('click', () => {
        onSelectRef.current(parcel.id);
      });
      marker.addTo(group);

      layerByParcelIdRef.current[parcel.id] = { polygon: poly, marker };
    }
  }, [parcels, gisMap, selectedParcel?.id, lang]);

  // Smoothly focus map on currently selected parcel
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedParcel) return;
    const entry = layerByParcelIdRef.current[selectedParcel.id];
    const meta = gisMap[selectedParcel.id];

    if (entry?.polygon) {
      const b = entry.polygon.getBounds();
      if (b.isValid()) {
        map.fitBounds(b, { padding: [60, 60], maxZoom: 17, animate: true });
      }
    } else if (meta?.centroid) {
      map.setView([meta.centroid.lat, meta.centroid.lng], 16, { animate: true });
    }
  }, [selectedParcel?.id, gisMap]);

  const handleFitAllParcels = () => {
    const map = mapInstanceRef.current;
    const group = vectorGroupRef.current;
    if (!map || !group) return;
    const bounds = group.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16, animate: true });
    } else {
      map.setView(defaultCenter, 14, { animate: true });
    }
  };

  const handleKmlFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedParcel) return;
    setKmlError(null);
    try {
      const text = await file.text();
      const parsed = parseKmlString(text);
      const first = parsed[0];
      onUpdateParcelPolygon(selectedParcel.id, first.coordinates, first.centroid, first.areaSqMeters, file.name);
      setKmlText(text);
    } catch (err) {
      setKmlError(err instanceof Error ? err.message : 'Unable to parse KML');
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyPastedKml = () => {
    if (!selectedParcel || !kmlText.trim()) return;
    setKmlError(null);
    try {
      const parsed = parseKmlString(kmlText);
      const first = parsed[0];
      onUpdateParcelPolygon(
        selectedParcel.id,
        first.coordinates,
        first.centroid,
        first.areaSqMeters,
        `${selectedParcel.parcel_id || selectedParcel.parcel_number}_google_earth.kml`
      );
    } catch (err) {
      setKmlError(err instanceof Error ? err.message : 'Invalid KML XML');
    }
  };

  const handleExportKml = () => {
    if (!selectedParcel || !selectedMeta) return;
    const parcelTitle = selectedParcel.parcel_id || selectedParcel.parcel_number;
    const kml = generateKmlFromPolygon(
      parcelTitle,
      `${selectedProject?.project_name || ''} | ${selectedParcel.GnDivision} | ${stageLabel(lang, selectedStage)}`,
      selectedMeta.polygon
    );
    const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${parcelTitle.replace(/[/\\]/g, '_')}.kml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const shareUrl = useMemo(() => {
    if (!selectedParcel || !selectedMeta) return '';
    const base = window.location.origin + window.location.pathname;
    return `${base}?parcel=${encodeURIComponent(selectedParcel.id)}&lat=${selectedMeta.centroid.lat}&lng=${selectedMeta.centroid.lng}`;
  }, [selectedParcel, selectedMeta]);

  const handleCopyShareLink = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2000);
  };

  const layerModes: Array<{ id: MapLayerMode; label: string }> = [
    { id: 'hybrid', label: pickLang(lang, 'Hybrid (චන්ද්‍රිකා + මාර්ග)', 'Hybrid', 'Hybrid') },
    { id: 'satellite', label: pickLang(lang, 'Satellite (චන්ද්‍රිකා)', 'Satellite', 'Satellite') },
    { id: 'roadmap', label: pickLang(lang, 'OpenStreetMap', 'OpenStreetMap', 'OpenStreetMap') },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="royal-glass flex flex-col rounded-2xl p-4 lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'OpenStreetMap / චන්ද්‍රිකා බිම් කොටස් සහ Google Earth Pro (.kml) සිතියම',
                'OpenStreetMap / செயற்கைக்கோள் & Google Earth Pro Polygon வரைபடம்',
                'Live OpenStreetMap / Satellite & Google Earth Pro Polygon Map'
              )}
            </h3>
            <p className="text-xs text-violet-700/80 dark:text-violet-300">
              {pickLang(
                lang,
                `මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · සිතියම්ගත බිම් කොටස් ${parcels.length} (API Key අවශ්‍ය නොවේ)`,
                `மாத்தறை பிரதேச செயலகம் · ${parcels.length} காணிகள்`,
                `Matara Divisional Secretariat · ${parcels.length} mapped allotments (No API Key required)`
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleFitAllParcels}
              className="inline-flex items-center gap-1 rounded-xl border border-violet-200/80 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:bg-violet-950/70 dark:text-amber-200"
              title={pickLang(lang, 'සියලු බිම් කොටස් පෙන්වන්න', 'அனைத்தையும் காட்டு', 'Fit all parcels')}
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span>{pickLang(lang, 'සියල්ල පෙන්වන්න', 'அனைத்தும்', 'Fit All')}</span>
            </button>
            <div className="flex items-center gap-1 rounded-xl border border-violet-200/70 bg-violet-100/60 p-1 dark:border-violet-800 dark:bg-violet-950/60">
              {layerModes.map((tp) => (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => setMapTypeId(tp.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    mapTypeId === tp.id
                      ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                      : 'text-violet-800 hover:bg-white/60 dark:text-violet-200'
                  }`}
                >
                  {tp.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-0 h-[460px] w-full overflow-hidden rounded-xl border border-violet-200/70 dark:border-violet-800">
          <div ref={mapContainerRef} className="h-full w-full" />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-violet-200/70 pt-3 text-xs text-violet-800 dark:border-violet-800 dark:text-violet-200">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-slate-500" />
              {pickLang(lang, '2–7 වගන්ති හා මැනුම්', 'பிரிவு 2–7 & அளவை', 'Sec 2–7 Notices & Survey')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-amber-600" />
              {pickLang(lang, 'විරෝධතා / 10 වගන්තිය', 'ஆட்சேபனை / பிரிவு 10', 'Objection / Sec 10 Window')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-violet-600" />
              {pickLang(lang, 'තක්සේරු / 17 වගන්තිය / ගෙවීම්', 'மதிப்பீடு / பிரிவு 17 / கொடுப்பனவு', 'Valuation / Sec 17 / Payment')}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-emerald-500" />
              {pickLang(lang, '38 පවරා ගැනීම හා භාරදීම', 'பிரிவு 38 & ஒப்படைப்பு', 'Sec 38 Vesting & Handover')}
            </span>
          </div>
          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            OpenStreetMap + Esri Satellite (Leaflet)
          </span>
        </div>
      </div>

      <div className="space-y-4 lg:col-span-4">
        <div className="royal-glass rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between border-b border-violet-200/70 pb-2 dark:border-amber-400/20">
            <span className="text-xs font-bold text-violet-950 dark:text-white">
              {pickLang(lang, 'තෝරාගත් බිම් කොටස', 'தேர்ந்தெடுக்கப்பட்ட காணி', 'Selected Parcel GIS Details')}
            </span>
            <select
              value={selectedParcel?.id || ''}
              onChange={(e) => onSelectParcel(e.target.value)}
              className="max-w-[185px] rounded-lg border border-violet-200 bg-white px-2 py-1 font-mono text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
            >
              {parcels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.parcel_id || p.parcel_number}
                </option>
              ))}
            </select>
          </div>

          {selectedParcel && selectedMeta ? (
            <div className="space-y-2.5 text-xs">
              <p className="font-bold text-violet-950 dark:text-white">{selectedProject?.project_name || selectedParcel.project_code}</p>
              <div className="grid grid-cols-2 gap-2 text-violet-700 dark:text-violet-300">
                <div>
                  <span className="block text-[11px] opacity-75">{pickLang(lang, 'ග්‍රාම නිලධාරී වසම', 'கிராம சேவகர் பிரிவு', 'GN Division')}</span>
                  <span className="font-semibold text-violet-950 dark:text-white">{selectedParcel.GnDivision || '—'}</span>
                </div>
                <div>
                  <span className="block text-[11px] opacity-75">{pickLang(lang, 'පිඹුර / කැබලි', 'வரைபடம் / துண்டு', 'Plan / Lot')}</span>
                  <span className="font-mono font-semibold text-violet-950 dark:text-white">
                    {selectedParcel.preliminary_plan_no || selectedParcel.surveyPlan || '—'} · {selectedParcel.lotNo || '—'}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] opacity-75">{pickLang(lang, 'ඛණ්ඩාංක', 'ஆள்கூறுகள்', 'Coordinates')}</span>
                  <span className="font-mono text-violet-950 tabular-nums dark:text-amber-300">
                    {selectedMeta.centroid.lat}, {selectedMeta.centroid.lng}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] opacity-75">{pickLang(lang, 'වර්ගඵලය', 'பரப்பளவு', 'GIS Polygon Area')}</span>
                  <span className="font-semibold text-violet-950 tabular-nums dark:text-white">
                    {selectedMeta.areaSqMeters ? formatAreaPerchesAndSqM(selectedMeta.areaSqMeters) : selectedParcel.land_extent || '—'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-violet-200/70 bg-violet-50/70 p-2.5 dark:border-violet-700 dark:bg-violet-950/60">
                <span className="block text-[11px] text-violet-600 dark:text-violet-300">
                  {pickLang(lang, 'වත්මන් අත්පත් අදියර', 'தற்போதைய நிலை', 'Current Acquisition Stage')}
                </span>
                <span className="font-bold text-violet-950 dark:text-amber-200">{stageLabel(lang, selectedStage)}</span>
              </div>

              {(selectedParcel.boundary_north ||
                selectedParcel.boundary_east ||
                selectedParcel.boundary_south ||
                selectedParcel.boundary_west) && (
                <div className="rounded-xl border border-violet-200/70 bg-white/70 p-2.5 text-[11px] dark:border-violet-700/70 dark:bg-violet-950/50">
                  <span className="mb-1 block font-bold text-violet-900 dark:text-amber-200">
                    {pickLang(lang, 'හතර මායිම්', 'நான்கு எல்லைகள்', 'Four Boundaries')}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5 text-violet-800 dark:text-violet-200">
                    <p><span className="opacity-70">{pickLang(lang, 'උතුර:', 'வடக்கு:', 'N:')}</span> {selectedParcel.boundary_north || '—'}</p>
                    <p><span className="opacity-70">{pickLang(lang, 'නැගෙනහිර:', 'கிழக்கு:', 'E:')}</span> {selectedParcel.boundary_east || '—'}</p>
                    <p><span className="opacity-70">{pickLang(lang, 'දකුණ:', 'தெற்கு:', 'S:')}</span> {selectedParcel.boundary_south || '—'}</p>
                    <p><span className="opacity-70">{pickLang(lang, 'බටහිර:', 'மேற்கு:', 'W:')}</span> {selectedParcel.boundary_west || '—'}</p>
                  </div>
                </div>
              )}

              <div
                className={`rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${
                  selectedMeta.kmlSourceName
                    ? 'border-emerald-200/80 bg-emerald-50/80 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-amber-200/80 bg-amber-50/80 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                }`}
              >
                {selectedMeta.kmlSourceName === 'GPS (location)'
                  ? pickLang(
                      lang,
                      'සැබෑ GPS ඛණ්ඩාංක (Sheet location තීරුවෙන්)',
                      'உண்மையான GPS ஆள்கூறுகள்',
                      'Exact GPS Coordinates (from location field)'
                    )
                  : selectedMeta.kmlSourceName
                    ? pickLang(
                        lang,
                        `KML බද්ධ කළ සැබෑ මායිම (${selectedMeta.kmlSourceName})`,
                        `KML இணைக்கப்பட்ட எல்லை (${selectedMeta.kmlSourceName})`,
                        `Bound KML Polygon (${selectedMeta.kmlSourceName})`
                      )
                    : pickLang(
                        lang,
                        'තාවකාලික ආදර්ශ ස්ථානයකි — සැබෑ ස්ථානය සඳහා .kml හෝ GPS ඛණ්ඩාංක එක් කරන්න',
                        'தற்காலிக இடம் — .kml அல்லது GPS சேர்க்கவும்',
                        'Placeholder location — bind a .kml file or enter GPS coordinates'
                      )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
                >
                  {shareCopied ? <Copy className="h-3.5 w-3.5 text-emerald-600" /> : <Share2 className="h-3.5 w-3.5" />}
                  {shareCopied
                    ? pickLang(lang, 'පිටපත් විය', 'நகலெடுக்கப்பட்டது', 'Link Copied')
                    : pickLang(lang, 'Location Share කරන්න', 'இருப்பிடம் பகிர்', 'Share Location')}
                </button>
                <a
                  href={`https://www.google.com/maps?q=${selectedMeta.centroid.lat},${selectedMeta.centroid.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  {pickLang(lang, 'Google Maps', 'Google Maps', 'Open in Maps')}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ) : (
            <p className="text-xs text-violet-500">Select a parcel.</p>
          )}
        </div>

        <div className="royal-glass rounded-2xl p-4">
          <div className="mb-2 flex items-center gap-2">
            <Layers className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h4 className="text-xs font-bold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'Google Earth Pro Polygon (.kml) සම්බන්ධ කිරීම',
                'Google Earth Pro Polygon (.kml) இணைப்பு',
                'Google Earth Pro Polygon (.kml) Binding'
              )}
            </h4>
          </div>
          <p className="mb-3 text-xs text-violet-700/80 dark:text-violet-300">
            {pickLang(
              lang,
              'Google Earth Pro හි ඇඳි Polygon (.kml) ගොනුව උඩුගත කර සිතියම සමඟ බද්ධ කරන්න.',
              'Google Earth Pro இல் வரையப்பட்ட .kml கோப்பைப் பதிவேற்றி இணைக்கவும்.',
              'Import a polygon drawn in Google Earth Pro (.kml) to bind cadastral boundaries.'
            )}
          </p>

          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-violet-300 bg-violet-50/70 px-3 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-100 dark:border-violet-700 dark:bg-violet-950/60 dark:text-amber-200">
              <Upload className="h-3.5 w-3.5" />
              <span>{pickLang(lang, '.kml ගොනුව තෝරන්න', '.kml கோப்பைத் தேர்ந்தெடு', 'Upload Google Earth .kml')}</span>
              <input
                type="file"
                accept=".kml,.xml"
                disabled={!canEdit}
                onChange={handleKmlFile}
                className="hidden"
              />
            </label>

            <textarea
              rows={3}
              value={kmlText}
              onChange={(e) => setKmlText(e.target.value)}
              disabled={!canEdit}
              placeholder="<kml>...paste Placemark Polygon XML...</kml>"
              className="w-full rounded-xl border border-violet-200 bg-white/90 p-2 font-mono text-[11px] text-slate-900 focus:border-amber-500 focus:outline-none disabled:opacity-60 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
            />

            {kmlError && <p className="text-xs text-rose-600 dark:text-rose-400">{kmlError}</p>}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={!canEdit || !kmlText.trim()}
                onClick={handleApplyPastedKml}
                className="flex-1 rounded-xl bg-gradient-to-r from-violet-700 to-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-40"
              >
                {pickLang(lang, 'Polygon බද්ධ කරන්න', 'Polygon இணை', 'Bind KML Polygon')}
              </button>
              <button
                type="button"
                onClick={handleExportKml}
                disabled={!selectedMeta}
                className="inline-flex items-center gap-1 rounded-xl border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-200"
              >
                <Download className="h-3.5 w-3.5" />
                .kml
              </button>
            </div>
            {canEdit && selectedParcel && selectedMeta?.kmlSourceName && (
              <button
                type="button"
                onClick={() => {
                  onClearParcelPolygon(selectedParcel.id);
                  setKmlText('');
                  setKmlError(null);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50/80 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-700/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950/80"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {pickLang(
                  lang,
                  'බද්ධ කළ KML / ස්ථානය ඉවත් කරන්න',
                  'இணைக்கப்பட்ட KML / இடத்தை நீக்கு',
                  'Remove Bound KML / Reset Location'
                )}
              </button>
            )}
            {!canEdit && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                {pickLang(
                  lang,
                  'KML සීමා වෙනස් කිරීමට Subject Officer ලෙස පිවිසෙන්න.',
                  'KML எல்லைகளை மாற்ற Subject Officer ஆக உள்நுழையவும்.',
                  'Only Subject Officers can bind or modify KML boundaries.'
                )}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
