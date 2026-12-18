import { INK, mod, type Ctx } from './ink';
import type { Gate } from './types';

const FONT = '"ZCOOL KuaiLe", "STKaiti", "KaiTi", "PingFang SC", sans-serif';

export function inkText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  size: number,
  fill: string,
  strokeW = size * 0.18,
  align: CanvasTextAlign = 'center',
  alpha = 1,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `400 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = strokeW;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function softShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.18) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, `rgba(46,36,25,${alpha})`);
  g.addColorStop(0.7, `rgba(46,36,25,${alpha * 0.55})`);
  g.addColorStop(1, 'rgba(46,36,25,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export { drawBackground } from './forest';

const flags = {
  add: ['#40ccff', '#2282cf', '#17498b', 'M-10 0L0-8L10 0V5L0-2L-10 5ZM-6 8L0 3L6 8L6 10L-6 10Z'],
  mul: ['#96e55a', '#32a65d', '#14614a', 'M0-11L3-4L11-3L5 2L7 10L0 6L-7 10L-5 2L-11-3L-3-4Z'],
  rate: ['#7ef7da', '#0cb2a4', '#036367', 'M2-11H10L3-2H10L-6 12L-2 3H-9Z'],
  elite: ['#ffc356', '#dc7318', '#933d18', 'M-11-7L-4-2L0-9L4-2L11-7L8 5H-8ZM-8 7H8V10H-8Z'],
  shield: ['#c0a4ff', '#8d63e1', '#4d399e', 'M0-11L9-7V-1Q8 7 0 11Q-8 7-9-1V-7ZM0-7V7L6 1V-5Z'],
  charge: ['#ff96cb', '#da3983', '#902457', 'M-10-5Q0-11 10-5L8 6Q0 11-8 6ZM-8-4Q0 1 8-4Q0-8-8-4ZM-3 0V6H3V0Z'],
  pierce: ['#ffb65e', '#e26324', '#a13e13', 'M-2 11V-3L-8 0L0-11L8 0L2-3V11ZM-10 3H-4V6H-10ZM4 3H10V6H4Z'],
  split: ['#edacff', '#ad47dc', '#652386', 'M0-12L5-5L0 1L-5-5ZM-7-1L-2 5L-7 11L-12 5ZM7-1L12 5L7 11L2 5Z'],
  frost: ['#99f4ff', '#189aca', '#166499', 'M-2-11H2V-3L9-7L11-4L4 0L11 4L9 7L2 3V11H-2V3L-9 7L-11 4L-4 0L-11-4L-9-7L-2-3Z'],
  aegis: ['#fff288', '#c69925', '#947017', 'M0-11L10-7L8 4L0 11L-8 4L-10-7ZM-2-6V-2H-6V2H-2V6H2V2H6V-2H2V-6Z'],
  rally: ['#97ffa4', '#239e79', '#11705c', 'M-4-10A4 4 0 1 1-4-2A4 4 0 1 1-4-10ZM-11 8Q-10-6 3 2L3 8ZM6-6H9V-3H12V0H9V3H6V0H3V-3H6Z'],
  gold: ['#ffd34b', '#e88e21', '#9d4c1a', 'M0-10A10 10 0 1 1 0 10A10 10 0 1 1 0-10ZM0-6L-4 0L0 6L4 0Z'],
};
const trap = ['#ff8554', '#db4130', '#8e1f32', 'M-6 5Q-11 4-10-2Q-9-11 0-11Q9-11 10-2Q11 4 6 5V9H2V6H-2V9H-6ZM-7-4V0L-2 2V-2ZM7-4L2-2V2L7 0Z'];
const outlines = '#30243b';
const spark = new Path2D('M0-7L1-2L5 0L1 2L0 7L-1 2L-5 0L-1-2Z');
const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function drawGate(ctx: Ctx, gate: Gate, k: number, time: number, selected = false) {
  const { x, y, w, effect, passed } = gate;
  const alpha = passed ? Math.max(0, 1 - gate.flash * 3) : 1;
  if (alpha < 0.02 || y < -16*k) return;
  const [light, body, dark, glyph] = effect.kind === 'div' || effect.kind === 'sub' ? trap : flags[effect.kind];
  const focus = selected && !passed;
  const t = reduced ? 0 : time;
  const bob = Math.sin(t*4)*2;
  const bright = effect.good ? '#ffeb70' : '#ffa253';
  const edge = focus ? bright : effect.good ? '#ecc376' : '#d8a390';
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(w/140,k);
  ctx.globalAlpha = alpha;
  ctx.lineJoin = ctx.lineCap = 'round';
  const shape = (d: string | Path2D, fill: string | CanvasGradient, line = 0, color = outlines) => {
    const p = typeof d === 'string' ? new Path2D(d) : d;
    if (fill) { ctx.fillStyle = fill; ctx.fill(p,'evenodd'); }
    if (line) { ctx.lineWidth = line; ctx.strokeStyle = color; ctx.stroke(p); }
  };
  const wash = ctx.createLinearGradient(0,-86,0,8);
  wash.addColorStop(0,body+'c9');
  wash.addColorStop(0.94,light+(focus ? '77' : '22'));
  wash.addColorStop(1,light+'00');
  ctx.fillStyle = wash;
  ctx.fillRect(-60,-86,120,97);
  if (focus) {
    const glow = ctx.createRadialGradient(0,-63,0,0,-63,97);
    glow.addColorStop(0,bright+'b3');
    glow.addColorStop(1,bright+'00');
    ctx.fillStyle = glow;
    ctx.fillRect(-96,-160,192,195);
  }
  shape('M-61 0Q0-11 61 0Q0 13-61 0Z',focus ? bright+'bb' : '#27132144');
  for (const side of [-1,1]) {
    ctx.save();
    ctx.scale(side,1);
    shape('M58-128L64-138L69-128L68 0L58 0Z','#98532b',2.5);
    shape('M61-128L64-136L64-10L61-10Z','#eaa358');
    shape('M57-117H69V-107H57ZM57-15H69V-7H57Z','#d49038',2);
    shape('M58-115H68V-112H58ZM58-13H68V-10H58Z','#fff497');
    shape('M53 2L56-7H69L70 2L66 5H56Z','#7e6967',2.3);
    shape('M54 1L57-6H66L64-2L59 1Z','#d6bea1');
    shape('M55-84L52-28L58-33L60-85Z',dark,1.7);
    ctx.restore();
  }

  const wave = Math.sin(t*2.5+gate.seed)*2;
  const cloth = new Path2D();
  cloth.moveTo(-57,-119);
  cloth.lineTo(57,-119);
  cloth.lineTo(58,-42-wave);
  cloth.lineTo(43,-44-wave);
  cloth.quadraticCurveTo(18,-42,0,-31+wave);
  cloth.quadraticCurveTo(-19,-42,-43,-44+wave);
  cloth.lineTo(-58,-42+wave);
  cloth.closePath();
  const dye = ctx.createLinearGradient(0,-116,0,-33);
  dye.addColorStop(0,light);
  dye.addColorStop(0.48,body);
  dye.addColorStop(0.89,dark);
  if(focus) shape(cloth,'',8,bright);
  shape(cloth,dye,3);
  ctx.save();
  ctx.clip(cloth);
  for (const side of [-1,1]) {
    ctx.save();
    ctx.scale(side,1);
    shape('M40-122L49-110L40-44L52-31L62-37L61-127Z','#2407352a');
    shape('M0-36Q19-47 53-48L52-115M49-48L55-54','',1.8,edge);
    shape('M47-109Q22-101 13-113L19-102Z','#fffbea4d');
    ctx.restore();
  }
  ctx.restore();

  shape('M-67-117L-69-121L-66-125H66L69-121L67-117Z','#995127',2.5);
  shape('M-65-122Q0-124 65-122','',2,'#ffc473');
  for (const s of [-1,1]) {
    ctx.save();
    ctx.translate(62*s,-121);
    shape('M0-7L7 0L0 7L-7 0Z',edge,2);
    shape('M0-4L3 0H-3Z','#ffffbe');
    ctx.restore();
  }
  ctx.save();
  ctx.translate(0,-118);
  shape('M-32-5L-11-4V3L-24 3ZM32-5L11-4V3L24 3Z','#f2a93e',2);
  shape('M0-16L17-9L15 8L0 17L-15 8L-17-9Z',edge,2.7);
  shape('M0-12L13-7L11 6L0 13L-11 6L-13-7Z',dark,1.5);
  shape(glyph,'#fff2b1');
  ctx.restore();

  function lettering(text: string, y: number, size: number, stroke: number, tone: string) {
    ctx.font = '400 '+size+'px '+FONT;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.strokeStyle = outlines;
    ctx.lineWidth = stroke;
    ctx.strokeText(text,0,y,94);
    ctx.fillStyle = tone;
    ctx.fillText(text,0,y,94);
  }
  lettering(effect.kind === 'gold' ? '+'+effect.value : effect.label,-82,effect.label.length < 4 ? 36 : 31,6,'#fff9df');
  lettering(effect.kind === 'gold' ? '战利金币' : effect.note,-57,15.6,3.8,'#fff4d4');

  if (focus) {
    ctx.save();
    ctx.translate(0,-15+bob);
    shape('M-16-8L0-2L16-8L16-2L0 9L-16-2Z',bright,2.7);
    shape('M-12-5L0 0L12-5L0 3Z','#fffcd0');
    ctx.restore();
    for (let i=0;i<6;i++) {
      ctx.save();
      ctx.translate((i%2 ? 1:-1) * (36+Math.sin(t+i)*6), -4-mod(t*22 + i*17,38));
      const size = 0.25+0.54*Math.abs(Math.cos(t*2+i));
      ctx.scale(size,size);
      shape(spark,'#fffecb');
      ctx.restore();
    }
  }
  ctx.restore();
}


