import type { Brush } from './characters';
import type { King } from './kings';

// Original Canvas character art. All twelve use the same 120 × 110 sprite
// cell as the founder, with the baseline at y=100 and a three-pose stride.
const ink = '#19213e';
const ice = '#b2fcff';
const white = '#fffdee';
const gold = '#ffbd25';
const light = '#fff599';

function metal(b: Brush, from: number, to: number) {
  return b.shade(from, to, light, '#df651b', gold);
}

function walk(b: Brush, step: number, x: number, draw: (s: number) => void) {
  for (const side of [-1, 1]) {
    const s = step * side;
    b.group(x * side, -Math.max(0, s) * 4, s * 0.022, () => draw(s), side);
  }
}

function pine(b: Brush, step: number) {
  const { shape, line, oval, shade } = b;
  const bark = shade(24,86,'#e7a354','#633324','#ac5830');
  const leaf = shade(1,36,'#edff71','#13894f','#8acf32');
  walk(b,step,14, () => {
    shape(bark,'M-10 73 L9 72 Q8 91 18 96 L4 95 L0 99 L-11 96Z');
    line('#e09b47',2,'M2 84 L6 92');
  });
  b.pair(() => {
    shape(bark,'M14 36 L30 23 L27 6 L34 10 L36 22 L48 14 L45 24 L31 33 L27 54Z');
    shape(leaf,'M35 22 Q34 5 50 4 Q53 17 35 22Z',2.4);
    line('#327534',1.7,'M37 19 L45 10');
    b.group(33,69,-step*.09,()=>{
      shape(bark,'M-12 -13 L7 -11 L12 11 L3 17 L-10 11Z');
      oval('#ffd777',1,7,9,8,2.4);
      line('#ab622f',2,'M5 10 Q9 4 1 3 Q-5 4 -2 9 L1 8');
    });
  });
  shape(shade(43,88,'#82df54','#075146'),'M-23 36 Q-45 48 -45 64 L-32 59 L-35 72 L-21 68 L-23 84 L-12 79 L0 94 L12 79 L24 84 L21 68 L35 72 L32 59 L45 64 Q44 49 22 35Z');
  shape(bark,'M-27 29 L-20 54 L-15 64 L0 73 L16 65 L23 55 L27 29Z');
  b.pair(()=>{
    shape(ink,'M5 49 Q9 39 21 43 Q21 55 10 56 L5 55Z',1.8);
    oval('#caff39',13,49,3.5,5);
    line('#ffce77',2,'M4 38 L2 46 M22 34 L17 38');
    shape('#b7f15c','M0 58 Q9 52 24 58 L19 68 L7 65 L0 70Z',2.4);
  });
  shape(leaf,'M-32 42 L-27 32 Q-43 18 -22 16 Q-22 7 -9 10 Q1 -5 11 10 Q24 7 24 18 Q43 20 26 34 L31 43 L13 38 L0 43 L-12 37Z');
  line(white,2.6,'M-21 23 Q-17 16 -12 19 M-6 12 Q-1 6 4 10');
  shape(metal(b,11,36),'M-22 18 L-9 24 L0 10 L9 24 L22 18 L17 33 Q0 38 -17 33Z',2.5);
  b.gem(0,28,6,'#00935c');
  b.gem(0,75,7,'#baff43');
  b.star(-33,43,6,light,1.8);
}

function stone(b: Brush, step: number) {
  const { shape, line, oval, shade } = b;
  const rock = shade(13,77,'#deceb3','#635675','#928a94');
  walk(b,step,15,()=>{
    shape('#68596b','M-12 74 L11 74 L14 97 H-11Z');
    shape('#aca0a0','M-12 90 L-8 84 H10 L16 93 L14 98 H-12Z',2.6);
  });
  shape(ink,'M-35 39 H35 L31 77 L0 91 L-31 77Z');
  b.pair(()=>{
    shape(rock,'M8 56 L21 37 L42 35 L53 45 L54 60 L32 66 L15 75Z');
    shape('#f2dfb3','M23 39 L41 37 L47 43 L30 43 L24 52Z',0);
    b.group(37,71+step*2,-.14,()=>{
      shape(b.shade(-15,19,'#c9b899','#554968'),'M-17 -7 L-9 -17 L12 -13 L16 10 L7 18 H-12Z');
      line('#ffb338',3,'M-11 -5 L-5 -2 L0 -6 L10 -2');
      line(ink,2.5,'M-6 15 V6 M4 16 V7');
    });
  });
  shape(rock,'M-30 43 V12 H-17 V21 H-8 V8 H8 V21 H17 V12 H30 V43 L24 56 L0 68 L-24 56Z',3.4);
  shape('#615774','M23 15 H28 V43 L21 51 L15 48 L21 39Z',0);
  line(white,2.5,'M-26 34 V16 H-21 M-4 17 V12 H4');
  shape(metal(b,25,36),'M-31 25 H31 V33 L0 40 L-31 33Z',2.5);
  shape(ink,'M-24 37 L0 43 L24 37 V48 L0 55 L-24 48Z',2);
  b.pair(()=>{
    shape('#ff6b19','M4 45 L21 40 L17 48 L6 50Z',0);
    line(light,2.7,'M7 47 L17 44');
    oval(ink,19,30,1.8);
  });
  shape('#ffc133','M0 20 L9 30 L0 40 L-9 30Z',2.2);
  shape('#ff571c','M0 25 L4 30 L0 35 L-4 30Z',0);
  shape(rock,'M-24 52 L-7 57 L0 51 L7 57 L24 52 L17 69 L0 79 L-17 69Z');
  line('#554560',3,'M-9 61 L-8 68 M0 60 V73 M9 61 L8 68');
  shape(metal(b,72,92),'M-17 72 L0 81 L17 72 L12 84 L0 91 L-12 84Z',2.5);
}

function plume(b: Brush, step: number) {
  const { shape, oval, line, shade } = b;
  const red = shade(22,82,'#ff9650','#b0173f','#ff4043');
  walk(b,step,11,()=> {
    shape(gold,'M-6 76 H6 L5 88 Q15 88 15 98 L6 95 L3 99 L-7 95Z',2.8);
    line('#a04e2e',2,'M5 95 V92');
  });
  shape(red,'M-16 68 Q-39 69 -51 94 L-35 86 L-37 94 Q-12 89 3 72Z');
  shape('#24334e','M-16 50 Q-26 69 -22 84 Q-1 91 20 84 L17 50Z');
  b.pair(()=>{
    b.group(22,61,step*.09,()=>{
      shape(red,'M-5 -7 Q15 -7 19 14 L12 12 L15 21 L5 17 L6 25 L-7 16Z');
      line('#ffaf37',2,'M2 4 L9 10');
    });
  });
  line(gold,4,'M-15 63 L10 83 M-14 82 L14 78');
  b.gem(6,78,5,'#2bbace');
  shape(red,'M-26 29 Q-33 46 -26 50 L-32 57 L-20 56 L-23 63 L-6 61 L4 70 L24 55 L29 30Z');
  shape(white,'M-26 40 Q-13 36 0 48 L25 36 L19 51 L24 50 L12 62 L1 66 L-15 62 L-24 52 L-17 53Z',2.3);
  oval(ink,-11,44,4.3,6);
  oval(white,-12,42,1.6);
  line(ink,3,'M-23 35 L-5 41 M-4 49 L27 32');
  shape('#362946','M4 40 L21 36 L22 46 Q13 59 6 49Z',2.7);
  b.star(13,44,4,gold);
  shape(metal(b,48,64),'M-10 54 Q-5 42 6 48 Q13 50 7 56 Q0 54 -4 64Z');
  line('#fff591',2,'M-6 53 L-1 50');
  b.group(18,28,step*.07,()=>{
    shape(b.shade(-28,5,'#fff689','#ff5326','#ffc338'),'M-4 4 C-6 -20 11 -31 35 -25 L25 -20 L32 -17 L12 -10 L19 -7Z');
    line(white,2,'M0 1 Q7 -14 23 -21');
  });
  shape(shade(7,39,'#fa3434','#8a1039'),'M-42 18 L-25 23 Q-11 -3 10 9 Q24 12 26 21 L40 16 L28 40 Q-1 28 -28 39Z');
  line(gold,3,'M-36 24 L-26 34 Q-4 24 26 35 L34 23');
  shape(metal(b,9,28),'M-12 13 L-5 17 L0 9 L6 17 L12 13 L9 26 H-9Z',2.1);
  b.gem(0,23,4,'#e11c42');
  oval(gold,26,53,3,4,2);
}


function amethyst(b: Brush, step: number) {
  const { shape, line, oval, shade } = b;
  const silk = shade(28,90,'#cb73ff','#491277','#782eca');
  const crystal = (x: number, y: number, size: number, tilt: number) => {
    b.group(x,y,tilt,()=>{
      shape(b.shade(-16,12,'#f9d8ff','#8a1aff','#e661ff'),'M0 -17 L9 -3 L5 9 L0 16 L-8 6 L-8 -4Z',2.7);
      shape('#8228bf','M0 -14 L0 4 L6 -3Z M0 6 L4 10 L6 -1Z',0);
      shape('#fff5ff','M-6 -4 L-1 -12 L-4 -3 L-2 4Z',0);
    },size,size);
  };
  b.group(0,-Math.abs(step)*2,0,()=>{
    shape(silk,'M-15 47 Q-16 65 -30 84 L-10 81 L0 96 L12 82 L29 85 Q18 68 14 45Z');
    shape('#f4b1ff','M-10 64 L0 91 L10 64Z',1.8);
    b.pair(()=>{
      shape(silk,'M13 50 L34 55 L32 80 L16 74Z');
      crystal(40,42+step*3,.82,.32+step*.06);
      crystal(32,22-step*2,.53,.49);
      b.star(48,22,5,white);
    });
    shape(shade(8,61,'#f39eff','#6418be','#ad4ede'),'M0 5 L25 29 L28 45 L18 58 L0 64 L-18 58 L-28 45 L-25 29Z');
    shape('#32184f','M-20 37 L0 26 L20 37 L14 51 L0 57 L-14 51Z',2.6);
    b.pair(()=>{
      shape('#52fff9','M5 40 L16 36 Q14 47 7 46Z',0);
      shape(metal(b,13,46),'M12 24 L24 10 L22 29 L29 35 L24 48 L17 31Z',2.2);
    });
    crystal(0,19,1,0);
    b.star(0,18,6,white);
    // Illuminated open book, with a raised centre fold.
    b.group(0,68+step*2,0,()=>{
      shape('#5f2356','M0 -3 L-26 -11 L-20 10 L0 16 L20 10 L26 -11Z');
      b.pair(()=>{
        shape('#fff4bb','M0 -4 Q7 -13 24 -11 L20 5 Q8 4 0 12Z',2.2);
        line('#d27847',1.8,'M5 -3 L18 -7 M6 1 L15 -2');
        b.fist(25,1,'#713aa3');
      });
      b.gem(0,10,5,'#c140f2');
    });
  });
  crystal(0,94,.34,0);
}

function harvest(b: Brush, step: number) {
  const { shape, line, oval, shade } = b;
  const fur = shade(20,68,'#ffe690','#ec8736','#ffb234');
  walk(b,step,14,()=>oval('#f78d42',1,93,10,5,2.7));
  oval('#0b7766',0,73,28,21,3);
  oval(white,0,75,14,18,2);
  b.pair(()=>{
    shape('#ff7053','M7 59 L24 55 L20 80 L12 87Z',2.2);
    oval(gold,17,78,2);
    oval(fur,24,30,12,13,2.8);
    oval('#ff8c7d',24,30,7,8);
  });
  shape(fur,'M-25 29 Q0 12 25 29 L29 45 C49 62 19 72 0 69 C-22 72 -49 61 -29 45Z');
  oval(white,0,57,30,12,0);
  b.pair(()=>{
    oval('#ff9482',21,54,6,4);
    line(ink,3,'M8 50 Q12 42 17 49');
    line(ink,1.8,'M26 56 L38 53 M26 59 L36 62');
  });
  shape('#fffbea','M-5 60 H5 V67 H-5Z',1.6);
  line(ink,1.5,'M0 62 V66');
  line('#6c3630',2.4,'M-8 58 Q-3 63 0 57 Q3 63 8 58');
  oval('#74322d',0,54,4,2.6,1.6);
  // Straw hat, wheat and a crowned coin.
  shape(metal(b,8,34),'M-24 29 Q-22 5 0 9 Q22 5 24 30Z');
  shape('#c92e33','M-23 21 Q0 16 23 21 L25 29 H-25Z',2);
  shape(fur,'M-43 34 Q-35 24 0 24 Q35 24 43 34 Q40 40 25 37 Q0 34 -25 37 Q-40 40 -43 34Z');
  line('#ae541e',1.6,'M-30 30 L-32 34 M-23 29 L-25 33 M25 30 L27 34 M31 31 L33 35');
  shape(metal(b,4,25),'M-13 8 L-5 13 L0 3 L6 13 L13 8 L10 23 H-10Z',2);
  b.gem(0,22,7,'#eb4b2e');
  b.group(-29,76,step*.09-.32,()=>{
    line(ink,4,'M0 12 V-34');
    line(gold,2,'M0 12 V-34');
    for (let y=-15;y>=-35;y-=9) b.group(0,y,0,()=>b.pair(()=>{
      shape('#ffda3f','M0 2 Q9 1 8 -9 Q0 -7 0 2Z',1.6);
    }));
    oval(light,0,-42,3.3,5,1.8);
    b.fist(0,1,'#fbaa53');
  });
  b.group(21,78-step*2,step*.06,()=>{
    shape('#d44a26','M-8 -14 L8 -14 L5 -7 Q25 12 0 15 Q-25 12 -5 -7Z',2.6);
    line(gold,3,'M-6 -7 H6');
    oval(gold,0,4,8,8,1.8);
    shape('#cd681a','M-3 1 H3 V7 H-3Z',0);
    b.fist(10,-7,fur);
  });
}

function tide(b: Brush, step: number) {
  const { shape, line, oval, shade } = b;
  const blue = shade(18,85,'#62fff5','#2369c7','#20c7eb');
  const pearl = shade(8,35,white,'#ffab9b');
  // Tentacles alternate their grip instead of using the soldiers' stride.
  for (const side of [-1,1]) b.group(0,0,0,()=>{
    b.group(0,-Math.max(0,side*step)*4,0,()=>{
      shape(blue,'M5 61 C45 61 29 92 43 80 Q50 73 52 84 C49 104 26 100 18 81 Q30 104 4 95 L-3 66Z');
      line(ice,2.5,'M26 82 Q34 98 45 91');
      oval(white,37,90,2.3); oval(white,31,87,1.8);
    });
    b.group(26,63,side*step*.16,()=>{
      shape(blue,'M-13 14 C-1 10 21 11 12 -3 C5 -7 11 3 5 1 C-5 -3 10 -21 22 -7 C38 13 12 28 -9 25Z');
      line(ice,2.6,'M17 -6 Q32 9 8 17');
    });
    oval('#85efff',39,33+step*3,4,4,1.7);
    oval(white,43,22-step*2,2.7,2.7,1.4);
  },side);
  oval(blue,0,47,29,30,3.3);
  line(ice,3,'M-23 45 Q-24 38 -17 33');
  shape('#2250aa','M-23 65 Q0 71 23 65 L17 80 L0 89 L-17 80Z');
  b.gem(0,81,7,'#ff7164');
  b.pair(()=>{
    oval(ink,12,47,4.2,6.6);
    oval(white,11,44,1.9);
    line('#214987',2.8,'M7 39 Q14 33 20 39');
    shape('#e3ffff','M0 59 Q6 51 19 59 Q27 63 27 55 Q36 62 27 69 Q17 75 0 64Z',2.4);
    oval('#679ee9',22,53,3,2);
  });
  oval('#158cd3',0,56,6,5,2.2);
  oval(ink,0,57,2.8,2.3);
  shape(metal(b,13,35),'M-30 14 L-11 21 H11 L30 14 L23 32 Q0 28 -23 32Z');
  b.pair(()=>{
    shape(pearl,'M0 28 L-2 10 Q-8 0 -14 9 Q-26 7 -20 18Z',2.3);
    line('#e57960',2,'M-13 10 L-7 20');
  });
  b.gem(0,25,8,'#9efaff');
  b.star(-1,23,6,white);
}


function wolf(b: Brush, step: number) {
  const { shape, line, oval, shade } = b;
  const fur = shade(7,66,white,'#829fcc','#e8f6ff');
  shape(fur,'M-9 71 Q-42 84 -49 51 L-53 68 L-49 65 Q-45 94 -16 89Z');
  walk(b,step,13,()=>{
    shape('#475274','M-8 79 L6 76 L11 94 H-8Z');
    oval(white,2,93,10,5.2,2.7);
    line('#6386ad',1.5,'M1 92 V96 M6 92 V96');
  });
  shape('#2659ac','M-19 47 L22 50 L32 89 L10 84 L0 91 L-22 82Z');
  for (const side of [-1,1]) b.group(23*side,71+step*3*side,0,()=>{
    shape('#86aade','M-3 -13 L11 -10 L9 10 L-6 11Z',2.5);
    line(gold,2.4,'M-5 1 L9 3');
    oval(fur,2,9,8,7,2.5);
  },side);
  shape(shade(50,80,'#439bff','#1a3b93'),'M-23 58 Q10 67 37 53 L32 64 L48 66 L19 79 L9 73 L0 84 L-19 70Z');
  line('#99f8ff',2,'M21 66 L33 61 M-15 65 L-5 71');
  shape(fur,'M-27 35 L-34 3 Q-20 5 -11 19 L-2 13 L-4 20 L11 17 Q22 5 34 3 L27 35 L36 43 L29 44 L34 55 L22 54 L23 62 L13 59 L0 71 L-13 59 L-23 62 L-22 54 L-34 55 L-29 44 L-36 43Z');
  b.pair(()=>{
    shape('#40446a','M16 21 L29 10 L24 31Z',2);
    shape('#7c98c6','M1 30 L20 25 L29 42 L20 39 L8 50 L0 43Z',0);
    shape('#44e7ff','M5 42 L21 36 L17 47 Q8 50 5 42Z',2.5);
    line(ink,2.4,'M12 41 L12 46');
    line(ink,2.9,'M4 41 L23 34');
  });
  line('#d05a54',2.2,'M-15 30 L-11 36 M-9 48 L-7 54');
  shape(white,'M0 42 L12 52 L7 60 L0 63 L-7 60 L-12 52Z',1.9);
  shape(ink,'M-6 50 Q0 47 6 50 L0 56Z',1.7);
  line(ink,1.7,'M-5 58 L0 56 L5 58');
  shape(metal(b,11,34),'M-18 18 L-7 22 L0 10 L7 22 L18 18 L13 29 L0 33 L-13 29Z',2);
  b.gem(0,25,5,'#1185f2');
  b.gem(13,70,6,ice);
}

// The crescent is behind the silver hair. The fan follows the wrist.
function moon(b: Brush, step: number) {
  const { shape, line, oval, shade } = b;
  const silk = shade(45,96,'#b9aaff','#41317e','#7060d8');
  const snow = shade(10,78,white,'#9db5f2','#efffff');
  b.group(0,0,step*.045,()=>{
    shape(shade(2,74,'#ffffc3','#ffbc45'),'M8 1 C-61 -2 -70 80 -8 91 Q27 96 46 58 C10 89 -58 32 8 1Z',2.9);
    line(white,2.7,'M-39 37 Q-35 16 -18 10');
    b.star(-39,60,7,ice,1.8);
    b.star(40,25,8,light,2);
  });
  shape(snow,'M-23 36 Q-39 6 -6 10 Q3 -4 18 4 Q36 11 25 29 C44 46 17 71 44 77 Q25 95 11 73 L-26 78 Q-38 54 -23 36Z');
  line('#658cd5',2,'M14 15 Q22 8 10 6 M26 39 Q22 67 31 75');
  shape(silk,'M-15 45 L15 45 L33 84 L17 81 L25 94 Q0 101 -25 94 L-16 79 L-31 83Z');
  b.pair(()=>{
    shape(ice,'M1 59 L9 64 L4 73 L13 94 L0 95Z',1.9);
    shape('#ffd3b6','M16 39 L36 31 Q34 46 19 49Z',2.1);
    oval(gold,28,47,2.8,4,1.7);
  });
  shape(shade(19,60,'#efa690','#ffedd3'),'M-21 26 H21 V44 Q19 58 0 61 Q-19 58 -21 44Z',2.5);
  b.pair(()=>{
    line('#452660',2.7,'M6 42 Q11 46 17 40');
    oval('#ffaca8',14,48,3,1.8);
  });
  line('#9f4853',1.8,'M-3 52 Q0 54 3 52');
  shape(snow,'M-19 36 Q-25 52 -15 63 Q-34 59 -27 32 Q-22 9 2 12 Q34 14 23 53 L15 59 Q22 45 16 32 L9 38 L11 27 Q2 38 -10 39 L-5 32Z',2.5);
  line('#8561c7',2.3,'M-21 22 Q-5 32 18 19');
  b.star(3,25,9,ice,2.4);
  b.group(-9,82+step*2,-.2+step*.06,()=>{
    shape(shade(-30,0,white,'#705bcd','#aff4ff'),'M0 0 L-27 -14 L-22 -23 L-13 -22 L-8 -29 L2 -26 L10 -30 L17 -22 L26 -20 L27 -12Z',2.5);
    line('#534397',1.8,'M-22 -23 L0 0 L-8 -28 M9 -29 L0 0 L24 -19');
    b.gem(0,0,5,'#3b8ef8');
  });
  b.star(26,60,6,white,2);
}

function bolt(b: Brush, step: number) {
  const { line, shape, oval, shade } = b;
  const red = shade(26,69,'#ff9653','#c42245','#fe4840');
  const storm = shade(3,65,'#7062ad','#211934','#46346f');
  walk(b,step,13,()=>{
    shape('#403675','M-11 76 H9 L12 93 L-9 95Z');
    oval(gold,2,94,11,4,2.6);
  });
  oval(ink,0,48,43,36,2);
  for (const side of [-1,1]) b.group(0,0,0,()=>{
    for (const [x,y] of [[34,23],[44,45],[38,68]]) {
      oval('#d14434',x,y,11.5,11.5,2.6);
      oval('#ffecb2',x,y,8.5,8.5,1.6);
      b.group(x,y,step*.25,()=>{
        shape('#512875','M-1 -5 Q8 -4 3 3 Q2 -1 -1 1 C-6 2 -6 -5 -1 -5 M0 5 Q-5 5 -5 0 Q-2 3 2 2 Q5 4 0 5Z',0);
      });
    }
  },side);
  shape(storm,'M-24 47 C-45 45 -35 32 -31 31 Q-44 9 -20 15 Q-15 2 -4 10 Q10 -4 19 11 Q37 6 31 24 Q47 41 25 47 L30 67 L22 83 L0 90 L-23 84 L-29 67Z');
  shape(red,'M-21 29 L0 20 L23 30 L35 34 L25 47 L20 60 L0 71 L-20 60 L-25 47 L-35 34Z');
  b.pair(()=>{
    shape(metal(b,1,31),'M10 25 Q19 20 17 1 Q35 17 22 32Z',2.7);
    line('#ae3e21',2,'M17 18 L24 16');
    shape(light,'M4 43 L20 36 L18 46 Q11 52 4 43Z',2.2);
    line(ink,3,'M3 42 L21 35');
    oval(ink,11,44,1.8,3);
    shape(white,'M9 59 L16 50 L14 61Z',1.6);
    b.fist(24,73+step*2,red);
  });
  shape(storm,'M-23 26 Q-19 13 -9 17 Q-3 6 5 15 Q21 12 22 28 Q18 36 9 31 Q-2 41 -9 30 Q-15 35 -23 26Z',2.5);
  shape(light,'M1 12 L-8 25 H-2 L-5 36 L9 20 L2 21 L8 12Z',1.7);
  line(ink,2.8,'M-8 57 Q0 52 8 57');
  line(gold,4,'M-19 70 L18 81 M-18 81 L17 70');
  b.gem(0,76,7,'#f63436');
  b.group(-32,70,step*.1,()=>{
    shape(light,'M1 -21 L-18 3 L-7 2 L-13 21 L9 -7 L-1 -4 L8 -21Z',2.5);
  });
}


function jade(b: Brush, step: number) {
  const { line, shape, oval, shade } = b;
  const emerald = shade(17,76,'#adff97','#007965','#28e4a0');
  // Four independently hinged wing panels with gold eyespots.
  b.pair(()=>{
    b.group(9,57,.09*step,()=>{
      const scale = b.shade(-43,26,'#c9ff64','#006d76','#13eaaf');
      shape(scale,'M0 4 Q10 -30 40 -43 Q48 -19 37 -4 Q31 6 0 9Z');
      shape(scale,'M0 1 Q38 -11 38 18 L28 14 L32 32 Q14 33 0 13Z');
      line('#006b6e',2,'M5 2 Q29 -10 39 -36 M6 5 Q24 12 30 28 M24 -15 L40 -14');
      line(white,2.6,'M9 -9 Q15 -22 34 -36');
      oval(ink,29,-19,8,10);
      oval(gold,29,-19,5,7);
      oval('#006780',30,-18,3,5);
      b.star(23,14,7,light,1.7);
    });
    shape('#115365','M7 74 Q19 81 19 95 L12 90 L4 84Z',2.3);
  });
  shape('#134363','M-13 44 H13 L14 69 L0 97 L-14 70Z');
  line(gold,2.5,'M-10 73 L0 79 L10 73 M-6 83 L0 86 L6 83');
  b.pair(()=>{
    b.group(16,64,step*.07,()=>{
      shape(emerald,'M-6 -16 Q18 -6 7 17 L-5 6Z',2.7);
      line(gold,2,'M-3 3 L9 7');
    });
    line(ink,3.4,'M9 29 Q17 4 30 5');
    oval(gold,29,6,4,5,2);
  });
  shape(shade(18,54,'#124054','#162139'),'M-22 34 L-16 49 L0 65 L16 49 L22 34 L0 20Z');
  b.pair(()=>{
    shape('#dcff56','M4 46 Q7 35 18 36 Q18 50 5 53Z',1.7);
    oval(white,12,42,2,3);
    shape(emerald,'M0 14 Q25 14 24 42 L16 35 L1 45Z');
    line(ice,2.3,'M7 20 Q15 21 18 28');
    shape(metal(b,38,65),'M19 46 Q19 58 5 61 L7 53Z',1.8);
  });
  shape(metal(b,1,45),'M0 2 L7 14 L6 24 L15 13 L12 27 L6 31 L0 48 L-6 31 L-12 27 L-15 13 L-6 24 L-7 14Z',2.5);
  b.gem(0,27,5,'#06da88');
  b.gem(0,66,8,'#11d9bc');
}

function sun(b: Brush, step: number) {
  const { line, shape, oval, shade } = b;
  const flame = shade(4,72,'#ffe836','#b8162d','#ff6d16');
  const fur = shade(20,67,'#ffed73','#f89822');
  const shine = metal(b,55,89);
  walk(b,step,13,()=>{
    oval('#c65d24',0,87,9,10,2.7);
    oval('#ffdb65',2,93,11,5.5,2.6);
    line('#904729',1.5,'M0 92 V96 M6 92 V96');
  });
  b.group(0,43,step*.04,()=>{
    oval('#ff9c1f',0,0,40,40,3);
    oval('#ef4729',0,0,36,36,2);
    for (let i=0;i<10;i++) b.group(0,0,Math.PI*i/5,()=>{
      shape(light,'M-5 -36 L0 -43 L5 -36 L0 -31Z',1.8);
    });
  });
  b.pair(()=>{
    shape('#a41a3c','M8 66 L31 53 L43 86 L26 82 L20 91 L4 84Z');
    shape(flame,'M0 12 L15 6 L20 19 L39 15 L34 32 L49 38 L36 50 L46 60 L29 62 L34 73 L12 72 L0 87Z',3.2);
    shape('#ffcf37','M18 21 L31 20 L25 34 L40 39 L26 47 L34 55 L20 54 L23 66 L7 61Z',0);
    oval('#ed8519',22,28,8.7,9,2.6);
    oval('#a63432',22,29,4,5);
    b.group(23,77,step*.1,()=>{
      oval('#ffe68a',1,4,8,8,2.6);
      shape(b.shade(-16,1,light,'#f58e14'),'M-11 1 Q-10 -17 2 -14 L14 -3 L11 4 L0 0Z',2.6);
      line(white,2,'M-5 -6 L1 -10 L6 -6');
    });
  });
  shape(shine,'M-18 67 L0 75 L18 67 L15 83 L0 90 L-15 83Z',2.6);
  b.gem(0,79,7,'#ff4016');
  shape(fur,'M-23 27 L0 19 L23 27 L21 43 L27 49 L17 52 Q14 65 0 67 Q-14 65 -17 52 L-27 49 L-21 43Z');
  b.pair(()=>{
    shape('#52223a','M5 39 L18 33 Q17 46 9 44Z',1.5);
    oval(light,12,39,2.3,3);
    line('#86342a',2.6,'M4 36 L18 31');
    oval('#fff5c4',6,52,8.5,6.4,1.7);
    line('#602238',1.7,'M15 50 L23 48 M15 53 L24 54');
  });
  shape('#832f35','M-6 45 Q0 42 6 45 L0 51Z',2);
  line('#843b35',1.8,'M-4 61 H4');
  shape(metal(b,3,30),'M-22 8 L-9 15 L0 1 L9 15 L22 8 L17 26 L0 31 L-17 26Z',2.7);
  b.gem(0,20,8,'#ff411c');
  b.star(0,20,6,white);
  b.star(-42,20,8,light,1.7);
  b.star(43,69,6,light,2);
}

function cosmos(b: Brush, step: number) {
  const { shape, line, oval, shade } = b;
  const midnight = shade(38,97,'#442a9d','#141b4c','#1c3d93');
  const mist = shade(13,83,'#77ddff','#7134d8','#8677ff');
  const ring = shade(46,84,ice,'#ff8bfc','#fffece');
  b.group(0,-2*Math.abs(step),0,()=>{
    shape(midnight,'M-21 35 Q-26 77 -43 91 L-15 85 L-20 96 L0 90 Q24 100 41 87 Q19 64 24 40Z');
    line('#9d73ff',3,'M-33 85 L-12 80 M14 88 L31 86');
    b.pair(()=>{
      shape(mist,'M14 41 Q24 38 33 48 L26 52 L33 63 L21 66 L14 55Z',2.6);
      b.star(38,50+step*4,8,ice,2);
      b.star(48,61-step*2,3.6,white);
    });
    oval('#121039',0,44,23,21,2.7);
    b.pair(()=>{
      oval('#5b49e3',10,47,5,8);
      oval('#8efbff',10,47,3.5,6.5);
      oval(white,10,45,2,3);
    });
    // A folded celestial hat with a constellation stitched into the peak.
    shape(shade(0,47,'#986afa','#392582','#5353ca'),'M-25 30 Q-13 -5 17 2 L35 14 L18 13 L24 26 Q40 27 46 34 Q36 42 21 39 Q-5 33 -28 45 Q-42 47 -46 40 Q-42 35 -25 30Z',3.3);
    line('#8cffff',2,'M-38 40 Q0 24 39 34');
    shape(metal(b,14,32),'M-22 20 L-14 25 L-4 14 L4 22 L16 16 L24 27 Q1 26 -26 34Z',2.2);
    shape('#36e6ff','M-4 12 L3 22 L-4 32 L-11 22Z',2);
    line('#ddbeff',1.5,'M0 10 L8 13 L15 7 L26 11');
    b.star(15,7,4,white);
    line(gold,1.6,'M34 13 L37 19');
    b.star(37,20,7,light,2);
    b.group(0,71+step*2,-.35+step*.1,()=>{
      oval(ring,0,0,32,8,2.6);
      oval(b.shade(-16,15,ice,'#7846e7','#3292fa'),0,0,16.5,16.5,2.8);
      shape('#adedf7','M-14 -4 Q-7 -16 11 -10 Q2 -11 -14 -4Z',0);
      shape(ring,'M-32 0 Q-9 9 32 0 Q23 12 -3 11 Q-31 10 -32 0Z',1.8);
      b.star(-7,-7,6,white);
      oval('#ff9de7',25,-7,4,4,1.8);
    });
    b.pair(()=>b.fist(21,75+step*2,'#7d63e2'));
  });
  b.star(-34,16+step*2,7,ice,1.7);
  b.star(-42,26,3,white);
}

export const royalArt = {
  pine, stone, plume, amethyst, harvest, tide, wolf, moon, bolt, jade, sun, cosmos,
} satisfies Record<Exclude<King['id'], 'heart'>, (b: Brush, step: number) => void>;

