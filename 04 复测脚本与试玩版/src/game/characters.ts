import { makeCanvas, type Ctx } from './ink';
import { KINGS } from './kings';
import { royalArt } from './royal-art';

export type UnitKind = 'knight' | 'archer' | 'mage' | 'commander' | 'goblin' | 'orc' | 'skeleton' | 'troll';

export const INK = '#19213e';
const cream = '#fffae0';
const gold = '#ffbe34';
const pale = '#ffffc2';
const navy = '#273965';
const silver = '#cedff3';
const teal = '#95f9ff';
const leather = '#874337';
const cache = new Map<string, HTMLCanvasElement>();

type Paint = string | CanvasGradient;

// Hand-inked in a 100-unit figure box. Rounded joins keep the lines readable
// down to the last rows of the formation, where a soldier may be 30px tall.
export class Brush {
  constructor(private c: Ctx) {
    c.lineCap = c.lineJoin = 'round';
  }

  shade = (start: number, end: number, lit: string, shadow: string, mid?: string) => {
    const g = this.c.createLinearGradient(-6, start, 5, end);
    g.addColorStop(0, lit);
    if (mid) g.addColorStop(0.55, mid);
    g.addColorStop(1, shadow);
    return g;
  };

  private draw(path: Path2D, fill: Paint | null, weight: number, ink: Paint) {
    if (fill) {
      this.c.fillStyle = fill;
      this.c.fill(path);
    }
    if (weight) {
      this.c.lineWidth = weight;
      this.c.strokeStyle = ink;
      this.c.stroke(path);
    }
  }

  shape = (fill: Paint, path: string, w = 3, ink: Paint = INK) => this.draw(new Path2D(path), fill, w, ink);

  line = (color: Paint, w: number, path: string) => this.draw(new Path2D(path), null, w, color);

  oval = (fill: Paint, x: number, y: number, rx: number, ry = rx, weight = 0, ink = INK) => {
    const path = new Path2D();
    path.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    this.draw(path, fill, weight, ink);
  };

  group(x: number, y: number, angle: number, draw: () => void, sx = 1, sy = 1) {
    this.c.save();
    this.c.translate(x, y);
    this.c.rotate(angle);
    this.c.scale(sx, sy);
    draw();
    this.c.restore();
  }

  pair(draw: () => void) {
    draw();
    this.group(0, 0, 0, draw, -1);
  }

  star(x: number, y: number, radius: number, color = pale, border = 0) {
    this.group(x, y, 0, () => {
      this.shape(color, 'M0 -10 Q2 -2 8 0 Q2 2 0 10 Q-2 2 -8 0 Q-2 -2 0 -10Z', border);
    }, radius / 10, radius / 10);
  }

  gem(x: number, y: number, r: number, color: string) {
    this.oval(gold, x, y, r, r, 1.6);
    this.oval(color, x, y, r * 0.72);
    this.oval(cream, x - r * 0.23, y - r * 0.25, r * 0.26);
  }

  fist(x: number, y: number, fill: Paint = leather) {
    this.oval(fill, x, y, 7, 6.6, 2.6);
    this.line('#ffe4a3', 1.7, `M${x - 4} ${y - 2} q1 -2 4 -2`);
  }
}

function boots(b: Brush, step: number, color: string) {
  const { line, shape } = b;
  for (const side of [-1, 1]) {
    const forward = side * step;
    b.group(side * 11.5, 82 - Math.max(0, forward) * 4.5, forward * 0.105, () => {
      shape(color, 'M-7 -7 L6 -7 L6 5 Q11 6 11 12 Q11 16 6 16 L-5 16 Q-9 15 -8 10Z');
      line(INK, 2.5, 'M-6 11 H10');
      line('#f4c483', 1.8, 'M-3 2 H5');
    }, side);
  }
}

function cloak(b: Brush, step: number, top: string, hem: string) {
  b.group(0, 0, 0, () => {
    b.shape(b.shade(52, 89, top, hem), 'M-17 52 Q-27 67 -31 83 L-21 81 L-21 90 Q1 84 20 90 L22 83 L30 86 Q24 71 17 53Z');
    b.shape(hem, 'M-5 57 L-19 86 L2 82 L20 87 L10 61Z', 0);
  }, 1 + step * 0.05);
}

function uniform(b: Brush, color: string, trim: string) {
  b.shape(b.shade(57, 87, color, trim), 'M-15 51 Q-15 72 -20 84 Q0 90 20 84 Q15 75 15 51Z');
  b.line(gold, 2.6, 'M-16 82 Q0 87 16 82');
  b.shape(leather, 'M-16 70 Q0 74 16 70 V77 Q0 81 -16 77Z', 2);
  b.gem(0, 75, 5, '#ca593a');
}

function shield(b: Brush, step: number, red: boolean) {
  const { shape, line, oval } = b;
  b.group(-20 - step * 1.4, 72 + step * 2, -0.17 + step * 0.05, () => {
    shape(b.shade(-16, 19, pale, '#d26812', gold), 'M-18 -12 Q-7 -13 0 -18 Q7 -13 18 -12 C19 4 14 15 0 21 C-14 15 -19 4 -18 -12Z');
    shape(b.shade(-12, 14, red ? '#ff6742' : '#46ccff', red ? '#af1730' : '#2445b5'), 'M-13 -8 L0 -13 L13 -8 Q13 8 0 15 Q-13 8 -13 -8Z', 1.7);
    shape(red ? '#b92c31' : '#244199', 'M0 -11 L12 -7 Q11 8 0 14Z', 0);
    if (red) {
      shape(pale, 'M0 9 C-20 -3 -7 -13 0 -5 C7 -13 20 -3 0 9Z', 1.5, '#8e1836');
      line(cream, 1.5, 'M-7 -3 Q-6 -6 -4 -5');
    } else {
      b.star(0, 0, 10);
    }
    oval(cream, -15, -10, 1.3);
    oval(cream, 15, -10, 1.3);
  });
}

function knight(b: Brush, step: number) {
  const { shade, line, shape, oval } = b;
  const steel = shade(22, 62, '#faffff', '#6b83b9', '#bdddf3');
  cloak(b, step, '#0c8ace', '#203f8a');
  uniform(b, '#168ef0', '#3150aa');
  b.group(28, 71 + step * 2.6, 0.32 - step * 0.105, () => {
    shape(steel, 'M-4 -6 V-35 L0 -44 L4 -35 V-6Z', 2.6);
    shape('#f7ffff', 'M-3 -8 V-34 L0 -41 V-8Z', 0);
    line(INK, 7, 'M0 -5 V8');
    line(gold, 3, 'M0 -5 V8');
    shape(gold, 'M-10 -12 Q0 -8 10 -12 L10 -6 Q0 -3 -10 -6Z', 2.4);
    b.gem(0, -8, 4, '#32bafb');
    b.fist(0, 0, silver);
  });
  shape(steel, 'M-15 49 Q-31 48 -32 64 Q-26 70 -14 63 M15 49 Q31 48 32 64 Q26 70 14 63');
  // Swept plume, high steel crest and a single inky visor.
  b.group(0, 19, step * 0.06, () => {
    shape(shade(-17, 3, '#26e6ff', '#2348cd', '#198dff'), 'M6 1 C12 -19 -15 -24 -29 -9 L-21 -10 L-28 -2 Q-12 -11 -7 1Z');
    line('#94faff', 2, 'M2 -8 Q-3 -15 -15 -12');
    shape(gold, 'M-7 3 L-8 -3 Q0 -6 8 -3 L7 3Z', 2);
  });
  shape(steel, 'M-27 45 Q-28 19 0 19 Q28 19 27 45 L25 57 Q20 63 0 65 Q-20 63 -25 57Z');
  shape('#7286ae', 'M10 22 Q26 26 26 44 L23 56 L13 58 Q19 33 10 22Z', 0);
  shape('#fffcef', 'M-24 39 Q-22 24 -6 22 L-12 35Z', 0);
  shape(gold, 'M-2 18 Q-6 24 -6 37 H6 Q6 24 2 18Z', 1.9);
  shape(INK, 'M-23 41 Q0 37 23 41 L19 56 Q0 61 -19 56Z', 1.8);
  b.pair(() => {
    oval('#ffe45c', 10, 49, 3.3, 5.3);
    oval(cream, 9.3, 47, 1.9, 2.7);
    shape(silver, 'M17 53 L27 49 L24 60 L15 64Z', 2.2);
    line(navy, 1.7, 'M20 55 L19 59');
  });
  shape(silver, 'M-29 36 Q0 31 29 36 L29 42 Q0 39 -29 42Z', 2.4);
  line(cream, 2.1, 'M-25 38 Q-19 36 -7 36');
  shape(gold, 'M-5 38 L0 32 L5 38 L0 45Z', 1.6);
  shield(b, step, false);
}

function bow(b: Brush, step: number, dark: boolean) {
  const { line, shape } = b;
  b.group(22 + step, 69 + step * 1.6, step * 0.07, () => {
    const arc = 'M4 -25 Q23 -1 4 24';
    line(INK, 4, 'M4 -25 L-12 0 L4 24');
    line(cream, 1.6, 'M4 -25 L-12 0 L4 24');
    line(INK, 7.5, arc);
    line(dark ? '#965792' : '#ba5a21', 4, arc);
    line(dark ? '#cf9cff' : gold, 2, 'M4 -25 Q21 -2 4 24');
    line(INK, 4.3, 'M-19 0 H24');
    line('#ffe59d', 1.8, 'M-19 0 H24');
    shape(dark ? '#ff7c77' : silver, 'M18 -5 L27 0 L18 5Z', 2.4);
    b.fist(11, 3, dark ? cream : leather);
    b.fist(-12, 1, dark ? cream : leather);
  });
}

function archer(b: Brush, step: number) {
  const { shade, shape, line, oval } = b;
  cloak(b, step, '#1cae69', '#086563');
  uniform(b, '#afdb24', '#1e8840');
  b.group(-22, 69, -0.42, () => {
    line(INK, 7, 'M0 -33 V-7');
    line('#ffdf9b', 3, 'M0 -33 V-7');
    shape('#ff7047', 'M0 -21 L-6 -27 V-38 L0 -32 L6 -38 V-27Z', 2.4);
    shape('#b66939', 'M-7 -16 H8 L7 7 L-6 7Z');
    line(gold, 3, 'M-5 -11 H6');
  });
  shape(shade(6, 58, '#adf149', '#007867', '#28bd55'), 'M-30 52 Q-36 3 11 7 L24 4 L20 13 Q34 20 29 53 L17 62 H-19Z');
  shape('#adff78', 'M-27 31 Q-19 9 10 11 Q-17 16 -27 31Z', 0);
  shape('#175654', 'M-24 44 Q-23 22 1 22 Q24 22 25 44 L19 58 H-20Z', 2);
  b.pair(() => {
    shape('#ffc58d', 'M17 40 L36 30 Q34 46 19 48Z', 2.6);
    line('#ec7952', 1.8, 'M25 41 L31 36');
    oval(gold, 27, 46, 3.6, 3.6, 1.6);
  });
  b.group(18, 23, step * 0.07, () => {
    shape(shade(-21, 4, pale, '#ff9321'), 'M0 1 Q-1 -17 21 -21 L18 -12 L12 -10 L16 -9 Q13 -2 0 1Z', 2.6);
    line('#ca6d2e', 1.8, 'M0 1 L12 -12');
  });
  b.group(-18, 49, step * 0.15, () => {
    shape('#ffb839', 'M0 0 Q-10 3 -6 11 Q-12 16 -7 21 L-13 30 Q-1 30 2 20 Q7 15 3 10 Q9 4 0 0Z', 2.5);
    line('#ae4f22', 1.5, 'M-6 11 L0 14 M3 10 L-5 16');
    line('#ed503b', 4, 'M-7 21 L1 23');
  });
  shape(shade(25, 56, '#f6ad74', '#ffe8c5'), 'M-20 39 Q-19 22 1 23 Q24 23 21 47 Q20 59 0 59 Q-22 58 -20 39Z', 2);
  shape(shade(20, 53, '#fff680', '#ec7723'), 'M-22 49 Q-30 23 0 21 Q25 21 21 44 L11 31 L10 37 L0 30 Q-2 37 -13 40 L-11 34 Q-19 40 -22 49Z', 2.1);
  b.pair(() => {
    oval(INK, 9.5, 45, 3.3, 4.6);
    oval(cream, 8.6, 43.2, 1.3);
    oval('#fb9175', 15, 50.4, 3.3, 1.8);
  });
  line(INK, 1.9, 'M-3 51 Q0 55 4 51');
  shape('#41bb61', 'M-20 55 Q-3 62 19 54 L13 63 L-2 68 L-17 63Z', 2.5);
  b.gem(-3, 63, 4.6, '#ff652c');
  bow(b, step, false);
}

function mage(b: Brush, step: number) {
  const { shade, shape, line, oval } = b;
  const violet = shade(6, 50, '#d0a3ff', '#5928a9', '#9347e5');
  cloak(b, step, '#9651d1', '#3d2881');
  shape(shade(49, 88, '#bc64ff', '#4d319f'), 'M-14 52 H14 Q16 70 24 87 Q0 93 -24 87 Q-14 74 -14 52Z');
  shape(navy, 'M0 57 L10 89 H-10Z', 1.7);
  line(gold, 3, 'M-20 83 Q0 89 20 83');
  b.star(0, 78, 5);
  shape(INK, 'M-23 43 Q-23 27 0 27 Q23 27 23 43 Q25 64 0 64 Q-24 64 -23 43Z');
  b.pair(() => {
    oval('#ffce35', 9, 53, 3.5, 5.9);
    oval(pale, 8.9, 51.5, 2.5, 3.7);
    shape('#bc76ea', 'M0 64 L19 56 L21 64 L0 71Z', 2.5);
  });
  b.gem(0, 66, 5.3, '#4ecafa');
  b.fist(-18, 72 - step, '#452d6e');
  // A folded velvet hat and an embroidered night-sky trim.
  shape(violet, 'M-27 40 Q-19 17 -9 13 C5 -9 18 10 27 7 Q24 15 9 17 Q21 22 25 37Z');
  shape('#7131bd', 'M-15 34 L5 14 Q-2 23 19 26 L24 36Z', 0);
  line('#f4baff', 2.2, 'M-19 29 Q-13 16 -3 12');
  shape(gold, 'M-23 28 Q0 24 21 28 L24 37 H-24Z', 2.2);
  shape(violet, 'M-37 42 Q-34 32 -6 32 Q31 29 37 42 Q34 48 23 48 Q1 43 -21 48 Q-32 49 -37 42Z');
  line('#cc8aff', 2.7, 'M-30 40 Q-20 34 -4 35');
  b.star(-1, 31, 12, '#ffdf39', 1.7);
  b.star(-1, 31, 6);
  b.star(1, 14, 4);
  oval(gold, 26, 10, 3.7, 3.7, 1.7);
  b.group(28, 73 + step * 2, 0.14 + step * 0.06, () => {
    line(INK, 8, 'M0 -31 V18');
    line('#be5837', 3.5, 'M0 -31 V18');
    line(gold, 3, 'M-2 -19 H2 M-2 14 H2');
    oval('#29cdf8', 0, -33, 10, 10, 2.5);
    b.star(0, -33, 15, gold, 1.7);
    b.star(0, -33, 9);
    b.fist(0, 0, '#452d6e');
  });
}

function commander(b: Brush, step: number) {
  const { shade, shape, line, oval } = b;
  const gilt = shade(2, 35, '#fffa84', '#ef831c', '#ffd434');
  cloak(b, step, '#fa5440', '#961c30');
  uniform(b, '#458fff', '#254c98');
  b.group(27, 74 + step, 0.02 + step * 0.036, () => {
    line(INK, 7, 'M0 18 V-61');
    line('#db8543', 3, 'M0 18 V-61');
    shape(shade(-62, -33, '#ff6832', '#aa123a'), `M1 -58 Q14 ${-65 + step * 3} 21 -58 L16 -44 L21 -32 Q12 ${-41 + step * 3} 1 -35Z`, 2.7);
    b.star(10, -48, 8, '#fff275');
    shape(gold, 'M0 -69 L4 -63 L0 -57 L-4 -63Z', 2.1);
    b.fist(0, 0);
  });
  b.pair(() => {
    oval(cream, 20, 63, 8, 7, 2.4);
    oval(cream, 11, 67, 8, 7, 2);
  });
  b.gem(0, 69, 6.3, '#438dff');
  shape(shade(25, 68, '#e17624', '#861c1b'), 'M-23 26 C-30 28 -32 39 -25 44 Q-31 60 -14 62 L0 69 L14 62 Q31 60 25 44 Q34 28 23 26Z');
  shape(shade(25, 57, '#e78c54', '#ffdf94'), 'M-20 29 Q0 24 20 29 L20 43 Q15 58 0 57 Q-16 58 -20 43Z', 2.1);
  b.pair(() => {
    oval(INK, 10, 42, 3.1, 4.3);
    oval(cream, 9.5, 40, 1.2);
    line('#861c1b', 2.8, 'M5 37 L14 34');
    oval('#fa9d61', 15, 47, 4, 2);
    shape('#ffb23c', 'M-1 51 C7 41 11 55 18 48 Q17 62 0 55Z', 1.9);
  });
  oval('#eb884a', 0, 48, 5, 4, 1.6);
  oval('#ffe296', -1, 47, 2, 1.1);
  line('#e17624', 2.6, 'M-5 59 L0 63 L5 59');
  shape(gilt, 'M-24 32 L-28 9 L-11 18 L0 3 L11 18 L28 9 L24 32 Q0 28 -24 32Z');
  line('#fff7b0', 2.1, 'M-24 15 L-21 26 M-10 22 L0 10 L5 17');
  line('#a64e24', 1.8, 'M-22 27 Q0 23 22 27');
  b.pair(() => {
    oval(cream, 27, 9, 3.8, 3.8, 2.2);
    oval('#fa3144', 16, 22, 2.7, 2.7, 1.4);
  });
  shape('#fa3144', 'M0 13 L7 22 L0 31 L-7 22Z', 2.2);
  line('#fff4b3', 1.7, 'M-3 22 L0 18');
  shield(b, step, true);
}

function scowl(b: Brush, color: string) {
  b.pair(() => {
    b.shape(color, 'M3 -3 L18 -8 C21 5 5 9 3 -3Z', 2.2);
    b.oval(INK, 9.3, -1.6, 2.3, 3.3);
    b.line(INK, 3.5, 'M3 -3 L18 -9');
  });
}

function ears(b: Brush, skin: Paint) {
  b.pair(() => {
    b.shape(skin, 'M19 34 L44 23 Q43 43 20 50Z');
    b.shape('#b25d3a', 'M25 37 L39 30 Q35 40 24 43Z', 0);
  });
  b.oval(gold, 31, 46, 3.7, 4.6, 1.6);
}

function goblin(b: Brush, step: number) {
  const { shade, shape, line, oval } = b;
  const skin = shade(20, 59, '#daef56', '#5b9b22');
  uniform(b, '#f96831', '#a43027');
  ears(b, skin);
  shape(skin, 'M-24 41 C-32 8 31 8 24 41 Q30 60 0 62 Q-30 60 -24 41Z');
  shape(shade(5, 35, '#ff9949', '#c50f38'), 'M-27 28 Q-24 3 0 8 Q24 8 26 33 Q0 24 -27 34Z');
  shape('#dd2534', 'M-25 30 Q-44 31 -45 17 L-32 21 Q-39 14 -34 5 Q-18 16 -25 30Z', 2.4);
  line('#fead49', 3, 'M-23 28 Q-10 23 21 27');
  shape(cream, 'M-4 16 H4 L3 23 L0 21 L-4 23Z', 1.5);
  b.group(0, 40, 0, () => scowl(b, pale));
  shape('#688e28', 'M-5 46 L0 42 L5 46 L0 49Z', 1.6);
  line(INK, 2.2, 'M-15 49 Q-2 58 16 49');
  b.pair(() => {
    shape(cream, 'M8 53 L12 60 L14 51Z', 1.5);
    oval('#e58032', 19, 45, 2.6, 1.9);
  });
  b.fist(-20, 69 + step * 4, skin);
  b.group(22, 74 - step * 3, 0.45 + step * 0.18, () => {
    shape(silver, 'M-3 -6 Q2 -19 11 -25 L5 -7Z', 2.7);
    line(INK, 5, 'M-8 -7 H8');
    b.fist(0, 0, skin);
  });
}

function armor(b: Brush) {
  b.pair(() => {
    b.shape(silver, 'M22 54 L34 39 L34 58Z', 2.4);
    b.shape(b.shade(49, 69, '#b0878c', '#523159'), 'M14 53 Q35 45 38 65 L23 69 L12 60Z');
    b.oval(gold, 30, 62, 2);
  });
}

function orc(b: Brush, step: number) {
  const { shade, shape, line, oval } = b;
  const skin = shade(16, 61, '#acde61', '#3c7f53');
  uniform(b, '#7a3f49', '#4e2c47');
  armor(b);
  b.fist(-27, 76 + step * 3, '#61a749');
  ears(b, skin);
  shape(skin, 'M-25 45 Q-32 13 0 14 Q32 13 25 45 Q34 68 0 67 Q-34 68 -25 45Z');
  shape(shade(10, 40, '#b5a8b1', '#4d395b'), 'M-30 32 Q-28 11 0 10 Q28 11 30 32 L25 37 Q0 29 -25 37Z');
  shape(shade(0, 27, '#ff9654', '#bb0d36'), 'M-7 25 Q-12 13 -8 5 L-3 10 L4 1 Q11 6 7 24Z', 2.7);
  line(gold, 2.2, 'M-25 31 Q0 23 25 31');
  b.group(0, 43, 0, () => scowl(b, '#ffbf52'));
  shape('#65a848', 'M-27 55 Q0 42 27 55 Q31 68 0 69 Q-31 68 -27 55Z', 2);
  line(INK, 2.1, 'M-17 55 Q-2 52 17 55');
  b.pair(() => {
    shape(cream, 'M11 58 Q19 54 20 44 Q24 58 18 61Z', 2);
    oval(INK, 3, 48, 1.6, 1.2);
  });
  b.group(34, 74 - step * 3, 0.14 - step * 0.1, () => {
    shape(shade(-29, -5, '#e16e28', '#752d32'), 'M-5 9 L-8 -22 L-4 -30 H5 L8 -22 L4 9Z', 2.8);
    line(INK, 4, 'M-7 -18 H7 M-6 -13 H6');
    oval(cream, 1, -15, 2);
    b.fist(0, 0, '#5c9946');
  });
}

function skeleton(b: Brush, step: number) {
  const { shade, shape, oval, line } = b;
  cloak(b, step, navy, '#32224e');
  uniform(b, navy, '#32224e');
  line(silver, 2.6, 'M-8 66 Q0 69 8 66 M-9 71 Q0 74 9 71');
  shape(shade(4, 58, '#a34493', '#342058'), 'M-23 61 Q-37 50 -29 28 Q-27 9 -3 10 L18 4 L16 13 Q35 20 30 49 L18 63Z');
  line('#fd5c96', 2.4, 'M-27 37 Q-22 18 4 16');
  shape(shade(14, 58, '#ffffe8', '#e3bf9a'), 'M-24 39 Q-25 19 0 19 Q26 19 24 39 Q24 51 15 51 L14 59 Q0 64 -14 59 L-15 51 Q-25 49 -24 39Z');
  line('#967069', 1.8, 'M0 20 L4 26 L1 29 L6 33 M-6 55 V60 M0 54 V61 M6 55 V60');
  b.pair(() => {
    oval(INK, 11, 41, 8, 7.4);
    oval('#ff374d', 10, 41, 3.9);
    oval('#fff164', 9.6, 40, 1.7, 2.7);
  });
  shape(INK, 'M-3 51 L0 46 L3 51Z', 1.4);
  shape('#ef324e', 'M-21 55 Q0 64 22 55 L17 63 L-8 70 L-22 62Z', 2.3);
  shape('#be1c40', `M-17 56 Q-31 ${57 + step * 3} -38 71 L-31 68 L-32 75 L-16 63Z`, 2.4);
  b.group(-5, 3, 0, () => bow(b, step, true));
}

// The second half of the frontier is guarded by the four ancient houses.
// Draw their crests and cloaks in the sprite cache, not in every frame.
function ancientCrest(b: Brush, house: number) {
  const { shape, shade, line } = b;
  const trim = shade(0,29,'#fff1a3','#d77216');
  const metal = shade(2,32,'#7ea2cc','#232653');
  const light = ['#77ffbd','#ff7751','#60f6ff','#e674ff'][house];
  if (house === 0) {
    b.pair(() => {
      shape(shade(2,24,'#baff78','#0f8666'),'M6 25Q20 3 39 3L36 10L53 4Q51 16 38 21L45 22Q34 34 15 28Z',2.4);
      line('#deff97',1.6,'M14 25L36 17L45 11M26 20L32 11');
    });
    shape(trim,'M-22 22L-9 16L0 -1L9 16L22 22L0 31Z');
  } else if (house === 1) {
    b.pair(() => {
      shape(metal,'M13 20L31 11L47 -2L45 11L59 7L48 24L31 30L14 26Z',2.6);
      line('#ffb930',2,'M27 24L42 17L50 12');
    });
    shape(shade(3,26,'#ffe739','#ef321b'),'M-20 22L-25 7L-11 13L-5 0L1 8L13 -2L15 12L27 6L18 23L0 29Z');
    shape(metal,'M-25 17L-6 20L0 8L6 20L25 17L19 28L0 32L-19 28Z',2);
  } else if (house === 2) {
    b.pair(() => {
      shape(shade(0,30,'#fbffff','#2092e5'),'M13 24L19 3L28 13L54 1L45 19L34 22L41 24L19 31Z',2.4);
      line('#d6ffff',2,'M18 25L36 16L47 8');
      shape(metal,'M13 21L27 19L23 39L17 41L17 28Z',2);
    });
    shape('#a6fbff','M0 -3L15 16L0 31L-15 16Z');
  } else {
    b.pair(() => {
      shape(trim,'M8 17L21 9L42 3L29 19L48 15L37 26L17 29Z',2.4);
      b.gem(28,17,4,light);
    });
    shape(metal,'M-23 2L-9 13L0 -2L9 13L23 2L20 24L0 31L-20 24Z');
    line('#ffda5c',1.8,'M-16 13L-14 20L0 26L14 20L16 13');
  }
  b.gem(0,18,8,light);
  b.star(0,18,6);
}

function troll(b: Brush, step: number, index = 0) {
  const variant = index % 4;
  const { shade, shape, line, oval } = b;
  const skin = [
    shade(22, 63, '#5adba8', '#126268'),
    shade(22, 63, '#ff9144', '#be2847'),
    shade(22, 63, '#a3f9ff', '#146daa'),
    shade(22, 63, '#c482ff', '#652aaa'),
  ][variant];
  const metal = [
    shade(33, 72, '#9f81b5', '#452a63', '#695384'),
    shade(33, 72, '#8b7590', '#32203b', '#513653'),
    shade(33, 72, '#f3ffff', '#1c69c2', '#7abcef'),
    shade(33, 72, '#ffca6a', '#ad432b', '#f59120'),
  ][variant];
  const bone = shade(5, 29, cream, variant === 2 ? '#56d5ff' : '#efa75e');
  const stone = shade(32, 68, '#74618d', '#41365e');
  const rune = [teal, '#ff7432', '#98ffff', '#ff79e5'][variant];
  const iris = ['#ffb12f', '#fffc94', '#41e8ff', '#ff69d8'][variant];
  const crest = [
    shade(2, 19, '#ff9955', '#bd2045'),
    shade(2, 19, '#ffff96', '#ff7518'),
    shade(2, 19, cream, '#71caff'),
    shade(2, 19, '#ffed5f', '#e35a26'),
  ][variant];
  if (index >= 4) {
    b.pair(() => {
      shape(shade(17,83,['#71dd82','#fd6041','#70ccff','#ec77ff'][variant],'#31235e'),
        'M18 36L52 18L60 35L55 57L64 78L54 75L54 91L25 81Z');
      line(gold,2,'M48 36L52 55L48 76L34 71');
    });
  }
  b.group(0, 5, 0, () => {
    shape(leather, 'M-21 58 H21 L25 80 L11 78 L6 85 L-12 79 L-27 83Z');
    shape('#d32338', 'M-10 68 H13 L9 86 L0 91 L-10 85Z', 2.2);
    line(gold, 1.6, 'M-6 83 L0 87 L6 83');
    shape(skin, 'M-33 46 L0 29 L33 46 L18 69 H-18Z');
    line('#255062', 2.2, 'M-20 45 Q0 64 17 45 M-15 51 L15 66');
    shape('#4b2632', 'M-21 61 Q0 66 21 61 V71 Q0 76 -21 71Z', 2.5);
    b.pair(() => {
      oval('#eda63a', 15, 67, 2);
      shape(skin, 'M19 49 Q27 44 35 53 L38 66 Q34 73 28 70 L18 58Z', 2.3);
      shape(bone, 'M20 44 L26 27 L33 43 L43 32 L41 53Z', 2.4);
      shape(metal, 'M18 46 C20 33 42 34 45 53 Q44 65 24 58Z', 2.8);
      line('#eaa231', 1.8, 'M27 55 Q36 58 42 54');
      line('#bea2d1', 1.6, 'M25 42 Q34 35 40 45');
      oval('#fec252', 36, 48, 2, 2, 1.2);
    });
    b.gem(0, 68, 9, variant ? rune : '#e42439');
    b.star(0, 68, 6);
  });
  // Paired striped horns and a ragged red crest.
  b.pair(() => {
    shape(bone, 'M14 19 Q30 24 38 2 Q42 27 22 32Z', 2.6);
    line('#b56a3e', 1.4, 'M26 20 L31 26 M31 16 L35 20');
  });
  shape(skin, 'M-25 35 C-29 3 29 3 25 35 Q29 53 0 55 Q-29 53 -25 35Z');
  if (variant === 1) {
    shape(crest, 'M-16 21 L-18 11 L-9 15 L-12 4 L3 11 L9 2 L17 18 L10 21Z');
    shape(bone, 'M-25 28 Q-27 15 -12 13 Q0 9 12 13 Q27 15 25 28 L10 24 L5 29 L0 26 L-5 29 L-10 24Z', 2.6);
    b.pair(() => shape(INK, 'M5 21 L16 16 Q16 24 5 21Z', 1.2));
    shape(INK, 'M-3 25 L0 21 L3 25Z', 0);
  } else if (variant === 2) {
    b.pair(() => shape(crest, 'M12 17 L23 7 L20 24 L10 28Z', 2.3));
    shape(crest, 'M-12 20 L-17 5 L-5 13 L0 1 L7 13 L16 6 L12 20 L0 28Z', 2.6);
    b.gem(0, 18, 5, '#3678f5');
  } else if (variant === 3) {
    shape(crest, 'M-20 8 L-7 12 L0 2 L7 12 L20 8 L16 23 Q0 19 -16 23Z');
    b.gem(0, 15, 5.5, '#da12ad');
    b.pair(() => line(iris, 2, 'M14 37 L21 35 L17 42'));
  } else {
    shape(crest, 'M-10 19 L-16 7 L-8 11 Q-7 5 -3 2 Q0 7 5 9 L15 3 Q14 14 9 18Z', 2.6);
  }
  line('#96f9ba', 1.5, 'M-21 25 L-17 20 M-15 24 L-12 21');
  if (index >= 4) ancientCrest(b,variant);
  b.group(0, 34, 0, () => scowl(b, iris), 1.17, 1.14);
  b.pair(() => {
    oval(iris, 17, 36, 1.15);
    shape(INK, 'M20 39 L23 34 L22 41 L18 45Z', 0);
  });
  shape(skin, 'M-25 44 Q0 38 25 44 L22 56 Q15 63 0 61 Q-15 63 -22 56Z', 2.3);
  shape(INK, 'M-18 46 Q0 42 18 46 L13 53 Q0 49 -13 53Z', 1.4);
  b.pair(() => {
    shape(bone, 'M10 53 Q17 47 18 38 Q26 51 16 55Z', 1.9);
    shape(cream, 'M3 51 L6 48 L8 51Z', 0);
  });
  shape(skin, 'M-7 39 L-2 34 L2 34 L7 39 L0 43Z', 1.9);
  oval(gold, 0, 43, 3.8, 3.8, 1.1);
  oval('#783231', 0, 43, 1.7);
  line(INK, 1.9, 'M-6 56 L0 57 L6 56');
  if (variant === 2) {
    shape(crest, 'M-17 55 L-14 68 L-8 63 L0 72 L8 63 L14 68 L17 55 L0 58Z', 2.2);
    line('#358ccf', 1.4, 'M-9 60 L-8 64 M9 60 L8 64 M0 61 V68');
  }
  // Rune boulder oscillating just above his palm.
  b.group(-35, 70 + step * 1.3, 0, () => {
    shape(skin, 'M-11 -4 Q-18 -6 -17 3 Q-19 17 -4 16 Q13 18 10 6 Q14 -1 7 -3Z', 2.7);
    line(INK, 1.8, 'M-11 8 L-10 13 M-4 9 V15 M3 8 L2 14');
    b.group(-6, -14 - step * 1.4, step * 0.11, () => {
      shape(stone, 'M-16 -6 L-8 -15 H6 L16 -5 L14 8 L4 15 L-9 12 L-16 5Z', 2.6);
      shape('#a798b5', 'M-14 -5 L-7 -13 L5 -14 L-3 -10 L-4 -6Z', 0);
      line('#281e42', 4, 'M-1 9 L6 0 L-1 -9 L-8 0 L-1 5 L1 0');
      line(rune, 1.8, 'M-1 9 L6 0 L-1 -9 L-8 0 L-1 5 L1 0');
    });
  });
  b.group(34, 74 - step * 2, 0.15 + step * 0.09, () => {
    shape(leather, 'M-4 13 L-7 -33 L7 -33 L4 13Z', 2.5);
    shape(metal, 'M-9 -23 L-14 -41 L-6 -47 L0 -54 L5 -47 L14 -44 L9 -23Z', 2.8);
    line(gold, 2.2, 'M-9 -25 L9 -25 M-10 -40 L9 -42');
    b.star(0, -33, 7, variant ? rune : '#ff5d42');
    oval(skin, 0, 0, 11, 9, 2.4);
    line(INK, 1.9, 'M-5 -3 L6 -4 M-5 2 L6 1');
  });
}

const drawers: Record<UnitKind, (brush: Brush, step: number) => void> = {
  knight, archer, mage, commander, goblin, orc, skeleton, troll,
};

const boxHeight = 110;
const foot = 105;

export function getUnitSprite(kind: UnitKind, frame: number, variantIndex = 0): HTMLCanvasElement {
  const f = ((Math.floor(frame) % 3) + 3) % 3;
  const variant = kind === 'troll' ? Math.abs(Math.floor(variantIndex)) % 4 + (variantIndex >= 48 ? 4 : 0) :
    kind === 'commander' && KINGS[variantIndex] ? variantIndex : 0;
  const key = `${kind}:${f}:${variant}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const boss = kind === 'troll';
  const halfWidth = boss ? 68 : kind === 'commander' ? 60 : 55;
  const resolution = boss || kind === 'commander' ? 4 : 2;
  const canvas = makeCanvas(2 * halfWidth, boxHeight, resolution);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(resolution, resolution);
  ctx.translate(halfWidth, foot - 100);

  const b = new Brush(ctx);
  const step = [0, 1, -1][f];
  const bootColor = kind === 'skeleton' ? cream : boss ? '#51335a' : '#763a33';
  const king = kind === 'commander' ? KINGS[variant].id : null;
  const drawRoyal = king && king !== 'heart' ? royalArt[king] : null;
  if (!drawRoyal) b.group(0, 0, 0, () => boots(b, step, bootColor), boss ? 1.4 : 1);
  b.group(step * 0.9, step === 0 ? 0 : -1, -step * 0.012, () => {
    if (boss) troll(b, step, variant);
    else if (drawRoyal) drawRoyal(b, step);
    else drawers[kind](b, step);
  });
  cache.set(key, canvas);
  return canvas;
}

// Cache filtered half- and quarter-size copies for distant ranks. A bilinear
// sample straight from the full portrait loses the fine outlines during motion.
const reduced = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function downsample(source: HTMLCanvasElement) {
  const hit = reduced.get(source);
  if (hit) return hit;
  const image = makeCanvas(source.width / 2, source.height / 2);
  const ctx = image.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, image.width, image.height);
  reduced.set(source, image);
  return image;
}

export function drawUnitSprite(
  ctx: Ctx,
  kind: UnitKind,
  frame: number,
  cx: number,
  footY: number,
  height: number,
  flip = false,
  variantIndex = 0,
) {
  let image = getUnitSprite(kind, frame, variantIndex);
  const physical = height * Math.min(2, window.devicePixelRatio || 1);
  const target = physical * boxHeight / 100;
  while (image.height > 55 && image.height > 1.65 * target) image = downsample(image);
  const h = height * boxHeight / 100;
  const width = h * image.width / image.height;
  ctx.save();
  ctx.translate(cx, footY);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(image, -width / 2, -height * foot / 100, width, h);
  ctx.restore();
}

export function warmSprites() {
  for (const k of Object.keys(drawers) as UnitKind[]) {
    for (let f = 0; f < 3; f++) getUnitSprite(k, f);
  }
}
