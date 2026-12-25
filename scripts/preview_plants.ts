/** Own drawings for the sample plants in the Botanic preview picture. */

function leaf(x: number, y: number, angle: number, length: number, width: number, color: string) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})"><path d="M0 0C${width} ${-length * 0.3} ${width} ${-length * 0.75} 0 ${-length}C${-width} ${-length * 0.75} ${-width} ${-length * 0.3} 0 0Z" fill="${color}"/><path d="M0 0V${-length * 0.88}" stroke="#ffffff" stroke-opacity=".35" stroke-width="3"/></g>`;
}

function monsteraLeaf(x: number, y: number, angle: number, size: number, color: string) {
  const cuts = [0.3, 0.5, 0.7].map(at => `<path d="M${size * 0.62} ${-size * at - 8}L${size * 0.2} ${-size * at}M${-size * 0.62} ${-size * at - 8}L${-size * 0.2} ${-size * at}" stroke="#dfe9d8" stroke-width="7" stroke-linecap="round"/>`).join("");
  return `<g transform="translate(${x} ${y}) rotate(${angle})"><path d="M0 0C${size * 0.8} ${size * 0.05} ${size * 0.75} ${-size * 0.75} 0 ${-size}C${-size * 0.75} ${-size * 0.75} ${-size * 0.8} ${size * 0.05} 0 0Z" fill="${color}"/>${cuts}<path d="M0 0V${-size * 0.9}" stroke="#ffffff" stroke-opacity=".4" stroke-width="4"/></g>`;
}

function stem(x: number, y: number) {
  return `<path d="M200 292Q${(200 + x) / 2} ${(292 + y) / 2 + 20} ${x} ${y}" fill="none" stroke="#4d7c4a" stroke-width="6"/>`;
}

function roundLeaf(x: number, y: number, radius: number, color: string) {
  return `${stem(x, y)}<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}"/><circle cx="${x}" cy="${y}" r="5" fill="#eaf5df"/>`;
}

function lavender(x: number, top: number) {
  const buds = Array.from({ length: 7 }, (_, index) => `<ellipse cx="${x - 7 + (index % 2) * 14}" cy="${top + index * 11}" rx="10" ry="8" fill="${index % 2 ? "#8b6fd0" : "#a58be0"}"/>`).join("");
  return `<path d="M200 292Q${(200 + x) / 2} 220 ${x} ${top + 60}" fill="none" stroke="#6d9467" stroke-width="5"/>${buds}`;
}

const drawings: Record<string, { pot: string; plant: string }> = {
  monstera: { pot: "#d98c5f", plant: stem(118, 195) + stem(285, 190) + stem(200, 170) + monsteraLeaf(118, 195, -38, 118, "#2f7d4f") + monsteraLeaf(285, 190, 38, 118, "#3b8f5c") + monsteraLeaf(200, 182, 0, 135, "#256b43") },
  lavendel: { pot: "#e7dccb", plant: [110, 145, 178, 212, 250, 288].map((x, index) => lavender(x, 70 + [45, 15, 0, 8, 22, 52][index])).join("") },
  pilea: { pot: "#6f9fb5", plant: roundLeaf(105, 190, 34, "#4f9a58") + roundLeaf(295, 190, 34, "#4f9a58") + roundLeaf(140, 115, 38, "#5fae66") + roundLeaf(262, 112, 38, "#5fae66") + roundLeaf(200, 78, 36, "#3f874b") + roundLeaf(200, 170, 40, "#6dbb72") },
  gummibaum: { pot: "#f1ede4", plant: `<path d="M200 292V70" stroke="#80583c" stroke-width="9"/>` + leaf(200, 250, -62, 125, 42, "#27553f") + leaf(200, 240, 62, 125, 42, "#2f6449") + leaf(200, 175, -48, 120, 40, "#2f6449") + leaf(200, 165, 48, 120, 40, "#27553f") + leaf(200, 120, 0, 95, 34, "#8a4a3d") },
  bogenhanf: { pot: "#4c5f73", plant: leaf(150, 300, -14, 190, 26, "#4d8a57") + leaf(250, 300, 14, 190, 26, "#4d8a57") + leaf(178, 300, -5, 245, 28, "#6ba565") + leaf(224, 300, 6, 230, 28, "#3c7549") },
  aloe: { pot: "#c9785a", plant: [-66, 66, -42, 42, -20, 20, 0].map((angle, index) => leaf(200, 302, angle, 150 + index * 9, 22, index % 2 ? "#6fae8d" : "#5b9c7c")).join("") },
};

export function previewPlant(name: string): string | undefined {
  const drawing = drawings[name];
  if (!drawing) return undefined;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#dfe9d8"/><circle cx="200" cy="180" r="165" fill="#edf4e6"/><ellipse cx="200" cy="374" rx="105" ry="10" fill="#b9c9b0"/>${drawing.plant}<path d="M130 290H270L254 372H146Z" fill="${drawing.pot}"/><rect x="122" y="278" width="156" height="24" rx="8" fill="${drawing.pot}"/><rect x="122" y="294" width="156" height="8" fill="#000000" opacity=".08"/></svg>`;
}
