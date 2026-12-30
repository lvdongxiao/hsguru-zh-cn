import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { setImmediate as settle } from 'node:timers/promises';
import { parseHTML } from 'linkedom';
import { PageTranslator } from '../src/i18n/page-translator.ts';
import { installHsguruZhCn } from '../src/runtime.ts';
import {
  createCardCache,
  installTestGlobals,
  setupCardStorage,
} from './helpers/card-localization.ts';

function setupRuntime(t: TestContext, cache?: unknown, path = '/') {
  const storage = setupCardStorage(t, cache);
  const { window: dom } = parseHTML(
    '<html lang="en"><body><main><a href="/card/1"><span class="card-name">Example Card</span></a></main></body></html>',
  );
  const { document } = dom;
  const menus = new Map<number, { caption: string; callback: () => void }>();
  let nextId = 0;
  const windowStub = {
    location: new URL(path, 'https://www.hsguru.com/'),
    addEventListener: dom.addEventListener.bind(dom),
    removeEventListener: dom.removeEventListener.bind(dom),
    navigator: {},
    requestAnimationFrame: () => 0,
    setTimeout: () => 0,
    clearTimeout: () => {},
  };
  Object.defineProperty(document, 'readyState', { value: 'complete' });
  installTestGlobals(t, {
    document,
    window: windowStub,
    unsafeWindow: windowStub,
    Element: dom.Element,
    Text: dom.Text,
    Document: dom.Document,
    HTMLElement: dom.HTMLElement,
    HTMLImageElement: dom.HTMLImageElement,
    HTMLOptionElement: dom.HTMLOptionElement,
    NodeFilter: { SHOW_ELEMENT: 1, SHOW_TEXT: 4 },
    MutationObserver: dom.MutationObserver,
    localStorage: { getItem: () => null, setItem: () => {} },
    GM_registerMenuCommand: (caption: string, callback: () => void) => {
      const id = ++nextId;
      menus.set(id, { caption, callback });
      return id;
    },
    GM_unregisterMenuCommand: (id: number) => menus.delete(id),
    GM_setClipboard: () => {},
  });
  t.mock.method(console, 'info', () => {});
  t.mock.method(console, 'warn', () => {});
  const applyResources = t.mock.method(
    PageTranslator.prototype,
    'replaceResources',
  );
  installHsguruZhCn();
  return {
    ...storage,
    document,
    applyResources,
    menuLabels: () => [...menus.values()].map(({ caption }) => caption),
    clickMenu(text: string) {
      const menu = [...menus.values()].find(({ caption }) =>
        caption.includes(text),
      );
      assert.ok(menu, `Missing menu: ${text}`);
      menu.callback();
    },
    notice: () =>
      document.querySelector('[data-hsguru-zh-card-update-notice]')
        ?.textContent,
    name: () => document.querySelector('.card-name')!.textContent,
  };
}

test('observes individual attribute changes and restores the latest site values', async (t) => {
  const runtime = setupRuntime(t, createCardCache(), '/profile/settings');
  const { document } = runtime;
  const input = document.createElement('input');
  const image = document.createElement('img');
  document.body.append(input);
  document.querySelector('a')!.append(image);
  await settle();
  const localized = image.src;
  assert.match(localized, /CARD_1\.png$/);
  // 分批更改属性，确保每个属性都能单独触发翻译。
  for (const attribute of [
    'placeholder',
    'aria-label',
    'title',
    'data-confirm',
  ]) {
    input.setAttribute(attribute, 'Home');
    await settle();
    assert.equal(input.getAttribute(attribute), '首页');
  }
  input.title = 'Decks';
  image.alt = 'Example Card';
  await settle();
  assert.equal(input.title, '套牌');
  assert.equal(image.alt, '缓存译名');
  image.src = '/new-card.png';
  await settle();
  assert.equal(image.src, localized);
  runtime.clickMenu('切换为英文');
  await settle();
  assert.equal(input.title, 'Decks');
  assert.equal(image.alt, 'Example Card');
  assert.equal(image.src, '/new-card.png');
});

test('reused card links update names, attributes, images and sibling previews when only the id changes', async (t) => {
  const cache = createCardCache();
  cache.namesByDbfId.push(['2', '第二张']);
  cache.renderIdsByDbfId.push(['2', 'CARD_2']);
  const runtime = setupRuntime(t, cache, '/decks');
  const { document } = runtime;
  const link = document.querySelector('a')!;
  link.title = 'Example Card';
  link.setAttribute('aria-label', '2x Example Card');
  const image = document.createElement('img');
  image.src = 'original.png';
  image.alt = 'Example Card';
  link.append(image);
  const preview = document.createElement('div');
  preview.id = 'compact-card-preview-1';
  preview.style.backgroundImage = 'url("original.png")';
  link.after(preview);
  await settle();
  assert.equal(runtime.name(), '缓存译名');
  assert.match(image.src, /CARD_1/);
  link.setAttribute('href', '/card/2');
  await settle();
  assert.equal(runtime.name(), '第二张');
  assert.equal(link.title, '第二张');
  assert.equal(link.getAttribute('aria-label'), '2x 第二张');
  assert.equal(image.alt, '第二张');
  assert.match(image.src, /CARD_2/);
  assert.match(preview.style.backgroundImage, /CARD_2/);
  link.setAttribute('href', '/card/999');
  await settle();
  assert.equal(runtime.name(), 'Example Card');
  assert.equal(link.title, 'Example Card');
  assert.equal(image.src, 'original.png');
  assert.equal(preview.style.backgroundImage, 'url("original.png")');
  link.setAttribute('href', '/card/1');
  await settle();
  link.setAttribute('href', '/other');
  await settle();
  assert.equal(image.src, 'original.png');
  assert.equal(preview.style.backgroundImage, 'url("original.png")');
  runtime.clickMenu('切换为英文');
  assert.equal(image.alt, 'Example Card');
  assert.equal(link.getAttribute('aria-label'), '2x Example Card');
});

test('reused card detail fields follow navigation and fall back to the original for missing data', async (t) => {
  const cache = createCardCache();
  cache.namesByDbfId.push(['2', '第二张']);
  cache.textsByDbfId.push(['2', '<b>战吼：</b>抽一张牌。']);
  const runtime = setupRuntime(t, cache, '/card/1');
  const main = runtime.document.querySelector('main')!;
  main.innerHTML =
    '<h1>Example Card</h1><table><tr><td>Text</td><td>Original text</td></tr></table>';
  const title = main.querySelector('h1')!;
  const cell = main.querySelector('td:last-child')!;
  await settle();
  assert.equal(title.textContent, '缓存译名');
  assert.equal(cell.textContent, '缓存文本');
  window.location.pathname = '/card/2';
  main.setAttribute('title', 'Decks');
  await settle();
  assert.equal(title.textContent, '第二张');
  assert.equal(cell.textContent, '战吼：抽一张牌。');
  window.location.pathname = '/card/999';
  main.removeAttribute('title');
  await settle();
  assert.equal(title.textContent, 'Example Card');
  assert.equal(cell.textContent, 'Original text');
});

test('handles card_id changes without requiring a new image node or src', async (t) => {
  const cache = createCardCache();
  cache.renderIdsByDbfId.push(['2', 'CARD_2']);
  const runtime = setupRuntime(t, cache, '/card/1');
  const { document } = runtime;
  const host = document.createElement('div');
  host.setAttribute('card_id', '1');
  const image = document.createElement('img');
  image.src = 'original.png';
  host.append(image);
  document.body.append(host);
  await settle();
  assert.match(image.src, /CARD_1/);
  host.setAttribute('card_id', '2');
  await settle();
  assert.match(image.src, /CARD_2/);
  host.removeAttribute('card_id');
  await settle();
  assert.equal(image.src, 'original.png');
});

test('shows the active local download date across cache reads, refreshes and language changes', async (t) => {
  const now = new Date(2026, 0, 2, 0, 15).getTime();
  t.mock.method(Date, 'now', () => now);
  const runtime = setupRuntime(t, {
    ...createCardCache(),
    updatedAt: new Date(2025, 11, 31, 23, 50).getTime(),
  });
  const menu = '🔄 更新卡牌翻译数据';
  const cached = `${menu}（拉取于 2025-12-31）`;
  const refreshed = `${menu}（拉取于 2026-01-02）`;
  assert.deepEqual(runtime.menuLabels(), ['🌐 切换为英文', menu]);
  await settle();
  assert.equal(runtime.requests.length, 0);
  assert.deepEqual(runtime.menuLabels(), ['🌐 切换为英文', cached]);

  runtime.clickMenu(menu);
  assert.equal(runtime.menuLabels()[1], cached);
  runtime.failNetwork();
  await settle();
  assert.deepEqual(runtime.menuLabels(), ['🌐 切换为英文', cached]);

  runtime.clickMenu(menu);
  runtime.completeNetwork(2);
  await settle();
  assert.deepEqual(runtime.menuLabels(), ['🌐 切换为英文', refreshed]);
  runtime.clickMenu('切换为英文');
  assert.deepEqual(runtime.menuLabels(), ['🌐 切换为中文', refreshed]);
});

test('omits the date when no card data could be loaded', async (t) => {
  const runtime = setupRuntime(t);
  runtime.failNetwork();
  await settle();
  assert.deepEqual(runtime.menuLabels(), [
    '🌐 切换为英文',
    '🔄 更新卡牌翻译数据',
  ]);
});

test('a manual update during startup shares one download and applies its result once', async (t) => {
  const runtime = setupRuntime(t, { ...createCardCache(), updatedAt: 0 });
  const image = runtime.document.createElement('img');
  image.src = '/original.png';
  runtime.document.querySelector('a')!.append(image);
  await settle();
  assert.equal(image.src, '/original.png');
  runtime.clickMenu('更新卡牌翻译数据');
  runtime.clickMenu('更新卡牌翻译数据');
  assert.equal(runtime.requests.length, 2);
  assert.equal(runtime.notice(), '正在更新卡牌翻译数据…');
  runtime.completeNetwork();
  await settle();
  assert.equal(runtime.writes.length, 1);
  assert.equal(runtime.applyResources.mock.callCount(), 1);
  assert.equal(runtime.name(), '新译名');
  assert.match(image.src, /CARD_1\.png$/);
  assert.equal(runtime.notice(), '卡牌翻译数据已更新（1 张）');
});

test('manual updates bypass startup cache and preserve the translation toggle', async (t) => {
  const runtime = setupRuntime(t, createCardCache());
  // 即使缓存加载的 continuation 尚未完成，手动更新也必须请求网络。
  runtime.clickMenu('更新卡牌翻译数据');
  assert.equal(runtime.requests.length, 2);
  await settle();
  assert.equal(runtime.name(), '缓存译名');
  runtime.clickMenu('切换为英文');
  assert.equal(runtime.name(), 'Example Card');
  runtime.completeNetwork();
  await settle();
  assert.equal(runtime.name(), 'Example Card');
  assert.equal(runtime.notice(), '卡牌翻译数据已更新（1 张）');
  runtime.clickMenu('切换为中文');
  assert.equal(runtime.name(), '新译名');
  assert.equal(runtime.applyResources.mock.callCount(), 2);
});

test('a failed shared startup update preserves cached text and allows a later menu retry', async (t) => {
  const runtime = setupRuntime(t, { ...createCardCache(), updatedAt: 0 });
  runtime.clickMenu('更新卡牌翻译数据');
  assert.equal(runtime.requests.length, 2);
  runtime.failNetwork();
  await settle();
  assert.equal(runtime.name(), '缓存译名');
  assert.equal(runtime.notice(), '更新失败，已继续使用原有缓存');
  assert.equal(runtime.applyResources.mock.callCount(), 1);

  runtime.clickMenu('更新卡牌翻译数据');
  assert.equal(runtime.requests.length, 4);
  runtime.completeNetwork(2);
  await settle();
  assert.equal(runtime.name(), '新译名');
  assert.equal(runtime.notice(), '卡牌翻译数据已更新（1 张）');
  assert.equal(runtime.applyResources.mock.callCount(), 2);
});

test('a failed refresh keeps newer in-memory data when the previous cache write failed', async (t) => {
  const runtime = setupRuntime(t, createCardCache());
  await settle();
  runtime.failCacheWrites();
  runtime.clickMenu('更新卡牌翻译数据');
  runtime.completeNetwork();
  await settle();
  assert.equal(runtime.name(), '新译名');
  runtime.clickMenu('更新卡牌翻译数据');
  runtime.failNetwork(2);
  await settle();
  assert.equal(runtime.name(), '新译名');
  assert.equal(runtime.notice(), '更新失败，已保留当前卡牌翻译');
  assert.equal(runtime.applyResources.mock.callCount(), 2);
});

test('disabling translation clears copy feedback even with pending pointer events', async (t) => {
  const runtime = setupRuntime(t, createCardCache());
  const { document } = runtime;
  const button = document.createElement('button');
  button.setAttribute('aria-label', 'Copy');
  button.setAttribute('data-balloon-pos', 'up');
  button.setAttribute(
    'data-clipboard-text',
    '### BUU Egg DK\n' + 'A'.repeat(50),
  );
  document.body.append(button);
  await settle();
  const frames: FrameRequestCallback[] = [];
  window.requestAnimationFrame = (callback) => frames.push(callback);
  const { Event } = document.defaultView!;
  button.dispatchEvent(new Event('click', { bubbles: true }));
  assert.equal(button.getAttribute('aria-label'), '已复制');
  button.dispatchEvent(new Event('pointerleave'));
  runtime.clickMenu('切换为英文');
  button.dispatchEvent(new Event('pointerleave'));
  for (const frame of frames) frame(0);
  await settle();
  assert.equal(button.getAttribute('aria-label'), 'Copy');
  assert.equal(button.getAttribute('data-balloon-pos'), 'up');
  assert.equal(document.querySelector('[data-hsguru-zh-copy-feedback]'), null);
});

test('deck emblems load on direct detail visits and ignore unrelated routes', async (t) => {
  const runtime = setupRuntime(
    t,
    createCardCache(),
    '/deck/43865456/?format=2',
  );
  const styles = () =>
    runtime.document.querySelectorAll('style[data-hsguru-zh-deck-classes]');
  await settle();
  assert.equal(styles().length, 1);
  runtime.clickMenu('切换为英文');
  assert.equal(styles().length, 0);
  runtime.clickMenu('切换为中文');
  assert.equal(styles().length, 1);

  for (const path of [
    '/deck/123/edit',
    '/deck/abc',
    '/deck/',
    '/deckviewer/other',
    '/decks/other',
    '/archetype/',
    '/archetype/Quest%20Priest/cards',
  ]) {
    window.location.pathname = path;
    runtime.document.querySelector('main')!.textContent = path;
    await settle();
    assert.equal(styles().length, 0, path);
  }
});

test('translates viewer controls and keeps both layouts clear of the remove button', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const runtime = setupRuntime(
    t,
    createCardCache(),
    '/deckviewer?view_mode=vertical',
  );
  const { document } = runtime;
  const main = document.querySelector('main')!;
  const copy = `<div><button data-clipboard-text="### C'Thun DH"></button></div>`;
  const remove =
    '<button class="delete" aria-label="Remove deck" phx-click="delete" phx-value-index="0"></button>';
  main.innerHTML = `<form id="add_deck_form">
    <a title="Highlight cards rotating out of Standard">Rotation</a>
    <a title="Vertical View" href="?view_mode=vertical"><span> Vertical </span></a>
    <a title="Horizontal View" href="?view_mode=horizontal"><span>Horizontal</span></a>
    <a>HSDeckViewer</a></form>
    <div class="decklist-info demonhunter"><div class="level is-mobile">
      ${copy}<div class="level-left deck-text"><h2 class="deck-title">C'Thun DH</h2></div>
      <div class="level-right">${remove}</div>
    </div></div>`;
  const original = main.innerHTML;
  await settle();
  assert.deepEqual(
    [...main.querySelectorAll<HTMLAnchorElement>('form a')].map((a) => [
      a.textContent,
      a.title,
    ]),
    [
      ['轮换', '高亮显示即将退出标准模式的卡牌'],
      [' 纵向 ', '纵向视图'],
      ['横向', '横向视图'],
      ['HSDeckViewer', ''],
    ],
  );
  const rules = Array.from(
    document.querySelector<HTMLStyleElement>(
      'style[data-hsguru-zh-deck-classes]',
    )!.sheet!.cssRules,
  ) as CSSStyleRule[];
  const host = main.querySelector('.level-right')!;
  const beforeDelete = rules.find((rule) => rule.style.order === '-1')!;
  const flexible = rules.find((rule) => rule.style.flex)!;
  assert.ok(host.matches(beforeDelete.selectorText.replace('::after', '')));
  assert.ok(main.querySelector('.deck-text')!.matches(flexible.selectorText));
  assert.equal(flexible.style.getPropertyValue('min-width'), '0');
  const hover = (element: Element) => {
    element.dispatchEvent(
      new document.defaultView!.Event('mouseover', { bubbles: true }),
    );
    t.mock.timers.tick(150);
    return document.querySelector('[role="tooltip"]:not([hidden])')
      ?.textContent;
  };
  const checkButtons = () => {
    const button = main.querySelector('.delete')!;
    assert.equal(button.getAttribute('aria-label'), '移除套牌');
    assert.equal(button.getAttribute('phx-click'), 'delete');
    assert.equal(button.getAttribute('phx-value-index'), '0');
    assert.equal(hover(button), undefined);
    const clipboard = main.querySelector('[data-clipboard-text]')!;
    assert.equal(
      clipboard.getAttribute('data-clipboard-text'),
      "### C'Thun DH",
    );
    assert.equal(hover(clipboard), undefined);
  };
  assert.equal(hover(host), '恶魔猎手');
  checkButtons();
  runtime.clickMenu('切换为英文');
  assert.equal(main.innerHTML, original);
  runtime.clickMenu('切换为中文');
  window.location.search = '?view_mode=horizontal';
  const row = `<div class="tw-flex tw-flex-1"><figure class="image"><img src="/images/icons/demonhunter.png"></figure>${copy}</div>`;
  main.innerHTML = `<div class="tw-flex">${row}${remove}</div><div class="tw-flex">${row}</div>`;
  const horizontal = main.innerHTML;
  await settle();
  const [icon, unrelated] = main.querySelectorAll('img');
  assert.equal(hover(icon), '恶魔猎手');
  checkButtons();
  assert.equal(hover(unrelated), undefined);
  runtime.clickMenu('切换为英文');
  assert.equal(main.innerHTML, horizontal);
  assert.equal(
    document.querySelector('style[data-hsguru-zh-deck-classes]'),
    null,
  );
});

test('translates loading and refreshed archetype recommendations with the deck emblem', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const runtime = setupRuntime(
    t,
    createCardCache(),
    '/archetype/C%27Thun%20DH?format=2',
  );
  const { document } = runtime;
  const panel = document.createElement('div');
  panel.id = 'archetype_top_decks';
  panel.innerHTML = '<div>Loading top decks...</div>';
  document.querySelector('main')!.append(panel);
  await settle();
  assert.equal(panel.textContent, '正在加载热门套牌…');

  const href = '/decks?order_by=total&player_deck_archetype[]=C%27Thun+DH';
  panel.innerHTML = `<section id="archetype_top_decks_popular">
    <div><div class="subtitle">Most Played & Highest Winrate</div>
      <a href="${href}"> View all → </a></div>
    <div class="decklist-info demonhunter"><div class="level is-mobile">
      <div><button data-clipboard-text="### C'Thun DH"></button></div>
      <div class="level-left deck-text"><h2 class="deck-title"><a href="/deck/1">C'Thun DH</a></h2></div>
      <div class="level-right"></div>
    </div></div>
  </section>`;
  const original = panel.innerHTML;
  await settle();
  assert.equal(
    panel.querySelector('.subtitle')!.textContent,
    '对局数最多且胜率最高',
  );
  const link = panel.querySelector('a')!;
  assert.equal(link.textContent, ' 查看全部 → ');
  assert.equal(link.getAttribute('href'), href);
  assert.equal(panel.querySelector('.deck-title')!.textContent, '克苏恩瞎');
  assert.equal(
    panel.querySelector('button')!.getAttribute('data-clipboard-text'),
    "### C'Thun DH",
  );
  panel
    .querySelector('.level-right')!
    .dispatchEvent(
      new document.defaultView!.Event('mouseover', { bubbles: true }),
    );
  t.mock.timers.tick(150);
  assert.equal(
    document.querySelector('[role="tooltip"]')?.textContent,
    '恶魔猎手',
  );
  runtime.clickMenu('切换为英文');
  assert.equal(panel.innerHTML, original);
  assert.equal(document.querySelector('[role="tooltip"]'), null);
});

test('clears the old tooltip when a grid entry changes only its class', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { document } = setupRuntime(t, createCardCache(), '/decks');
  const main = document.querySelector('main')!;
  main.innerHTML = `<div class="decklist-info mage"><div class="level">
    <div class="deck-text"><h2 class="deck-title">Deck</h2></div>
    <div class="level-right"></div>
  </div></div>`;
  await settle();
  const grid = main.querySelector('.decklist-info')!;
  const end = grid.querySelector('.level-right')!;
  const tooltip = () =>
    document.querySelector('[role="tooltip"]:not([hidden])');
  const hover = () => {
    end.dispatchEvent(
      new document.defaultView!.Event('mouseover', { bubbles: true }),
    );
    t.mock.timers.tick(150);
  };
  hover();
  await settle();
  assert.equal(tooltip()?.textContent, '法师');
  grid.className = 'decklist-info hunter';
  await settle();
  assert.equal(tooltip()?.textContent, undefined);
  hover();
  assert.equal(tooltip()?.textContent, '猎人');
});

test('deck emblems survive homepage, list and detail navigation and the translation toggle', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const runtime = setupRuntime(t, createCardCache(), '/');
  const { document } = runtime;
  const styles = () =>
    document.querySelectorAll('style[data-hsguru-zh-deck-classes]');
  await settle();
  assert.equal(styles().length, 1);

  const main = document.querySelector('main')!;
  main.innerHTML = `<div class="decklist-info deathknight"><div class="level is-mobile">
    <div><button data-clipboard-text="### XL BUU Egg DK" phx-click="copy"></button></div>
    <div class="level-left deck-text"><h2 class="deck-title"><span><a href="/deck/1">XL BUU Egg DK</a></span></h2></div>
    <div class="level-right"></div>
  </div></div>`;
  const original = main.innerHTML;
  await settle();
  assert.equal(styles().length, 1);
  assert.equal(main.querySelector('a')!.textContent, 'XL蛋DK');
  assert.equal(main.querySelectorAll('a img').length, 3);
  assert.equal(
    main.querySelector('button')!.getAttribute('data-clipboard-text'),
    '### XL BUU Egg DK',
  );
  assert.equal(main.querySelector('button')!.getAttribute('phx-click'), 'copy');
  const end = main.querySelector('.level-right')!;
  const hover = () =>
    end.dispatchEvent(
      new document.defaultView!.Event('mouseover', { bubbles: true }),
    );
  hover();
  t.mock.timers.tick(150);
  await settle();
  const tooltip = () => document.querySelector('[role="tooltip"]');
  assert.equal(tooltip()?.textContent, '死亡骑士');
  assert.equal(end.hasAttribute('title'), false);
  assert.equal(
    main.querySelector('[data-hsguru-zh-runes]')!.getAttribute('aria-label'),
    '鲜血 ×1、邪恶 ×2',
  );
  runtime.clickMenu('切换为英文');
  await settle();
  hover();
  t.mock.timers.tick(150);
  assert.equal(tooltip(), null);
  assert.equal(end.hasAttribute('title'), false);
  assert.equal(styles().length, 0);
  assert.equal(main.innerHTML, original);

  runtime.clickMenu('切换为中文');
  await settle();
  assert.equal(styles().length, 1);
  const homeStyle = styles()[0];
  window.location.pathname = '/decks';
  main.innerHTML = original;
  await settle();
  assert.equal(styles()[0], homeStyle);
  window.location.pathname = '/deck/1';
  main.innerHTML = original.replace(
    'href="/deck/1"',
    'href="/archetype/Egg%20DK"',
  );
  await settle();
  assert.equal(styles().length, 1);
  assert.equal(styles()[0], homeStyle);
  assert.equal(main.querySelectorAll('a img').length, 3);
  window.location.pathname = '/decks';
  main.innerHTML = original;
  await settle();
  assert.equal(styles()[0], homeStyle);
  window.location.pathname = '/decks/other';
  main.textContent = 'Home';
  await settle();
  assert.equal(styles().length, 0);
  window.location.pathname = '/';
  main.innerHTML = original;
  await settle();
  assert.equal(styles().length, 1);
});
