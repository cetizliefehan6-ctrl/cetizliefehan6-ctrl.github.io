// Our own wheel designs: [English, Turkish]. How each is made stands in jant.js.
export const OWN_RIMS = { j01: ['Star 5', 'Yıldız 5'], j02: ['Twin 10', 'Çift Kol 10'], j03: ['Fork', 'Çatal'], j04: ['Mesh', 'Örgü'], j05: ['Turbine', 'Türbin'], j06: ['Snowflake', 'Kar Tanesi'], j07: ['Blade', 'Hançer'], j08: ['Wire', 'Telli'], j09: ['Steel', 'Sac Jant'], j10: ['Retro 8', 'Retro 8'], j11: ['Ray 20', 'Işın 20'], j12: ['Aero disc', 'Aero Disk'], j13: ['Honeycomb', 'Petek'], j14: ['Windmill', 'Pervane'] };
// Place of every rim and every kind of tyre on the sheet of small pictures, css/jant.webp, eight in a row.
export const THUMB = Object.fromEntries([...Object.keys(OWN_RIMS), 'road', 'sport', 'season', 'winter', 'rain', 'drift', 'slick', 'terrain'].map((k, i) => [k, i]));
