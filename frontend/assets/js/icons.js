// Open corners, short pen strokes and a common 20-unit em.
export const paths = {
  Dashboard: "M2 18V3h16v15H5M2 8h16M8 8v10",
  Upload: "M3 11v6h14v-6M10 13V2m-5 5 5-5 5 5",
  Analyze: "M2 4h15M2 9h10M2 14h5m3 0 3 3 5-7",
  Meetings: "M5 2h9l3 3v11H5V5M2 6v13h12M8 8h6m-6 4h4",
  Settings: "M2 6h9m4 0h3M2 14h3m4 0h9M11 4h4v4h-4zM5 12h4v4H5z",
  calendar: "M3 7V4h14v13H3V9h14M7 2v4m6-4v4M7 13h3",
  paste: "M7 4H3v14h14V4h-4M7 2h6v4H7zM7 10h6m-6 4h4",
  person: "M13 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 17q0-5 7-5t7 5",
  wave: "M2 9v3M5 6v9M8 2v16M11 8v5M14 4v12M17 9v2",
  sun: "M14 10a4 4 0 1 1-8 0 4 4 0 1 1 8 0M10 1v2m0 14v2M1 10h2m14 0h2M4 4l1 1m10 10 1 1M4 16l1-1M15 5l1-1",
  moon: "M17 12A8 8 0 0 1 8 3a7.5 7.5 0 1 0 9 9",
  search: "M13 13l5 5M15 8.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0",
  clock: "M10 6v4l3 2M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  tasks: "M17 10v7H3V3h10M7 9l3 3 8-9",
  download: "M10 2v11m-4-4 4 4 4-4M3 14v3h14v-3",
  plus: "M4 10h12M10 4v12",
  check: "M3 10l5 5L17 4",
  forward: "M2 10h15m-6-6 6 6-6 6",
  arrow: "M8 5l5 5-5 5",
  down: "M5 8l5 5 5-5",
  shield: "M10 2l7 3v5q0 5-7 8-7-3-7-8V5zM7 9l2 2 4-4",
  diamond: "M10 2l8 8-8 8-8-8z",
};
export const icon = (name) =>
  `<svg class="icon" aria-hidden="true" viewBox="0 0 20 20"><path d="${paths[name]}"/></svg>`;
