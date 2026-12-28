// İstanbul, drawn from its real geography and pressed together about seven times: both shores of the Boğaz, the Haliç, the old peninsula, three great bridges' worth of crossings.
import { fbm, hill, smoothstep } from '../land.js';
import { quarter } from '../kit.js';

const SEA = [[-6000, 900], [-3000, 860], [-1536, 800], [-1250, 745], [-950, 700], [-620, 640], [-350, 610], [-100, 600], [30, 540], [85, 440], [60, 370], [-40, 335], [-180, 270], [-330, 170], [-450, 40], [-540, -110], [-650, -205], [-610, -245], [-480, -165], [-385, -15], [-265, 100], [-130, 195], [0, 262], [90, 268], [140, 200], [200, 60], [235, -80], [250, -230], [255, -380], [300, -560], [290, -700], [330, -880], [380, -1050], [390, -1250], [470, -1536], [700, -3000], [900, -6000],
  [1100, -6000], [880, -3000], [650, -1536], [560, -1250], [530, -1050], [480, -880], [450, -700], [455, -560], [420, -380], [405, -230], [390, -80], [350, 60], [290, 200], [265, 330], [275, 450], [320, 540], [380, 610], [365, 700], [390, 800], [480, 860], [640, 875], [820, 940], [1000, 1020], [1250, 1130], [1536, 1230], [3000, 1700], [6000, 2200], [6000, 6000], [-6000, 6000]];

const Q = {
  tarihi: { n: ['Old City', 'Tarihi Yarımada'], style: 'eski', fl: [3, 5], poly: [[-560, 130], [-440, 130], [-330, 235], [-190, 320], [-50, 385], [30, 400], [30, 500], [-110, 555], [-360, 570], [-560, 590]], yaw: 0.18, sx: 92, sz: 88, bend: 9 },
  fatih: { n: ['Fatih', 'Fatih'], style: 'apart', fl: [4, 6], poly: [[-1040, 470], [-800, 380], [-640, 150], [-570, 140], [-570, 590], [-820, 640], [-1040, 670]], yaw: 0.3, sx: 104, sz: 92, bend: 10 },
  beyoglu: { n: ['Beyoğlu', 'Beyoğlu'], style: 'tas', fl: [4, 7], poly: [[-300, 20], [-130, 150], [70, 215], [160, 60], [185, -90], [60, -230], [-150, -260], [-340, -150]], yaw: 0.55, sx: 88, sz: 84, bend: 12 },
  besiktas: { n: ['Beşiktaş', 'Beşiktaş'], style: 'apart', fl: [4, 7], poly: [[-120, -500], [200, -470], [235, -620], [240, -820], [60, -860], [-130, -800]], yaw: 0.1, sx: 112, sz: 96, bend: 10 },
  levent: { n: ['Levent', 'Levent'], style: 'kule', fl: [18, 46], poly: [[-460, -560], [-160, -490], [-160, -840], [-420, -640]], yaw: 0.35, sx: 128, sz: 118 },
  sisli: { n: ['Şişli', 'Şişli'], style: 'apart', fl: [6, 10], poly: [[-560, -330], [-360, -190], [-130, -290], [-60, -360], [-420, -470], [-600, -470]], yaw: 0.2, sx: 100, sz: 92, bend: 8 },
  bakirkoy: { n: ['Bakırköy', 'Bakırköy'], style: 'site', fl: [8, 14], poly: [[-1420, 540], [-1070, 490], [-1070, 680], [-1240, 700], [-1420, 740]], yaw: 0.12, sx: 118, sz: 100, main: [] },
  ikitelli: { n: ['İkitelli industrial estate', 'İkitelli Sanayi'], style: 'sanayi', fl: [2, 3], poly: [[-1400, -330], [-900, -390], [-760, -130], [-830, 230], [-1080, 330], [-1400, 330]], yaw: -0.08, sx: 170, sz: 130, main: ['v0'] },
  uskudar: { n: ['Üsküdar', 'Üsküdar'], style: 'eski', fl: [3, 5], poly: [[330, 210], [400, 70], [450, -130], [600, -150], [660, 60], [620, 330], [420, 400], [320, 380]], yaw: -0.3, sx: 96, sz: 88, bend: 12 },
  kadikoy: { n: ['Kadıköy', 'Kadıköy'], style: 'apart', fl: [5, 8], poly: [[430, 560], [700, 450], [860, 560], [900, 820], [700, 850], [500, 800], [420, 740]], yaw: -0.25, sx: 104, sz: 92, bend: 9 },
  atasehir: { n: ['Ataşehir', 'Ataşehir'], style: 'kule', fl: [16, 40], poly: [[800, 60], [1060, 40], [1100, 330], [860, 330]], yaw: 0.05, sx: 124, sz: 116 },
  umraniye: { n: ['Ümraniye', 'Ümraniye'], style: 'apart', fl: [4, 7], poly: [[780, -480], [960, -520], [1030, -180], [1020, -20], [780, 0], [720, -200]], yaw: 0.15, sx: 108, sz: 94, bend: 8 },
  maltepe: { n: ['Maltepe', 'Maltepe'], style: 'site', fl: [9, 15], poly: [[980, 620], [1420, 700], [1420, 1080], [1230, 1040], [980, 920]], yaw: 0.22, sx: 122, sz: 104 },
};
export default {
  id: 'istanbul', city: 34, sand: 0, centre: [-160, 430], region: 'marmara', alt: 40, palms: false, busy: 1.5, n: ['İstanbul', 'İstanbul'], sea: [SEA], beach: [8, 74, 0.16], rim: 46, quarters: Object.entries(Q).map(([id, q]) => ({ id, ...q })),
  exits: { edirne: { at: [-1466, -420], node: 'X_edirne', to: ['edirne', 'tekirdag', 'kirklareli'] }, kocaeli: { at: [1466, 520], node: 'X_kocaeli', to: ['kocaeli', 'bursa'] } },
  relief(x, z) {
    const f = fbm(x / 380, z / 380, 3), asia = smoothstep(330, 460, x + z * 0.05); let h = 13 + 7 * f;
    h += (1 - asia) * (smoothstep(150, -520, z) * 26 + smoothstep(-900, -1400, z) * 40 * (0.6 + 0.6 * f) + hill(x, z, -30, -20, 16, 150) + hill(x, z, -250, 420, 14, 170, 90) + hill(x, z, -760, 470, 12, 190));
    h += asia * (smoothstep(420, 700, x) * 14 + hill(x, z, 655, -230, 66, 115, 135) + smoothstep(-500, -1300, z) * 62 * (0.55 + 0.7 * f) + hill(x, z, 960, 200, 10, 260)); return h;
  },
  hang: { bogaz: { tower: 44, half: 96 }, fsm: { tower: 46, col: [0.62, 0.66, 0.7] } },
  landmarks: [
    { k: 'mosque', n: ['Sultanahmet Mosque', 'Sultanahmet Camii'], at: [-20, 478], yaw: -0.5, r: 9.5, minarets: 6, h: 46, balconies: 3, size: [34, 62] }, { k: 'mosque', n: ['Süleymaniye Mosque', 'Süleymaniye Camii'], at: [-250, 330], yaw: 2.4, r: 10, minarets: 4, h: 50, size: [34, 58] },
    { k: 'mosque', n: ['New Mosque', 'Yeni Cami'], at: [-90, 392], yaw: -0.4, r: 7, minarets: 2, h: 38, size: [26, 44] }, { k: 'mosque', n: ['Fatih Mosque', 'Fatih Camii'], at: [-560, 380], yaw: 2.2, r: 8.5, minarets: 2, h: 42, size: [30, 50] }, { k: 'mosque', n: ['Çamlıca Mosque', 'Çamlıca Camii'], at: [610, -80], yaw: 2.7, r: 11, minarets: 6, h: 58, balconies: 3, size: [42, 70] }, { k: 'mosque', n: ['Mihrimah Sultan Mosque', 'Mihrimah Sultan Camii'], at: [345, 250], yaw: 2, r: 6, minarets: 2, h: 32, size: [22, 38] },
    { k: 'galata', n: ['Galata Tower', 'Galata Kulesi'], at: [-15, 150], size: [18, 18] }, { k: 'maiden', n: ['Maiden’s Tower', 'Kız Kulesi'], at: [214, 372], water: true, yaw: 0.4 }, { k: 'mast', n: ['Çamlıca Tower', 'Çamlıca Kulesi'], at: [655, -250], h: 124, size: [18, 18] }, { k: 'castle', n: ['Rumeli Fortress', 'Rumeli Hisarı'], at: [292, -965], r: 34, h: 9, size: [44, 40], yaw: 0.6 },
    { k: 'hallOf', n: ['Dolmabahçe Palace', 'Dolmabahçe Sarayı'], at: [150, 60], yaw: 1.9, w: 74, d: 22, h: 12, size: [80, 30] }, { k: 'clock', n: ['Dolmabahçe Clock Tower', 'Dolmabahçe Saat Kulesi'], at: [120, 130], size: [14, 14], h: 26 }, { k: 'hallOf', n: ['Haydarpaşa Station', 'Haydarpaşa Garı'], at: [470, 600], yaw: -1.9, w: 60, d: 24, h: 17, size: [68, 34] }, { k: 'port', n: ['Haydarpaşa Port', 'Haydarpaşa Limanı'], at: [352, 640], water: true, yaw: -1.35, w: 104, y: 2.4 },
    { k: 'mescit', at: [-300, -60], size: [18, 20], yaw: 2.4 }, { k: 'mescit', at: [-960, 560], size: [18, 20], yaw: 2.4 }, { k: 'mescit', at: [60, -720], size: [18, 20], yaw: 2.4 }, { k: 'mescit', at: [860, -330], size: [18, 20], yaw: 2.4 }, { k: 'mescit', at: [660, 700], size: [18, 20], yaw: 2.4 }, { k: 'mescit', at: [1180, 880], size: [18, 20], yaw: 2.4 }, { k: 'mescit', at: [-1250, 610], size: [18, 20], yaw: 2.4 },
  ],
  parks: [{ at: [-110, 300], r: 26 }, { at: [40, 440], r: 30, pool: true }, { at: [-40, -150], r: 34, pool: true }, { at: [250, -780], r: 36 }, { at: [620, -330], r: 48, tree: 'pine' }, { at: [560, 760], r: 34, pool: true }, { at: [960, 260], r: 30 }],
  lots: [{ kind: 'gas', at: [-1010, 560] }, { kind: 'gas', at: [-150, -560] }, { kind: 'gas', at: [900, -230] }, { kind: 'gas', at: [660, 600] }, { kind: 'gas', at: [-640, -650], on: ['highway'] }, { kind: 'gas', at: [430, 200] }, { kind: 'rest', at: [1130, -420], w: 88, d: 44, on: ['highway'] },
    { kind: 'dealer', at: [-1040, -110], w: 58, d: 36, on: ['avenue'] }, { kind: 'tune', at: [-930, 20], w: 46, d: 32, on: ['avenue'] }, { kind: 'dealer', at: [1080, 760], w: 52, d: 36, on: ['avenue'] }, { kind: 'park', at: [-60, -300], w: 52, d: 34, on: ['avenue'] }, { kind: 'park', at: [-430, 400], w: 48, d: 32, on: ['avenue'] }, { kind: 'park', at: [700, 660], w: 48, d: 32, on: ['avenue'] }, { kind: 'park', at: [900, 960], w: 60, d: 30, on: ['coast'] }],
  roads: () => [
    ['highway', [[-1466, -420], [-1150, -440], [-880, -500], [-640, -620], [-440, -790], [-200, -950], [60, -1040], [250, -1056], [450, -1050], [640, -1040], [840, -930], [980, -760], [1070, -540], [1110, -260], [1150, 40], [1190, 300], [1290, 460], [1466, 520]], { free: true, from: 'X_edirne', to: 'X_kocaeli', n: ['O-2 TEM', 'O-2 TEM Otoyolu'], deck: [{ a: [300, -1056], b: [600, -1045], y: 33, name: 'fsm' }] }],
    ['highway', [[-1120, 400], [-900, 330], [-740, 170], [-640, 0], [-540, -190], [-470, -300], [-330, -355], [-120, -395], [90, -385], [255, -376], [420, -378], [560, -360], [690, -300], [740, -120], [745, 80], [790, 300], [930, 440], [1090, 440], [1200, 330]], { free: true, ramp: true, n: ['O-1 ring road', 'O-1 Çevre Yolu'], deck: [{ a: [-590, -100], b: [-500, -250], y: 15, name: 'halic' }, { a: [196, -378], b: [482, -372], y: 31, name: 'bogaz' }] }],
    ['highway', [[-1150, -440], [-1180, -300], [-1190, 60], [-1170, 260], [-1120, 400]], { free: true, ramp: true, n: ['Basın Ekspres road', 'Basın Ekspres Yolu'] }],
    // Shore roads.
    ['coast', [[-1420, 690], [-1230, 706], [-950, 662], [-620, 602], [-350, 580], [-110, 570], [20, 512], [52, 440], [32, 392]], { n: ['Kennedy Avenue', 'Kennedy Caddesi'] }],
    ['coast', [[32, 392], [-50, 356], [-190, 294], [-345, 194], [-470, 58], [-560, -84]], { ramp: true }],
    ['coast', [[-560, -262], [-462, -180], [-360, -28], [-246, 78], [-122, 170], [0, 232], [74, 234], [118, 180], [176, 56], [211, -84], [225, -230], [229, -376], [272, -560], [262, -700], [302, -880], [350, -1056], [362, -1250], [330, -1340], [200, -1300], [80, -1180], [60, -1040]], { ramp: true, n: ['Bosphorus shore road', 'Boğaz Sahil Yolu'] }],
    ['coast', [[560, -1040], [508, -880], [478, -700], [484, -560], [448, -380], [432, -230], [417, -80], [376, 70], [316, 210], [292, 330], [302, 446], [350, 524], [430, 560]], { ramp: true, n: ['Üsküdar shore road', 'Üsküdar Sahil Yolu'] }],
    ['coast', [[430, 560], [410, 690], [430, 786], [500, 830], [640, 846], [810, 908], [985, 988], [1230, 1096], [1420, 1160]], { n: ['Asian shore road', 'Anadolu Sahil Yolu'] }],
    ['avenue', [[1420, 1160], [1430, 900], [1400, 640], [1330, 540], [1322, 478]], { ramp: true }],
    // Bridges over the Haliç mouth and the main streets that tie the quarters together.
    ['avenue', [[-50, 356], [-22, 296], [0, 232]], { hard: true, deck: [{ a: [-40, 340], b: [-6, 250], y: 6, name: 'galata' }], n: ['Galata Bridge', 'Galata Köprüsü'] }],
    ['avenue', [[-345, 194], [-300, 140], [-246, 78]], { hard: true, deck: [{ a: [-330, 180], b: [-262, 95], y: 6, name: 'unkapani' }], n: ['Unkapanı Bridge', 'Unkapanı Köprüsü'] }],
    ['avenue', [[-900, 330], [-760, 470], [-560, 440], [-350, 430], [-160, 430], [-50, 356]], { ramp: true, n: ['Vatan Avenue', 'Vatan Caddesi'] }],
    ['avenue', [[-1120, 400], [-1010, 520], [-950, 662]], { ramp: true }],
    ['avenue', [[0, 232], [-60, 120], [-50, -40], [-90, -200], [-120, -395], [-150, -540], [-210, -700], [-200, -950]], { ramp: true, n: ['Büyükdere Avenue', 'Büyükdere Caddesi'] }],
    ['avenue', [[-440, -322], [-470, -430], [-400, -530], [-250, -600], [60, -640], [262, -700]], { ramp: true, n: ['Nispetiye Avenue', 'Nispetiye Caddesi'] }],
    ['avenue', [[560, -360], [540, -120], [500, 120], [440, 330], [430, 560]], { ramp: true }],
    ['avenue', [[430, 560], [600, 640], [800, 560], [930, 440]], { ramp: true, n: ['Fahrettin Kerim Gökay Avenue', 'Fahrettin Kerim Gökay Caddesi'] }],
    ['avenue', [[800, 560], [980, 700], [1180, 760], [1400, 640]], { ramp: true, n: ['Bağdat Avenue', 'Bağdat Caddesi'] }],
    ['avenue', [[-1182, -60], [-1040, -70], [-900, -20], [-820, 90], [-745, 176]], { ramp: true }],
    ['avenue', [[740, -120], [900, -200], [1110, -260]], { ramp: true }],
    ['avenue', [[745, 80], [930, 190], [1190, 300]], { ramp: true }],
    ['rural', [[560, -1040], [700, -880], [660, -700], [760, -560], [900, -520], [1070, -540]], { ramp: true }],
    ['rural', [[60, -1040], [-60, -1200], [-300, -1290], [-520, -1200], [-640, -1000], [-560, -820], [-440, -790]], { ramp: true }],
    ['rural', [[600, -360], [560, -250], [620, -160], [690, -150], [735, -165]], { ramp: true }],
    ...Object.values(Q).flatMap((q) => quarter(q)),
  ],
};
