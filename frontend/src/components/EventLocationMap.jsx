import { useEffect } from "react";
import { icon } from "leaflet";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import markerUrl from "leaflet/dist/images/marker-icon.png";
import markerRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

const tileKey = import.meta.env.VITE_GEOAPIFY_TILE_KEY;

const venueIcon = icon({
    iconUrl: markerUrl,
    iconRetinaUrl: markerRetinaUrl,
    shadowUrl,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
});

function CenterOnPin({ latitude, longitude }) {
    const map = useMap();

    useEffect(() => {
        map.panTo([latitude, longitude]);
    }, [map, latitude, longitude]);

    return null;
}

export default function EventLocationMap({ pin, onPinChange }) {
    const { latitude, longitude } = pin;
    const position = [latitude, longitude];

    return (
        <MapContainer
            center={position}
            zoom={17}
            style={{ height: 300, width: "100%" }}
        >
            <TileLayer
                url={`https://maps.geoapify.com/v1/tile/osm-carto/{z}/{x}/{y}.png?apiKey=${tileKey}`}
                attribution={'<a href="https://www.geoapify.com/">Geoapify</a> | © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}
            />
            <CenterOnPin latitude={latitude} longitude={longitude} />
            <Marker
                position={position}
                icon={venueIcon}
                draggable={Boolean(onPinChange)}
                eventHandlers={onPinChange ? {
                    dragend(event) {
                        const { lat, lng } = event.target.getLatLng();
                        onPinChange({ latitude: lat, longitude: lng });
                    },
                } : undefined}
            />
        </MapContainer>
    );
}