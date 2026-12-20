import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "leaflet.markercluster";
import type { Outlet } from "../data/types";

interface Props {
  outlets: Outlet[];
  selectedId: string | null;
  onSelect: (outlet: Outlet) => void;
}

export function OutletMap({ outlets, selectedId, onSelect }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const cluster = useRef<L.MarkerClusterGroup | null>(null);

  useEffect(() => {
    if (!host.current || map.current) return;
    map.current = L.map(host.current, { zoomControl: false }).setView([26.8206, 30.8025], 6);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
    }).addTo(map.current);
    L.control.zoom({ position: "bottomleft" }).addTo(map.current);
  }, []);

  useEffect(() => {
    if (!map.current) return;
    if (cluster.current) {
      map.current.removeLayer(cluster.current);
    }
    cluster.current = L.markerClusterGroup();
    outlets.forEach((outlet) => {
      const marker = L.marker([outlet.lat, outlet.lng]);
      marker.on("click", () => onSelect(outlet));
      cluster.current?.addLayer(marker);
    });
    map.current.addLayer(cluster.current);
  }, [outlets, onSelect]);

  useEffect(() => {
    if (!map.current || !selectedId) return;
    const outlet = outlets.find((item) => item.id === selectedId);
    if (outlet) map.current.setView([outlet.lat, outlet.lng], 14);
  }, [selectedId, outlets]);

  return (
    <div className="map-host-wrap">
      <div ref={host} className="map-host" />
      <button
        className="locate-button"
        type="button"
        onClick={() => {
          if (!map.current) return;
          map.current.locate({ setView: true, maxZoom: 16 });
        }}
      >
        موقعي
      </button>
    </div>
  );
}
