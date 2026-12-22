const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const url = n => 'https://example.com/' + n;
function fixture(refreshSuggestions) {
  const handlers = new Map();
  const elements = new Map();
  const saved = new Map();
  const el = id => {
    if (!elements.has(id)) elements.set(id, {
      addEventListener: (event, fn) => handlers.set(id + ':' + event, fn),
      setAttribute() {}, focus() {}, showModal() { this.open = true; }, querySelectorAll: () => []
    });
    return elements.get(id);
  };
  const itemsByUrl = new Map(Array.from({ length: 105 }, (_, i) =>
    [url(i), { href: url(i), title: '<b>' + i, host: 'example.com', hue: 20 }]));
  const context = vm.createContext({
    URL, itemsByUrl, refreshSuggestions, document: { ...el('document'), getElementById: el }, window: el('window'),
    bookmarkStorage: { getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value),
      removeItem: key => saved.delete(key) },
    escapeHtml: text => text.replaceAll('<', '&lt;')
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/js/visits.js'), 'utf8'), context);
  const record = vm.runInContext('initBookmarkVisits(refreshSuggestions)', context);
  const fire = (id, type = 'click', extra = {}) => handlers.get(id + ':' + type)({ type, ...extra });
  const enable = on => {
    el('visitsEnabled').checked = on;
    fire('visitsEnabled', 'change');
  };
  const read = () => JSON.parse(saved.get('bm-visits-v1'));
  return { context, saved, itemsByUrl, record, fire, enable, read, el };
}

test('暂停、清空和其他标签页清除记录会立即更新推荐，打开链接时不重建列表', () => {
  let updates = 0;
  const app = fixture(() => updates++);
  app.enable(true);
  app.record(url(0));
  assert.equal(updates, 1);
  app.enable(false);
  assert.equal(updates, 2);
  app.fire('visitsOpen');
  app.fire('visitsClear');
  app.fire('visitsDelete');
  assert.equal(updates, 3);
  app.fire('window', 'storage', { key: 'bm-visits-v1' });
  app.fire('window', 'storage', { key: 'bm-folder' });
  assert.equal(updates, 4);
});

test('默认不开启，暂停后保留次数，清空前可取消', () => {
  const app = fixture();
  app.record(url(0));
  assert.equal(app.saved.size, 0);
  app.enable(true);
  app.record(url(0));
  app.enable(false);
  app.record(url(0));
  assert.equal(app.read().entries[0].count, 1);
  app.fire('visitsOpen');
  app.fire('visitsClear');
  app.fire('visitsCancel');
  assert.equal(app.read().entries.length, 1);
  app.fire('visitsClear');
  app.fire('visitsDelete');
  assert.deepEqual(app.read(), { enabled: false, entries: [] });
});

test('按网址去重，最近访问最多 100 项，高频按次数降序、同次数按最近访问', () => {
  const app = fixture();
  app.enable(true);
  for (let i = 0; i <= 100; i++) app.record(url(i));
  for (const i of [2, 2, 1, 3]) app.record(url(i));
  const rows = app.read().entries;
  assert.equal(rows.length, 100);
  assert.equal(rows.some(row => row.href === url(0)), false);
  assert.deepEqual(rows.slice(0, 3).map(row => row.href), [url(3), url(1), url(2)]);
  app.fire('visitsOpen');
  app.fire('visitsFrequent');
  const html = app.el('visitsList').innerHTML;
  assert.deepEqual([...html.matchAll(/data-visit="([^"]+)"/g)].map(m => m[1]), [url(2), url(3), url(1)]);
  assert.match(html, /&lt;b>2/);
  app.fire('visitsList', 'click', { target: { closest: () => ({ dataset: { forget: url(2) } }) } });
  assert.equal(app.read().entries.some(row => row.href === url(2)), false);
});

test('仅记录当前书签中的网页，跳过带凭据、脚本、文件以及取消的点击', () => {
  const app = fixture();
  app.enable(true);
  for (const href of ['https://me:secret@example.org/', 'javascript:alert(1)', 'file:///tmp/a', 'data:text/html,example']) {
    app.itemsByUrl.set(href, { href });
    app.record(href);
  }
  app.record(url(999));
  const target = { closest: () => ({ dataset: { key: url(1) } }) };
  app.fire('document', 'click', { target, button: 0, defaultPrevented: true });
  app.fire('document', 'auxclick', { target, button: 2 });
  assert.deepEqual(app.read().entries, []);
  app.fire('document', 'click', { target, button: 0 });
  app.fire('document', 'auxclick', { target, button: 1 });
  assert.equal(app.read().entries[0].count, 2);
  app.itemsByUrl.delete(url(1));
  app.fire('visitsOpen');
  assert.equal(app.el('visitsList').innerHTML, '');
});

test('损坏的本机记录不阻止打开书签，确认清空后可以重新启用', () => {
  const app = fixture();
  app.saved.set('bm-visits-v1', '{');
  app.record(url(1));
  app.fire('visitsOpen');
  assert.equal(app.el('visitsEnabled').disabled, true);
  app.fire('visitsClear');
  app.fire('visitsDelete');
  app.enable(true);
  app.record(url(2));
  assert.equal(app.read().entries[0].href, url(2));
});
