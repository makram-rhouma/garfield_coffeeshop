import './plan.css';
import { esc } from './api.js';
// The room as an SVG, shared by the booking form and the admin editor. Position in percent, drawn on a 100 x 100 floor.
const chair = (x, y) => `<rect class="chair" x="${x - 2.1}" y="${y - 2.1}" width="4.2" height="4.2" rx="1.6"/>`;
function shape(p) {
  if (p.no == null) { const w = Math.max(16, p.label.length * 2.7 + 6); return `<rect class="mark" x="${-w / 2}" y="-4" width="${w}" height="8" rx="2"/><text y="1.3" class="ml">${esc(p.label)}</text>`; }
  const n = p.seats, round = n <= 2, w = round ? 12 : n <= 4 ? 14 : Math.min(36, 10 + Math.ceil(n / 2) * 5), h = round ? 12 : 13, row = (k, y) => Array.from({ length: k }, (_, i) => chair(((i + 0.5) / k - 0.5) * w, y)).join('');
  const top = (y, c) => (round ? `<circle class="${c}" cy="${y}" r="6"/>` : `<rect class="${c}" x="${-w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="3"/>`);
  return `${round ? chair(-8, 0) + (n > 1 ? chair(8, 0) : '') : row(Math.ceil(n / 2), -h / 2 - 2) + row(Math.floor(n / 2), h / 2 + 4)}<image class="boss" href="/img/cat.svg" x="-7" y="-17" width="14" height="12.6"/>${top(2, 'side')}${top(0, 'tb')}<text y="${round ? 0.6 : 0.4}" class="no">${p.no}</text><text y="4.2" class="st">${n}p</text>`;
}
// opts(item) -> { cls, label, off } for that item.
export function plan(items, opts) {
  return `<svg class="plan" viewBox="0 0 100 100" role="group" direction="ltr">${[...items].sort((a, b) => a.y - b.y).map((p, i) => {
    const o = opts(p); return `<g transform="translate(${p.x} ${p.y})" data-id="${p.id}" class="spot ${o.cls || ''}" ${o.label ? `role="button" tabindex="${o.off ? -1 : 0}" aria-label="${esc(o.label)}" ${o.off ? 'aria-disabled="true"' : ''}` : ''}><g class="pop" style="animation-delay:${i * 45}ms">${shape(p)}</g></g>`; }).join('')}</svg>`;
}
