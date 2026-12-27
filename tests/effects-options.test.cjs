const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const NEW_MOTIONS = ['flip', 'shake', 'zoom', 'slide', 'twist', 'blink', 'drift', 'heartbeat'];
const NEW_TRAILS = ['sparks', 'ribbon', 'notes', 'pixels', 'crystal', 'ink', 'hearts', 'smoke'];
const NEW_SKYS = ['aurora', 'bubbles', 'fireworks', 'matrix', 'nebula', 'ripples', 'beams', 'confetti'];

function effectsFixture({ reduceMotion = false } = {}) {
  const gradient = { addColorStop() {} };
  let draws = 0;
  const ctx = {
    setTransform() {}, clearRect() { draws++; }, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {},
    arc() {}, ellipse() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, fillRect() {},
    closePath() {}, quadraticCurveTo() {}, bezierCurveTo() {}, fillText() {},
    createLinearGradient: () => gradient, createRadialGradient: () => gradient
  };
  const root = { dataset: { fx: 'on', skin: 'aurora', trail: 'stardust', sky: 'none' } };
  const weatherScene = { hidden: true, dataset: {} };
  const elements = new Map([
    ['fx-canvas', { width: 0, height: 0, getContext: () => ctx }],
    ['weatherScene', weatherScene]
  ]);
  const element = id => elements.get(id) || { value: '', textContent: '', addEventListener() {} };
  const context = vm.createContext({
    console,
    document: { documentElement: root, getElementById: element },
    window: { devicePixelRatio: 1, addEventListener() {}, dispatchEvent() {} },
    bookmarkStorage: { getItem: () => null, setItem() {} },
    matchMedia: query => ({ matches: query.includes('prefers-reduced-motion') && reduceMotion, addEventListener() {} }),
    innerWidth: 960, innerHeight: 640,
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: callback => { callback(); return 1; }, clearTimeout() {},
    Date
  });
  const js = file => fs.readFileSync(path.join(__dirname, '../web/js', file), 'utf8');
  vm.runInContext(js('config.js'), context, { filename: 'config.js' });
  vm.runInContext(js('effects.js'), context, { filename: 'effects.js' });
  return { run: code => vm.runInContext(code, context), root, draws: () => draws, context };
}

test('三类特效各新增八项并保留关闭选项', () => {
  const app = effectsFixture();
  assert.deepEqual(Array.from(app.run('MOTIONS.map(x => x.id)')).slice(-9), [...NEW_MOTIONS, 'still']);
  assert.deepEqual(Array.from(app.run('TRAILS.map(x => x.id)')).slice(-9), [...NEW_TRAILS, 'none']);
  assert.deepEqual(Array.from(app.run('SKYS.map(x => x.id)')).slice(-9), [...NEW_SKYS, 'none']);
  assert.equal(app.run('MOTIONS.length + TRAILS.length + SKYS.length'), 48);
});

test('页面开关开启时所有动画不再被系统减少动态效果拆分门控', () => {
  const app = effectsFixture({ reduceMotion: true });
  assert.equal(app.run('motionOk()'), true);
  app.root.dataset.fx = 'off';
  assert.equal(app.run('motionOk()'), false);
});

test('八种新鼠标拖尾都能生成并完成首帧绘制', () => {
  const hostRandom = Math.random;
  const app = effectsFixture();
  app.run('Math.random = () => 0.1');
  assert.equal(Math.random, hostRandom);
  for (const id of NEW_TRAILS) {
    app.root.dataset.trail = id;
    assert.equal(app.run('starTrail.length = 0; spawnTrail(120, 90); starTrail[0] && starTrail[0].kind'), id);
    assert.doesNotThrow(() => app.run('skyType = null; skyRunning = true; skyLast = 0; skyFrame(16.7)'));
  }
});

test('未知拖尾类型不会静默降级成星尘', () => {
  const app = effectsFixture();
  app.root.dataset.trail = 'unknown';
  assert.equal(app.run('spawnTrail(120, 90)'), false);
  assert.equal(app.run('starTrail.length'), 0);
});

test('八种新背景都能创建粒子并完成首帧绘制', () => {
  const app = effectsFixture();
  for (const id of NEW_SKYS) {
    app.root.dataset.sky = id;
    assert.doesNotThrow(() => app.run(`skyType = ${JSON.stringify(id)}; skyPopulate(); skyRunning = true; skyLast = 0; skyFrame(16.7)`));
    assert.ok(app.run('skyDrops.length') > 0, id + ' should create particles');
  }
});

test('极光沿光带宽度渐隐，不再出现硬边描线，大小和数量可调', () => {
  const app = effectsFixture();
  const ctx = app.run('fxCtx');
  const gradients = [], scales = [];
  ctx.stroke = () => assert.fail('粗描边会在浅色背景上形成横条');
  ctx.createRadialGradient = () => {
    const stops = [];
    gradients.push(stops);
    return { addColorStop: (at, color) => stops.push([at, color]) };
  };
  ctx.scale = (x, y) => scales.push([x, y]);
  app.run('Math.random = () => .5; skyType = "aurora"; skyRunning = true; skyPopulate(); skyFrame(16)');
  assert.equal(gradients.length, 7);
  for (const stops of gradients) {
    assert.equal(stops[0][0], 0);
    assert.equal(stops.at(-1)[0], 1);
    assert.match(stops.at(-1)[1], /, 0\)$/);
  }
  assert.equal(scales.length, 7);
  const radius = scales[0][1];
  app.run('skyFrame(60)');
  assert.equal(gradients.length, 7, '动画帧复用渐变');
  app.run('setSkySize(2, true)');
  gradients.length = scales.length = 0;
  app.run('setSkyCount(2, true); skyFrame(100)');
  assert.equal(gradients.length, 14);
  assert.equal(scales[0][1], radius * 2);
});

test('极光随窗口宽高缩放，光带留在视口内且不重建渐变', () => {
  const app = effectsFixture();
  const centers = [];
  const ctx = app.run('fxCtx');
  ctx.translate = (x, y) => centers.push([x, y]);
  ctx.createRadialGradient = () => ({ addColorStop() {} });
  app.run('Math.random = () => .5; innerWidth = 2560; innerHeight = 1440; skyType = "aurora"; skyRunning = true; skyPopulate()');
  const gradients = Array.from(app.run('skyDrops'), d => d.gradient);
  for (const [width, height, time] of [[2560, 1440, 16], [390, 667, 60], [568, 320, 110], [1920, 1080, 155]]) {
    Object.assign(app.context, { innerWidth: width, innerHeight: height, time });
    centers.length = 0;
    app.run('fxResize(); skyFrame(time)');
    assert.equal(centers.length, gradients.length);
    const drops = app.run('skyDrops');
    for (const [index, [x, y]] of centers.entries()) {
      assert.ok(x > 0 && x < width && y > 0 && y < height, [width, height, x, y].join(', '));
      assert.equal(drops[index].gradient, gradients[index]);
    }
  }
});

test('失焦时保留天气和画布，恢复焦点复用原粒子，暂停期间仍能关闭特效', () => {
  const app = effectsFixture();
  const data = app.root.dataset;
  data.sky = 'auto';
  app.run('currentWeatherCode = 63; syncParticles(); skyFrame(16); const previousDrops = skyDrops');
  const frames = app.draws();
  data.idle = 'on';
  app.run('syncParticles()');
  assert.equal(app.run('weatherScene.hidden'), false);
  assert.equal(data.weatherScene, 'rain');
  assert.equal(app.run('skyRaf'), 0);
  assert.equal(app.draws(), frames);
  data.idle = 'off';
  assert.ok(app.run('syncParticles(); skyRunning && skyRaf && previousDrops === skyDrops'));
  data.idle = 'on';
  app.run('syncParticles()');
  data.power = 'on';
  assert.ok(app.run('syncParticles(); weatherScene.hidden && !skyRunning && !skyDrops.length'));
  assert.ok(app.draws() > frames);
});

test('新图标动效同时具有列表预览与书签卡片动画规则', () => {
  const previews = vm.runInNewContext(script('appearance-art.js') + '\nappearanceArt');
  const appearanceCss = fs.readFileSync(path.join(__dirname, '../web/css/appearance.css'), 'utf8');
  const motionCss = fs.readFileSync(path.join(__dirname, '../web/css/motion.css'), 'utf8');
  for (const id of NEW_MOTIONS) {
    assert.match(previews.choice('motion', id), /class="motion-anim /);
    assert.match(motionCss, new RegExp('data-motion="' + id + '"'));
  }
  for (const preview of ['flip', 'jitter', 'focus', 'glide', 'twist', 'flash', 'drift', 'heart']) {
    assert.match(appearanceCss, new RegExp('motion-' + preview));
  }
});

const script = file => fs.readFileSync(path.join(__dirname, '../web/js', file), 'utf8');

function bootstrapFx({ reduceMotion, stored }) {
  const storage = new Map(stored ? [['bm-fx', stored]] : []);
  const root = { dataset: { fx: 'on' } };
  const context = vm.createContext({
    URL, location: { href: 'http://127.0.0.1:8765/index.html' }, history: { replaceState() {} },
    bookmarkStorage: { getItem: key => storage.get(key) ?? null },
    matchMedia: query => ({ matches: query.includes('prefers-reduced-motion') && reduceMotion }),
    document: { documentElement: root, createElement: () => ({}), head: { appendChild() {} } }
  });
  vm.runInContext(script('bootstrap.js'), context, { filename: 'bootstrap.js' });
  return root.dataset.fx;
}

test('系统要求减少动态效果且未手动选择时默认关闭，手动选择始终优先', () => {
  assert.equal(bootstrapFx({ reduceMotion: true }), 'off');
  assert.equal(bootstrapFx({ reduceMotion: false }), 'on');
  assert.equal(bootstrapFx({ reduceMotion: true, stored: 'on' }), 'on');
  assert.equal(bootstrapFx({ reduceMotion: false, stored: 'off' }), 'off');
});

function fxChoice({ stored, fx = 'on' } = {}) {
  const storage = new Map(stored ? [['bm-fx', stored]] : []);
  const handlers = new Map();
  let mediaChange;
  const root = { dataset: { fx } };
  const context = vm.createContext({
    Event: class { constructor(type) { this.type = type; } },
    window: { addEventListener() {}, dispatchEvent() {} },
    document: {
      documentElement: root, querySelector: () => null,
      getElementById: id => ({ innerHTML: '', querySelectorAll: () => [], addEventListener: (type, callback) => handlers.set(id + ':' + type, callback) })
    },
    bookmarkStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    matchMedia: () => ({ matches: false, addEventListener: (type, callback) => { mediaChange = callback; } })
  });
  for (const file of ['config.js', 'appearance-art.js', 'appearance.js']) vm.runInContext(script(file), context, { filename: file });
  vm.runInContext('setupChoice(FX, "fx", "fxChoices")', context);
  return {
    storage, root,
    choose: value => handlers.get('fxChoices:click')({ target: { closest: () => ({ dataset: { value } }) } }),
    setReducedMotion: matches => mediaChange({ matches })
  };
}

test('加载时不把默认值写入本地存储，系统设置变化后仍能跟随；点击选择才保存', () => {
  const app = fxChoice({ fx: 'off' });
  assert.equal(app.root.dataset.fx, 'off');
  assert.equal(app.storage.has('bm-fx'), false);
  app.setReducedMotion(false);
  assert.equal(app.root.dataset.fx, 'on');
  app.setReducedMotion(true);
  assert.equal(app.root.dataset.fx, 'off');
  assert.equal(app.storage.has('bm-fx'), false);
  app.choose('on');
  assert.equal(app.root.dataset.fx, 'on');
  assert.equal(app.storage.get('bm-fx'), 'on');
  app.setReducedMotion(true);
  assert.equal(app.root.dataset.fx, 'on', '手动选择后不再受系统设置变化影响');
  const legacy = fxChoice({ stored: 'broken' });
  assert.equal(legacy.root.dataset.fx, 'on', '无效旧值仍使用可显示的选项');
  assert.equal(legacy.storage.get('bm-fx'), 'broken', '加载不覆盖原值，留给迁移和导出');
  legacy.choose('off');
  assert.equal(legacy.storage.get('bm-fx'), 'off', '用户选择后才替换无效旧值');
});

test('高刷屏幕上背景最多每秒绘制 60 帧，慢速环境特效和后台窗口 30 帧', () => {
  const frames = (sky, focused, hz) => {
    const app = effectsFixture();
    app.context.document.hasFocus = () => focused;
    app.run(`skyType = ${JSON.stringify(sky)}; skyPopulate(); skyRunning = true; skyLast = 0`);
    for (let i = 1; i <= hz; i++) app.run(`skyFrame(${(i * 1000 / hz).toFixed(3)})`);
    return app.draws();
  };
  assert.ok(Math.abs(frames('rain', true, 144) - 60) <= 2, 'rain at 144 Hz: ' + frames('rain', true, 144));
  assert.ok(Math.abs(frames('rain', true, 60) - 60) <= 1, '60 Hz 屏幕不丢帧');
  assert.ok(Math.abs(frames('stars', true, 120) - 30) <= 2);
  assert.ok(Math.abs(frames('rain', false, 120) - 30) <= 2);
});
