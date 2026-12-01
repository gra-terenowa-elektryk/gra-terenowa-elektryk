import { useEffect, useMemo } from 'react';
import {
  Circle,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import type { LatLngExpression } from 'leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import styles from './CheckpointMap.module.css';

import iconRetina from 'leaflet/dist/images/marker-icon-2x.png';
import iconUrl from 'leaflet/dist/images/marker-icon.png';
import shadowUrl from 'leaflet/dist/images/marker-shadow.png';

const defaultIcon = L.icon({
  iconUrl,
  iconRetinaUrl: iconRetina,
  shadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = defaultIcon;

type CheckpointMapProps = {
  lat: number;
  lng: number;
  radiusM: number;
  onPositionChange: (lat: number, lng: number) => void;
};

function MapRecenter({ center }: { center: LatLngExpression }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

function DraggablePin({
  lat,
  lng,
  onPositionChange,
}: {
  lat: number;
  lng: number;
  onPositionChange: (lat: number, lng: number) => void;
}) {
  const position = useMemo(() => ({ lat, lng }), [lat, lng]);

  useMapEvents({
    click(e) {
      onPositionChange(e.latlng.lat, e.latlng.lng);
    },
  });

  return (
    <Marker
      draggable
      position={position}
      eventHandlers={{
        dragend: (event) => {
          const marker = event.target;
          const next = marker.getLatLng();
          onPositionChange(next.lat, next.lng);
        },
      }}
    />
  );
}

export function CheckpointMap({
  lat,
  lng,
  radiusM,
  onPositionChange,
}: CheckpointMapProps) {
  const center: LatLngExpression = [lat, lng];

  return (
    <div className={styles.wrap} aria-label="Mapa punktu na kafelkach OpenStreetMap">
      <MapContainer
        center={center}
        zoom={15}
        className={styles.map}
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapRecenter center={center} />
        <DraggablePin
          lat={lat}
          lng={lng}
          onPositionChange={onPositionChange}
        />
        <Circle center={center} radius={radiusM} pathOptions={{ color: '#1d4a35' }} />
      </MapContainer>
    </div>
  );
}