const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function fixture(stored = {}, dockIcon = false) {
  const iconRequests = [];
  const storage = new Map(Object.entries(stored));
  let storageFails = false;
  let renderCount = 0;
  let populationCount = 0;
  let activeElement = null;
  const events = [];
  const elements = new Map();
  const summaries = new Map();
  const media = new Map();
  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase(); this.children = []; this.listeners = {};
      this.attributes = {}; this.dataset = {}; this.textContent = ''; this.value = '';
      this.className = ''; this.hidden = true; this.classList = { toggle() {} };
      this.style = { setProperty() {} }; this._html = ''; this.queries = {};
    }
    set innerHTML(html) {
      this._html = html;
      if (this.className.includes('appearance-presets-section')) {
        for (const selector of ['form', 'input', 'ul', '.sync-status']) this.queries[selector] = new Element(selector);
        this.queries.form.queries.button = new Element('button');
      } else {
        this.children = [...html.matchAll(/data-value="([^"]+)" aria-pressed="(true|false)"/g)].map(match => {
          const choice = new Element('button');
          choice.dataset.value = match[1];
          choice.setAttribute('aria-pressed', match[2]);
          return choice;
        });
      }
    }
    insertAdjacentHTML(position, value) {
      assert.equal(position, 'afterbegin');
      this.innerHTML = value + this.innerHTML;
    }
    get innerHTML() { return this._html; }
    append(...children) { this.children.push(...children); }
    insertBefore(child, ref) {
      if (ref === null) this.append(child);
      else this.children.splice(this.children.indexOf(ref), 0, child);
    }
    replaceChildren(...children) { this.children = children; }
    setAttribute(key, value) { this.attributes[key] = value; }
    getAttribute(key) { return this.attributes[key] ?? null; }
    querySelector(selector) {
      const setting = selector.match(/^\[data-setting(-panel)?="([^"]+)"\]$/);
      if (setting) return this.querySelectorAll(setting[1] ? '[data-setting-panel]' : '[data-setting]').find(child => child.dataset[setting[1] ? 'settingPanel' : 'setting'] === setting[2]) || null;
      return this.queries[selector] || this.querySelectorAll(selector)[0] || null;
    }
    querySelectorAll(selector) {
      if (selector === '.choice') return this.children;
      return this.children.flatMap(child => [...(child.tagName.toLowerCase() === selector || (selector === '[data-setting]' && child.dataset.setting) || (selector === '[data-setting-panel]' && child.dataset.settingPanel) ? [child] : []), ...child.querySelectorAll(selector)]);
    }
    closest(selector) { return selector === '[data-setting]' && this.dataset.setting ? this : null; }
    contains(child) { return child === this || this.children.some(item => item.contains(child)); }
    addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); }
    fire(type, event = {}) { for (const listener of this.listeners[type] || []) listener({ preventDefault() {}, ...event }); }
    focus() { activeElement = this; }
    click() { this.fire('click'); }
  }
  const element = id => {
    if (!elements.has(id)) elements.set(id, new Element());
    return elements.get(id);
  };
  const root = new Element();
  root.dataset = { skin: 'aurora', icon: 'logo', layout: 'classic', motion: 'float', trail: 'stardust', sky: 'auto', fx: 'on', focus: 'off' };
  const body = new Element('body');
  const appearanceBody = new Element();
  const html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');
  for (const [, key, content] of html.matchAll(/<button [^>]*data-setting="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)) {
    const button = new Element('button');
    button.dataset.setting = key;
    button.innerHTML = content;
    element('appearanceCategories').append(button);
  }
  element('appearancePanel').append(appearanceBody);
  element('appearancePanel').queries['.appearance-body'] = appearanceBody;
  for (const [, key] of html.matchAll(/<section [^>]*data-setting-panel="([^"]+)"/g)) {
    const group = new Element('section');
    group.dataset.settingPanel = key;
    if (html.includes(`id="${key}Choices"`)) group.append(element(key + 'Choices'));
    appearanceBody.append(group);
  }
  const localStorage = {
    getItem: key => { if (storageFails) throw new Error('unavailable'); return storage.get(key) ?? null; },
    setItem: (key, value) => { if (storageFails) throw new Error('quota'); storage.set(key, String(value)); },
    removeItem: key => { if (storageFails) throw new Error('unavailable'); storage.delete(key); }
  };
  const bookmarkStorage = vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '../web/js/preferences.js'), 'utf8') + '\nbookmarkStorage',
    { localStorage, TextEncoder, Event: class {}, location: { protocol: 'file:' },
      window: { addEventListener() {}, dispatchEvent() {} }, document: { addEventListener() {} } });
  const context = vm.createContext({
    console, Event: class { constructor(type) { this.type = type; } },
    bookmarkStorage,
    fetch: (url, options) => {
      if (url.startsWith('/__icon?')) iconRequests.push([options.method, url]);
      return Promise.resolve();
    },
    setTimeout: callback => { callback(); return 1; }, clearTimeout() {},
    window: {
      BOOKMARK_PREFERENCES: { dockIcon, faviconVersions: { aurora: 'a1', snow: 's2', celadon: 'c3' } },
      addEventListener() {}, dispatchEvent: event => events.push(event.type)
    },
    document: {
      documentElement: root, body, head: { appendChild: child => elements.set(child.id, child) },
      getElementById: element, createElement: tag => new Element(tag), addEventListener() {},
      querySelector: selector => {
        if (!summaries.has(selector)) summaries.set(selector, new Element());
        return summaries.get(selector);
      }
    },
    matchMedia: query => {
      if (!media.has(query)) media.set(query, { matches: false, listeners: [], addEventListener(type, listener) { this.listeners.push(listener); } });
      return media.get(query);
    },
    render: () => renderCount++, skyPopulate: () => populationCount++
  });
  const run = code => vm.runInContext(code, context);
  for (const file of ['bootstrap.js', 'config.js', 'library.js', 'appearance-art.js', 'appearance.js', 'appearance-presets.js']) run(fs.readFileSync(path.join(__dirname, '../web/js', file), 'utf8'));
  run(`let trailScale = 1, skyScale = 1, skyCount = 1;
    function setTrailSize(value) { trailScale = value; }
    function setSkySize(value) { skyScale = value; }
    function setSkyCount(value) { skyCount = value; }
    initAppearance(); initLayoutDensity(); initAppearancePresets();`);
  element('focusPreset').queries.span = new Element('span');
  const section = appearanceBody.querySelector('[data-setting-panel="presets"]');
  const input = section.querySelector('input');
  const form = section.querySelector('form');
  const list = section.querySelector('ul');
  const status = section.querySelector('.sync-status');
  const trigger = element('appearanceCategories').querySelector('[data-setting="presets"]');
  const open = () => {
    run('setAppearanceOpen(true)');
    trigger.click();
    element('appearanceCategories').fire('click', { target: trigger });
  };
  const save = name => { input.value = name; form.fire('submit'); };
  return {
    run, root, storage, events, elements, section, trigger, list, input, form, status, open, save, iconRequests,
    snapshot: () => JSON.parse(run('JSON.stringify(captureAppearanceSnapshot())')),
    setSnapshot: value => { context.nextSnapshot = value; return run('applyAppearanceSnapshot(nextSnapshot)'); },
    action: (row, index) => list.children[row].children[1].children[index].click(),
    failStorage: () => { storageFails = true; },
    activeElement: () => activeElement,
    setMedia: (query, matches) => { const mq = media.get(query); mq.matches = matches; mq.listeners.forEach(listener => listener({ matches })); },
    renderCount: () => renderCount, populationCount: () => populationCount
  };
}

test('外观预览只在首次打开对应弹框时创建，沿用当前选择并复用已生成的按钮', () => {
  const app = fixture({ 'bm-motion': 'bounce' });
  const motion = app.elements.get('motionChoices');
  assert.equal(app.root.dataset.motion, 'bounce');
  app.run('setAppearanceOpen(true)');
  for (const [id, element] of app.elements) {
    if (id.endsWith('Choices')) assert.equal(element.children.length, 0, id);
  }
  app.run('showAppearanceSection("motion", false)');
  assert.equal(motion.children.length, 16);
  assert.equal(app.elements.get('trailChoices').children.length, 0);
  const selected = () => motion.children.filter(button => button.getAttribute('aria-pressed') === 'true');
  assert.equal(selected()[0].dataset.value, 'bounce');
  const pulse = motion.children.find(button => button.dataset.value === 'pulse');
  app.run('showAppearanceSection("trail"); appearanceChoices.motion.apply("pulse"); showAppearanceSection("motion")');
  assert.equal(selected().length, 1);
  assert.equal(selected()[0], pulse);
});

test('macOS 安装版首次打开、系统深浅色切换和应用方案时同步 Dock 图标', () => {
  assert.deepEqual(fixture().iconRequests, []);
  const app = fixture({ 'bm-skin': 'auto' }, true);
  app.run('showAppearanceSection("skin")');
  const previews = app.elements.get('skinChoices').innerHTML;
  assert.match(previews, /<img src="\/__favicon\?skin=celadon&v=c3&preview=128" loading="lazy" alt="">/);
  assert.equal(app.run('window.devicePixelRatio = 3; themePreviewUrl("celadon")'), '/__favicon?skin=celadon&v=c3&preview=256');
  assert.doesNotMatch(previews, /__favicon\?skin=auto/);
  const fav = app.elements.get('fav');
  assert.equal(fav.href, '/__favicon?skin=aurora&v=a1');
  app.setMedia('(prefers-color-scheme: light)', true);
  assert.equal(fav.href, '/__favicon?skin=snow&v=s2');
  app.setSnapshot({ ...app.snapshot(), skin: 'celadon' });
  assert.equal(fav.href, '/__favicon?skin=celadon&v=c3');
  assert.deepEqual(app.iconRequests, ['aurora', 'snow', 'celadon'].map(skin => ['POST', '/__icon?skin=' + skin]));
});

function advancedFixture() {
  const app = fixture();
  app.run(fs.readFileSync(path.join(__dirname, '../web/js/advanced.js'), 'utf8'));
  app.run(`
    function readJson() { return {}; }
    function setInterval() {}
    document.hasFocus = () => true;
    initAdvanced();
  `);
  return app;
}

test('本地壁纸排在倒数第二位，位于外观方案与高级设置之间', () => {
  const order = advancedFixture().elements.get('appearanceCategories').children.map(button => button.dataset.setting);
  assert.deepEqual(order.slice(-3), ['presets', 'wallpaper', 'advanced']);
});

test('每个外观分类的图标都有悬停循环动画', () => {
  const css = fs.readFileSync(path.join(__dirname, '../web/css/appearance.css'), 'utf8');
  const loops = [...css.matchAll(/\.appearance-category:hover \.(art-[\w-]+)\s*\{[^}]*animation:\s*([\w-]+)[^}]*\binfinite\b/g)];
  for (const button of advancedFixture().elements.get('appearanceCategories').children) {
    const classes = [...button.innerHTML.matchAll(/class="([^"]+)"/g)].flatMap(match => match[1].split(/\s+/));
    assert.ok(loops.some(([, name, animation]) => classes.includes(name) && css.includes('@keyframes ' + animation)),
      button.dataset.setting);
  }
});

test('外观菜单与每个选项使用独立图形，渐变和剪裁不会引用其他弹框的资源', () => {
  const app = advancedFixture();
  const ids = new Set();
  const check = markup => {
    assert.match(markup, /<svg [^>]*viewBox="0 0 \d+ \d+"[^>]*aria-hidden="true"/);
    assert.doesNotMatch(markup, /undefined|<text\b|<image\b|url\(#paint\)/);
    const local = [...markup.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
    for (const id of local) {
      assert.ok(!ids.has(id), id);
      ids.add(id);
    }
    for (const [, ref] of markup.matchAll(/url\(#([^)]+)\)/g)) assert.ok(local.includes(ref), ref);
  };
  const categories = app.elements.get('appearanceCategories').children;
  assert.equal(categories.length, 10);
  for (const button of categories) {
    const art = button.innerHTML.match(/<span class="appearance-art"[^>]*>([\s\S]*?)<\/span>/);
    assert.ok(art, button.dataset.setting);
    check(art[1]);
  }
  check(app.run('appearanceArt.choice("skin", "auto")'));
  for (const [key, options] of Object.entries({icon: 'ICONS', layout: 'LAYOUTS', motion: 'MOTIONS', trail: 'TRAILS', sky: 'SKYS', fx: 'FX'})) {
    const previews = app.run(`${options}.map(item => appearanceArt.choice("${key}", item.id))`);
    for (const markup of previews) check(markup);
    assert.equal(new Set(previews.map(s => s.replaceAll(/appearance-[\w-]+/g, 'paint'))).size, previews.length, key);
  }
});

test('方案显示保存时的主题图标，切换页面主题不改变原方案', () => {
  const app = fixture({ 'bm-skin': 'celadon' });
  app.open();
  app.save('瓷');
  app.run('appearanceChoices.skin.apply("snow")');
  assert.equal(app.list.children[0].children[0].querySelector('img').src, '/__favicon?skin=celadon&v=c3&preview=128');
});

test('初始化外观和密度只读取配置，不将默认值写回本地文件', () => {
  const app = fixture();
  assert.equal(app.storage.size, 0);
  app.elements.get('layoutDensityIn').click();
  assert.equal(app.storage.get('bm-card-density'), '110');
});

test('外观方案复用设置面板，悬停不抢焦点，点击聚焦输入，关闭返回入口', () => {
  const app = fixture();
  const panel = app.elements.get('appearancePanel');
  const categories = app.elements.get('appearanceCategories');
  app.run('setAppearanceOpen(true)');
  const focusBeforeHover = app.activeElement();
  const event = { target: app.trigger, pointerType: 'mouse', relatedTarget: null };
  app.trigger.fire('pointerover', event);
  categories.fire('pointerover', event);
  assert.equal(panel.hidden, false);
  assert.equal(app.section.hidden, false);
  assert.equal(app.section.tagName, 'SECTION');
  assert.equal(app.trigger.getAttribute('aria-controls'), 'appearancePanel');
  assert.equal(app.trigger.getAttribute('aria-expanded'), 'true');
  assert.equal(app.elements.get('appearanceTitle').textContent, '外观方案');
  assert.equal(app.activeElement(), focusBeforeHover);
  app.trigger.click();
  categories.fire('click', { target: app.trigger });
  assert.equal(app.activeElement(), app.input);
  app.elements.get('appearanceClose').click();
  assert.equal(panel.hidden, true);
  assert.equal(app.section.hidden, true);
  assert.equal(app.trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(app.elements.get('appearanceMenu').hidden, false);
  assert.equal(app.activeElement(), app.trigger);
  app.open();
  app.run('setAppearanceOpen(false)');
  assert.equal(panel.hidden, true);
  assert.equal(app.elements.get('appearanceMenu').hidden, true);
});

test('外观方案保存自动主题原值并保留系统动态效果偏好，仅读取外观字段', () => {
  const app = fixture({ 'bm-skin': 'auto', 'bm-pins': '["private"]', 'bm-folder': '私人分类' });
  const snapshot = app.snapshot();
  assert.equal(snapshot.skin, 'auto');
  assert.equal(snapshot.fxFollowsSystem, true);
  assert.deepEqual(Object.keys(snapshot).sort(), ['skin', 'icon', 'layout', 'motion', 'trail', 'sky', 'fx', 'fxFollowsSystem', 'density', 'focus', 'trailSize', 'skySize', 'skyCount'].sort());
  app.open(); app.save('常用');
  const saved = JSON.parse(app.storage.get('bm-appearance-presets'));
  assert.deepEqual(saved, [{ name: '常用', settings: snapshot }]);
  assert.equal(app.storage.get('bm-pins'), '["private"]');
  assert.equal(app.storage.get('bm-folder'), '私人分类');
});

test('应用方案同步控制器、密度、特效参数和专注按钮，并重新绘制布局', () => {
  const app = fixture();
  const expected = { ...app.snapshot(), skin: 'celadon', layout: 'table', icon: 'letter', density: 70, trailSize: 1.8, skySize: 2, skyCount: 1.25, focus: 'on', fx: 'off', fxFollowsSystem: false };
  assert.equal(app.setSnapshot(expected), true);
  assert.deepEqual(app.snapshot(), expected);
  assert.equal(app.elements.get('focusPreset').attributes['aria-pressed'], 'true');
  assert.equal(app.elements.get('layoutDensityReset').textContent, '70%');
  app.run('showAppearanceSection("layout")');
  const tableChoice = app.elements.get('layoutChoices').children.find(button => button.dataset.value === 'table');
  assert.equal(tableChoice.attributes['aria-pressed'], 'true');
  assert.equal(app.storage.get('bm-card-density'), '70');
  assert.equal(app.storage.get('bm-sky-count'), '1.25');
  assert.equal(app.renderCount(), 1);
  assert.ok(app.populationCount() > 0);
  assert.equal(app.events.at(-1), 'bm-fx');
  app.elements.get('layoutDensityIn').click();
  assert.equal(app.snapshot().density, 80, '应用后现有加减按钮继续使用新值');
});

test('方案可以恢复自动配色和系统动态效果跟随，之后手动选择仍优先', () => {
  const app = fixture({ 'bm-fx': 'on', 'bm-skin': 'snow' });
  app.setMedia('(prefers-reduced-motion: reduce)', true);
  app.setSnapshot({ ...app.snapshot(), skin: 'auto', fxFollowsSystem: true });
  assert.equal(app.root.dataset.fx, 'off');
  assert.equal(app.storage.has('bm-fx'), false);
  app.setMedia('(prefers-color-scheme: light)', true);
  assert.equal(app.root.dataset.skin, 'snow');
  assert.equal(app.snapshot().skin, 'auto');
  app.setMedia('(prefers-reduced-motion: reduce)', false);
  assert.equal(app.root.dataset.fx, 'on');
  app.elements.get('fxChoices').fire('click', { target: { closest: () => ({ dataset: { value: 'off' } }) } });
  app.setMedia('(prefers-reduced-motion: reduce)', false);
  assert.equal(app.root.dataset.fx, 'off');
  assert.equal(app.snapshot().fxFollowsSystem, false);
});

test('方案写入失败时高级设置保留未保存提示，成功保存整套方案才清除', () => {
  const app = advancedFixture();
  const status = app.elements.get('advancedStatus');
  const preset = { ...app.snapshot(), advanced: { radius: 26 } };
  const save = app.run('bookmarkStorage.changeMany');
  app.run('bookmarkStorage.changeMany = () => { throw Error("配置写入已暂停"); }');
  assert.equal(app.setSnapshot(preset), false);
  assert.equal(app.snapshot().advanced.radius, 26);
  assert.match(status.textContent, /未能保存/);
  assert.equal(status.title, '配置写入已暂停');
  app.run('applyAdvanced({radius: 10}, false)');
  assert.match(status.textContent, /未能保存/);
  assert.equal(app.setSnapshot(preset), false);
  assert.match(status.textContent, /未能保存/);
  app.run('bookmarkStorage').changeMany = save;
  assert.equal(app.setSnapshot(preset), true);
  assert.equal(status.textContent, '');
  assert.equal(status.title, '');
  assert.deepEqual(JSON.parse(app.storage.get('bm-advanced')), preset.advanced);
});

test('超限方案允许本页预览，原有全部字段保持不变', () => {
  const app = fixture({ 'bm-appearance-presets': JSON.stringify(['a'.repeat(524170)]), 'bm-skin': 'snow' });
  const before = [...app.storage];
  assert.equal(app.setSnapshot({ ...app.snapshot(), skin: 'paper', layout: 'table', focus: 'on' }), false);
  assert.equal(app.root.dataset.focus, 'on');
  assert.equal(app.root.dataset.skin, 'paper');
  assert.deepEqual([...app.storage], before);
});

test('壁纸编码优先 WebP，回退时压缩不透明图片并保留透明度', async () => {
  const { run } = fixture();
  const encode = run('encodeWallpaper');
  const canvas = (type, alpha) => ({
    width: 1, height: 1,
    toBlob(callback, format) { callback(format === 'image/webp' ? { type, size: 100 } : { type: format, size: 60 }); },
    getContext: () => ({ getImageData: () => ({ data: [0, 0, 0, alpha] }) })
  });
  assert.equal((await encode(canvas('image/webp', 255), 'image/jpeg')).type, 'image/webp');
  assert.equal((await encode(canvas('image/png', 255), 'image/png')).type, 'image/jpeg');
  assert.equal((await encode(canvas('image/png', 50), 'image/png')).type, 'image/png');
});

test('打开和取消不改变外观，名称始终作为纯文本，同名保存不覆盖方案', () => {
  const app = fixture();
  const original = app.snapshot();
  app.open(); app.input.value = '未保存'; app.elements.get('appearanceClose').click();
  assert.deepEqual(app.snapshot(), original);
  assert.equal(app.storage.has('bm-appearance-presets'), false);
  app.open(); app.save('<img src=x onerror=alert(1)>');
  const title = app.list.children[0].children[0].children[0];
  assert.equal(title.textContent, '<img src=x onerror=alert(1)>');
  assert.equal(title.innerHTML, '');
  const saved = app.storage.get('bm-appearance-presets');
  app.save('<img src=x onerror=alert(1)>');
  assert.match(app.status.textContent, /名称已存在/);
  assert.equal(app.storage.get('bm-appearance-presets'), saved);
});

test('更新采用当前外观，应用恢复保存值，删除只移除所选方案', () => {
  const app = fixture();
  app.open(); app.save('一'); app.save('二');
  app.setSnapshot({ ...app.snapshot(), layout: 'board', density: 80 });
  app.action(0, 1);
  app.setSnapshot({ ...app.snapshot(), layout: 'classic', density: 100 });
  app.action(0, 0);
  assert.equal(app.snapshot().layout, 'board');
  assert.equal(app.snapshot().density, 80);
  app.action(0, 2);
  assert.deepEqual(JSON.parse(app.storage.get('bm-appearance-presets')).map(item => item.name), ['二']);
});

test('存储失败时不更新方案列表，并明确区分页面应用与持久保存失败', () => {
  const app = fixture();
  app.open(); app.save('已有');
  const saved = app.storage.get('bm-appearance-presets');
  app.failStorage();
  app.save('新方案');
  assert.match(app.status.textContent, /无法保存.*方案未更改/);
  assert.equal(app.storage.get('bm-appearance-presets'), saved);
  assert.equal(app.list.children.length, 1);
  app.action(0, 2);
  assert.equal(app.list.children.length, 1);
  app.action(0, 0);
  assert.match(app.status.textContent, /当前页面应用.*无法保存/);
});

test('更新后焦点留在方案，删除后移至相邻方案，删除最后一项返回名称输入框', () => {
  const app = fixture();
  app.open(); app.save('一'); app.save('二'); app.save('三');
  app.action(1, 1);
  assert.equal(app.activeElement(), app.list.children[1].children[1].children[1]);
  app.action(1, 2);
  assert.equal(app.activeElement().getAttribute('aria-label'), '删除方案：三');
  app.action(1, 2);
  assert.equal(app.activeElement().getAttribute('aria-label'), '删除方案：一');
  app.action(0, 2);
  assert.equal(app.activeElement(), app.input);
});

test('无效持久数据不被覆盖，无效设置不产生页面副作用', () => {
  const app = fixture({ 'bm-appearance-presets': '{broken' });
  const original = app.snapshot();
  app.open(); app.save('不能覆盖');
  assert.equal(app.storage.get('bm-appearance-presets'), '{broken');
  assert.equal(app.form.querySelector('button').disabled, true);
  for (const invalid of [{ layout: 'missing' }, { density: 75 }, { skyCount: 0 }, { trailSize: 1.15 }, { focus: 'invalid' }, { fxFollowsSystem: 'false' }]) {
    assert.throws(() => app.setSnapshot({ ...original, ...invalid }), /无效/);
    assert.deepEqual(app.snapshot(), original);
  }
  assert.equal(app.renderCount(), 0);
});

test('与当前版本不兼容的方案被隐藏但原样保留，其余方案仍可使用', () => {
  const valid = fixture().snapshot();
  const foreign = { name: '旧版方案', settings: { ...valid, skin: 'removed-theme' } };
  const app = fixture({ 'bm-appearance-presets': JSON.stringify([{ name: '日常', settings: valid }, foreign]) });
  app.open();
  assert.equal(app.list.children.length, 1);
  assert.match(app.status.textContent, /1 个方案无法在此版本使用/);
  assert.equal(app.form.querySelector('button').disabled, false);
  app.save('新方案');
  const stored = JSON.parse(app.storage.get('bm-appearance-presets'));
  assert.deepEqual(stored.map(item => item.name), ['日常', '新方案', '旧版方案']);
  assert.deepEqual(stored[2], foreign);
});

test('同名的重复方案只保留第一份，删除后不会再出现', () => {
  const valid = fixture().snapshot();
  const app = fixture({ 'bm-appearance-presets': JSON.stringify([
    { name: '日常', settings: valid }, { name: '日常', settings: { ...valid, density: 80 } }
  ]) });
  app.open();
  assert.equal(app.list.children.length, 1);
  assert.equal(app.status.textContent, '');
  app.action(0, 2);
  assert.deepEqual(JSON.parse(app.storage.get('bm-appearance-presets')), []);
  app.open();
  assert.equal(app.list.children[0].className, 'appearance-presets-empty');
});

test('斜移保持当前页，悬停 300 毫秒才切换并加载外观方案，点击立即切换', () => {
  const app = fixture();
  const categories = app.elements.get('appearanceCategories');
  const panel = app.elements.get('appearancePanel');
  const skin = categories.querySelector('[data-setting="skin"]');
  const wallpaper = categories.querySelector('[data-setting="wallpaper"]');
  const hover = target => categories.fire('pointerover', { target, pointerType: 'mouse', relatedTarget: null });
  app.run('setAppearanceOpen(true)');
  const pending = app.run(`const pending = new Map();
    setTimeout = (callback, delay) => { pending.set(callback, delay); return callback; };
    clearTimeout = id => pending.delete(id);
    pending;`);
  const advance = ms => {
    for (const [callback, delay] of [...pending]) {
      if (delay > ms) pending.set(callback, delay - ms);
      else { pending.delete(callback); callback(); }
    }
  };
  hover(skin);
  assert.equal(app.run('appearanceSection'), 'skin');
  app.trigger.fire('pointerover', { pointerType: 'mouse', relatedTarget: null });
  hover(app.trigger);
  categories.fire('pointerout', { target: app.trigger, relatedTarget: panel });
  advance(300);
  assert.equal(app.list.children.length, 0, '经过方案入口不读取方案或重绘列表');
  const body = panel.querySelector('.appearance-body');
  body.scrollTop = 60;
  hover(wallpaper);
  const first = pending.keys().next().value;
  assert.ok(first);
  categories.fire('pointermove', { target: wallpaper, pointerType: 'mouse', movementX: -12 });
  assert.ok(!pending.has(first));
  categories.fire('pointerout', { target: wallpaper, relatedTarget: panel });
  advance(300);
  assert.equal(app.run('appearanceSection'), 'skin');
  assert.equal(skin.getAttribute('aria-expanded'), 'true');
  assert.equal(body.scrollTop, 60);
  hover(app.trigger);
  advance(299);
  assert.equal(app.run('appearanceSection'), 'skin');
  assert.equal(app.list.children.length, 0);
  advance(1);
  assert.equal(app.run('appearanceSection'), 'presets');
  assert.equal(app.list.children.length, 1);
  hover(wallpaper);
  advance(299);
  assert.equal(app.run('appearanceSection'), 'presets');
  advance(1);
  assert.equal(app.run('appearanceSection'), 'wallpaper');
  hover(skin);
  categories.fire('click', { target: app.trigger });
  assert.equal(app.run('appearanceSection'), 'presets');
  assert.equal(app.list.children.length, 1);
  advance(300);
  assert.equal(app.run('appearanceSection'), 'presets');
  hover(wallpaper);
  app.elements.get('appearanceClose').click();
  advance(300);
  assert.ok(panel.hidden);
});

test('从详情返回保留菜单滚动位置，重新打开回到顶部并聚焦第一项', () => {
  const app = fixture();
  const menu = app.elements.get('appearanceMenu');
  const first = app.elements.get('appearanceCategories').children[0];
  app.open();
  menu.scrollTop = 223;
  app.elements.get('appearanceBack').click();
  assert.equal(menu.scrollTop, 223);
  assert.equal(app.activeElement(), app.trigger);
  app.run('setAppearanceOpen(false); setAppearanceOpen(true)');
  assert.equal(menu.scrollTop, 0);
  assert.equal(app.activeElement(), first);
});

test('底栏的全部重置和保存提示只在高级设置中显示，切换或关闭时隐藏', () => {
  const app = fixture();
  const section = app.run('document.createElement("section")');
  section.dataset.settingPanel = 'advanced';
  app.elements.get('appearancePanel').querySelector('.appearance-body').append(section);
  app.open();
  const reset = app.elements.get('advancedReset');
  const status = app.elements.get('advancedStatus');
  assert.equal(reset.hidden, true);
  app.run('showAppearanceSection("advanced", false)');
  assert.equal(reset.hidden, false);
  assert.equal(status.hidden, false);
  app.run('showAppearanceSection("presets", false)');
  assert.equal(reset.hidden, true);
  assert.equal(status.hidden, true);
  app.run('showAppearanceSection("advanced", false); setAppearanceOpen(false)');
  assert.equal(reset.hidden, true);
  assert.equal(status.hidden, true);
});

test('窄屏外观菜单保持可点击，鼠标经过时不提前切到子面板', () => {
  const app = fixture();
  const categories = app.elements.get('appearanceCategories');
  app.run('matchMedia("(max-width: 1000px)").matches = true; setAppearanceOpen(true)');
  categories.fire('pointerover', { target: app.trigger, pointerType: 'mouse', relatedTarget: null });
  assert.equal(app.elements.get('appearancePanel').hidden, true);
  categories.fire('click', { target: app.trigger });
  assert.equal(app.elements.get('appearancePanel').hidden, false);
  assert.equal(app.activeElement(), app.input);
});
