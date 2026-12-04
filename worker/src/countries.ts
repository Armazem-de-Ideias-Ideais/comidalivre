/**
 * Initial map view per country (ISO 3166-1 alpha-2): [lat, lng, zoom].
 * Approximate geographic centres, used only to open the map near the visitor.
 * Countries not listed fall back to the world view in the app.
 */
export const COUNTRY_VIEWS: Record<string, [number, number, number]> = {
  // South America
  BR: [-14.2, -51.9, 4], AR: [-38.4, -63.6, 4], CL: [-35.7, -71.5, 4], UY: [-32.5, -55.8, 6],
  PY: [-23.4, -58.4, 6], BO: [-16.3, -63.6, 5], PE: [-9.2, -75.0, 5], EC: [-1.8, -78.2, 6],
  CO: [4.6, -74.3, 5], VE: [6.4, -66.6, 5], GY: [4.9, -58.9, 6], SR: [3.9, -56.0, 7],
  // Central America and Caribbean
  MX: [23.6, -102.6, 4], GT: [15.8, -90.2, 7], BZ: [17.2, -88.5, 7], HN: [15.2, -86.2, 7],
  SV: [13.8, -88.9, 8], NI: [12.9, -85.2, 7], CR: [9.7, -83.8, 7], PA: [8.5, -80.8, 7],
  CU: [21.5, -79.5, 6], DO: [18.7, -70.2, 7], HT: [19.0, -72.3, 7], PR: [18.2, -66.6, 8],
  JM: [18.1, -77.3, 8],
  // North America
  US: [39.8, -98.6, 3], CA: [56.1, -106.3, 3],
  // Europe
  PT: [39.6, -8.0, 6], ES: [40.2, -3.7, 5], FR: [46.6, 2.2, 5], IT: [42.8, 12.6, 5],
  DE: [51.2, 10.4, 5], GB: [54.0, -2.5, 5], IE: [53.4, -8.0, 6], NL: [52.1, 5.3, 7],
  BE: [50.5, 4.5, 7], CH: [46.8, 8.2, 7], AT: [47.5, 14.6, 6], PL: [51.9, 19.1, 5],
  SE: [62.0, 15.0, 4], NO: [64.5, 12.0, 4], DK: [56.0, 10.0, 6], FI: [64.0, 26.0, 4],
  GR: [39.1, 22.0, 6],
  // Africa (Portuguese- and Spanish-speaking first)
  AO: [-11.2, 17.9, 5], MZ: [-18.7, 35.5, 5], CV: [16.0, -24.0, 7], GW: [11.8, -15.2, 7],
  ST: [0.2, 6.6, 9], GQ: [1.6, 10.3, 7], ZA: [-30.6, 22.9, 5], NG: [9.1, 8.7, 5],
  KE: [0.0, 37.9, 6], MA: [31.8, -7.1, 5], EG: [26.8, 30.8, 5],
  // Asia and Oceania
  TL: [-8.8, 125.7, 8], IN: [21.0, 78.0, 4], JP: [36.2, 138.3, 5], CN: [35.9, 104.2, 4],
  AU: [-25.3, 133.8, 4], NZ: [-41.0, 174.0, 5],
}
