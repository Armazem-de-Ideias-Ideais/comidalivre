// MapLibre 6 loads its web worker from a URL next to its own module. Bundlers move the
// module, so point it at the worker file Vite emits (same origin, allowed by the CSP).
import { setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(workerUrl)

export * from 'maplibre-gl'
