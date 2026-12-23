import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { parseHTML } from 'linkedom';
import { PageTranslator } from '../src/i18n/page-translator';
import { installHsguruZhCn } from '../src/runtime';
import {
  createCardCache,
  installTestGlobals,
  setupCardStorage,
} from './helpers/card-localization';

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

// 等待受控请求触发的 Promise 链和菜单处理完成，不依赖实际网络或计时器。
const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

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
    '/decks/other',
  ]) {
    window.location.pathname = path;
    runtime.document.querySelector('main')!.textContent = path;
    await settle();
    assert.equal(styles().length, 0, path);
  }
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

test('deck emblems survive list to detail navigation and the translation toggle', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const runtime = setupRuntime(t, createCardCache(), '/');
  const { document } = runtime;
  const styles = () =>
    document.querySelectorAll('style[data-hsguru-zh-deck-classes]');
  await settle();
  assert.equal(styles().length, 0);

  window.location.pathname = '/decks';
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
  const listStyle = styles()[0];
  window.location.pathname = '/deck/1';
  main.innerHTML = original.replace(
    'href="/deck/1"',
    'href="/archetype/Egg%20DK"',
  );
  await settle();
  assert.equal(styles().length, 1);
  assert.equal(styles()[0], listStyle);
  assert.equal(main.querySelectorAll('a img').length, 3);
  window.location.pathname = '/decks';
  main.innerHTML = original;
  await settle();
  assert.equal(styles()[0], listStyle);
  window.location.pathname = '/decks/other';
  main.textContent = 'Home';
  await settle();
  assert.equal(styles().length, 0);
});
