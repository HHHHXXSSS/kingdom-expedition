import { clamp, hash, mod, mulberry32, type Ctx } from './ink';
import { CFG } from './config';
import { FRONT_SIZE } from './progression';

// Scenery is drawn in road units. A tile's seed is its world position, never
// frame time, so even fast-forwarding a run leaves every landmark in place.
const FORESTS = [
  { grass: '#a9c65a', shade: '#599546', dark: '#254e43', trail: '#f5d68a', edge: '#c89453',
    leaf: ['#285647', '#347544', '#599d3f', '#8ec343', '#b9db51', '#ecf48c'],
    fir: ['#183e3c','#215f4b','#32835c','#56aa66','#95ca64','#c5ea83'], light: '#fff4b8' },
  { grass: '#d5a650', shade: '#ab6231', dark: '#673645', trail: '#f7c781', edge: '#b97447',
    leaf: ['#762f31','#b74029','#df6024','#f18c27','#ffb52e','#ffe572'],
    fir: ['#4b3543','#7d3d2a','#a75b2a','#c78d31','#efb43e','#ffe665'], light: '#ffda93' },
  { grass: '#5c78a4', shade: '#3b4d88', dark: '#262954', trail: '#aeb4d0', edge: '#7077a3',
    leaf: ['#242953','#373b80','#4b54ad','#5a79be','#85a5d8','#cdeaff'],
    fir: ['#1a2046','#233869','#2e5982','#3d82a2','#6dbcc5','#a8ffdf'], light: '#ccefff' },
  { grass: '#bddfef', shade: '#7ab7d0', dark: '#345683', trail: '#eff4e8', edge: '#93b5ca',
    leaf: ['#2e507f','#44749d','#6b9db4','#90cbd8','#d6f3ed','#ffffff'],
    fir: ['#184562','#256689','#4589a8','#8cbad0','#c0f0f8','#feffff'], light: '#fcfffd' },
  { grass: '#c77850', shade: '#a54035', dark: '#5e1f3b', trail: '#edb77e', edge: '#a35349',
    leaf: ['#4b1738','#8a2146','#c8273e','#f34732','#ff803e','#ffc14a'],
    fir: ['#482340','#7e2e46','#b35343','#ce6932','#ffa539','#ffee94'], light: '#ffdb96' },
  { grass: '#9974a8', shade: '#784b91', dark: '#321c51', trail: '#e1badc', edge: '#a56ea3',
    leaf: ['#321946','#542368','#76429e','#aa57c3','#de8bd3','#ffcfed'],
    fir: ['#382456','#4c338a','#77429d','#9a6ec6','#d0b8e6','#fff2ff'], light: '#ffcfed' },
  { grass: '#75c696', shade: '#368d78', dark: '#0a3744', trail: '#e5d8a4', edge: '#839d76',
    leaf: ['#093b49','#16625c','#0d8575','#23ac8e','#6fdca9','#bcfcba'],
    fir: ['#0a3848','#256467','#237b72','#44b481','#78c990','#daffb7'], light: '#c5ffdc' },
  { grass: '#e19649', shade: '#bf5436', dark: '#692944', trail: '#f3bd72', edge: '#cb7245',
    leaf: ['#672943','#a73630','#c75526','#ee952e','#ffcc3b','#ffe690'],
    fir: ['#623744','#993745','#d35948','#fc7953','#ffa361','#ffefa9'], light: '#ffe48b' },
  { grass: '#595b96', shade: '#3f327b', dark: '#201941', trail: '#ad99bd', edge: '#70578c',
    leaf: ['#1e1d49','#412574','#6052a1','#757ac3','#bf93d8','#e6efff'],
    fir: ['#242054','#34366c','#45639e','#468baf','#72a6ce','#e8ebff'], light: '#d4bcff' },
  { grass: '#73aaba', shade: '#387598', dark: '#193d66', trail: '#a0d1dd', edge: '#49859e',
    leaf: ['#172f68','#1b5884','#1a877f','#33b597','#79e5ce','#beffef'],
    fir: ['#102d56','#19547a','#2b7da3','#59b7c7','#88efeb','#dafff1'], light: '#81ffe3' },
  { grass: '#8f4852', shade: '#642938', dark: '#251533', trail: '#ca9475', edge: '#9b5041',
    leaf: ['#2b162f','#5f2336','#9a2c35','#d8412e','#fc6437','#ffbf45'],
    fir: ['#2f162e','#58253f','#78334a','#ae4353','#de6758','#ff9262'], light: '#ffad5b' },
  { grass: '#564886', shade: '#3d2b60', dark: '#160f32', trail: '#9686af', edge: '#51446e',
    leaf: ['#23173e','#2f2156','#583085','#8b43b3','#d964cf','#ffb8f7'],
    fir: ['#171334','#2e2453','#414992','#6266bb','#549dc9','#91e2ff'], light: '#f5b7ff' },
];
type Palette = typeof FORESTS[number];
type Paint = string | CanvasGradient;
const circle = Math.PI * 2;

function path(c: Ctx, d: string | Path2D, fill: Paint, stroke = '', line = 2) {
  const shape = typeof d === 'string' ? new Path2D(d) : d;
  if (fill) { c.fillStyle = fill; c.fill(shape); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = line; c.stroke(shape); }
}

function oval(c: Ctx, x: number, y: number, rx: number, ry: number, fill: Paint, turn = 0) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, circle);
  c.fill();
}

function cluster(c: Ctx, x: number, y: number, r: number, colors: string[], seed: number) {
  const rand = mulberry32(seed);
  c.save();
  c.translate(x, y);
  c.scale(r / 50, r / 50);
  const crown = new Path2D('M-39 19Q-59 11-47-8Q-49-21-34-23Q-26-41-12-36Q5-50 19-34Q35-37 39-21Q55-16 47 0Q58 14 38 17Q28 35 10 30Q0 41-14 35Q-34 36-39 19Z');
  path(c, crown, colors[1], colors[0], 2.8);
  c.clip(crown);
  path(c,'M-49-29H52V-3Q47 8 34 4Q33 16 17 13Q11 25-8 18Q-18 28-31 12Q-47 19-60 5Z',colors[2]);
  path(c,'M-58-46H46V-19Q41-9 23-13Q23-1 10-3Q3 6-12 0Q-18 11-28 6Q-43 12-60-3Z',colors[3]);
  path(c,'M-58-46H30L21-29Q20-22 6-25Q1-13-11-17Q-17-6-29-11Q-35-4-55-10Z',colors[4]);
  for (let i = 0; i < 32; i++) {
    const a = rand() * 92 - 46;
    const b = rand() * 66 - 40;
    const color = colors[clamp(Math.floor(3.3 - b / 14 - a / 48 + rand() * 1.2), 1, 5)];
    const angle = (rand() - 0.5) * 1.8;
    oval(c,a,b,1.6 + rand()*3,1.5,color,angle);
    if (i % 2 === 0) oval(c,a+5,b-2,2.9,1.4,color,angle+0.8);
  }
  c.restore();
}

function oak(c: Ctx, p: Palette, seed: number) {
  const colors = seed === 2 ? p.fir : p.leaf;
  const rand = mulberry32(seed * 471);
  oval(c,17,-2,65,20,'#1d271e40');
  oval(c,8,-2,39,11,'#1b292744');
  path(c,'M-26 2 Q-13-6-13-23 L-15-42 L-49-72 L-44-75 L-22-61 L-31-87 L-20-81 L-6-57 L10-54 L22-82 L32-84 L24-62 L53-75 L48-63 L14-39 Q9-19 28 2 L9-2 L4 5 L-8-1 Z','#683f31','#3d3026',2.8);
  path(c,'M-21-2Q-8-16-13-44L-31-59L-9-48L-3-56Q2-31-9-9L-8-6Z','#b4733a');
  path(c,'M-15-9L-8-25L-13-41L-18-28L-10-29L-8-36L-12-49L-16-33Z','#eaa64b');
  path(c,'M1-9Q8-24 4-39M6-20L8-12M-6-12L-4-25M13-6L19-4','', '#392c28',2);
  for (const [i,[x,y,r]] of [[-35,-84,40],[31,-82,44],[8,-68,41],[-22,-107,46],[21,-110,40],[-4,-137,38]].entries()) {
    cluster(c,x + rand()*17-8,y + rand()*15-8,r + rand()*9,colors,seed*913+i);
  }
  cluster(c,20,-7,14,p.leaf,seed*29);
  cluster(c,-20,-5,10,p.fir,seed*41);
}

function pine(c: Ctx, p: Palette, variant: number) {
  const colors = variant === 0 ? p.fir : p.leaf;
  oval(c,10,-1,46,12,'#1e25234d');
  path(c,'M-11 1 L-5 -65 L5 -65 L8 0L0 -2Z','#75492e','#3a342c');
  path(c,'M-8-4L-3-23L-4-7Z','#bf8136');
  for (let i = 0; i < 4; i++) {
    const s = 1 - i * 0.16;
    c.save();
    c.translate(0,-26 - i*31);
    c.scale(s * ((i + variant) % 2 ? -1 : 1),s);
    path(c,'M0-93 Q-18-37-52-9 L-37-8 L-41-2 L-23-4 L-29 5 L-13 3 L-6 11 L11 6 L18 8 L27 1 L38 3 L36-3 L52-2 Q18-37 0-93Z',colors[1],colors[0],3/s);
    path(c,'M0-86Q-16-39-46-12L-25-19L-32-11L-12-16L-18-7L-1-11L5-3L17-12L33-11L29-19L45-9Q16-39 0-86Z',colors[2]);
    path(c,'M0-88Q-13-49-38-21L-17-31L-23-23L-9-27L-3-17L7-22L21-21L12-33L27-27Q8-50 0-88Z',colors[i===3 ? 4 : 3]);
    path(c,'M-8-58L-23-35L-10-43L-13-36L0-45L4-34L7-41L0-69Z',colors[4]);
    c.restore();
  }
}

function boulder(c: Ctx,p: Palette) {
  oval(c,5,0,47,9,'#14282033');
  path(c,'M-35-18L-22-34L-4-39L24-34L37-17L32-2L7 1L-31-3Z','#777d72','#3d4641',2.4);
  path(c,'M-34-18L-20-32L-6-36L18-32L4-21L-9-20L-21-9L-31-6Z','#d9c694');
  path(c,'M4-19L18-31L28-23L21-10L5-3L-17-6Z','#a5a38a');
  path(c,'M27-28L36-17L31-4L14-2L27-13Z','#565f60');
  path(c,'M-22-14L-8-26L-7-30L-19-26Z','#fff4d1');
  path(c,'M-36-21L-30-32L-17-37L-5-36L4-41L17-34L13-27L-10-25L-14-21L-22-23L-27-18Z',p.leaf[3],p.leaf[0]);
  path(c,'M-31-29L-17-36L-8-34L3-37L7-33L-12-30L-20-26Z',p.leaf[5]);
  cluster(c,30,-4,14,p.fir,284);
}

function sign(c: Ctx) {
  oval(c,4,0,24,5,'#17282044');
  path(c,'M-5 0L-9-89L-4-94L5-90L6 1Z','#89522a','#4a3022',3);
  path(c,'M-4-2L-7-84L-4-87L-1-18Z','#eaaa4f');
  path(c,'M-34-79L22-81L39-67L22-51L-32-48Z','#b87537','#59321c',3);
  path(c,'M-32-79L20-79L32-68L17-73L-30-73Z','#fcd273');
  path(c,'M-30-51L-26-57L19-58L26-64L21-53Z','#815026');
  path(c,'M-21-65L9-66L8-72L23-65L8-57L9-62L-18-60Z','#ffedb6');
  for (const x of [-26,19]) oval(c,x,-73,2,2,'#523528');
}

function monument(c: Ctx,p: Palette) {
  oval(c,8,-2,48,11,'#15223055');
  path(c,'M-32 0L-34-18L-22-24L-22-89L-13-106L-2-114L20-104L24-24L32-22L34 0Z','#808280','#394849',3);
  path(c,'M-21-89L-10-106L-2-112L12-102L12-29L-20-27Z','#bcb79e');
  path(c,'M-20-87L-10-100L10-100L-3-108L-11-105Z','#f9e8b9');
  path(c,'M-20-87L-13-93L-15-30L-19-28Z','#f7e8c4');
  path(c,'M-2-87L8-70L-2-53L-12-70Z','#355461','#646e6a');
  path(c,'M-2-82L5-70L-2-57L-9-70Z','#8df6cb');
  path(c,'M-2-82L-2-57L-9-70Z','#d7ffef');
  path(c,'M-30-18L-23-24L19-24L30-20L21-16L-28-14Z','#d9ceb1');
  path(c,'M-30-19L15-19L11-3L-31-3Z','#aaa187');
  path(c,'M-14-10L6-10M-8-48L4-47M-7-41L1-41','', '#736f61',3);
  cluster(c,-22,-7,18,p.leaf,410);
  cluster(c,27,-10,19,p.fir,172);
}

function fungi(c: Ctx,p: Palette) {
  cluster(c,2,-10,27,p.fir,813);
  cluster(c,-18,-6,20,p.leaf,184);
  for (const [x,y,s] of [[10,-5,1],[-5,4,0.65],[24,3,0.43]]) {
    c.save();
    c.translate(x,y);
    c.scale(s,s);
    path(c,'M-6 0L-3-16H4L7 1Z','#fff1c1','#4e3324');
    path(c,'M-16-14Q-15-32 0-33Q14-32 17-16C21-9-17-7-16-14Z','#c73e24','#553520',2.2);
    path(c,'M-13-17Q-12-29-2-29Q11-30 10-19Q7-13-13-17Z','#ff7d45');
    oval(c,-5,-24,4,3,'#fffad6',-0.3);
    oval(c,7,-18,2,2,'#fce896');
    c.restore();
  }
}

type Landmark = 'tree' | 'pine' | 'stone' | 'shrub' | 'sign' | 'pillar' | 'mushroom';
const sprites = new Map<string, HTMLCanvasElement>();

function paintSprite(kind: Landmark, forest: number, variant: number) {
  const key = forest + kind + variant;
  let canvas = sprites.get(key);
  if (!canvas) {
    const [w,h] = kind === 'tree' ? [198,222] : kind === 'pine' ? [118,204] :
      kind === 'stone' || kind === 'shrub' || kind === 'mushroom' ? [116,86] : [120,150];
    canvas = document.createElement('canvas');
    canvas.width = w * 1.5;
    canvas.height = h * 1.5;
    const c = canvas.getContext('2d')!;
    c.scale(1.5,1.5);
    c.translate(w/2,h - (kind === 'tree' ? 28 : 16));
    c.lineJoin = c.lineCap = 'round';
    const p = FORESTS[forest];
    switch (kind) {
      case 'tree': oak(c,p,variant); break;
      case 'pine': pine(c,p,variant); break;
      case 'stone': boulder(c,p); break;
      case 'sign': sign(c); break;
      case 'pillar': monument(c,p); break;
      case 'mushroom': fungi(c,p); break;
      case 'shrub': {
        const colors = variant === 1 ? p.fir : p.leaf;
        cluster(c,-24,-17,20,colors,15);
        cluster(c,0,-25,28,colors,19);
        cluster(c,23,-12,21,colors,28);
        cluster(c,-6,-9,19,colors,11);
        break;
      }
    }
    sprites.set(key,canvas);
  }
  return canvas;
}


const WIDTH = 1140;
const PERIOD = 1060;
const groundCache = new Map<number, HTMLCanvasElement>();

function margin(side: number, y: number) {
  const t = circle * y / PERIOD;
  return 226 + 4 * Math.sin(3 * t + side) + 2.5 * Math.cos(8 * t - side) + 2 * Math.sin(31 * t + side * 2);
}

function track(c: Ctx, inset: number, fill: Paint) {
  const outline = new Path2D();
  for (let y = -10; y <= PERIOD + 10; y += 5) outline.lineTo(inset - margin(-1,y),y);
  for (let y = PERIOD + 10; y >= -10; y -= 5) outline.lineTo(margin(1,y) - inset,y);
  outline.closePath();
  path(c,outline,fill);
}

function grass(c: Ctx, x: number, y: number, scale: number, p: Palette, bloom: boolean) {
  c.save();
  c.translate(x,y);
  c.scale(scale,scale);
  path(c,'M-6 1Q-7-3-11-8Q-5-7-3-3Q-3-10 0-15L2-5Q4-9 10-10Q6-7 5 0Z',p.shade);
  path(c,'M-6-2L-10-8L-4-3L-3-7L-1-2L4-7L3-2Z',p.leaf[5]);
  if (bloom) {
    for (let i=0;i<5;i++) {
      const angle = circle*i/5;
      oval(c,Math.cos(angle)*3,Math.sin(angle)*3-9,2.4,2.2,x%3<1 ? '#fff7dc' : '#ffb977');
    }
    oval(c,0,-9,2.3,2,'#fc9b21');
  }
  c.restore();
}

function paintGround(zone: number) {
  let ground = groundCache.get(zone);
  if (ground) return ground;
  const rand = mulberry32(137);
  const p = FORESTS[zone];
  ground = document.createElement('canvas');
  ground.width = WIDTH;
  ground.height = PERIOD;
  const c = ground.getContext('2d')!;
  c.translate(WIDTH/2,0);
  const grassColor = c.createLinearGradient(-WIDTH/2,0, WIDTH/2,0);
  for (const [i,color] of [p.dark,p.shade,p.grass,p.grass,p.grass,p.shade,p.dark].entries()) {
    grassColor.addColorStop(i/6,color);
  }
  c.fillStyle = grassColor;
  c.fillRect(-WIDTH/2,0,WIDTH,PERIOD);
  for (let i=0;i<1800;i++) {
    const y = rand()*PERIOD;
    const x = (i%2 ? 1 : -1) * (215 + rand()*268);
    const r = rand()**4 * 13+1;
    oval(c,x,y,r*1.7,r, i%3===0 ? '#fffda81c' : '#09352c17',-0.21);
  }
  track(c,-12,p.shade+'84');
  track(c,-5,p.leaf[4]);
  track(c,-2,p.dark+'82');
  track(c,1,p.edge);
  const trail = c.createLinearGradient(-225,0,225,0);
  for (const [i,color] of [p.edge,p.trail,p.trail,p.trail,p.trail,p.trail,p.edge].entries()) {
    trail.addColorStop(i/6,color);
  }
  track(c,6,trail);
  c.lineCap = c.lineJoin = 'round';
  for (let i=0;i<150;i++) {
    const x = rand()*398-199;
    const y = rand()*PERIOD;
    const r = 9 + rand()*56;
    const ink = i%3===0 ? '#fff6ca18' : '#5b201308';
    for (let dy=-PERIOD;dy<=PERIOD;dy+=PERIOD) {
      oval(c,x,y+dy,r,r*0.28,ink,-0.16);
      oval(c,x-r*0.38,y+r*0.17+dy,r*0.55,r*0.16,ink,-0.13);
    }
  }
  // Hand-cut cobbles make an irregular, broken shoulder on each side.
  for (const side of [-1,1]) {
    for (let row = 0;row<45;row++) {
      const y = (row+0.5)*PERIOD/45;
      const x = side*(margin(side,y)-3);
      if (rand()>0.75) continue;
      c.save();
      c.translate(x,y);
      c.scale(side*(0.42+rand()*0.72),0.65+rand()*0.42);
      c.rotate(rand()*0.36-0.18);
      path(c,'M-9-5L-4-10L7-10L10-3L8 7L1 11L-10 7Z',p.dark+'9e');
      path(c,'M-9-5L-4-11L7-10L8-2L6 5L1 7L-9 5Z',zone===2 ? '#7f8ca7' : '#b89b67');
      path(c,'M-9-5L-6-10L5-10L7-6L2-2L-8 2Z',zone===2 ? '#b8c1db' : '#edd29a');
      path(c,'M-7-6L-3-10L6-8L-3-7Z','#fffce299');
      c.restore();
    }
    for (let i=0;i<250;i++) {
      const y = rand()*PERIOD;
      const x = side*(margin(side,y) + rand()**2*170 + 4);
      grass(c,x,y,0.36+rand()*0.85,p,rand()<0.18);
    }
  }
  for (let i=0;i<790;i++) {
    const y = rand()*PERIOD;
    const x = (i%2 ? 1 : -1)*(214-rand()**2*214);
    const r = (1+rand()**4*5.5) * (Math.abs(x)>155 ? 1.25 : 0.79);
    oval(c,x+1,y+1.8,r*1.4,r*0.61,'#6c3a241e',-0.14);
    oval(c,x,y,r,r*0.61,i%3===0 ? '#fff5cc66' : '#9752352c',-0.21);
    if (r>4) oval(c,x-0.8,y-1.3,r*0.75,r*0.35,'#fffbe175',-0.21);
  }
  // Keep the crossfade pair plus one recent area. Long expeditions must not
  // retain a full ground canvas and all tree sprites for every prior front.
  if (groundCache.size >= 3) {
    const oldest = groundCache.keys().next().value!;
    groundCache.delete(oldest);
    for (const key of sprites.keys()) if (parseInt(key) === oldest) sprites.delete(key);
  }
  groundCache.set(zone,ground);
  return ground;
}

let bridge: HTMLCanvasElement | undefined;

// One ford between each pair of bosses. The deck and its rails are cached,
// while the channel is painted separately so that ripples keep moving.
function crossing(c: Ctx, width: number, y: number, time: number, zone: number) {
  if (!bridge) {
    bridge = document.createElement('canvas');
    bridge.width = 560;
    bridge.height = 465;
    const d = bridge.getContext('2d')!;
    d.translate(280,251);
    d.lineJoin = d.lineCap = 'round';
    const rand = mulberry32(8139);
    d.fillStyle = '#241c3375';
    d.fillRect(-234,-165,500,347);
    d.fillStyle = '#604332';
    d.fillRect(-231,-173,462,350);
    for (let i=0;i<14;i++) {
      const top = -175+i*25;
      const x = rand()*11;
      d.fillStyle = ['#df9b55','#e8ad61','#df9954','#d89049'][Math.floor(rand()*4)];
      d.fillRect(-232+x,top,461,23);
      d.fillStyle = '#ffe29092';
      d.fillRect(-232+x,top,461,3);
      d.fillStyle = '#6d2e1959';
      d.fillRect(-232+x,top+20,461,3);
      for (let j=0;j<10;j++) {
        const left = -192+rand()*343;
        const h = top+rand()*16+4;
        oval(d,left,h,13+rand()*29,0.48+rand(), j%3 ? '#f7d88463' : '#863e2240',rand()*0.06-0.03);
      }
      for (const side of [-1,1]) {
        oval(d,side*191,top+11,3.7,3.2,'#5e3425bb');
        oval(d,side*191,top+10,2.5,2.1,'#ecc989');
      }
    }
    for (const side of [-1,1]) {
      d.save();
      d.scale(side,1);
      d.translate(221,0);
      d.fillStyle = '#523820';
      d.fillRect(-8,-189,16,355);
      d.fillStyle = '#bb7131';
      d.fillRect(-5,-189,10,355);
      d.fillStyle = '#f9ba60';
      d.fillRect(-3,-189,3,355);
      for (let i=-2;i<=2;i++) {
        d.save();
        d.translate(0,i*82);
        path(d,'M-13-36H13L12 2L0 5L-12 3Z','#794529','#432f2d',2.4);
        path(d,'M-9-32L-2-27L-2 1L-9 0Z','#b97537');
        path(d,'M-14-25L13-25L13-16L-14-16Z','#d99834','#583424',2);
        path(d,'M-11-23H7V-20H-11Z','#ffe292');
        path(d,'M-14-36L-10-44L9-44L14-36L10-30H-11Z','#efbd71','#4d312a',2.3);
        oval(d,-1,-37,8,3.7,'#b16a39');
        oval(d,0,-36,4,2,'#ffda8d');
        if(i%2===0) {
          const aura = d.createRadialGradient(0,-55,0,0,-55,44);
          aura.addColorStop(0,'#ffef88');
          aura.addColorStop(1,'#ffac3400');
          oval(d,0,-55,44,44,aura);
          path(d,'M-12-58L-8-37H8L12-58Z','#fff7a3','#693d29',3);
          path(d,'M-14-58L0-73L14-58L10-55H-10Z','#406582','#342931',2.6);
          path(d,'M-9-59L-1-69L1-59Z','#7dcaef');
          oval(d,0,-71,3,3,'#ffdd68');
          path(d,'M0-53V-38','', '#b95b26',2);
        }
        d.restore();
      }
      d.restore();
    }
    const gleam = d.createLinearGradient(-221,0,221,0);
    gleam.addColorStop(0,'#74371322');
    gleam.addColorStop(0.45,'#ffe9a233');
    gleam.addColorStop(1,'#74371322');
    d.fillStyle = gleam;
    d.fillRect(-206,-175,412,350);
  }

  c.save();
  c.translate(0,y);
  const water = c.createLinearGradient(0,-136,0,136);
  water.addColorStop(0,zone===2 ? '#2c5e97' : '#309089');
  water.addColorStop(0.1,zone===2 ? '#367eb1' : '#61caca');
  water.addColorStop(0.48,zone===2 ? '#236ba3' : '#208ab2');
  water.addColorStop(0.88,zone===2 ? '#4d8fcd' : '#66d8d2');
  water.addColorStop(1,zone===2 ? '#3d5379' : '#429eaa');
  c.fillStyle = water;
  if (zone === 3 || zone === 9 || zone === 10 || zone === 11) {
    const river = c.createLinearGradient(0,-132,0,132);
    const colors = zone === 10 ? ['#922129','#ff5722','#ffbd39'] :
      zone === 11 ? ['#391f68','#573aad','#8972f9'] : ['#5fadc3','#98e1eb','#ecfffa'];
    for (let j=0; j<5; j++) river.addColorStop(j/4, colors[2-Math.abs(2-j)]);
    c.fillStyle = river;
  }
  c.fillRect(-width/2,-129,width,258);
  for (const side of [-1,1]) {
    c.save();
    c.scale(1,side);
    const bank = new Path2D();
    for (let x = -width/2 - 24;x<=width/2+24;x+=24) {
      bank.lineTo(x,130+Math.sin(x*0.037+side)*5+Math.sin(x*0.013)*3);
    }
    bank.lineTo(width/2+24,100);
    bank.lineTo(-width/2-24,100);
    bank.closePath();
    path(c,bank,water);
    for (let x=-width/2-13;x<width/2+33;x+=36) {
      const sy = 128+Math.sin(x*0.037+side)*5+Math.sin(x*0.013)*3;
      const depth = hash(x*side*47)*8;
      oval(c,x,sy-4,23,5+depth,'#bff7eaa6');
      oval(c,x,sy+1,23,6+depth,'#695947');
      oval(c,x-1,sy+5,22,6+depth,'#d8bd80');
      oval(c,x-4,sy+3,14,2+depth*0.65,'#f7e199');
      if (depth>3.5) oval(c,x,sy+11,23,4+depth*0.9,FORESTS[zone].grass);
    }
    c.restore();
  }
  const count = Math.ceil(width/5);
  for (let i=0;i<count;i++) {
    const x = mod(hash(i*1.3)*(width+60)+time*(33+hash(i*1.9)*30),width+60)-width/2-30;
    if (Math.abs(x)<181) continue;
    const wave = Math.sin(i*56+time*2);
    const y0 = hash(i*2.3)*205-103+wave;
    oval(c,x,y0,5+hash(i*31)*21,0.9+hash(i*22)*2,i%6 ? '#dcfffa4b' : '#095f982e');
    if (i%5===0) oval(c,x,y0,6,1+wave*0.6,'#fffddaeb');
  }
  c.drawImage(bridge,-280,-251);
  c.restore();
}


function drawRegion(c: Ctx, zone: number, width: number, height: number, scroll: number, time: number) {
  const p = FORESTS[zone];
  c.fillStyle = p.dark;
  c.fillRect(-width/2,-20,width,height+40);
  const ground = paintGround(zone);
  for (let y = mod(scroll + 20, PERIOD) - PERIOD - 20; y < height+20; y += PERIOD) {
    c.drawImage(ground,-WIDTH/2,y,WIDTH,PERIOD+0.5);
  }

  const span = CFG.bossEvery * CFG.pxPerMeter;
  const riverY = mod(scroll,span) - span * 0.43;
  if (riverY > -208 && riverY < height+271) crossing(c,width,riverY,time,zone);

  function stamp(kind: Landmark, x: number, y: number, size: number, seed: number) {
    if (Math.abs(y-riverY)<155) return;
    if (y < -20 - 28*size || Math.abs(x)>width/2 + size*100) return;
    const variant = kind === 'tree' ? mod(seed,3) : (kind === 'pine' || kind === 'shrub') ? mod(seed,2) : 0;
    const sprite = paintSprite(kind,zone,variant);
    const w = sprite.width*size/1.5;
    const h = sprite.height*size/1.5;
    const top = y - h + (kind === 'tree' ? 28 : 16)*size;
    if (top > height+20) return;
    const reverse = kind === 'sign' ? x>0 : seed%3===0;
    if (reverse) c.scale(-1,1);
    c.drawImage(sprite,(reverse ? -x : x) - w/2,top,w,h);
    if (reverse) c.scale(-1,1);
    if (kind === 'pillar') {
      const glow = c.createRadialGradient(x,y-70*size,0,x,y-70*size,35*size);
      glow.addColorStop(0,'#cbffff');
      glow.addColorStop(0.3,'#71fbffd0');
      glow.addColorStop(1,'#36f6ff00');
      oval(c,x,y-70*size,35*size,35*size,glow);
    }
  }

  // The tree line hugs each side of the road. Rows are traversed in world
  // depth order to preserve overlaps at the edge of the viewport.
  for (const side of [-1,1]) {
    const rowHeight = 139;
    const start = Math.floor((-scroll - 95) / rowHeight);
    const end = Math.ceil((height - scroll + 260) / rowHeight);
    for (let row = start; row <= end; row++) {
      const y = row*rowHeight + scroll;
      const n = row * 127 + side * 271;
      for (let col = 0; col < Math.ceil((width/2 - 212)/105); col++) {
        const seed = n + col*41;
        const x = 310 + col*105 + hash(seed)*30;
        const t = hash(seed*0.23);
        const base = y + hash(seed*6.3)*57;
        if (t > 0.39 || col > 0) {
          stamp('tree',x*side,base,0.75+hash(seed*0.7)*0.58,seed);
        } else {
          stamp(t > 0.08 ? 'pine' : 'stone', x*side,base,0.74+hash(seed*1.2)*0.69,seed);
        }
        stamp(hash(seed*0.9) > 0.7 ? 'stone' : 'shrub', (x+33)*side,base + 15,0.65+hash(seed*4.1)*0.42,seed);
      }
      const t = hash(n*2.3);
      const kind = t<0.08 ? 'sign' : t<0.23 ? 'pillar' : t<0.57 ? 'stone' : t<0.76 ? 'mushroom' : 'shrub';
      stamp(kind,side*(245+hash(n*3.7)*18),y + hash(n*6.2)*45, 0.58+hash(n*4.5)*0.34, n);
    }
    // Very near crowns scroll a little faster, framing wide desktop scenes.
    if (width > 775) {
      const shift = scroll * 1.095;
      const first = Math.floor((-shift-80)/127);
      const last = Math.ceil((height-shift+325)/127);
      for (let row = first;row<=last;row++) {
        const seed = row*237 + side*43;
        const x = Math.max(478,width/2 - 71 + hash(seed*0.9)*110);
        stamp(hash(seed)>0.28 ? 'tree' : 'pine',x*side,row*127+shift,1.28+hash(seed*0.7)*0.57,seed);
      }
    }
  }

  // Cool canopy shadows and drifting, sunlit leaves stay behind all enemies.
  const shade = c.createLinearGradient(-width/2,0,width/2,0);
  shade.addColorStop(0,'#10253579');
  shade.addColorStop(0.25,'#10253500');
  shade.addColorStop(0.75,'#10253500');
  shade.addColorStop(1,'#10253579');
  c.fillStyle = shade;
  c.fillRect(-width/2,-20,width,height+40);

  const haze = c.createLinearGradient(0,-20,0,height*0.37);
  haze.addColorStop(0,p.light+'bc');
  haze.addColorStop(1,p.light+'00');
  c.fillStyle = haze;
  c.fillRect(-width/2,-20,width,height*0.4+24);
  const rays = c.createLinearGradient(-425+Math.sin(time*0.37)*85,0,-10+Math.sin(time*0.37)*85,325);
  for (const [stop,alpha] of [[0,0],[0.2,0.11],[0.22,0.02],[0.45,0.025],[0.46,0.15],[0.68,0.08],[0.7,0],[0.79,0],[0.8,0.1],[0.85,0.1],[0.87,0],[1,0]]) {
    rays.addColorStop(stop,p.light+Math.round(alpha*255).toString(16).padStart(2,'0'));
  }
  c.fillStyle = rays;
  c.fillRect(-width/2,-20,width,height+40);

  const snow = zone === 3 || zone === 9;
  const fire = zone === 4 || zone === 10;
  const count = Math.min(96,Math.floor((width + height) / (snow ? 21 : 37)));
  for (let i=0;i<count;i++) {
    const drift = 8 + hash(i*4.7)*17;
    const x = mod(hash(i*7.3)*width + time*drift + Math.sin(time*0.75+i)*27, width)-width/2;
    const y = mod(hash(i*0.9)*height + scroll*(i%4 ? 0.53 : 1.2) + time*drift*1.2, height+60)-30;
    const wave = 0.5 + Math.sin(time*1.85+i)*0.5;
    if (snow) {
      oval(c,x,y,1+wave*2.5,2+wave*2,'#ffffffbf');
    } else if (fire) {
      oval(c,x,height-y,2+wave*3,4+wave*4,'#ff5c1f55',0.45);
      oval(c,x,height-y,1+wave,1+wave*3,'#fff47cd6',0.45);
    } else if (i%4 || zone===2) {
      oval(c,x,y,3 + wave*3,3 + wave*3,p.light+'33');
      oval(c,x,y,1+wave,1+wave,zone===2 ? '#aafff8ed' : '#fffce3cb');
    } else {
      c.save();
      c.translate(x,y);
      c.rotate(time*1.4 + i);
      c.scale(0.76,0.27+wave);
      path(c,'M-10 0Q-4-9 9 0Q-4 8-10 0Z',p.leaf[4]+'c0');
      path(c,'M-8 0L7 0L-2 4Z',p.leaf[2]+'96');
      c.restore();
    }
  }
}

let fadeLayer: HTMLCanvasElement | undefined;
const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function drawBackground(c: Ctx, w: number, h: number, scroll: number, k: number, cx: number,
                               roadW: number, time: number, distance = scroll/(CFG.pxPerMeter*k), origin = 0) {
  const progress = Math.max(0,distance - 24);
  const stage = Math.max(origin, Math.floor(progress / CFG.bossEvery));
  const palette = (n:number) => n < FRONT_SIZE ? n % 3 : Math.floor(n / FRONT_SIZE) % FORESTS.length;
  const zone = palette(stage);
  const previous = palette(Math.max(origin,stage-1));
  const fade = previous !== zone ? clamp((progress % CFG.bossEvery) / 64,0,1) : 1;
  const scale = roadW/450;
  const width = (w+40)/scale;
  const height = h/scale;
  const t = reducedMotion ? 0 : time;
  c.save();
  c.translate(cx,0);
  c.scale(scale,scale);
  if (fade >= 1) {
    drawRegion(c,zone,width,height,scroll/scale,t);
  } else {
    drawRegion(c,previous,width,height,scroll/scale,t);
    if (!fadeLayer) fadeLayer = document.createElement('canvas');
    if (fadeLayer.width!==Math.ceil(w+40) || fadeLayer.height!==Math.ceil(h+40)) {
      fadeLayer.width = Math.ceil(w+40);
      fadeLayer.height = Math.ceil(h+40);
    }
    const overlay = fadeLayer.getContext('2d')!;
    overlay.setTransform(scale,0,0,scale,cx+20,20);
    drawRegion(overlay,zone,width,height,scroll/scale,t);
    c.globalAlpha = fade*fade*(3-2*fade);
    c.drawImage(fadeLayer,-width/2,-20/scale,width,(h+40)/scale);
  }
  c.restore();
}


