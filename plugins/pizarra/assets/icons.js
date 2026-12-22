// Fixed local artwork. Lesson data is never parsed as HTML or SVG markup.
const ui = {
  more: '<circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/>',
  fit: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/><rect x="7.5" y="8" width="9" height="8" rx="1"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
  collapse: '<path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m16 0h-5v5"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  play: '<path d="M6 4c0-1 .9-1.4 1.7-.9l12 8c.7.5.7 1.3 0 1.8l-12 8C7 21.3 6 21 6 20Z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  close: '<path d="M6 6l12 12M6 18 18 6"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
};
export function icon(button, name = button.dataset.icon) {
  button.querySelector('svg')?.remove();
  button.insertAdjacentHTML(
    'afterbegin',
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      ui[name] +
      '</svg>'
  );
  if (button.title) button.setAttribute('aria-label', button.title);
}

const art = {
  casa: `<circle cx="50" cy="50" r="47" fill="#ffead5" stroke="none"/>
    <path d="M11 76h78" /><path d="M26 76V41l23-21 25 21v35Z" fill="#fff9ed"/>
    <path d="M62 36V20h8v20" fill="#ffa07f"/>
    <path d="M17 44 48 15q2-1 4 0l31 29-5 6-28-25-28 25Z" fill="#fa8468"/>
    <path d="M33 76V54a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v22" fill="#efa456"/>
    <path d="M55 50h12v13H55Z" fill="#a2dcfc"/><path d="M61 51v11m-5-6h10M43 64v.2"/>
    <circle cx="50" cy="38" r="4" fill="#ffe582"/>
    <path d="M13 76a7 7 0 0 1 3-12 6 6 0 0 1 11 3q5 1 4 9Zm56 0a7 7 0 0 1 5-9 7 7 0 0 1 13 3q4 2 2 6Z" fill="#86cda0"/>
    <path d="M32 81h17m5 0h5" opacity=".45"/>`,
  parque: `<circle cx="50" cy="50" r="47" fill="#d9f6ec" stroke="none"/>
    <path d="M10 78h81"/><path d="M21 54C8 52 9 37 18 33Q17 22 26 21c4-16 24-11 24 1 9 1 12 11 8 15 11 13-6 24-16 18-4 7-17 5-21-1Z" fill="#75d4a9"/>
    <path d="M36 77V32m0 16L25 39m11 2 9-9"/>
    <path d="M48 51h36v12H48zM45 66h42v5H45Z" fill="#ffb468"/><path d="M51 71v6m30-6v6M53 51v-3m26 3v-3M48 57h35"/>
    <path d="m17 74-3-7m6 7 3-10m44-36q4 0 6 4 3-5 7-5"/>
    <path d="M19 83h15m4 0h5" opacity=".4"/>`,
  puente: `<circle cx="50" cy="50" r="47" fill="#e9e4ff" stroke="none"/>
    <path d="M8 67Q27 64 29 74L15 79Zm84 0Q73 64 71 74l14 5Z" fill="#86ce9c"/>
    <path d="M12 51Q50 22 88 51v9Q50 33 12 60Z" fill="#f3a978"/>
    <path d="M17 46V29m16 9V21m17 13V18m17 20V21m16 26V29M11 36q39-29 78 0" fill="none"/>
    <path d="M12 60v10h15q1-17 23-19 22 2 23 19h15V60Q50 33 12 60Z" fill="#aa98ed"/>
    <path d="M29 70q5 4 11 0t11 0 11 0 10 0M22 78q5 4 11 0t11 0 11 0 11 0 11 0M39 85q5 4 10 0t11 0" stroke="#5282d9" stroke-width="3"/>`,
  cafe: `<circle cx="50" cy="50" r="47" fill="#ffe4d7" stroke="none"/>
    <path d="M12 73q38-6 76 0-5 9-38 9t-38-9Z" fill="#fffbf5"/><path d="M70 39q19-3 17 10T68 62l1-7q13-1 11-7-1-4-10-2Z" fill="#fffaf4"/>
    <path d="M21 40h52q-1 28-17 34H38Q23 70 21 40" fill="#fffbf4"/>
    <ellipse cx="47" cy="40" rx="26" ry="6" fill="#d29365"/>
    <path d="M36 31c-8-7 6-9 0-17m12 15c-7-6 6-9 0-18m11 20c-5-4 6-8 1-13" fill="none"/>
    <path d="M47 64q-11-7-7-11 3-4 7 1 5-5 8-1 3 5-8 11Z" fill="#fd846f" stroke-width="1.6"/>`,
  reloj: `<circle cx="50" cy="50" r="38" fill="#fff" stroke-width="6"/><path d="M50 24v27l17 11" stroke-width="6"/>`,
  nube: `<path d="M27 72a18 18 0 0 1-3-36 24 24 0 0 1 46-4 20 20 0 1 1 3 40Z" fill="#e0eafe" stroke-width="4"/>`,
  web: `<rect x="9" y="17" width="82" height="64" rx="8" fill="#e8e4ff" stroke-width="4"/><path d="M10 34h80m-68-8h1m8 0h1m-2 25h38M30 63h22" stroke-width="4"/>`,
  datos: `<path d="M18 22v55a32 11 0 0 0 64 0V22" fill="#cfefeb" stroke-width="4"/><g stroke-width="4"><ellipse cx="50" cy="22" rx="32" ry="11" fill="#e9fffc"/><path d="M18 39a32 11 0 0 0 64 0M18 57a32 11 0 0 0 64 0"/></g>`,
  servidor: `<g stroke-width="4"><rect x="13" y="13" width="74" height="32" rx="6" fill="#fff0d6"/><rect x="13" y="54" width="74" height="32" rx="6" fill="#fff0d6"/><path d="M25 29h2m12 0h2m20 0h13M25 70h2m12 0h2m20 0h13"/></g>`,
  persona: `<g stroke-width="4" fill="#ffdbcf"><circle r="18" cx="50" cy="28"/><path d="M16 86a34 32 0 0 1 68 0Z"/></g>`,
};
export function drawIcon(parent, name, x, y, size, color = '#282840') {
  if (!Object.hasOwn(art, name)) return false;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  const box = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  box.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + size / 100 + ')');
  g.setAttribute('stroke', color);
  g.setAttribute('stroke-width', 2.55);
  g.setAttribute('stroke-linecap', 'round');
  g.setAttribute('stroke-linejoin', 'round');
  g.setAttribute('fill', 'none');
  g.innerHTML = art[name];
  box.append(g);
  parent.append(box);
  return true;
}
