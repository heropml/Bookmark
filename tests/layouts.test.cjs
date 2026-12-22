const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function fixture({ layout = 'board', folder = '', items, pins = [], location, custom = {}, iconRevision } = {}) {
  const books = items || [
    ...Array.from({ length: 45 }, (_, i) => ({ title: '工具 ' + i, href: 'https://example.com/tool/' + i, host: 'example.com', path: '工具/开发/前端', group: '工具' })),
    ...Array.from({ length: 10 }, (_, i) => ({ title: '办公 ' + i, href: 'https://example.org/office/' + i, host: 'example.org', path: '公司/办公', group: '公司' }))
  ];
  // folder: null means nothing was saved yet, so the page starts from its default category.
  const storage = new Map(folder === null ? [] : [['bm-folder', folder]]);
  storage.set('bm-pins', JSON.stringify(pins));
  storage.set('bm-custom', JSON.stringify(custom));
  const handlers = new Map();
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, { innerHTML: '', textContent: '', hidden: false,
      attributes: {}, setAttribute(name, value) { this.attributes[name] = value; },
      addEventListener: (name, handler) => handlers.set(id + ':' + name, handler) });
    return elements.get(id);
  };
  const bookmarkStorage = vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '../web/js/preferences.js'), 'utf8') + '\nbookmarkStorage', {
      TextEncoder, location: { protocol: 'file:' }, Event: class {},
      window: { addEventListener() {}, dispatchEvent() {} }, document: { addEventListener() {} },
      localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) }
    });
  const context = vm.createContext({
    ...(location ? { location } : {}),
    TextEncoder, window: { BOOKMARKS: books, BOOKMARK_PREFERENCES: { iconRevision } },
    bookmarkStorage,
    document: { documentElement: { dataset: { layout, fx: 'off' } },
      body: { classList: { toggle() {} } }, getElementById: element, querySelectorAll: () => [] },
    matchMedia: () => ({ matches: false }), setTimeout: callback => { callback(); return 1; }, clearTimeout() {}
  });
  for (const file of ['config.js', 'bookmarks.js', 'bookmark-layouts.js', 'category-arrangement.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/js', file), 'utf8'), context, { filename: file });
  }
  const run = code => vm.runInContext(code, context);
  run('initBookmarks(); render()');
  return { run, context, elements, storage, handlers, html: () => element('main').innerHTML,
    choose(value) {
      const btn = { getAttribute: () => value };
      context.event = { target: { closest: selector => selector === '[data-folder]' ? btn : null } };
      run('pickFolder(event)');
    },
    more(name) {
      context.event = { target: { closest: selector => selector === '[data-board-more]' ? { dataset: { boardMore: name } } : null } };
      run('pickFolder(event)');
    },
    search(value) { handlers.get('q:input')({ target: { value } }); }
  };
}
const cardCount = html => (html.match(/<a class="card"/g) || []).length;

test('英文书签的中文备注可按全拼和首字母搜索，删除备注后同步更新', () => {
  const app = fixture({ items: [{ title: 'Doc', href: 'https://doc.test/', host: 'doc.test', group: 'Tools', path: 'Tools' }] });
  app.run(fs.readFileSync(path.join(__dirname, '../web/js/pinyin.js'), 'utf8'));
  app.run('saveBookmarkCustom(ITEMS[0].href, {note:"开发"})');
  for (const term of ['开发', 'kaifa', 'kf']) {
    app.search(term);
    assert.equal(cardCount(app.html()), 1);
  }
  app.run('saveBookmarkCustom(ITEMS[0].href, {})');
  app.search('kaifa');
  assert.equal(cardCount(app.html()), 0);
});

test('十六种布局保留原九种顺序并追加七种结构', () => {
  const app = fixture();
  assert.equal(app.run('LAYOUTS.map(x => x.id).join(",")'), 'classic,compact,list,icons,board,tree,tabs,start,accordion,waterfall,shelves,index,table,tiles,split,text');
});

for (const layout of ['waterfall', 'shelves', 'index', 'text']) {
  test(layout + ' 按分类显示链接，独立加载更多，支持深层分类和跨分类搜索', () => {
    const app = fixture({ layout });
    assert.equal(cardCount(app.html()), 16);
    assert.match(app.elements.get('nav').innerHTML, /horizontal-tabs/);
    app.more('工具');
    assert.equal(cardCount(app.html()), 24);
    app.choose('工具/开发');
    assert.equal(cardCount(app.html()), 8);
    assert.match(app.html(), /data-board="工具\/开发\/前端"/);
    app.search('办公 example.org');
    assert.equal(cardCount(app.html()), 8);
    assert.equal(app.run('state.folder'), '工具/开发');
    app.more('公司');
    assert.equal(cardCount(app.html()), 10);
    app.search('不存在的书签');
    assert.match(app.html(), /没有找到匹配的书签/);
  });
}

for (const layout of ['table', 'tiles', 'split']) {
  test(layout + ' 总览显示实际链接，全局分页和搜索范围保持一致', () => {
    const app = fixture({ layout });
    assert.equal(cardCount(app.html()), 36);
    assert.doesNotMatch(app.html(), /data-key="folder:/);
    app.context.event = { target: { closest: selector => selector === '#moreBtn' ? {} : null } };
    app.run('pickFolder(event)');
    assert.equal(cardCount(app.html()), 55);
    app.choose('公司');
    assert.equal(cardCount(app.html()), 10);
    app.search('工具 4');
    assert.equal(cardCount(app.html()), 9);
    app.run('state.searchLocal = true; render()');
    assert.match(app.html(), /没有找到匹配的书签/);
    app.search('');
    assert.equal(cardCount(app.html()), 10);
  });
}

test('详细表格显示完整分类路径，长文本和危险链接沿用现有转义保护', () => {
  const app = fixture({ layout: 'table', items: [
    { title: '<测试>', href: 'javascript:alert(1)', host: '', path: '根/子<类>', group: '根' }
  ] });
  assert.match(app.html(), /<th scope="col">域名<\/th>/);
  assert.match(app.html(), /根 › 子&lt;类&gt;/);
  assert.match(app.html(), /&lt;测试&gt;/);
  assert.match(app.html(), /aria-disabled="true"/);
  assert.doesNotMatch(app.html(), /href="javascript:/);
});

test('磁贴置顶只改变星标，不添加放大标记，保持原有书签顺序', () => {
  const url = 'https://example.com/tool/1';
  const app = fixture({ layout: 'tiles', folder: '工具', pins: [url] });
  assert.doesNotMatch(app.html(), /data-featured/);
  const keys = html => [...html.matchAll(/data-key="([^"]+)"/g)].map(m => m[1]);
  const original = keys(app.html());
  assert.doesNotMatch(app.elements.get('pinnedGrid').innerHTML, /data-featured/);
  app.context.event = { target: { closest: selector => selector === '[data-pin]' ? { dataset: { pin: url } } : null } };
  app.run('pickFolder(event)');
  assert.doesNotMatch(app.html(), /data-featured/);
  assert.deepEqual(keys(app.html()), original);
});

test('左右分屏的置顶可跨分类使用，搜索时收起，空置顶不占用侧栏', () => {
  const app = fixture({ layout: 'split', pins: ['https://example.com/tool/0'] });
  app.choose('公司');
  assert.equal(app.elements.get('pinnedShelf').hidden, false);
  assert.match(app.elements.get('pinnedGrid').innerHTML, /工具 0/);
  app.search('办公');
  assert.equal(app.elements.get('pinnedShelf').hidden, true);
  app.search('');
  assert.equal(app.elements.get('pinnedShelf').hidden, false);
  assert.equal(fixture({ layout: 'split' }).elements.get('pinnedShelf').hidden, true);
});

test('看板在全部分类中展示实际书签，每组独立限制，不受全局 36 条截断', () => {
  const app = fixture();
  assert.equal(cardCount(app.html()), 16);
  assert.match(app.html(), /data-board="公司"/);
  assert.match(app.html(), /data-board="工具"/);
  assert.doesNotMatch(app.html(), /id="moreBtn"/);
  assert.equal(app.elements.get('libraryCount').textContent, '55 个书签');
});

test('看板加载更多只展开目标分类，最后一页按钮消失', () => {
  const app = fixture();
  app.more('工具');
  assert.equal(cardCount(app.html()), 24);
  assert.match(app.html(), /data-board-more="公司"/);
  app.more('公司');
  assert.equal(cardCount(app.html()), 26);
  assert.doesNotMatch(app.html(), /data-board-more="公司"/);
  assert.match(app.html(), /data-board-more="工具"/);
});

test('后排分组加载更多时先挂载第一个新增占位符，再将键盘焦点移过去', () => {
  const app = fixture();
  const slot = {};
  let focused = false;
  app.context.document.querySelectorAll = selector => selector === '[data-board]' ? [{
    dataset: { board: '工具' },
    querySelectorAll: query => query.includes('.card-slot') ? { 8: slot } : []
  }] : [];
  app.context.navigation = {
    begin() {}, finish() {}, showSuggestions() {},
    linkFor(target) {
      assert.equal(target, slot);
      return { focus() { focused = true; } };
    }
  };
  app.run('navigationTools = navigation');
  app.more('工具');
  assert.equal(focused, true);
});

test('分类及搜索变化会重置看板展开数，搜索按多个关键词过滤', () => {
  const app = fixture();
  app.more('工具');
  app.choose('工具');
  assert.equal(app.storage.get('bm-folder'), '工具');
  assert.equal(cardCount(app.html()), 8);
  assert.match(app.html(), /data-board="工具\/开发"/);
  app.more('工具/开发');
  assert.equal(cardCount(app.html()), 16);
  app.search('工具 4');
  assert.equal(cardCount(app.html()), 8);
  app.search('');
  assert.equal(cardCount(app.html()), 8);
  app.search('不存在的书签');
  assert.match(app.html(), /没有找到匹配的书签/);
});

test('切换布局不改变分类、查询和原有全局分页数量', () => {
  const app = fixture({ folder: '工具' });
  app.run('state.shown = 72; state.q = "工具"; document.documentElement.dataset.layout = "tree"; render()');
  assert.equal(cardCount(app.html()), 45);
  assert.equal(app.run('state.folder + ":" + state.q + ":" + state.shown'), '工具:工具:72');
  app.run('document.documentElement.dataset.layout = "board"; render()');
  assert.equal(cardCount(app.html()), 8);
  app.run('document.documentElement.dataset.layout = "classic"; render()');
  assert.equal(cardCount(app.html()), 45);
  assert.doesNotMatch(app.elements.get('nav').innerHTML, /tree-nav/);
});

test('原四种布局保留根目录卡片和 36 条分页行为', () => {
  for (const layout of ['classic', 'compact', 'list', 'icons']) {
    const app = fixture({ layout });
    assert.equal(cardCount(app.html()), 0);
    assert.equal((app.html().match(/data-key="folder:/g) || []).length, 2);
    app.choose('工具');
    assert.equal(cardCount(app.html()), 36);
    assert.match(app.html(), /id="moreBtn"/);
    app.context.event = { target: { closest: selector => selector === '#moreBtn' ? {} : null } };
    app.run('pickFolder(event)');
    assert.equal(cardCount(app.html()), 45);
    assert.doesNotMatch(app.html(), /id="moreBtn"/);
  }
});

test('分类名称包在独立元素中，以便仅超长名称自动横向滚动', () => {
  const app = fixture({ layout: 'classic', folder: '工具' });
  assert.match(app.elements.get('nav').innerHTML, /<b><span class="folder-name">开发<\/span><\/b>/);
});

test('分类名称按本列最长名称对齐，超长名称默认省略、悬停或聚焦时才滚动', () => {
  const app = fixture({ layout: 'classic', items: [
    { title: '甲', href: 'https://example.com/a', host: 'example.com', path: '甲', group: '甲' },
    { title: '四', href: 'https://example.com/b', host: 'example.com', path: '四字分类', group: '四字分类' },
    { title: '五', href: 'https://example.com/c', host: 'example.com', path: '五字分类名', group: '五字分类名' }
  ] });
  assert.equal(app.run("folderNameWidth([{ name: '甲' }, { name: '四字分类' }, { name: '五字分类名' }])"), 4);
  assert.match(app.elements.get('nav').innerHTML, /style="--folder-name-width:4em"/);
  assert.match(app.elements.get('nav').innerHTML, /data-full-name="五字分类名"/);
  assert.doesNotMatch(app.elements.get('nav').innerHTML, /title="五字分类名"/);

  const makeLabel = text => {
    const states = new Map();
    const values = new Map();
    return {
      clientWidth: 40,
      querySelector: () => ({ textContent: text, scrollWidth: 80 }),
      classList: { toggle: (name, value) => states.set(name, value) },
      style: { setProperty: (name, value) => values.set(name, value) },
      states,
      values
    };
  };
  const fourChars = makeLabel('四字分类');
  const fiveChars = makeLabel('五字分类名');
  app.context.document.querySelectorAll = () => [fourChars, fiveChars];
  app.run('updateFolderNameScroll()');
  assert.equal(fourChars.states.get('is-overflow'), false);
  assert.equal(fiveChars.states.get('is-overflow'), true);
  assert.equal(fiveChars.values.get('--folder-overflow'), '40px');
  const css = fs.readFileSync(path.join(__dirname, '../web/css/bookmarks.css'), 'utf8');
  assert.match(css, /\.folder b\.is-overflow \.folder-name \{[\s\S]*text-overflow: ellipsis/);
  assert.match(css, /\.folder:hover b\.is-overflow \.folder-name,[\s\S]*animation: folder-name-pan/);
  assert.match(css, /\.folder-name-tooltip \{[\s\S]*linear-gradient/);
  assert.match(fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8'), /id="folderNameTooltip"/);
  const themes = fs.readFileSync(path.join(__dirname, '../web/css/themes.css'), 'utf8');
  for (const id of app.run('SKINS.map(skin => skin.id)').filter(id => id !== 'auto')) {
    assert.match(themes, new RegExp(`html\\[data-skin="${id}"\\] \\{ --tooltip-start:`));
  }
  assert.doesNotMatch(fs.readFileSync(path.join(__dirname, '../web/js/bookmarks.js'), 'utf8'), /--tooltip-h/);
});

test('同步数据的根分类和子分类顺序在所有导航布局中保持不变', () => {
  const items = [
    { title: '第一个', href: 'https://example.com/1', host: 'example.com', path: '第二分类/后置', group: '第二分类' },
    { title: '第二个', href: 'https://example.com/2', host: 'example.com', path: '第一分类/甲', group: '第一分类' },
    { title: '第三个', href: 'https://example.com/3', host: 'example.com', path: '第二分类/前置', group: '第二分类' },
    { title: '第四个', href: 'https://example.com/4', host: 'example.com', path: '第三分类/乙', group: '第三分类' }
  ];
  const app = fixture({ layout: 'classic', items });
  const root = app.elements.get('nav').innerHTML;
  const rootOrder = ['第二分类', '第一分类', '第三分类'].map(name => root.indexOf(`data-folder="${name}"`));
  assert.ok(rootOrder[0] < rootOrder[1] && rootOrder[1] < rootOrder[2]);

  app.choose('第二分类');
  const child = app.elements.get('nav').innerHTML;
  assert.ok(child.indexOf('data-folder="第二分类/后置"') < child.indexOf('data-folder="第二分类/前置"'));

  app.run('document.documentElement.dataset.layout = "tree"; render()');
  const tree = app.elements.get('nav').innerHTML;
  const treeOrder = ['第二分类', '第一分类', '第三分类'].map(name => tree.indexOf(`data-tree-toggle="${name}"`));
  assert.ok(treeOrder[0] < treeOrder[1] && treeOrder[1] < treeOrder[2]);
});

test('目录树展开当前分类祖先，点击箭头只改变展开状态、不切换分类或重绘卡片', () => {
  const app = fixture({ layout: 'tree', folder: '工具/开发/前端' });
  const nav = app.elements.get('nav').innerHTML;
  assert.match(nav, /data-tree-toggle="工具" aria-expanded="true"/);
  assert.match(nav, /data-tree-toggle="工具\/开发" aria-expanded="true"/);
  assert.match(nav, /data-tree-toggle="公司" aria-expanded="false"/);
  const before = app.html();
  const attributes = { 'aria-expanded': 'true', 'aria-controls': 'fixture-children' };
  app.context.event = { target: { closest: selector => selector === '[data-tree-toggle]' ? {
    dataset: { treeToggle: '工具' }, getAttribute: name => attributes[name], setAttribute: (name, value) => { attributes[name] = value; }
  } : null } };
  app.run('pickFolder(event)');
  assert.equal(attributes['aria-expanded'], 'false');
  assert.equal(app.elements.get('fixture-children').hidden, true);
  assert.equal(app.run('state.folder'), '工具/开发/前端');
  assert.equal(app.html(), before);
  app.run('render()');
  assert.match(app.elements.get('nav').innerHTML, /data-tree-toggle="工具" aria-expanded="false"/);
});

test('搜索会展开匹配的深层目录，空结果仍可返回全部', () => {
  const app = fixture({ layout: 'tree' });
  app.search('工具 4');
  assert.match(app.elements.get('nav').innerHTML, /data-tree-toggle="工具\/开发" aria-expanded="true"/);
  assert.equal(cardCount(app.html()), 9);
  app.search('无结果');
  assert.match(app.elements.get('nav').innerHTML, /data-folder=""/);
  assert.match(app.html(), /没有找到匹配的书签/);
});

test('新布局中的分类名称、标题和控件属性均转义', () => {
  const name = '引号" <测试>&';
  const items = [{ title: '<script>测试</script>', href: 'https://example.com/', host: 'example.com', path: name + '/子级', group: name }];
  const app = fixture({ items });
  assert.match(app.html(), /data-board="引号&quot; &lt;测试&gt;&amp;"/);
  assert.doesNotMatch(app.html(), /<script>/);
  app.run('document.documentElement.dataset.layout = "tree"; render()');
  assert.doesNotMatch(app.elements.get('nav').innerHTML, /<测试>/);
  assert.match(app.elements.get('nav').innerHTML, /aria-controls="tree-/);
});

for (const layout of ['tabs', 'start']) {
  test(layout + ' 横向导航支持深层分类、面包屑返回、搜索和分页', () => {
    const app = fixture({ layout });
    assert.match(app.elements.get('nav').innerHTML, /horizontal-tabs/);
    app.choose('工具/开发/前端');
    assert.match(app.elements.get('nav').innerHTML, /aria-label="当前位置"/);
    assert.match(app.elements.get('nav').innerHTML, /data-folder="工具\/开发"/);
    assert.equal(cardCount(app.html()), 36);
    app.context.event = { target: { closest: selector => selector === '#moreBtn' ? {} : null } };
    app.run('pickFolder(event)');
    assert.equal(cardCount(app.html()), 45);
    app.choose('工具');
    assert.match(app.elements.get('nav').innerHTML, /aria-label="下级分类"/);
    app.search('工具 4');
    assert.equal(cardCount(app.html()), 9);
    app.search('无匹配');
    assert.match(app.html(), /没有找到匹配的书签/);
    assert.match(app.elements.get('nav').innerHTML, /data-folder=""/);
    app.choose('');
    app.search('');
    assert.equal((app.html().match(/data-key="folder:/g) || []).length, 2);
  });
}


test('分类折叠独立收起，加载更多保持状态，搜索重新展开', () => {
  const app = fixture({ layout: 'accordion' });
  assert.equal(cardCount(app.html()), 16);
  const attributes = { 'aria-expanded': 'true', 'aria-controls': 'accordion-test' };
  app.context.event = { target: { closest: selector => selector === '[data-accordion-toggle]' ? {
    dataset: { accordionToggle: '公司' }, getAttribute: key => attributes[key],
    setAttribute: (key, value) => { attributes[key] = value; }
  } : null } };
  app.run('pickFolder(event)');
  assert.equal(attributes['aria-expanded'], 'false');
  assert.equal(app.elements.get('accordion-test').hidden, true);
  assert.equal(app.run('state.folder'), '');
  app.more('工具');
  assert.equal(cardCount(app.html()), 24);
  assert.match(app.html(), /data-accordion-toggle="公司" aria-expanded="false"/);
  assert.match(app.html(), /data-accordion-toggle="工具" aria-expanded="true"/);
  app.search('办公');
  assert.equal(cardCount(app.html()), 8);
  assert.match(app.html(), /data-accordion-toggle="公司" aria-expanded="true"/);
  app.choose('公司/办公');
  assert.equal(cardCount(app.html()), 8);
  app.search('无匹配');
  assert.match(app.html(), /没有找到匹配的书签/);
});

const work = (title, href, host, extra = {}) => ({ title, href, host, path: '工作', group: '工作', ...extra });

test('首次打开没有“常用”分类时显示全部书签，而不是空页面', () => {
  const app = fixture({ layout: 'classic', folder: null, items: [work('A', 'https://a.example/', 'a.example')] });
  assert.equal(app.run('state.folder'), '');
  assert.equal(app.elements.get('libraryCount').textContent, '1 个书签');
  assert.doesNotMatch(app.html(), /没有找到匹配的书签/);
  const example = fixture({ layout: 'classic', folder: null, items: [{ ...work('G', 'https://g.example/', 'g.example'), path: '常用', group: '常用' }] });
  assert.equal(example.run('state.folder'), '常用', '示例数据仍默认打开“常用”');
});

test('同步后已不存在的旧分类回到全部，仍存在的分类保持不变', () => {
  const items = [work('A', 'https://a.example/', 'a.example')];
  const stale = fixture({ layout: 'classic', folder: '已删除', items });
  assert.equal(stale.run('state.folder'), '');
  assert.equal(stale.storage.get('bm-folder'), '');
  assert.equal(stale.elements.get('libraryCount').textContent, '1 个书签');
  const kept = fixture({ layout: 'classic', folder: '工作', items });
  assert.equal(kept.run('state.folder'), '工作');
  assert.equal(kept.storage.get('bm-folder'), '工作');
});

test('书签地址转义后才写入页面，脚本地址保持不可点击', () => {
  const app = fixture({ layout: 'classic', folder: '工作', items: [
    work('Quote', 'https://x.example/?q="a" onmouseover="alert(1)', 'x.example'),
    work('Script', ' java\tscript:alert(1)', ''),
    work('Data', 'DATA:text/html,<script>alert(1)</script>', ''),
    work('Tool', 'obsidian://open?vault=notes', '')
  ] });
  const html = app.html();
  assert.doesNotMatch(html, /onmouseover="/, "引号不能提前结束 href 并注入事件属性");
  assert.match(html, /href="https:\/\/x\.example\/\?q=&quot;a&quot; onmouseover=&quot;alert\(1\)"/);
  assert.doesNotMatch(html, /href="[^"]*(java\s*script|data):/i);
  assert.equal((html.match(/aria-disabled="true"/g) || []).length, 2);
  assert.match(html, /href="obsidian:\/\/open\?vault=notes"/, '其他应用的链接保留可点击');
});

test('本地服务打开时网站图标从本服务取，稍后重取两次，仍失败则保留首字母', () => {
  const app = fixture({ layout: 'classic', folder: '工作', location: { protocol: 'http:', hostname: '127.0.0.1' }, items: [
    work('Router', 'http://admin:secret@192.168.1.1/', "admin:secret@192.168.1.1"),
    work('Wiki', 'https://zh.wikipedia.org/', 'zh.wikipedia.org')
  ] });
  const html = app.html();
  assert.match(html, /<img src="\/__siteicon\?host=zh\.wikipedia\.org" data-fallback=""/);
  assert.doesNotMatch(html, /<img[^>]*(gstatic|duckduckgo|secret)/);
  let removed = false;
  const img = { tagName: 'IMG', src: '/__siteicon?host=a.example', dataset: { fallback: '' },
    getAttribute() { return this.src; }, remove() { removed = true; } };
  app.handlers.get('main:error')({ target: img });
  assert.equal(img.src, '/__siteicon?host=a.example&retry=1', '仍在获取的图标稍后再取');
  app.handlers.get('main:error')({ target: img });
  assert.equal(img.src, '/__siteicon?host=a.example&retry=2');
  assert.equal(removed, false);
  app.handlers.get('main:error')({ target: img });
  assert.equal(removed, true);
});

test('清空图标后重新打开主页继续使用新缓存地址', () => {
  const app = fixture({ location: { protocol: 'http:', hostname: '127.0.0.1' }, iconRevision: '123456789' });
  assert.match(app.html(), /__siteicon\?host=example.com&v=123456789"/);
});

test('图标加载成功才显示，重试等待期间保持首字母，其他图片不受影响', () => {
  const app = fixture({ location: { protocol: 'http:', hostname: '127.0.0.1' } });
  const retries = [];
  app.context.setTimeout = (callback, delay) => { retries.push({ callback, delay }); };
  const img = { tagName: 'IMG', src: '/__siteicon?host=a.example', dataset: { fallback: '' },
    getAttribute() { return this.src; }, remove() { throw new Error('a pending retry must keep the image'); } };
  app.handlers.get('main:load')({ target: img });
  assert.equal(img.dataset.loaded, '1');
  app.handlers.get('main:error')({ target: img });
  assert.equal(img.dataset.loaded, undefined);
  assert.equal(img.src, '/__siteicon?host=a.example', '等待重试时不改变地址');
  assert.equal(retries[0].delay, 3000);
  retries[0].callback();
  assert.equal(img.dataset.loaded, undefined, '重试开始后仍等待成功加载');
  assert.equal(img.src, '/__siteicon?host=a.example&retry=1');
  app.handlers.get('main:load')({ target: img });
  assert.equal(img.dataset.loaded, '1');
  const other = { tagName: 'IMG', dataset: {} };
  app.handlers.get('main:load')({ target: other });
  assert.equal(other.dataset.loaded, undefined);
});

test('网站图标不含内联脚本和账号密码，失败时先换备用源再保留首字母', () => {
  const app = fixture({ layout: 'classic', folder: '工作', items: [
    work('Router', 'http://admin:secret@192.168.1.1/', "admin:secret@192.168.1.1"),
    work('Quote', "https://q.example/", "x'-alert(1)-'.example")
  ] });
  const html = app.html();
  assert.doesNotMatch(html, /onerror=/);
  assert.doesNotMatch(html, /<img[^>]*secret/);
  assert.match(html, /<p>192\.168\.1\.1<\/p>/);
  assert.match(html, /data-fallback="https:\/\/icons\.duckduckgo\.com\/ip3\/192\.168\.1\.1\.ico"/);
  let removed = false;
  const img = { tagName: 'IMG', src: 'primary', dataset: { fallback: 'backup' }, remove() { removed = true; } };
  app.handlers.get('main:error')({ target: img });
  assert.equal(img.src, 'backup');
  assert.equal(removed, false);
  app.handlers.get('main:error')({ target: img });
  assert.equal(removed, true);
});

test('区块标题用面包屑，卡片标签只显示区块以下的路径', () => {
  const items = [
    { title: 'React', href: 'https://react.dev/', host: 'react.dev', path: '开发/前端/框架', group: '开发' },
    { title: 'MDN', href: 'https://developer.mozilla.org/', host: 'developer.mozilla.org', path: '开发/前端', group: '开发' }
  ];
  const app = fixture({ layout: 'classic', folder: '开发', items });
  const html = app.html();
  assert.match(html, /<span class="section-parent">开发 ›<\/span>前端/);
  assert.doesNotMatch(html, /开发\/前端</, '标题不再显示原始斜杠路径');
  const tags = [...html.matchAll(/<span class="tag">([^<]*)<\/span>/g)].map(match => match[1]);
  assert.deepEqual(tags, ['框架'], '只显示比区块更深的一级，与标题重复的部分不再出现');
  const all = fixture({ layout: 'classic', folder: '', items });
  all.search('mdn');
  assert.match(all.html(), /<span class="tag">前端<\/span>/, '搜索时区块是一级分类，标签显示其下的路径');
  all.search('react');
  assert.match(all.html(), /<span class="tag">前端\/框架<\/span>/);
});

test('总览分类卡带前几个网站的图标，完整名称放在悬停提示中', () => {
  const items = ['a', 'b', 'c', 'd', 'e'].map(name => ({ title: name, href: `https://${name}.example/`, host: `${name}.example`, path: '很长的分类名称用于测试', group: '很长的分类名称用于测试' }));
  items.push({ title: 'script', href: 'javascript:void 0', host: '', path: '很长的分类名称用于测试', group: '很长的分类名称用于测试' });
  const app = fixture({ layout: 'classic', folder: '', items });
  const html = app.html();
  assert.match(html, /<button type="button" class="card"[^>]*title="很长的分类名称用于测试"/);
  const peek = html.match(/<span class="card-peek" aria-hidden="true">([\s\S]*?)<\/span>/);
  assert.ok(peek, '分类卡应有网站图标预览');
  assert.equal((peek[1].match(/<img /g) || []).length, 4, '最多四个，且跳过没有域名的书签');
});

test('没有域名的书签保留首字母，不发起注定失败的图标请求；普通卡片有完整标题提示', () => {
  const app = fixture({ layout: 'classic', folder: '工作', items: [
    { title: '本地文件', href: 'file:///C:/notes.txt', host: '', path: '工作', group: '工作' },
    { title: '一个很长很长的网站标题', href: 'https://long.example/', host: 'long.example', path: '工作', group: '工作' }
  ] });
  const cards = app.html().split('<a class="card"').slice(1);
  assert.doesNotMatch(cards[0], /<img/);
  assert.match(cards[0], /<span>本<\/span>/);
  assert.match(cards[1], /title="一个很长很长的网站标题"/);
});

test('目录树标题栏显示当前分类，可收起展开，选择分类后自动收起', () => {
  const app = fixture({ layout: 'tree', folder: '工具/开发' });
  const nav = () => app.elements.get('nav').innerHTML;
  assert.match(nav(), /<div class="tree-caption tree-caption-static">书签目录<span>工具 › 开发<\/span><\/div>/);
  assert.match(nav(), /<button type="button" class="tree-caption tree-caption-toggle" data-tree-menu aria-expanded="false">书签目录<span>工具 › 开发<\/span><\/button>/);
  assert.match(nav(), /<nav class="nav-col tree-nav" /, '默认收起');
  const toggled = { expanded: null, open: null };
  const menu = { setAttribute: (name, value) => { toggled.expanded = value; }, closest: () => ({ classList: { toggle: (name, on) => { toggled.open = on; } } }) };
  app.context.event = { target: { closest: selector => selector === '[data-tree-menu]' ? menu : null } };
  app.run('pickFolder(event)');
  assert.deepEqual(toggled, { expanded: 'true', open: true });
  app.run('render()');
  assert.match(nav(), /tree-nav is-open/, '展开状态在重新渲染后保留');
  app.choose('公司');
  assert.match(nav(), /<nav class="nav-col tree-nav" /, '选择分类后收起，把书签留在首屏');
  assert.match(nav(), /<span>公司<\/span><\/button>/);
});

test('目录树选择分类后，手机聚焦可见标题按钮，桌面仍聚焦所选分类；调整宽度后使用当前布局', () => {
  const app = fixture({ layout: 'tree', folder: '工具/开发' });
  const focused = [];
  const tree = { scrollTop: 48 };
  const menu = { focus: () => focused.push('menu'), closest: () => tree };
  const labels = ['工具', '公司'].map(folder => ({
    dataset: { folder }, focus: () => focused.push(folder), closest: () => tree
  }));
  let mobile = true;
  app.context.matchMedia = query => ({ matches: mobile && query === '(max-width: 900px)' });
  app.context.document.querySelector = selector => selector === '[data-tree-menu]' ? menu : null;
  app.context.document.querySelectorAll = selector => selector === '.tree-label' ? labels : [];
  app.elements.get('nav').firstElementChild = tree;

  app.run('treeMenuOpen = true');
  app.choose('公司');
  assert.deepEqual(focused, ['menu'], '收起目录后不能把焦点放在隐藏的分类按钮上');
  assert.equal(app.run('treeMenuOpen'), false);
  assert.equal(tree.scrollTop, 48);

  mobile = false;
  app.choose('工具');
  assert.deepEqual(focused, ['menu', '工具'], '切回桌面后聚焦仍可见的分类');
  assert.equal(tree.scrollTop, 48);

  mobile = true;
  app.choose('公司');
  assert.deepEqual(focused, ['menu', '工具', 'menu']);
});

test('看板只有嵌套分类才显示路径行，一级分类不重复名称', () => {
  const app = fixture({ layout: 'board', folder: '' });
  assert.doesNotMatch(app.html(), /class="board-path"/);
  app.choose('工具');
  assert.match(app.html(), /<p class="board-path" title="工具\/开发">工具\/开发<\/p>/);
});


test('默认跨分类搜索，多关键词匹配；切回当前分类和清空搜索都保留原分类', () => {
  const app = fixture({ layout: 'classic', folder: '工具' });
  app.search('office example.org');
  assert.equal(cardCount(app.html()), 10);
  assert.equal(app.run('state.folder'), '工具');
  assert.equal(app.elements.get('searchAll').attributes['aria-pressed'], 'true');
  app.run('state.searchLocal = true; render()');
  assert.equal(cardCount(app.html()), 0);
  assert.match(app.html(), /搜索全部分类/);
  app.search('');
  assert.equal(app.run('state.searchLocal'), false);
  assert.equal(app.run('state.folder'), '工具');
  assert.equal(cardCount(app.html()), 36);
});

test('过长网址不能通过置顶或批量标签写入无效配置', () => {
  const app = fixture();
  const href = 'https://example.org/' + 'x'.repeat(8192);
  app.context.href = href;
  assert.throws(() => app.run('saveLibraryValue("bm-pins", [href])'), /过长/);
  assert.throws(() => app.run('saveCustomMap(new Map([[href, {tags:"示例"}]]))'), /过长/);
  assert.equal(app.storage.get('bm-pins'), '[]');
  assert.equal(app.storage.get('bm-custom'), '{}');
});

test('置顶独立于分类，保存后可取消，搜索时收起置顶区', () => {
  const app = fixture({ layout: 'classic', folder: '工具' });
  assert.equal(app.elements.get('pinnedShelf').hidden, true);
  const url = 'https://example.com/tool/0';
  app.context.pinEvent = { target: { closest: selector => selector === '[data-pin]' ? { dataset: { pin: url } } : null } };
  app.run('pickFolder(pinEvent)');
  assert.equal(JSON.parse(app.storage.get('bm-pins'))[0], url);
  assert.equal(app.elements.get('pinnedShelf').hidden, false);
  app.choose('公司');
  assert.match(app.elements.get('pinnedGrid').innerHTML, /工具 0/);
  app.search('office');
  assert.equal(app.elements.get('pinnedShelf').hidden, true);
  app.search('');
  app.run('pickFolder(pinEvent)');
  assert.equal(app.storage.get('bm-pins'), '[]');
  assert.equal(app.elements.get('pinnedShelf').hidden, true);
  assert.equal(app.elements.get('pinnedGrid').innerHTML, '');
});

test('置顶卡片不带随当前分类变化的路径标签，分类列表里的同一书签照常显示', () => {
  const items = [{ title: 'React', href: 'https://react.dev/', host: 'react.dev', path: '开发/前端/框架', group: '开发' }];
  const app = fixture({ layout: 'classic', folder: '开发', items });
  app.storage.set('bm-pins', JSON.stringify(['https://react.dev/']));
  app.context.pinEvent = { target: { closest: selector => selector === '[data-pin]' ? { dataset: { pin: 'https://react.dev/' } } : null } };
  app.run('pickFolder(pinEvent)');
  const shelf = app.elements.get('pinnedGrid').innerHTML;
  assert.match(shelf, /React/);
  assert.doesNotMatch(shelf, /class="tag"/);
  assert.match(app.html(), /<span class="tag">框架<\/span>/, '分类列表仍显示区块以下的路径');
  app.run('render()');
  assert.doesNotMatch(app.elements.get('pinnedGrid').innerHTML, /class="tag"/);
});

test('置顶可向前或向后排序，刷新后沿用保存顺序，不改变分类列表', () => {
  const urls = [0, 1, 2].map(i => 'https://example.com/tool/' + i);
  const app = fixture({ layout: 'classic', folder: '工具', pins: urls });
  const original = app.html();
  app.context.urls = urls;
  assert.equal(app.run('reorderPinnedBookmark(urls[2], urls[0], false)'), true);
  assert.deepEqual(JSON.parse(app.storage.get('bm-pins')), [urls[2], urls[0], urls[1]]);
  assert.equal(app.run('reorderPinnedBookmark(urls[2], urls[1], true)'), true);
  assert.deepEqual(JSON.parse(app.storage.get('bm-pins')), urls);
  assert.equal(app.html(), original);
  app.run('reorderPinnedBookmark(urls[0], urls[1], true)');
  const reloaded = fixture({ pins: JSON.parse(app.storage.get('bm-pins')) });
  const html = reloaded.elements.get('pinnedGrid').innerHTML;
  const order = [...html.matchAll(/data-pinned-url="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(order, [urls[1], urls[0], urls[2]]);
  assert.match(html, /draggable="true"/);
  assert.doesNotMatch(app.html(), /draggable="true"/);
});

test('工作空间内移动置顶只交换可见位置，往返不改变隐藏和暂缺的书签', () => {
  const urls = [0, 1, 999, 2].map(i => 'https://example.com/tool/' + i);
  const app = fixture({ pins: urls });
  app.context.urls = urls;
  app.run('organizer = { visible: item => item.href !== urls[1], fresh: new Set() }; render()');
  assert.equal(app.run('reorderPinnedBookmark(urls[1], urls[0], false)'), false);
  assert.equal(app.run('reorderPinnedBookmark(urls[3], urls[0], false)'), true);
  assert.deepEqual(JSON.parse(app.storage.get('bm-pins')), [urls[3], urls[1], urls[2], urls[0]]);
  assert.equal(app.run('reorderPinnedBookmark(urls[3], urls[0], true)'), true);
  assert.deepEqual(JSON.parse(app.storage.get('bm-pins')), urls);
});

test('无效目标、未改变顺序和存储失败均保留原置顶顺序', () => {
  const urls = [0, 1].map(i => 'https://example.com/tool/' + i);
  const app = fixture({ pins: urls });
  app.context.urls = urls;
  for (const command of [
    'reorderPinnedBookmark(urls[0], urls[0], true)',
    'reorderPinnedBookmark(urls[0], "missing", true)',
    'reorderPinnedBookmark("missing", urls[0], true)',
    'reorderPinnedBookmark(urls[0], urls[1], false)'
  ]) assert.equal(app.run(command), false);
  app.context.bookmarkStorage.setItem = () => { throw new Error('storage denied'); };
  assert.equal(app.run('reorderPinnedBookmark(urls[0], urls[1], true)'), false);
  assert.equal(app.run('JSON.stringify(pinnedUrls)'), JSON.stringify(urls));
  assert.deepEqual(JSON.parse(app.storage.get('bm-pins')), urls);
  assert.match(app.elements.get('libraryStatus').textContent, /无法保存置顶顺序/);
});

test('“置顶顺序已保存”约 2.5 秒后自动消失，错误提示保留到下一次操作', () => {
  const urls = [0, 1].map(i => 'https://example.com/tool/' + i);
  const app = fixture({ pins: urls });
  const timers = [];
  app.context.setTimeout = (callback, ms) => { timers.push({ callback, ms }); return timers.length; };
  app.context.urls = urls;
  app.run('reorderPinnedBookmark(urls[0], urls[1], true)');
  const status = app.elements.get('libraryStatus');
  assert.equal(status.textContent, '置顶顺序已保存');
  assert.equal(timers.at(-1).ms, 2500);
  timers.at(-1).callback();
  assert.equal(status.textContent, '');
  app.context.bookmarkStorage.setItem = () => { throw new Error('storage denied'); };
  const pending = timers.length;
  // Order is now [1, 0]; moving 1 after 0 is a real change, so it reaches the failing save.
  assert.equal(app.run('reorderPinnedBookmark(urls[1], urls[0], true)'), false);
  assert.match(status.textContent, /无法保存置顶顺序/);
  assert.equal(timers.length, pending, '错误提示不设自动清除');
});

test('只有切换分类或布局时卡片播放入场动画，搜索和加载更多保持静止', () => {
  const app = fixture({ layout: 'classic', folder: '工具' });
  const entering = () => [app.elements.get('main').attributes['data-enter'], app.elements.get('pinnedGrid').attributes['data-enter']];
  assert.deepEqual(entering(), ['on', 'on']);
  app.search('工具 1');
  assert.deepEqual(entering(), ['off', 'off']);
  app.search('');
  app.context.event = { target: { closest: selector => selector === '#moreBtn' ? {} : null } };
  app.run('pickFolder(event)');
  assert.deepEqual(entering(), ['off', 'off']);
  app.choose('公司');
  assert.deepEqual(entering(), ['on', 'on']);
  app.run("document.documentElement.dataset.layout = 'board'; render()");
  assert.deepEqual(entering(), ['on', 'on']);
  const css = fs.readFileSync(path.join(__dirname, '../web/css/bookmarks.css'), 'utf8');
  assert.match(css, /:is\(#main, #pinnedGrid\)\[data-enter="off"\] \.card \{ animation: none; \}/);
});

test('跨分类搜索先排精确标题和域名，再排标题前缀、包含与路径；同分保持导入顺序', () => {
  const items = [
    ['手册', 'a.test', 'Git.io'],
    ['查 Git.io', 'b.test', '工作'],
    ['Git.io Docs', 'c.test', '文档'],
    ['主页', 'git.io', '工作'],
    ['Git.io 帮助', 'd.test', '文档'],
    ['Git.io', 'e.test', '收藏']
  ].map(([title, host, group]) => ({ title, host, group, path: group, href: 'https://' + host }));
  for (const layout of ['classic', 'table', 'tree', 'split', 'tiles']) {
    const app = fixture({ layout, items, folder: '工作' });
    const original = app.html();
    app.search('  GIT.io  ');
    assert.deepEqual([...app.html().matchAll(/data-key="https:\/\/([^"]+)"/g)].map(m => m[1]),
      ['e.test', 'git.io', 'c.test', 'd.test', 'b.test', 'a.test'], layout);
    app.run('state.searchLocal = true; render()');
    assert.equal(cardCount(app.html()), 2);
    assert.ok(app.html().indexOf('data-key="https://git.io"') < app.html().indexOf('data-key="https://b.test"'));
    app.search('');
    assert.equal(app.html(), original);
  }
});

test('搜索先排序再分页，保留分组布局和分类顺序设置', () => {
  const items = Array.from({ length: 44 }, (_, i) => ({
    title: i === 43 ? '开发' : '开发资源' + i, host: 'example.com', href: 'https://example.com/' + i,
    group: i < 36 ? '甲' : '乙', path: i < 36 ? '甲' : '乙'
  }));
  for (const layout of ['classic', 'board', 'accordion', 'shelves', 'index', 'text', 'waterfall']) {
    const app = fixture({ layout, items });
    app.run('categoryPreferences.set("", {order: ["甲", "乙"]})');
    app.search('开发');
    assert.equal(app.html().match(/data-key="([^"]+)"/)[1], items[43].href, layout);
    if (layout === 'classic') {
      assert.equal(cardCount(app.html()), 36);
      assert.match(app.html(), /<span class="tag">乙<\/span>/);
    } else {
      assert.equal(cardCount(app.html()), 16);
      assert.match(app.html(), /data-board-more="甲"/);
    }
    app.search('');
    assert.equal(app.run('orderedCategories(["甲","乙"]).join()'), '甲,乙');
  }
});

test('单个同名分区只显示一次标题，切换和退出搜索后恢复分类名', () => {
  const app = fixture({ layout: 'classic', folder: '公司/办公' });
  assert.equal(app.elements.get('libraryTitle').textContent, '公司 › 办公');
  assert.doesNotMatch(app.html(), /<h2/);
  app.search('办公');
  assert.equal(app.elements.get('libraryTitle').textContent, '搜索结果');
  app.search('');
  assert.equal(app.elements.get('libraryTitle').textContent, '公司 › 办公');
});

test('搜索关键词按字面匹配，标题和域名高亮保留大小写并转义特殊字符', () => {
  const app = fixture({ layout: 'classic', folder: '开发', items: [
    { title: '<测试> C++ & [Git]', host: 'git.test', href: 'https://git.test/', group: '开发', path: '开发' }
  ] });
  app.search('c++ [git] git.test <测试>');
  assert.match(app.html(), /<mark>&lt;测试&gt;<\/mark> <mark>C\+\+<\/mark> &amp; <mark>\[Git\]<\/mark>/);
  assert.match(app.html(), /<p><mark>git\.test<\/mark><\/p>/);
  assert.doesNotMatch(app.html(), /<测试>/);
  app.search('');
  assert.doesNotMatch(app.html(), /<mark>/);
});

test('名称、图标和备注随网址应用，原名称、备注可搜，置顶与访问记录共用显示名', () => {
  const href = 'https://example.com/tool/0';
  const app = fixture({ layout: 'classic', folder: '工具', pins: [href] });
  app.run('saveBookmarkCustom(ITEMS[0].href, { title: "资料 <A>", symbol: "📚", note: "语言参考 & 速查" }); render()');
  for (const html of [app.html(), app.elements.get('pinnedGrid').innerHTML]) {
    assert.match(html, /资料 &lt;A&gt;/);
    assert.match(html, /语言参考 &amp; 速查/);
    assert.match(html, /<span>📚<\/span>/);
    assert.doesNotMatch(html, /资料 <A>/);
  }
  assert.equal(app.run('itemsByUrl.get(ITEMS[0].href).title'), '资料 <A>');
  assert.equal(app.context.window.BOOKMARKS[0].title, '工具 0');
  app.search('语言参考');
  assert.equal(cardCount(app.html()), 1);
  assert.match(app.html(), /<mark>语言参考<\/mark>/);
  app.search('工具 0');
  assert.ok(app.html().includes('资料 &lt;A&gt;'));
  const custom = JSON.parse(app.storage.get('bm-custom'));
  const next = fixture({ layout: 'classic', folder: '新分类', custom,
    items: [{ href, title: '同步后的名称', host: 'example.com', path: '新分类', group: '新分类' }] });
  assert.match(next.html(), /资料 &lt;A&gt;/);
  next.run('saveBookmarkCustom(ITEMS[0].href, {}); render()');
  assert.match(next.html(), /同步后的名称/);
  assert.doesNotMatch(next.html(), /语言参考/);
  assert.deepEqual(JSON.parse(next.storage.get('bm-custom')), {});
});

test('同一地址的多条书签共享设置，恢复时分别显示各自原名，失败不提前改卡片', () => {
  const items = ['甲', '乙'].map(name => ({ title: name, href: 'https://same.test', host: 'same.test', path: name, group: name }));
  const app = fixture({ items });
  app.run('saveBookmarkCustom(ITEMS[0].href, {title:"共享"})');
  assert.equal(app.run('ITEMS.map(x => x.title).join()'), '共享,共享');
  app.run('saveBookmarkCustom(ITEMS[0].href, {})');
  assert.equal(app.run('ITEMS.map(x => x.title).join()'), '甲,乙');
  app.context.bookmarkStorage.setItem = () => { throw Error('存储失败'); };
  assert.throws(() => app.run('saveBookmarkCustom(ITEMS[0].href, {title:"自定义"})'), /存储失败/);
  assert.equal(app.run('ITEMS[0].title'), '甲');
});

test('无效本地图标不会变成第三方图片请求，也不会覆盖损坏的配置', () => {
  const href = 'https://example.com/tool/0';
  const app = fixture({ folder: '工具', custom: { [href]: { image: 'https://other.test/icon.png' } } });
  assert.doesNotMatch(app.html(), /other.test/);
  assert.throws(() => app.run('saveBookmarkCustom(ITEMS[0].href, {})'), /无法完整读取/);
});

test('图片图标随配置恢复，超过配置总量时保留上次设置', () => {
  const href = 'https://example.com/tool/0';
  const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  const app = fixture({ folder: '工具', custom: { [href]: { image } } });
  assert.ok(app.html().includes('class="custom-icon" src="' + image + '"'));
  app.storage.set('bm-pins', 'a'.repeat(512 * 1024));
  assert.throws(() => app.run('saveBookmarkCustom(ITEMS[0].href, {title:"新名称"})'), /512 KB/);
  assert.equal(app.run('ITEMS[0].image'), image);
  assert.equal(JSON.parse(app.storage.get('bm-custom'))[href].image, image);
});
