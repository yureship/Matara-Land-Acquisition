/// <reference types="google.maps" />
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, AdvancedMarker, InfoWindow, Map as GoogleMap, Pin, useAdvancedMarkerRef, useMap } from '@vis.gl/react-google-maps';
import { Copy, Download, ExternalLink, Layers, MapPin, Share2, Upload } from 'lucide-react';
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
  canEdit: boolean;
}

const MATARA_CENTER = { lat: 5.9485, lng: 80.5353 };
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

function stageHexColor(stageCode: string): string {
  if (stageCode === '17_HANDOVER' || stageCode === '16_SECTION_38') return '#10b981';
  if (stageCode === '15_COMPENSATION' || stageCode === '14_SECTION_17_AWARD' || stageCode === '13_VALUATION') return '#7c3aed';
  if (stageCode === '05_SECTION_4' || stageCode === '06_OBJECTION_INQUIRY' || stageCode === '12_SECTION_10') return '#d97706';
  return '#64748b';
}

function ImperativePolygonOverlay({
  parcels,
  gisMap,
  selectedParcelId,
  onSelectParcel,
}: {
  parcels: LandParcel[];
  gisMap: Record<string, ParcelGisMeta>;
  selectedParcelId: string | null;
  onSelectParcel: (parcelId: string) => void;
}) {
  const map = useMap();
  const polygonsRef = useRef<Record<string, google.maps.Polygon>>({});
  const onSelectRef = useRef(onSelectParcel);
  onSelectRef.current = onSelectParcel;

  useEffect(() => {
    if (!map || typeof google === 'undefined' || !google.maps?.Polygon) return;

    for (const key of Object.keys(polygonsRef.current)) {
      polygonsRef.current[key].setMap(null);
    }
    polygonsRef.current = {};

    for (const parcel of parcels) {
      const meta = gisMap[parcel.id];
      if (!meta || meta.polygon.length < 3) continue;
      const isSelected = parcel.id === selectedParcelId;
      const color = stageHexColor(parcel.current_status);

      const poly = new google.maps.Polygon({
        paths: meta.polygon,
        strokeColor: isSelected ? '#fbbf24' : color,
        strokeOpacity: 0.95,
        strokeWeight: isSelected ? 3 : 1.75,
        fillColor: color,
        fillOpacity: isSelected ? 0.45 : 0.25,
        map,
      });

      poly.addListener('click', () => {
        onSelectRef.current(parcel.id);
      });

      polygonsRef.current[parcel.id] = poly;
    }

    return () => {
      for (const key of Object.keys(polygonsRef.current)) {
        polygonsRef.current[key].setMap(null);
      }
      polygonsRef.current = {};
    };
  }, [map, parcels, gisMap, selectedParcelId]);

  useEffect(() => {
    if (!map || !selectedParcelId) return;
    const meta = gisMap[selectedParcelId];
    if (meta?.centroid) {
      map.panTo(meta.centroid);
    }
  }, [map, selectedParcelId, gisMap]);

  return null;
}

function ParcelAdvancedMarker({
  parcel,
  centroid,
  isSelected,
  onSelect,
  lang,
}: {
  parcel: LandParcel;
  centroid: LatLngPoint;
  isSelected: boolean;
  onSelect: () => void;
  lang: Language;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const color = stageHexColor(parcel.current_status);
  const stageDef = ACQUISITION_STAGES.find((s) => s.code === parcel.current_status);

  return (
    <>
      <AdvancedMarker ref={markerRef} position={centroid} onClick={onSelect} title={parcel.parcel_number}>
        <Pin background={color} borderColor={isSelected ? '#fbbf24' : '#ffffff'} glyphColor="#ffffff" scale={isSelected ? 1.25 : 0.95} />
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onSelect} maxWidth={260}>
          <div className="p-1 text-xs text-slate-900">
            <p className="font-semibold">{parcel.parcel_number}</p>
            <p className="text-slate-600">{parcel.GnDivision} · {parcel.land_extent}</p>
            <p className="mt-1 font-medium text-violet-700">{stageLabel(lang, stageDef)}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function CadastralVectorFallbackMap({
  parcels,
  gisMap,
  selectedParcelId,
  onSelectParcel,
  lang,
}: {
  parcels: LandParcel[];
  gisMap: Record<string, ParcelGisMeta>;
  selectedParcelId: string | null;
  onSelectParcel: (parcelId: string) => void;
  lang: Language;
}) {
  const bounds = useMemo(() => {
    const pts: LatLngPoint[] = [];
    for (const p of parcels) {
      const m = gisMap[p.id];
      if (m) pts.push(...m.polygon);
    }
    if (pts.length === 0) {
      return { minLat: 5.93, maxLat: 5.97, minLng: 80.5, maxLng: 80.56 };
    }
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;
    for (const pt of pts) {
      if (pt.lat < minLat) minLat = pt.lat;
      if (pt.lat > maxLat) maxLat = pt.lat;
      if (pt.lng < minLng) minLng = pt.lng;
      if (pt.lng > maxLng) maxLng = pt.lng;
    }
    const padLat = Math.max(0.003, (maxLat - minLat) * 0.12);
    const padLng = Math.max(0.003, (maxLng - minLng) * 0.12);
    return {
      minLat: minLat - padLat,
      maxLat: maxLat + padLat,
      minLng: minLng - padLng,
      maxLng: maxLng + padLng,
    };
  }, [parcels, gisMap]);

  const width = 900;
  const height = 460;

  const projectPoint = (pt: LatLngPoint) => {
    const x = ((pt.lng - bounds.minLng) / Math.max(0.0001, bounds.maxLng - bounds.minLng)) * width;
    const y = height - ((pt.lat - bounds.minLat) / Math.max(0.0001, bounds.maxLat - bounds.minLat)) * height;
    return { x, y };
  };

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-violet-300/40 bg-[#120926]">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-full w-full">
        <defs>
          <pattern id="cadastralGrid" width="45" height="45" patternUnits="userSpaceOnUse">
            <path d="M 45 0 L 0 0 0 45" fill="none" stroke="rgba(167, 139, 250, 0.14)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="url(#cadastralGrid)" />
        <path
          d={`M 0 ${height - 40} Q ${width * 0.45} ${height - 75}, ${width} ${height - 30}`}
          fill="none"
          stroke="rgba(251, 191, 36, 0.35)"
          strokeWidth="3"
          strokeDasharray="6 4"
        />

        {parcels.map((parcel) => {
          const meta = gisMap[parcel.id];
          if (!meta || meta.polygon.length < 3) return null;
          const isSelected = parcel.id === selectedParcelId;
          const color = stageHexColor(parcel.current_status);
          const ptsStr = meta.polygon
            .map((pt) => {
              const { x, y } = projectPoint(pt);
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(' ');
          const c = projectPoint(meta.centroid);

          return (
            <g key={parcel.id} onClick={() => onSelectParcel(parcel.id)} className="cursor-pointer">
              <polygon
                points={ptsStr}
                fill={color}
                fillOpacity={isSelected ? 0.6 : 0.32}
                stroke={isSelected ? '#fbbf24' : color}
                strokeWidth={isSelected ? 2.5 : 1.25}
              />
              {isSelected && (
                <g>
                  <circle cx={c.x} cy={c.y} r="5" fill="#fbbf24" />
                  <text
                    x={c.x + 9}
                    y={c.y + 4}
                    fill="#fef3c7"
                    fontSize="11"
                    fontWeight="600"
                    style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                  >
                    {parcel.parcel_number}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div className="absolute bottom-3 left-3 rounded-lg bg-violet-950/90 px-3 py-1.5 text-xs text-amber-200 backdrop-blur-xs">
        {pickLang(
          lang,
          `මාතර කැඩැස්තර සිතියම · බිම් කොටස් ${parcels.length}`,
          `மாத்தறை காணி வரைபடம் · ${parcels.length} துண்டுகள்`,
          `Matara Cadastral Polygon View · ${parcels.length} mapped parcels`
        )}
      </div>
    </div>
  );
}

export function ParcelMapAndKmlView({
  lang,
  projects,
  parcels,
  gisMap,
  selectedParcelId,
  onSelectParcel,
  onUpdateParcelPolygon,
  canEdit,
}: ParcelMapAndKmlViewProps) {
  const [mapTypeId, setMapTypeId] = useState<'hybrid' | 'roadmap' | 'satellite'>('hybrid');
  const [kmlText, setKmlText] = useState('');
  const [kmlError, setKmlError] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);

  const selectedParcel = useMemo(
    () => parcels.find((p) => p.id === selectedParcelId) || parcels[0] || null,
    [parcels, selectedParcelId]
  );
  const selectedMeta = selectedParcel ? gisMap[selectedParcel.id] : undefined;
  const selectedProject = selectedParcel ? projects.find((pr) => pr.id === selectedParcel.project_id) : undefined;
  const selectedStage = selectedParcel
    ? ACQUISITION_STAGES.find((s) => s.code === selectedParcel.current_status)
    : undefined;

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
        `${selectedParcel.parcel_number}_google_earth.kml`
      );
    } catch (err) {
      setKmlError(err instanceof Error ? err.message : 'Invalid KML XML');
    }
  };

  const handleExportKml = () => {
    if (!selectedParcel || !selectedMeta) return;
    const kml = generateKmlFromPolygon(
      selectedParcel.parcel_number,
      `${selectedProject?.project_name || ''} | ${selectedParcel.GnDivision} | ${stageLabel(lang, selectedStage)}`,
      selectedMeta.polygon
    );
    const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedParcel.parcel_number.replace(/\//g, '_')}.kml`;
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

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="royal-glass flex flex-col rounded-2xl p-4 lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-violet-950 dark:text-white">
              {pickLang(
                lang,
                'Google Maps බිම් කොටස් සහ Google Earth Pro Polygon සිතියම',
                'Google Maps & Google Earth Pro Polygon வரைபடம்',
                'Parcel Status Map & Google Earth Pro Polygon Layer'
              )}
            </h3>
            <p className="text-xs text-violet-700/80 dark:text-violet-300">
              {pickLang(
                lang,
                `මාතර ප්‍රාදේශීය ලේකම් කාර්යාලය · සිතියම්ගත බිම් කොටස් ${parcels.length}`,
                `மாத்தறை பிரதேச செயலகம் · ${parcels.length} காணிகள்`,
                `Matara Divisional Secretariat · ${parcels.length} mapped allotments`
              )}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-violet-200/70 bg-violet-100/60 p-1 dark:border-violet-800 dark:bg-violet-950/60">
            {(['hybrid', 'satellite', 'roadmap'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setMapTypeId(tp)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                  mapTypeId === tp
                    ? 'bg-gradient-to-r from-violet-700 to-amber-600 text-white shadow-xs'
                    : 'text-violet-800 hover:bg-white/60 dark:text-violet-200'
                }`}
              >
                {tp}
              </button>
            ))}
          </div>
        </div>

        <div className="h-[460px] w-full overflow-hidden rounded-xl">
          {GOOGLE_MAPS_API_KEY ? (
            <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language="en" region="LK">
              <GoogleMap
                mapId="DEMO_MAP_ID"
                defaultCenter={MATARA_CENTER}
                defaultZoom={14}
                mapTypeId={mapTypeId}
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                <ImperativePolygonOverlay
                  parcels={parcels}
                  gisMap={gisMap}
                  selectedParcelId={selectedParcel?.id || null}
                  onSelectParcel={onSelectParcel}
                />
                {parcels.slice(0, 45).map((parcel) => {
                  const meta = gisMap[parcel.id];
                  if (!meta) return null;
                  return (
                    <ParcelAdvancedMarker
                      key={parcel.id}
                      parcel={parcel}
                      centroid={meta.centroid}
                      isSelected={parcel.id === selectedParcel?.id}
                      onSelect={() => onSelectParcel(parcel.id)}
                      lang={lang}
                    />
                  );
                })}
              </GoogleMap>
            </APIProvider>
          ) : (
            <CadastralVectorFallbackMap
              parcels={parcels}
              gisMap={gisMap}
              selectedParcelId={selectedParcel?.id || null}
              onSelectParcel={onSelectParcel}
              lang={lang}
            />
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-violet-200/70 pt-3 text-xs text-violet-800 dark:border-violet-800 dark:text-violet-200">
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
              className="max-w-[180px] rounded-lg border border-violet-200 bg-white px-2 py-1 font-mono text-xs text-slate-900 dark:border-violet-700 dark:bg-violet-950 dark:text-white"
            >
              {parcels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.parcel_number}
                </option>
              ))}
            </select>
          </div>

          {selectedParcel && selectedMeta ? (
            <div className="space-y-2.5 text-xs">
              <p className="font-bold text-violet-950 dark:text-white">{selectedProject?.project_name}</p>
              <div className="grid grid-cols-2 gap-2 text-violet-700 dark:text-violet-300">
                <div>
                  <span className="block text-[11px] opacity-75">{pickLang(lang, 'ග්‍රාම නිලධාරී වසම', 'கிராம சேவகர் பிரிவு', 'GN Division')}</span>
                  <span className="font-semibold text-violet-950 dark:text-white">{selectedParcel.GnDivision}</span>
                </div>
                <div>
                  <span className="block text-[11px] opacity-75">{pickLang(lang, 'පිඹුර / කැබලි', 'வரைபடம் / துண்டு', 'Plan / Lot')}</span>
                  <span className="font-mono font-semibold text-violet-950 dark:text-white">
                    {selectedParcel.surveyPlan} · {selectedParcel.lotNo}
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
                    {selectedMeta.areaSqMeters ? formatAreaPerchesAndSqM(selectedMeta.areaSqMeters) : selectedParcel.land_extent}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-violet-200/70 bg-violet-50/70 p-2.5 dark:border-violet-700 dark:bg-violet-950/60">
                <span className="block text-[11px] text-violet-600 dark:text-violet-300">
                  {pickLang(lang, 'වත්මන් අත්පත් අදියර', 'தற்போதைய நிலை', 'Current Acquisition Stage')}
                </span>
                <span className="font-bold text-violet-950 dark:text-amber-200">{stageLabel(lang, selectedStage)}</span>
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
