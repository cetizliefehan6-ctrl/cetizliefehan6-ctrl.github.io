// Kayseri: the black castle in the middle, wide straight boulevards, and Erciyes, a single white volcano that fills the southern sky.
import { fbm } from '../land.js';
import { A, H, R, town } from '../plan.js';

const cone = (x, z) => { const d = Math.hypot(x - 260, z - 3300); return 1050 * Math.max(0, 1 - d / 2350) ** 1.55; };
export default town({
  id: 'kayseri', centre: [0, 0], busy: 1.1, pine: 0.35, trees: 0.012, forest: () => 0.03, rim: 24, snowline: 250,
  relief: (x, z) => 13 + 4 * fbm(x / 460, z / 460, 3) + cone(x, z), horizon: () => 0,
  exits: { yozgat: [-300, -1466], sivas: [1466, -500, 'sivas', 'malatya', 'kahramanmaras'], nevsehir: [-1466, -120], nigde: [-1100, 1466] },
  Q: {
    kale: { n: ['Castle and bazaar', 'Kale ve Kapalı Çarşı'], style: 'bazalt', fl: [2, 4], poly: [[-280, -40], [210, -60], [240, 220], [-270, 240]], yaw: 0.04, sx: 90, sz: 80, bend: 8 }, melikgazi: { n: 'Melikgazi', style: 'is', fl: [6, 10], poly: [[300, -260], [820, -270], [830, 180], [300, 190]], yaw: 0.02, sx: 110, sz: 96 }, kocasinan: { n: 'Kocasinan', style: 'apart', fl: [6, 9], poly: [[-420, -620], [220, -640], [220, -180], [-420, -160]], yaw: 0.03, sx: 112, sz: 98 },
    talas: { n: 'Talas', style: 'site', fl: [9, 14], poly: [[660, 360], [1180, 330], [1200, 720], [680, 760]], yaw: 0.08, sx: 124, sz: 108 }, hunat: { n: 'Hunat', style: 'apart', fl: [5, 8], poly: [[-280, 320], [460, 300], [470, 700], [-270, 720]], yaw: 0.02, sx: 112, sz: 96 }, osb: { n: ['Industrial estate', 'Organize Sanayi'], style: 'sanayi', fl: [2, 3], poly: [[-1240, -120], [-620, -130], [-600, 420], [-1230, 440]], yaw: 0.02, sx: 168, sz: 128 }, hisarcik: { n: 'Hisarcık', style: 'villa', fl: [2, 3], rural: true, poly: [[60, 960], [460, 940], [470, 1160], [70, 1180]], yaw: 0.05, sx: 180, sz: 140 },
  },
  roads: [
    H([[-1466, -120], [-1330, -200], [-1080, -520], [-700, -820], [-300, -900], [260, -880], [760, -720], [1120, -540], [1466, -500]], { n: ['Ring road', 'Çevre Yolu'] }), H([[-300, -1466], [-306, -1240], [-300, -900]], {}), H([[1120, -540], [1290, -160], [1320, 300], [1240, 760], [900, 960], [300, 880], [-300, 900], [-900, 960], [-1100, 1200], [-1100, 1466]], { n: ['Ring road', 'Çevre Yolu'] }), H([[-1330, -200], [-1360, 200], [-1260, 640], [-900, 960]], { n: ['Ring road', 'Çevre Yolu'] }),
    A([[-1340, -10], [-900, 20], [-520, 30], [-300, 30], [0, 80], [260, 60], [560, 30], [900, 0], [1306, 60]], 'Sivas Caddesi'), A([[-300, -900], [-110, -640], [-100, -380], [-90, -120], [-30, 80], [40, 280], [80, 520], [100, 880]], 'İnönü Bulvarı'), A([[-90, -400], [260, -420], [560, -400], [860, -380], [1080, -550]], 'Kocasinan Bulvarı'), A([[900, 0], [920, 240], [930, 540], [900, 960]], 'Talas Caddesi'), A([[80, 520], [380, 520], [660, 540], [930, 540], [1270, 540]], 'Erciyes Bulvarı'), A([[-520, 30], [-520, 300], [-460, 520], [-280, 510], [80, 520]], 'Osman Kavuncu Bulvarı'), A([[-1300, 480], [-900, 480], [-460, 520]], 'Sanayi Bulvarı'),
    R([[100, 880], [180, 1000], [300, 1060], [180, 1130], [330, 1200], [220, 1290], [340, 1350]], 'Erciyes Kayak Yolu', { open: true }),
  ],
  landmarks: [{ k: 'castle', n: ['Kayseri Castle', 'Kayseri Kalesi'], at: [90, 150], r: 40, h: 11, size: [64, 56], col: [0.24, 0.23, 0.22] }, { k: 'mosque', kind: 'ulu', n: 'Hunat Hatun Camii', at: [180, 220], r: 7, minarets: 1, h: 28, size: [46, 34], col: [0.45, 0.4, 0.33] }, { k: 'clock', n: ['Clock Tower', 'Saat Kulesi'], at: [-20, 20], h: 19, size: [15, 15] }, { k: 'mosque', n: 'Bürüngüz Camii', at: [40, -20], r: 7, minarets: 2, h: 34, size: [26, 42] }, ...[[-700, 120], [600, -120], [900, 640], [-200, -480]].map((at) => ({ k: 'mescit', at, size: [18, 20], yaw: 3 }))],
  parks: [{ at: [-60, 160], r: 30, pool: true }, { at: [560, 250], r: 44 }, { at: [260, -160], r: 36 }],
  lots: [{ kind: 'gas', at: [-760, 70] }, { kind: 'gas', at: [1060, 60] }, { kind: 'gas', at: [-60, -760] }, { kind: 'rest', at: [500, -860], w: 88, d: 44, on: ['highway'] }, { kind: 'dealer', at: [-760, 540], w: 56, d: 36 }, { kind: 'tune', at: [-1050, 540], w: 46, d: 32 }, { kind: 'park', at: [160, 20], w: 46, d: 30 }, { kind: 'park', at: [320, 560], w: 48, d: 30 }],
});
