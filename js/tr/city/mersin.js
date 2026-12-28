// Mersin: one long palm promenade, the marina, the free port with its cranes, a single tall tower, and the Taurus standing behind it all.
import { fbm, smoothstep } from '../land.js';
import { A, H, R, S, town } from '../plan.js';

const SEA = [[-6000, 2900], [-3000, 1500], [-1536, 860], [-1100, 690], [-700, 560], [-300, 470], [60, 420], [420, 400], [760, 370], [1100, 330], [1536, 290], [3000, 200], [6000, 100], [6000, 6000], [-6000, 6000]];
export default town({
  id: 'mersin', centre: [120, 160], sea: [SEA], beach: [6, 50, 0.12], sand: 0.6, busy: 1.1, pine: 0.7, forest: (x, z) => 0.1 + 0.6 * smoothstep(-650, -1200, z), rim: 60,
  relief: (x, z) => 12 + 4 * fbm(x / 420, z / 420, 3) + smoothstep(-450, -1400, z) * 120 * (0.6 + 0.6 * fbm(x / 460, z / 460, 3)), horizon: (x, z) => 420 * smoothstep(-1500, -3400, z),
  exits: { antalya: [-1466, 500], adana: [1466, -220], karaman: [-240, -1466, 'karaman', 'nigde'] },
  Q: {
    carsi: { n: ['Centre', 'Çarşı'], style: 'is', fl: [4, 7], poly: [[0, 40], [480, 20], [490, 310], [60, 340], [0, 340]], yaw: 0.06, sx: 98, sz: 86, bend: 6 }, pozcu: { n: 'Pozcu', style: 'apart', fl: [8, 12], poly: [[-640, 120], [-90, 60], [-80, 360], [-330, 380], [-640, 460]], yaw: 0.18, sx: 108, sz: 94 }, mezitli: { n: 'Mezitli', style: 'site', fl: [9, 14], poly: [[-1300, 330], [-740, 170], [-720, 480], [-1080, 580], [-1290, 680]], yaw: 0.3, sx: 120, sz: 104 }, toroslar: { n: 'Toroslar', style: 'apart', fl: [4, 6], poly: [[-420, -420], [240, -440], [250, -100], [-410, -80]], yaw: 0.03, sx: 108, sz: 92, bend: 10 }, akdeniz: { n: 'Akdeniz', style: 'apart', fl: [3, 6], poly: [[620, -200], [1100, -230], [1110, 60], [620, 80]], yaw: 0.03, sx: 108, sz: 92, bend: 8 }, osb: { n: ['Free zone', 'Serbest Bölge'], style: 'sanayi', fl: [2, 3], poly: [[640, 130], [1280, 100], [1290, 270], [650, 310]], yaw: 0.05, sx: 150, sz: 110 },
  },
  roads: [
    H([[-1466, 500], [-1300, 250], [-900, 20], [-520, -40], [0, -40], [520, -50], [900, -80], [1200, -160], [1466, -220]], { n: ['D-400', 'GMK Bulvarı D-400'] }), H([[-240, -1466], [-240, -1240], [-180, -900], [-100, -640], [0, -520], [440, -520], [860, -440], [1200, -160]], { n: ['O-51 motorway', 'O-51 Otoyolu'] }), H([[0, -520], [-500, -500], [-960, -300], [-1220, 100], [-1300, 250]], { n: ['Ring road', 'Çevre Yolu'] }),
    S([[-1360, 380], [-1330, 700], [-1100, 640], [-700, 512], [-300, 420], [60, 372], [420, 352], [560, 330], [560, 120], [560, -50]], ['Adnan Menderes Boulevard', 'Adnan Menderes Bulvarı']), A([[-900, 20], [-860, 260], [-820, 545]], 'Babil Caddesi'), A([[-820, 330], [-560, 270], [-300, 240], [-60, 190], [240, 180], [560, 170]], 'İsmet İnönü Bulvarı'), A([[0, -520], [-10, -260], [-40, -40], [-50, 190], [-40, 390]], 'Çiftlikköy Caddesi'), A([[560, 120], [800, 110], [1130, 80], [1340, 20], [1330, -190]], 'Liman Caddesi'), R([[-960, -300], [-1000, -560], [-760, -740], [-500, -700], [-200, -860]], 'Yayla Yolu'),
  ],
  landmarks: [{ k: 'port', n: ['Mersin Port', 'Mersin Limanı'], at: [800, 420], water: true, yaw: 3.0, w: 150, y: 2.6, cranes: 4 }, { k: 'mosque', n: 'Muğdat Camii', at: [-460, 420], r: 9, minarets: 6, h: 52, balconies: 3, size: [36, 60], yaw: 0 }, { k: 'clock', n: ['Square clock', 'Meydan Saati'], at: [300, 300], h: 20, size: [15, 15] }, ...[[-1020, 420], [-200, -260], [860, -80]].map((at) => ({ k: 'mescit', at, size: [18, 20], yaw: 3 }))],
  parks: [{ at: [-140, 330], r: 40, tree: 'palm', pool: true }, { at: [200, 320], r: 34, tree: 'palm' }, { at: [-660, 440], r: 36, tree: 'palm' }],
  lots: [{ kind: 'gas', at: [-700, 340] }, { kind: 'gas', at: [900, 140] }, { kind: 'gas', at: [-40, -340] }, { kind: 'rest', at: [500, -580], w: 88, d: 44, on: ['highway'] }, { kind: 'dealer', at: [1240, 100], w: 56, d: 34 }, { kind: 'tune', at: [700, 90], w: 46, d: 32 }, { kind: 'park', at: [120, 210], w: 46, d: 30 }, { kind: 'park', at: [-900, 600], w: 60, d: 28, on: ['coast'] }],
});
