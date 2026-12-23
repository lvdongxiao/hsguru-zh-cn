import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import {
  getChineseCardRenderUrl,
  localizeCardImages,
  restoreCardImages,
} from '../src/card-images';
import { installTestGlobals } from './helpers/card-localization';

test('builds a Chinese HearthstoneJSON card render URL', () => {
  assert.equal(
    getChineseCardRenderUrl('CORE_BT_351'),
    'https://art.hearthstonejson.com/v1/render/latest/zhCN/512x/CORE_BT_351.png',
  );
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
});
