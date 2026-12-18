// Use the shipped simulation. Replace browser drawing and audio at the module boundary.
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `
      export { ROCK_RADIUS, PARRY_RADIUS } from './src/game/legion';
      export { Game } from './src/game/game';
      export { boosts, defaultSave, loadSave, persist, trainCamp, addScore } from './src/game/save';
      export { KINGS, summon, spendShards, kingBonus } from './src/game/kings';
      export { UPGRADES, TRAINING, GROUPS, CAMP_GROUPS } from './src/game/config';
      export * as progression from './src/game/progression';
    `,
    resolveDir: process.cwd(),
  },
  format: 'esm',
  bundle: true,
  write: false,
  plugins: [{
    name: 'headless',
    setup(builder) {
      builder.onLoad({ filter: /[\\/](characters|world|audio)\.ts$/ }, () => ({
        contents: [
          'const noop = () => {};',
          'export const audio = new Proxy({}, { get: () => noop });',
          'export const warmSprites = noop, drawUnitSprite = noop, drawGate = noop,',
          '  inkText = noop, drawBackground = noop, softShadow = noop;',
        ].join('\n'),
      }));
    },
  }],
});
const { Game, boosts, defaultSave, loadSave, persist, trainCamp, addScore, KINGS, summon, spendShards, kingBonus, UPGRADES, TRAINING, GROUPS, CAMP_GROUPS, ROCK_RADIUS, PARRY_RADIUS, progression } = await import('data:text/javascript;base64,' +
  Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

const noop = () => {};
export const keys = new Map();
globalThis.HTMLInputElement = class {};
globalThis.window = { addEventListener: (name, fn) => keys.set(name, fn) };
globalThis.requestAnimationFrame = globalThis.cancelAnimationFrame = noop;

export function start(tactic = 'guard', seed = 42, size = { width: 390, height: 844 }) {
  const save = defaultSave();
  const listeners = new Map();
  const canvas = {
    getContext: () => ({ setTransform: noop }),
    getBoundingClientRect: () => ({ ...size, left: 0, top: 0 }),
    addEventListener: (name, fn) => listeners.set(name, fn),
  };
  const game = new Game(canvas, save, boosts(save), {
    hud: noop, boss: noop, toast: noop, reward: noop,
    gameOver: result => game.result = result,
  });
  game.render = noop;
  game.firePointer = (name, pointerId, clientX) => listeners.get(name)({ pointerId, clientX, button: 0 });
  game.setTactic(tactic);
  game.startRun(seed);
  return game;
}

export { ROCK_RADIUS, PARRY_RADIUS, boosts, defaultSave, loadSave, persist, trainCamp, addScore, KINGS, summon, spendShards, kingBonus, UPGRADES, TRAINING, GROUPS, CAMP_GROUPS, progression };
