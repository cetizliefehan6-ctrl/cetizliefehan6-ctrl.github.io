// The body design page of the workshop: new front and rear ends for the car on the stand, each with its picture of words, price and whether it is fitted.
import { L } from '../config.js';
import { fmtMoney } from '../util.js';
import { TAMPON, tamponPrice, tamponsOf } from './index.js';

const card = (k, n, cur) => { const t = TAMPON[n], p = tamponPrice(n); return `<button data-a="pick:${k}=${n}" class="tam ${n === cur ? 'on' : ''}"><b>${L(...t[1])}</b><span>${L(...t[3])}</span><em>${n ? fmtMoney(p) : L('free', 'ücretsiz')}</em></button>`; };
export function designPage(id, l) {
  const F = tamponsOf(id, 'F'), R = tamponsOf(id, 'R'), both = F.filter((n) => n && R.includes(n)); if (F.length < 2 && R.length < 2) return '';
  return `<h3>${L('Body design', 'Gövde tasarımı')}</h3><p>${L('The factory bumper comes off and a new one made for this car goes on.', 'Fabrika tamponu sökülür, bu arabaya göre yapılmış yenisi takılır.')}</p>${both.length ? `<h4>${L('Complete sets', 'Takım olarak')}</h4><div class="seg wrap">${[0, ...both].map((n) => `<button data-a="pick:tam=${n}" class="${l.tamF === n && l.tamR === n ? 'on' : ''}">${L(...TAMPON[n][1])}</button>`).join('')}</div>` : ''}${F.length > 1 ? `<h4>${L('Front', 'Ön tampon')}</h4><div class="tams">${F.map((n) => card('tamF', n, l.tamF || 0)).join('')}</div>` : ''}${R.length > 1 ? `<h4>${L('Rear', 'Arka tampon')}</h4><div class="tams">${R.map((n) => card('tamR', n, l.tamR || 0)).join('')}</div>` : ''}`;
}
