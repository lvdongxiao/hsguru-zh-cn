import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import {
  getChineseCardRenderUrl,
  localizeCardImages,
  restoreCardImages,
} from '../src/card-images.ts';
import { installTestGlobals } from './helpers/card-localization.ts';

test('builds a Chinese HearthstoneJSON card render URL', () => {
  assert.equal(
    getChineseCardRenderUrl('CORE_BT_351'),
    'https://art.hearthstonejson.com/v1/render/latest/zhCN/512x/CORE_BT_351.png',
  );
});

test('restoration respects site changes made after localization', (t) => {
  const { document, Element, HTMLElement, HTMLImageElement, Document } =
    parseHTML(
      '<html><body><a href="/card/1"><img src="old.png"><img><div class="decklist-card-image"></div></a></body></html>',
    );
  installTestGlobals(t, { Element, HTMLElement, HTMLImageElement, Document });
  const [image, empty] = document.querySelectorAll('img');
  const preview = document.querySelector('div')!;
  preview.style.backgroundImage = 'url("old.png")';
  localizeCardImages(document, { '1': 'CARD_1' });
  image.src = 'new.png';
  preview.style.backgroundImage = 'url("new.png")';
  restoreCardImages(document);
  assert.equal(image.src, 'new.png');
  assert.equal(preview.style.backgroundImage, 'url("new.png")');
  assert.equal(empty.hasAttribute('src'), false);
  assert.doesNotMatch(document.body.innerHTML, /data-hsguru-zh/);
});

test('restores images and previews after their original card selectors disappear', (t) => {
  const { document, Element, HTMLElement, HTMLImageElement, Document } =
    parseHTML(
      '<html><body><a href="/card/1"><img src="original.png"><div class="decklist-card-image"></div></a></body></html>',
    );
  installTestGlobals(t, { Element, HTMLElement, HTMLImageElement, Document });
  const image = document.querySelector('img')!;
  const preview = document.querySelector('div')!;
  preview.style.backgroundImage = 'url("original.png")';
  localizeCardImages(document, { '1': 'CARD_1' });
  assert.match(image.src, /CARD_1/);
  assert.match(preview.style.backgroundImage, /CARD_1/);
  image.parentElement!.removeAttribute('href');
  preview.className = 'other';
  restoreCardImages(document);
  assert.equal(image.src, 'original.png');
  assert.equal(preview.style.backgroundImage, 'url("original.png")');
  assert.doesNotMatch(document.body.innerHTML, /data-hsguru-zh/);
});

test('localizes nested and sibling hover previews and restores their original backgrounds', (t) => {
  const dom = parseHTML(`<html><body><main>
    <a href="/card/127099"><div class="decklist-card-image"></div></a>
    <div id="compact-card-preview-1"></div>
  </main></body></html>`);
  const { document, Element, HTMLElement, HTMLImageElement, Document } = dom;
  installTestGlobals(t, { Element, HTMLElement, HTMLImageElement, Document });
  const root = document.querySelector('main')!;
  const compact = root.querySelector<HTMLElement>('#compact-card-preview-1')!;
  const nested = root.querySelector<HTMLElement>('.decklist-card-image')!;
  compact.style.backgroundImage = 'url("english-card.png")';
  nested.style.backgroundImage = 'url("nested-card.png")';
  const original = root.innerHTML;
  const resources = { '127099': 'CAP_107' };
  const expected = `url("${getChineseCardRenderUrl('CAP_107')}")`;

  localizeCardImages(root, resources);
  assert.equal(compact.style.backgroundImage, expected);
  assert.equal(nested.style.backgroundImage, expected);
  localizeCardImages(compact, resources);
  restoreCardImages(root);
  assert.equal(root.innerHTML, original);

  const added = document.createElement('div');
  added.id = 'compact-card-preview-2';
  added.style.backgroundImage = 'url("new-card.png")';
  localizeCardImages(added, resources);
  assert.equal(added.style.backgroundImage, 'url("new-card.png")');
  root.append(added);
  localizeCardImages(added, {});
  assert.equal(added.style.backgroundImage, 'url("new-card.png")');
  localizeCardImages(added, resources);
  assert.equal(added.style.backgroundImage, expected);
  restoreCardImages(added);
  assert.equal(added.style.backgroundImage, 'url("new-card.png")');

  const other = document.createElement('a');
  other.href = '/card/2';
  root.append(other);
  localizeCardImages(root, resources);
  assert.equal(compact.style.backgroundImage, 'url("english-card.png")');
  assert.equal(nested.style.backgroundImage, expected);
});
