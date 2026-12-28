// Van: the huge soda lake in the west, the castle rock standing alone beside it, a small lively centre, bare mountains with snow in every direction.
import { fbm, hill, ridge, smoothstep } from '../land.js';
import { A, H, R, S, town } from '../plan.js';

const LAKE = [[-7000, -5000], [-2600, -3000], [-1536, -1480], [-1220, -1160], [-1060, -760], [-900, -420], [-880, -80], [-960, 260], [-900, 560], [-1000, 860], [-1180, 1130], [-1536, 1380], [-3000, 2400], [-7000, 4000]];
export default town({
  id: 'van', centre: [180, -40], sea: [LAKE], beach: [7, 54, 0.1], sand: 0.2, palms: false, busy: 0.9, pine: 0.1, trees: 0.02, forest: () => 0.02, rim: 90, snowline: 130, water: ['#1f86a0'],
  relief: (x, z) => 13 + 5 * fbm(x / 440, z / 440, 3) + smoothstep(620, 1500, x) * (110 + 90 * ridge(x / 420, z / 420, 4)) + hill(x, z, -590, -70, 34, 150, 52, 0.15),
  horizon: (x, z) => 520 * smoothstep(1700, 3600, Math.hypot(x, z)) * smoothstep(-1200, 600, x),
  exits: { bitlis: [-1040, 1466], agri: [-300, -1466], hakkari: [900, 1466] },
  Q: {
    merkez: { n: ['Centre', 'Cumhuriyet'], style: 'is', fl: [5, 8], poly: [[20, -260], [420, -270], [430, 130], [20, 140]], yaw: 0.02, sx: 102, sz: 90 }, iskele: { n: 'İskele', style: 'apart', fl: [4, 6], poly: [[-760, 240], [-380, 220], [-360, 560], [-760, 580]], yaw: 0.04, sx: 108, sz: 94, bend: 8 }, ipekyolu: { n: 'İpekyolu', style: 'apart', fl: [5, 8], poly: [[-120, -760], [420, -760], [430, -380], [-120, -370]], yaw: 0.02, sx: 110, sz: 96 },
    edremit: { n: 'Edremit', style: 'site', fl: [7, 11], poly: [[-760, 760], [-260, 740], [-240, 1080], [-740, 1110]], yaw: 0.02, sx: 122, sz: 106 }, hacibekir: { n: 'Hacıbekir', style: 'tasra', fl: [2, 3], poly: [[540, -200], [880, -190], [880, 320], [540, 330]], yaw: 0.05, sx: 108, sz: 98, bend: 12 }, sanayi: { n: ['Industrial estate', 'Sanayi'], style: 'sanayi', fl: [2, 3], poly: [[60, 360], [520, 440], [520, 780], [60, 780]], yaw: 0.02, sx: 158, sz: 126 },
  },
  roads: [
    H([[-300, -1466], [-306, -1240], [-320, -980], [-300, -640], [-260, -300], [-250, 60], [-240, 380], [-160, 660], [-140, 900], [-190, 1140], [-460, 1220], [-820, 1210], [-1000, 1300], [-1040, 1466]], { n: ['İpekyolu D-975', 'İpekyolu D-975'] }), H([[-320, -980], [120, -960], [560, -860], [680, -560], [700, -240], [700, 80], [690, 400], [640, 860], [820, 1180], [900, 1466]], { n: ['Hakkâri road', 'Hakkâri Yolu'] }),
    A([[-250, 40], [20, 20], [220, 0], [420, 10], [700, 40]], ['Cumhuriyet Avenue', 'Cumhuriyet Caddesi']), A([[220, -900], [210, -560], [216, -260], [220, 0], [230, 260], [260, 600], [250, 900], [-140, 900]], ['Hastane Avenue', 'Hastane Caddesi']), A([[260, 600], [460, 600], [670, 610]], 'Sanayi Caddesi'), A([[-300, -560], [0, -560], [210, -560], [440, -570], [690, -560]], 'Beşyol Caddesi'), A([[-240, 380], [-420, 380], [-620, 390], [-790, 380]], 'İskele Caddesi'),
    S([[-260, -300], [-440, -260], [-720, -240], [-800, -60], [-840, 180], [-790, 380], [-800, 660], [-850, 900], [-820, 1210]], ['Lake shore road', 'Göl Kıyısı Yolu']), R([[700, 80], [900, 60], [980, 180], [1120, 140], [1160, 280]], 'Erek Dağı Yolu', { open: true }),
  ],
  landmarks: [{ k: 'castle', n: ['Van Castle', 'Van Kalesi'], at: [-590, -70], r: 40, h: 10, size: [60, 50], col: [0.52, 0.44, 0.34] }, { k: 'mosque', n: 'Hazreti Ömer Camii', at: [330, 70], r: 8, minarets: 2, h: 40, size: [28, 46] }, { k: 'clock', n: ['Square clock', 'Meydan Saati'], at: [150, -60], h: 18, size: [14, 14] }, { k: 'port', n: ['Van ferry pier', 'Van Feribot İskelesi'], at: [-900, 420], water: true, yaw: 1.57, w: 60, y: 2.2, cranes: 0 }, ...[[-560, 460], [300, -480], [640, 120], [-480, 940]].map((at) => ({ k: 'mescit', at, size: [18, 20], yaw: 3 }))],
  parks: [{ at: [-90, -120], r: 46, pool: true }, { at: [-660, 660], r: 36 }, { at: [-120, 220], r: 36 }],
  lots: [{ kind: 'gas', at: [-200, -480] }, { kind: 'gas', at: [600, 660] }, { kind: 'gas', at: [-560, 330] }, { kind: 'rest', at: [-240, -860], w: 84, d: 42, on: ['highway'] }, { kind: 'dealer', at: [360, 650], w: 54, d: 34 }, { kind: 'tune', at: [140, 660], w: 44, d: 30 }, { kind: 'park', at: [120, 60], w: 46, d: 28 }, { kind: 'park', at: [-760, 700], w: 56, d: 28, on: ['coast'] }],
});
