"use client";

import React, { useCallback, useState } from "react";
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from "@react-google-maps/api";
import type { WorkerStatus } from "@/types";
import { format, parseISO } from "date-fns";

interface LiveMapProps {
  workers: WorkerStatus[];
}

const mapContainerStyle = { width: "100%", height: "100%" };
const defaultCenter = { lat: 40.7128, lng: -74.006 };

const mapOptions: google.maps.MapOptions = {
  disableDefaultUI: false,
  zoomControl: true,
  streetViewControl: false,
  mapTypeControl: false,
  fullscreenControl: false,
  styles: [
    { featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] },
  ],
};

export function LiveMap({ workers }: LiveMapProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: apiKey,
    id: "google-map-script",
  });

  const [selectedWorker, setSelectedWorker] = useState<WorkerStatus | null>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);

  const onLoad = useCallback((m: google.maps.Map) => {
    setMap(m);
  }, []);

  const onUnmount = useCallback(() => {
    setMap(null);
  }, []);

  const activeWorkers = workers.filter((w) => w.isOnShift && w.currentLocation);

  // Auto-fit bounds when workers change
  React.useEffect(() => {
    if (!map || activeWorkers.length === 0) return;
    if (activeWorkers.length === 1) {
      const loc = activeWorkers[0].currentLocation!;
      map.setCenter({ lat: loc.lat, lng: loc.lng });
      map.setZoom(15);
    } else {
      const bounds = new window.google.maps.LatLngBounds();
      activeWorkers.forEach((w) => {
        if (w.currentLocation) {
          bounds.extend({ lat: w.currentLocation.lat, lng: w.currentLocation.lng });
        }
      });
      map.fitBounds(bounds, 60);
    }
  }, [map, activeWorkers]);

  if (loadError) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-50 rounded-2xl">
        <div className="text-center text-gray-400 p-6">
          <p className="text-sm font-medium">Map unavailable</p>
          <p className="text-xs mt-1">Configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</p>
        </div>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className="flex items-center justify-center h-full bg-gray-100 rounded-2xl animate-pulse">
        <p className="text-sm text-gray-400">Loading map…</p>
      </div>
    );
  }

  if (!apiKey) {
    return (
      <div className="flex items-center justify-center h-full bg-gradient-to-br from-blue-50 to-indigo-100 rounded-2xl">
        <div className="text-center p-6">
          <div className="text-4xl mb-3">🗺️</div>
          <p className="text-sm font-semibold text-gray-700">Google Maps</p>
          <p className="text-xs text-gray-500 mt-1 max-w-xs">
            Add <code className="bg-white px-1 rounded">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to your .env.local to enable live map
          </p>
          {activeWorkers.length > 0 && (
            <div className="mt-4 text-left bg-white rounded-xl p-3 shadow-sm">
              <p className="text-xs font-semibold text-gray-600 mb-2">Active Workers</p>
              {activeWorkers.map((w) => (
                <div key={w.uid} className="text-xs text-gray-500 py-1 border-b border-gray-50 last:border-0">
                  <span className="font-medium text-gray-700">{w.displayName}</span>
                  {w.currentLocation && (
                    <span className="ml-2 text-gray-400">
                      {w.currentLocation.lat.toFixed(4)}, {w.currentLocation.lng.toFixed(4)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <GoogleMap
      mapContainerStyle={mapContainerStyle}
      center={defaultCenter}
      zoom={12}
      options={mapOptions}
      onLoad={onLoad}
      onUnmount={onUnmount}
    >
      {activeWorkers.map((worker) =>
        worker.currentLocation ? (
          <Marker
            key={worker.uid}
            position={{ lat: worker.currentLocation.lat, lng: worker.currentLocation.lng }}
            onClick={() => setSelectedWorker(worker)}
            icon={{
              path: window.google.maps.SymbolPath.CIRCLE,
              scale: 10,
              fillColor: "#2563eb",
              fillOpacity: 1,
              strokeColor: "#ffffff",
              strokeWeight: 2,
            }}
          />
        ) : null
      )}

      {selectedWorker?.currentLocation && (
        <InfoWindow
          position={{
            lat: selectedWorker.currentLocation.lat,
            lng: selectedWorker.currentLocation.lng,
          }}
          onCloseClick={() => setSelectedWorker(null)}
        >
          <div className="p-1 min-w-[140px]">
            <p className="font-semibold text-gray-900 text-sm">{selectedWorker.displayName}</p>
            <p className="text-xs text-emerald-600 mt-0.5">● On Shift</p>
            {selectedWorker.lastSeen && (
              <p className="text-xs text-gray-400 mt-1">
                Updated {format(parseISO(selectedWorker.lastSeen), "HH:mm")}
              </p>
            )}
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
}
