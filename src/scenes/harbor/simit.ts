const NS = 'http://www.w3.org/2000/svg';
const MAX_ACTIVE = 4;
const FLIGHT_MS = 900;

function shape(tag: string, attrs: Record<string, string>): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  return el;
}

/** Silüete dokununca simit atılır; bir martı süzülüp kapar. */
export function bindSimit(root: HTMLElement): () => void {
  let active = 0;
  const onClick = (e: MouseEvent): void => {
    const svg = (e.target as Element).closest('.skyline')?.querySelector('svg');
    const matrix = svg?.getScreenCTM();
    if (!svg || !matrix || active >= MAX_ACTIVE) return;
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse());

    const simit = shape('circle', { r: '3.2', fill: 'none', stroke: '#d98a2b', 'stroke-width': '2.2' });
    const gull = shape('path', { d: 'M-9 0 q4.5 -7 9 0 q4.5 -7 9 0', fill: 'none', stroke: '#fff', 'stroke-width': '2', 'stroke-linecap': 'round' });
    svg.append(simit, gull);
    active++;

    const at = (px: number, py: number): Keyframe => ({ transform: `translate(${px}px, ${py}px)` });
    simit.animate([at(178, 80), at((178 + x) / 2, Math.min(y, 80) - 30), at(x, y)], { duration: FLIGHT_MS * 0.6, fill: 'forwards' });
    const fromX = x < 180 ? 390 : -30;
    gull.animate([at(fromX, 10), at(x, y)], { duration: FLIGHT_MS, easing: 'ease-in', fill: 'forwards' }).onfinish = () => {
      simit.remove();
      gull.animate([at(x, y), at(x < 180 ? -30 : 390, -10)], { duration: FLIGHT_MS, fill: 'forwards' }).onfinish = () => {
        gull.remove();
        active--;
      };
    };
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
