import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

interface LocationMapProps {
  className?: string;
}

export const LocationMap: React.FC<LocationMapProps> = ({ className }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapRef.current) {
      // Initialize map with interactions disabled to "lock" the view
      const map = L.map(mapContainerRef.current, {
        zoomControl: false,
        attributionControl: false,
        boxZoom: false,
        doubleClickZoom: false,
        dragging: false, // Prevent user from panning away
        scrollWheelZoom: false,
        keyboard: false,
      });

      // Google Hybrid (Satellite + Labels) - Robust and high quality
      L.tileLayer('https://{s}.google.com/vt/lyrs=s,h&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
      }).addTo(map);

      // Initial view (0,0)
      map.setView([0, 0], 2);

      // Custom Sci-Fi Marker Icon
      const icon = L.divIcon({
        className: 'bg-transparent',
        html: `
          <div class="relative flex items-center justify-center w-full h-full">
            <div class="absolute w-full h-full bg-cyan-500 rounded-full opacity-40 animate-ping"></div>
            <div class="relative w-2 h-2 md:w-3 md:h-3 bg-cyan-400 border border-white rounded-full shadow-[0_0_10px_#06b6d4]"></div>
            <div class="absolute w-full h-full border border-cyan-500 rounded-full opacity-30"></div>
          </div>
        `,
        iconSize: [24, 24], // Size of the icon
        iconAnchor: [12, 12], // Anchor point (center)
      });

      markerRef.current = L.marker([0, 0], { icon }).addTo(map);
      mapRef.current = map;

      // Force a resize check after mount to ensure tiles load correctly inside the circular container
      setTimeout(() => {
        map.invalidateSize();
      }, 500);
    }

    const updatePosition = (lat: number, lng: number) => {
        if (mapRef.current && markerRef.current) {
            const latLng = new L.LatLng(lat, lng);
            markerRef.current.setLatLng(latLng);
            // Lock camera to user
            // Zoom level 14 is a good balance for satellite view
            mapRef.current.setView(latLng, 14, { animate: true });
        }
    };

    const handlePosition = (position: GeolocationPosition) => {
      const { latitude, longitude } = position.coords;
      updatePosition(latitude, longitude);
    };

    const handleError = (error: GeolocationPositionError) => {
      console.warn("Geolocation warning:", error.message);
    };

    // 1. Try to get position immediately
    navigator.geolocation.getCurrentPosition(handlePosition, handleError, {
        enableHighAccuracy: true,
        timeout: 5000,
        maximumAge: 0
    });

    // 2. Watch for updates
    const watchId = navigator.geolocation.watchPosition(handlePosition, handleError, {
      enableHighAccuracy: true,
      maximumAge: 2000,
      timeout: 10000,
    });

    return () => {
      navigator.geolocation.clearWatch(watchId);
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Removed dark background color to prevent masking tile loading issues
  // Added overflow-hidden explicitly here to ensure rounding works on the map canvas
  return <div ref={mapContainerRef} className={`z-0 overflow-hidden ${className}`} />;
};