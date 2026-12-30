import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import { classEmblems } from '../src/data/class-emblems.ts';
import { createDeckClassIconUpdater } from '../src/deck-class-icons.ts';
import { classIconNames, dictionary } from '../src/i18n/dictionary.ts';
import { createDeckRuneIcons } from '../src/i18n/rune-icons.ts';
import { installTestGlobals } from './helpers/card-localization.ts';
import { assertTransparentWebpIcons } from './helpers/webp.ts';

const visibleTip = (document: Document) =>
  document.querySelector<HTMLElement>(
    '[data-hsguru-zh-icon-tooltip]:not([hidden])',
  );

test('all eleven classes have distinct 48px WebP emblems with transparency', () => {
  assertTransparentWebpIcons(Object.values(classEmblems), 11);
});

test('matches only the grid title end and existing table class image, including after refresh', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { document, Element, Event, MutationObserver } =
    parseHTML(`<html><head></head><body><main>
    <div class="decklist-info mage"><div class="level is-mobile">
      <div class="deck-text"><h2 class="deck-title">Unknown</h2></div>
      <div class="level-right" id="end"></div>
    </div></div>
    <div class="decklist-info mage dust-bar"><div class="level"><div class="level-right"></div></div></div>
    <table><tr><td>
      <div class="tw-flex"><figure class="image"><img id="hero" src="/images/icons/mage.png"></figure>
        <div><button data-clipboard-text="### Some deck"></button></div><div><a href="/archetype/Some">Some</a></div>
      </div>
      <div class="tw-flex"><figure class="image"><img src="/images/icons/mage.png"></figure></div>
    </td></tr></table>
    <img src="/images/icons/mage.png">
  </main></body></html>`);
  installTestGlobals(t, {
    document,
    Element,
    MutationObserver,
    window: Object.assign(new EventTarget(), {
      location: { pathname: '/decks/' },
      innerWidth: 800,
    }),
  });
  const hover = (element: Element, type = 'mouseover') =>
    element.dispatchEvent(new Event(type, { bubbles: true }));
  const update = createDeckClassIconUpdater();
  update(true);
  update(true);
  assert.equal(document.querySelectorAll('style').length, 1);
  const rules = Array.from(
    document.querySelector('style')!.sheet!.cssRules,
  ) as CSSStyleRule[];
  const property = '--hsguru-zh-emblem';
  const icons = rules.filter((rule) => rule.style.getPropertyValue(property));
  const grid = document.querySelector('.decklist-info')!;
  const hero = document.querySelector('#hero')!;
  const end = document.querySelector('#end')!;
  const order = rules.find((rule) => rule.style.order === '1')!;
  // linkedom 不渲染伪元素，核对 CSS 所选的宿主及其图片资源。
  const gridStyle = rules.find((rule) => rule.style.background)!;
  const tableStyle = rules.find(
    (rule) => rule.style.content === 'var(--hsguru-zh-emblem)',
  )!;
  assert.equal(gridStyle.style.width, '22px');
  assert.equal(gridStyle.style.height, '22px');
  assert.equal(gridStyle.style.getPropertyValue('margin-inline'), '1px');
  assert.ok(gridStyle.style.background.includes('var(--hsguru-zh-emblem)'));
  assert.equal(tableStyle.style.width, '24px');
  assert.equal(tableStyle.style.height, '24px');
  assert.equal(tableStyle.style.getPropertyValue('max-width'), '24px');
  assert.equal(tableStyle.style.getPropertyValue('max-height'), '24px');
  for (const [name, url] of Object.entries(classEmblems)) {
    grid.className = `decklist-info ${name}`;
    hero.setAttribute('src', `/images/icons/${name}.png`);
    const matched = icons.filter((rule) =>
      document.querySelector(rule.selectorText.replace('::after', '')),
    );
    assert.equal(matched.length, 1);
    const rule = matched[0];
    assert.ok(rule.style.getPropertyValue(property).includes(url));
    assert.ok(end.matches(gridStyle.selectorText.replace('::after', '')));
    assert.ok(hero.matches(tableStyle.selectorText));
    assert.ok(rule.selectorText.includes('.level-right::after'));
    assert.deepEqual(
      [...document.querySelectorAll(rule.selectorText.replace('::after', ''))],
      [end, hero],
    );
    assert.equal(
      document.querySelector(order.selectorText),
      hero.parentElement,
    );
    for (const element of [end, hero]) {
      hover(element);
      t.mock.timers.tick(150);
      assert.equal(element.hasAttribute('title'), false);
      assert.equal(
        visibleTip(document)?.textContent,
        dictionary[classIconNames[name]],
      );
      hover(element, 'mouseout');
      assert.equal(visibleTip(document), null);
    }
  }
  grid.className = 'decklist-info unknown';
  hero.setAttribute('src', '/images/icons/unknown.png');
  for (const element of document.querySelectorAll(
    '.level-right, img, button, .deck-title',
  )) {
    hover(element);
    t.mock.timers.tick(150);
    assert.equal(visibleTip(document), null);
  }
  assert.ok(
    icons.every(
      (rule) =>
        !document.querySelector(rule.selectorText.replace('::after', '')),
    ),
  );
  assert.equal(document.querySelector(order.selectorText), null);
  assert.ok(!end.matches(gridStyle.selectorText.replace('::after', '')));
  assert.ok(!hero.matches(tableStyle.selectorText));
});

test('restores native tooltips and respects changes made during hover', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { document, Element, Event, MutationObserver } = parseHTML(
    '<html><head></head><body><main></main></body></html>',
  );
  const location = new URL('https://www.hsguru.com/deck/123');
  installTestGlobals(t, {
    document,
    Element,
    MutationObserver,
    window: Object.assign(new EventTarget(), { location, innerWidth: 800 }),
  });
  const update = createDeckClassIconUpdater();
  update(true);
  document.querySelector('main')!.innerHTML = `
    <div class="decklist-info demonhunter"><div class="level">
      <div class="deck-text"><h2 class="deck-title">Deck</h2></div>
      <div class="level-right" title="Original"></div>
    </div></div>`;
  const icon = document.querySelector('.level-right')!;
  const hover = (type = 'mouseover') =>
    icon.dispatchEvent(new Event(type, { bubbles: true }));
  hover();
  assert.equal(icon.getAttribute('title'), '');
  t.mock.timers.tick(149);
  assert.equal(visibleTip(document), null);
  t.mock.timers.tick(1);
  assert.equal(visibleTip(document)?.textContent, '恶魔猎手');
  hover('mouseout');
  assert.equal(visibleTip(document), null);
  assert.equal(icon.getAttribute('title'), 'Original');
  hover();
  icon.setAttribute('title', 'Changed');
  hover('mouseout');
  t.mock.timers.tick(150);
  assert.equal(visibleTip(document), null);
  assert.equal(icon.getAttribute('title'), 'Changed');
  hover();
  location.pathname = '/matchups';
  update(true);
  hover();
  t.mock.timers.tick(150);
  assert.equal(visibleTip(document), null);
  assert.equal(icon.getAttribute('title'), 'Changed');
});

test('runes share a tooltip across the group outside deck pages and cancel stale hovers', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { document, Element, Event, MutationObserver } = parseHTML(
    '<html><body><main></main></body></html>',
  );
  const window = Object.assign(new EventTarget(), {
    location: { pathname: '/matchups' },
    innerWidth: 360,
    innerHeight: 480,
  });
  installTestGlobals(t, { document, Element, MutationObserver, window });
  const update = createDeckClassIconUpdater();
  update(true);
  const runes = createDeckRuneIcons(['B', 'U', 'U']);
  document.querySelector('main')!.append(runes);
  const [first, second] = runes.querySelectorAll('img');
  const enter = (element: Element) =>
    element.dispatchEvent(new Event('mouseover', { bubbles: true }));
  const leave = (from: Element, relatedTarget: Element | null) =>
    from.dispatchEvent(
      Object.assign(new Event('mouseout', { bubbles: true }), {
        relatedTarget,
      }),
    );
  enter(first);
  t.mock.timers.tick(100);
  leave(first, second);
  enter(second);
  t.mock.timers.tick(50);
  const tip = visibleTip(document)!;
  assert.equal(tip.style.left, '8px');
  assert.equal(tip.style.top, '6px');
  assert.equal(tip.textContent, '鲜血 ×1、邪恶 ×2');
  assert.equal(tip.style.pointerEvents, 'none');
  assert.equal(tip.parentElement, document.body);
  assert.equal(runes.textContent, '');
  leave(second, null);
  assert.equal(visibleTip(document), null);
  t.mock.method(runes, 'getBoundingClientRect', () => ({
    left: 300,
    width: 54,
    top: 40,
    bottom: 58,
  }));
  t.mock.method(tip, 'getBoundingClientRect', () => ({
    width: 120,
    height: 28,
  }));
  enter(first);
  t.mock.timers.tick(150);
  assert.equal(visibleTip(document), tip);
  assert.equal(tip.style.left, '232px');
  assert.equal(tip.style.top, '6px');
  document.dispatchEvent(new Event('scroll'));
  assert.equal(visibleTip(document), null);
  enter(second);
  runes.remove();
  t.mock.timers.tick(150);
  assert.equal(visibleTip(document), null);
  document.body.append(runes);
  enter(first);
  update(false);
  t.mock.timers.tick(150);
  assert.equal(document.querySelector('[role="tooltip"]'), null);
});
