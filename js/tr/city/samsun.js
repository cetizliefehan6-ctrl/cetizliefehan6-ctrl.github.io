// Samsun: a town along the Black Sea shore, the wide beach of Atakum in the west, the port in the middle, green hills right behind.
import { fbm, hill, ridge, smoothstep } from '../land.js';
import { A, H, R, S, town } from '../plan.js';

const SEA = [[-6000, -2600], [-3000, -1500], [-1536, -900], [-1160, -720], [-820, -590], [-480, -500], [-160, -470], [90, -520], [300, -430], [420, -260], [560, -120], [780, -20], [1080, 40], [1536, 60], [3000, 300], [6000, 200], [6000, -6000], [-6000, -6000]];
export default town({
  id: 'samsun', centre: [150, -60], sea: [SEA], beach: [8, 64, 0.1], sand: 0.75, palms: false, pine: 0.4, trees: 0.07, forest: (x, z) => 0.2 + 0.5 * smoothstep(300, 900, z), rim: 60, snowline: 400,
  relief: (x, z) => 12 + 5 * fbm(x / 380, z / 380, 3) + smoothstep(120, 1100, z - x * 0.15) * (90 + 60 * ridge(x / 480, z / 480, 4)) + hill(x, z, -160, 60, 26, 170),
  exits: { sinop: [-1466, -560], ordu: [1466, 330], amasya: [240, 1466, 'amasya', 'corum'] },
  Q: {
    ilkadim: { n: 'İlkadım', style: 'is', fl: [5, 8], poly: [[-60, -390], [220, -390], [330, -200], [400, -60], [180, 40], [-60, -60]], yaw: 0.45, sx: 98, sz: 88, bend: 8 }, atakum: { n: 'Atakum', style: 'site', fl: [8, 13], poly: [[-1180, -560], [-520, -390], [-420, -190], [-900, -260], [-1200, -380]], yaw: -0.26, sx: 116, sz: 98 }, baruthane: { n: 'Baruthane', style: 'apart', fl: [5, 8], poly: [[-460, -360], [-130, -370], [-130, -20], [-440, -60]], yaw: 0, sx: 106, sz: 92, bend: 10 }, canik: { n: 'Canik', style: 'apart', fl: [4, 7], poly: [[430, 60], [820, 120], [830, 420], [440, 400]], yaw: -0.12, sx: 108, sz: 94, bend: 10 }, tekkekoy: { n: 'Tekkeköy', style: 'sanayi', fl: [2, 3], poly: [[900, 140], [1360, 160], [1360, 560], [900, 540]], yaw: -0.02, sx: 160, sz: 124 }, kavak: { n: 'Toptepe', style: 'tasra', fl: [2, 3], poly: [[-120, 330], [240, 320], [250, 580], [-110, 600]], yaw: 0.1, sx: 112, sz: 100, bend: 12 },
  },
  roads: [
    H([[-1466, -560], [-1240, -470], [-960, -330], [-560, -160], [-240, 20], [60, 110], [380, 20], [560, 20], [860, 90], [1160, 130], [1466, 330]], { n: ['Black Sea road D-010', 'Karadeniz Yolu D-010'] }), H([[240, 1466], [250, 1200], [380, 900], [350, 560], [380, 20]], { n: ['Ankara road', 'Ankara Yolu'] }),
    S([[-1300, -500], [-1230, -680], [-900, -560], [-520, -444], [-160, -410], [80, -450], [260, -370], [370, -220], [480, -90], [560, 20]], ['Shore road', 'Adnan Menderes Sahil Yolu']), A([[-520, -444], [-480, -300], [-470, -110]], 'Atakum Bulvarı'), A([[-470, -250], [-200, -230], [40, -220], [260, -180], [390, -200]], ['Gazi Avenue', 'Gazi Caddesi']), A([[60, 110], [50, -60], [40, -220], [50, -440]], 'İstiklal Caddesi'), A([[700, 50], [660, 220], [820, 300], [1100, 340], [1330, 330], [1300, 190]], 'Canik Caddesi'), R([[-240, 20], [-200, 220], [-60, 360], [60, 460], [200, 440], [360, 470]], 'Toptepe Yolu'), R([[660, 300], [640, 520], [780, 700], [620, 860], [380, 900]], 'Yayla Yolu'),
  ],
  landmarks: [{ k: 'port', n: ['Samsun Port', 'Samsun Limanı'], at: [450, -330], water: true, yaw: -2.2, w: 130, y: 2.6 }, { k: 'mosque', n: 'Büyük Cami', at: [120, -150], r: 7.5, minarets: 2, h: 34, size: [28, 44] }, { k: 'clock', n: ['Clock Tower', 'Saat Kulesi'], at: [170, -260], h: 19, size: [15, 15] }, { k: 'mast', n: ['Amisos mast', 'Amisos Vericisi'], at: [-160, 60], h: 58, size: [16, 16] }, ...[[-820, -400], [620, 260], [60, 520]].map((at) => ({ k: 'mescit', at, size: [18, 20], yaw: 3 }))],
  parks: [{ at: [-40, -330], r: 34, pool: true }, { at: [-700, -430], r: 34 }, { at: [260, -80], r: 30 }],
  lots: [{ kind: 'gas', at: [-840, -240], on: ['highway'] }, { kind: 'gas', at: [960, 330] }, { kind: 'gas', at: [100, -30] }, { kind: 'rest', at: [440, 760], w: 84, d: 42, on: ['highway'] }, { kind: 'dealer', at: [1180, 380], w: 54, d: 34 }, { kind: 'tune', at: [900, 360], w: 44, d: 30 }, { kind: 'park', at: [-700, -540], w: 60, d: 28, on: ['coast'] }, { kind: 'park', at: [-100, -200], w: 44, d: 28 }],
});
