import { drawUnitSprite, getUnitSprite, type UnitKind } from './characters';
import { hash } from './ink';
import type { Tactic } from './legion';

const leaders = { guard: 'knight', volley: 'archer', nova: 'mage' } as const;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tau = 2 * Math.PI;

export function portrait(canvas: HTMLCanvasElement, tactic: Tactic) {
  const c = canvas.getContext('2d')!;
  const image = getUnitSprite(leaders[tactic], 0);
  const h = 232, w = image.width / image.height * h;
  c.imageSmoothingQuality = 'high';
  c.drawImage(image, 100 - w / 2, 0, w, h);
}

export function createCover(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!;
  c.scale(1.5, 1.5);
  c.imageSmoothingQuality = 'high';
  let raf = 0, visible = false, last = -Infinity, jumpAt = -Infinity;
  let selected: Tactic = 'guard';
  let commander = 0;
  type Crew = [UnitKind,number,number,number,boolean][];
  const original: Crew = [
    ['archer', 126, 304, 182, true], ['mage', 664, 310, 196, false],
    ['knight', 282, 345, 245, false], ['commander', 471, 368, 292, false],
  ];
  // Leave room for the wider wings, drums and gauntlets of recruited kings.
  const expanded: Crew = [
    ['archer', 108, 304, 182, true], ['mage', 681, 310, 196, false],
    ['knight', 259, 345, 245, false], ['commander', 471, 368, 276, false],
  ];
  const shine = new Path2D('M0 -13 Q1 -1 10 0 Q1 1 0 13 Q-1 1 -10 0 Q-1 -1 0 -13');
  function draw(t: number) {
    c.clearRect(0,0,800,400);
    const crew = commander ? expanded : original;
    for (const [,x,y,h] of crew) {
      c.fillStyle = '#3040264d';
      c.beginPath();
      c.ellipse(x,y-2,.4*h,.064*h,0,0,tau);
      c.fill();
    }
    for (const [index, [kind,x,y,h,flip]] of crew.entries()) {
      const lead = kind === leaders[selected];
      const air = lead ? Math.max(0, 1 - Math.abs((t-jumpAt)/0.2-1)) : 0;
      const phase = t*2.5+index;
      const bob = reduced.matches ? 0 : Math.sin(phase)*2.5;
      const frame = reduced.matches ? 0 : [0,1,0,2][Math.floor(phase*1.45)%4];
      c.save();
      c.translate(x,y + bob - air * (2-air) * 36);
      c.rotate(-air * 0.10);
      drawUnitSprite(c, kind, frame, 0, 0, lead ? h*1.065 : h, flip, kind === 'commander' ? commander : 0);
      c.restore();
    }
    for (let i=0;i<32;i++) {
      const x=16+hash(43+i)*765+10*Math.sin(t+i);
      const y=379-((hash(i+15)*335+16*t)%343);
      const a=(Math.sin(i*1.5+t*2.1)+1)/2;
      c.save();
      c.translate(x,y);
      c.scale(a,a);
      c.fillStyle = i%2 ? '#fffada' : '#ffea79';
      c.globalAlpha = Math.min(1,(y-36)/38,(379-y)/36);
      if (i%3) c.fill(shine);
      else {
        c.rotate(t+i);
        c.fillStyle = '#fff5a4';
        c.beginPath(); c.ellipse(0,0,8,3,0,0,tau); c.fill();
      }
      c.restore();
    }
  }

  function animate(now: number) {
    if (now-last > 1000/25) {draw(now/1000); last=now;}
    if (visible && !reduced.matches) raf = requestAnimationFrame(animate);
  }
  function setVisible(on: boolean) {
    visible=on;
    cancelAnimationFrame(raf);
    if (visible) {
      draw(reduced.matches ? 0 : performance.now()/1000);
      if (!reduced.matches) raf = requestAnimationFrame(animate);
    }
  }
  reduced.addEventListener('change', () => setVisible(visible));
  return {
    setVisible,
    setCommander(index: number) {
      commander = index;
      if (visible) draw(performance.now() / 1000);
    },
    choose(id: Tactic) {
      selected = id;
      jumpAt = reduced.matches ? -Infinity : performance.now()/1000;
      if (visible) draw(reduced.matches ? 0 : jumpAt);
    }
  };
}
