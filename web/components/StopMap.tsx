"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { Stop } from "@/lib/data";
import { fmt } from "@/lib/stats";

// MapLibre finds its worker next to its own chunk, which a bundled static export does not emit;
// a static new URL() makes the bundler ship the worker file and gives its real address
maplibregl.setWorkerUrl(new URL("../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

// The positron basemap stays light in both themes, so the circle ramp is fixed too
const STYLE = "https://tiles.openfreemap.org/styles/positron";

export function StopMap({ stops }: { stops: Stop[] }) {
  const el = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!el.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el.current, style: STYLE, center: [106.85, -6.21], zoom: 9.6, attributionControl: { compact: true },
      });
    } catch {
      // Browsers without WebGL2 throw here; the rest of the page still works
      setFailed(true);
      return;
    }
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    // A basemap failure still leaves the circles; only a style that never loads is reported
    map.on("error", () => { if (!map.isStyleLoaded()) setFailed(true); });
    map.on("load", () => {
      map.addSource("stops", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          // Smallest circles last so busy stops stay clickable
          features: [...stops].reverse().map((s) => ({
            type: "Feature", geometry: { type: "Point", coordinates: [s.lon, s.lat] },
            properties: { name: s.name, boardings: s.boardings, corridors: s.corridors },
          })),
        },
      });
      map.addLayer({
        id: "stops", type: "circle", source: "stops",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["sqrt", ["get", "boardings"]], 0, 2, 15, 6, 30, 16],
          "circle-color": ["interpolate", ["linear"], ["get", "corridors"], 1, "#60b4ff", Math.max(...stops.map((s) => s.corridors)), "#004280"],
          "circle-opacity": 0.75, "circle-stroke-width": 0.5, "circle-stroke-color": "#fff",
        },
      });
      const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false });
      map.on("mousemove", "stops", (e) => {
        map.getCanvas().style.cursor = "pointer";
        const f = e.features?.[0];
        if (!f) return;
        const p = f.properties as { name: string; boardings: number; corridors: number };
        const node = document.createElement("div");
        node.style.color = "#1d1b18";
        const title = document.createElement("strong");
        title.textContent = p.name; // set as text: stop names come from data
        node.append(title, document.createElement("br"), `${fmt(p.boardings)} boardings · ${p.corridors} corridors`);
        popup.setLngLat(e.lngLat).setDOMContent(node).addTo(map);
      });
      map.on("mouseleave", "stops", () => { map.getCanvas().style.cursor = ""; popup.remove(); });
    });
    return () => map.remove();
  }, [stops]);

  return (
    <div className="relative">
      <div ref={el} className="h-[28rem] w-full border border-rule sm:h-[32rem]" role="region" aria-label="Map of stops sized by boardings" />
      {failed && (
        <p className="absolute inset-x-0 top-0 bg-bg/90 p-3 text-center text-sm text-muted">
          The map could not load in this browser. The tables below carry the same stops.
        </p>
      )}
    </div>
  );
}
