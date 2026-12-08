import type { LatLngPoint } from '../types/landAcquisition';

export interface ParsedKmlPolygon {
  name: string;
  description: string;
  coordinates: LatLngPoint[];
  centroid: LatLngPoint;
  areaSqMeters: number;
}

export function computeCentroid(points: LatLngPoint[]): LatLngPoint {
  if (points.length === 0) return { lat: 5.9485, lng: 80.5353 };
  let latSum = 0;
  let lngSum = 0;
  for (const p of points) {
    latSum += p.lat;
    lngSum += p.lng;
  }
  return {
    lat: Number((latSum / points.length).toFixed(6)),
    lng: Number((lngSum / points.length).toFixed(6)),
  };
}

// Spherical polygon area in square meters (Shoelace on local equirectangular projection)
export function computePolygonAreaSqMeters(points: LatLngPoint[]): number {
  if (points.length < 3) return 0;
  const R = 6371000;
  const centroid = computeCentroid(points);
  const cosLat = Math.cos((centroid.lat * Math.PI) / 180);

  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const x1 = ((p1.lng * Math.PI) / 180) * R * cosLat;
    const y1 = ((p1.lat * Math.PI) / 180) * R;
    const x2 = ((p2.lng * Math.PI) / 180) * R * cosLat;
    const y2 = ((p2.lat * Math.PI) / 180) * R;
    area += x1 * y2 - x2 * y1;
  }
  return Math.round(Math.abs(area) / 2);
}

export function formatAreaPerchesAndSqM(areaSqMeters: number): string {
  const perches = areaSqMeters / 25.29285264;
  return `${perches.toFixed(2)} Perches (${areaSqMeters.toLocaleString()} m²)`;
}

/**
 * Parses Google Earth Pro .kml XML text into polygon coordinates.
 * Uses safe DOMParser (no HTML injection or script execution).
 */
export function parseKmlString(kmlText: string): ParsedKmlPolygon[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(kmlText, 'application/xml');
  const parserError = doc.querySelector('parsererror');
  if (parserError) {
    throw new Error('Invalid KML XML file. Please export as uncompressed .kml from Google Earth Pro.');
  }

  const placemarks = Array.from(doc.getElementsByTagName('Placemark'));
  const results: ParsedKmlPolygon[] = [];

  for (const pm of placemarks) {
    const name = pm.getElementsByTagName('name')[0]?.textContent?.trim() || 'Untitled Parcel';
    const description = pm.getElementsByTagName('description')[0]?.textContent?.trim() || '';
    const coordNodes = Array.from(pm.getElementsByTagName('coordinates'));

    for (const node of coordNodes) {
      const raw = (node.textContent || '').trim();
      if (!raw) continue;
      const pts: LatLngPoint[] = [];
      const tokens = raw.split(/\s+/);
      for (const token of tokens) {
        const parts = token.split(',');
        if (parts.length >= 2) {
          const lng = Number.parseFloat(parts[0]);
          const lat = Number.parseFloat(parts[1]);
          if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
            pts.push({ lat, lng });
          }
        }
      }
      if (pts.length >= 3) {
        results.push({
          name,
          description,
          coordinates: pts,
          centroid: computeCentroid(pts),
          areaSqMeters: computePolygonAreaSqMeters(pts),
        });
      }
    }
  }

  if (results.length === 0) {
    throw new Error('No valid Polygon coordinates found inside the KML file.');
  }
  return results;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function generateKmlFromPolygon(name: string, description: string, polygon: LatLngPoint[]): string {
  const closed =
    polygon.length > 0 &&
    (polygon[0].lat !== polygon[polygon.length - 1].lat || polygon[0].lng !== polygon[polygon.length - 1].lng)
      ? [...polygon, polygon[0]]
      : polygon;
  const coordText = closed.map((p) => `${p.lng},${p.lat},0`).join(' ');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(name)}</name>
    <Style id="mataraParcelStyle">
      <LineStyle>
        <color>ff1d4ed8</color>
        <width>3</width>
      </LineStyle>
      <PolyStyle>
        <color>552563eb</color>
      </PolyStyle>
    </Style>
    <Placemark>
      <name>${escapeXml(name)}</name>
      <description>${escapeXml(description)}</description>
      <styleUrl>#mataraParcelStyle</styleUrl>
      <Polygon>
        <tessellate>1</tessellate>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>${coordText}</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;
}
