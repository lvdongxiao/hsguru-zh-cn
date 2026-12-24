import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createHsguruDeckCopyText,
  installDeckClipboardTranslation,
  translateCopiedDeckText,
} from '../src/clipboard.ts';

const wildDeck = [
  '### XL Blood DK',
  '# Class: Death Knight',
  '# Format: Wild',
  '#',
  '# 2x (1) Example Card',
  '#',
  'AAEBAfHhBA6X7wTtWSoAbHpAa7sQaWywap9QaCmAeRqweZsQfQvwfqyQe=',
].join('\n');

const hsguruCopiedDeck = [
  '### Zee Shaman',
  'AAECAaoICNOeBsODB9C/B4LUB5vUB9DbB4jdB9/lBwue1ATt5gbgnQeYrAexsAePvge1wAfJwAfJ2wfI5Qfm/QcAAA==',
  '### You can view this deck at https://www.hsguru.com/deck/41132478',
].join('\n');

const translatedDeck = [
  '### 随从萨',
  hsguruCopiedDeck.split('\n')[1],
  '### 查看套牌： https://www.hsguru.com/deck/41132478',
].join('\n');

test('preserves card lists and codes in copied Hearthstone text', () => {
  const translated = translateCopiedDeckText(wildDeck);
  assert.equal(translated.split('\n')[0], '### XL血DK');
  assert.equal(
    translated.split('\n').slice(1).join('\n'),
    wildDeck.split('\n').slice(1).join('\n'),
  );
});

test('leaves unrelated copied text unchanged', () => {
  for (const body of ['ordinary markdown', '# Class:', '# Format:']) {
    const source = `### XL Blood DK\n${body}`;
    assert.equal(translateCopiedDeckText(source), source);
  }
});

test('translates the HSGuru footer and preserves the URL and trailing blank lines', () => {
  assert.equal(translateCopiedDeckText(hsguruCopiedDeck), translatedDeck);
  for (const eol of ['\n', '\r\n']) {
    const source =
      hsguruCopiedDeck.replace('Zee Shaman', '随从萨').replaceAll('\n', eol) +
      eol +
      eol;
    const expected = translatedDeck.replaceAll('\n', eol) + eol + eol;
    assert.equal(translateCopiedDeckText(source), expected);
    assert.equal(translateCopiedDeckText(expected), expected);
  }
});

test('does not translate lookalike links, non-final comments or text without a deck code', () => {
  const deck = hsguruCopiedDeck.replace('Zee Shaman', '随从萨');
  for (const source of [
    deck.replace('www.hsguru.com', 'www.hsguru.com.example'),
    deck.replace('/deck/41132478', '/player/41132478'),
    deck.replace('### You can', '# You can'),
    deck + '\n# Notes',
    deck.split('\n')[2],
  ]) {
    assert.equal(translateCopiedDeckText(source), source);
  }
});

test('drops rune prefixes only from the copied title and preserves the full deck payload', () => {
  for (const name of ['BUU Egg DK', 'BBF Egg DK', 'BFU Egg DK', 'FFF Egg DK']) {
    const source = hsguruCopiedDeck.replace('Zee Shaman', name);
    assert.equal(
      translateCopiedDeckText(source),
      translatedDeck.replace('随从萨', '蛋DK'),
    );
    const withCrLf = `\uFEFF  ### ${name}  \r\n# Class: Death Knight\r\n# 2x (1) BUU Example\r\n${hsguruCopiedDeck.split('\n')[1]}\r\n`;
    assert.equal(
      translateCopiedDeckText(withCrLf),
      withCrLf.replace(name, '蛋DK'),
    );
  }
  assert.equal(
    translateCopiedDeckText('### BUU Egg DK\nordinary markdown'),
    '### BUU Egg DK\nordinary markdown',
  );
});

test('copies translated titles and omits runes from original and decorated names', () => {
  const code = hsguruCopiedDeck.split('\n')[1];
  const url = 'https://www.hsguru.com/deck/123';
  for (const [name, title] of [
    ['Two-Bit Rogue', '二费贼'],
    ['6 7 Shredslock', '6/7撕裂术'],
    ['BUU Egg DK', '蛋DK'],
    ['蛋DK', '蛋DK'],
    ['XL BUU Egg DK', 'XL蛋DK'],
  ]) {
    assert.equal(
      createHsguruDeckCopyText(name, code, url),
      `### ${title}\n${code}\n### 查看套牌： ${url}`,
    );
  }
});

test('translates deckviewer ClipboardJS text for a dynamically added deck', () => {
  const deckviewerText = [
    '### Clone Mech Paladin',
    'AAEBAZ8FBJ+3A/mkBMekBp3dBw2l9QKHrgOStQTUvQTa0wSEpQXZ0AW5/gXi8Qa/+Qa6lgfa4gea/AcAAQTX/gKd3QfzswbHpAb2swbHpAbu3gbHpAYAAA==',
    '### You can view this deck at https://www.hsguru.com/deckviewer',
  ].join('\n');

  assert.equal(
    translateCopiedDeckText(deckviewerText),
    deckviewerText
      .replace('Clone Mech Paladin', '复制机械骑')
      .replace('You can view this deck at', '查看套牌：'),
  );
});

test('wraps clipboard writes and respects the translation toggle', async () => {
  const writes: string[] = [];
  const clipboard = {
    async writeText(text: string) {
      writes.push(text);
    },
  };
  let enabled = true;

  assert.equal(
    installDeckClipboardTranslation(clipboard, () => enabled),
    true,
  );
  const runeDeck = hsguruCopiedDeck.replace('Zee Shaman', 'BUU Egg DK');
  for (const deck of [wildDeck, runeDeck]) {
    enabled = true;
    await clipboard.writeText(deck);
    enabled = false;
    await clipboard.writeText(deck);
  }
  assert.deepEqual(writes, [
    wildDeck.replace('XL Blood DK', 'XL血DK'),
    wildDeck,
    translatedDeck.replace('随从萨', '蛋DK'),
    runeDeck,
  ]);
});

test('wraps a non-extensible browser-style clipboard through its prototype', async () => {
  class BrowserClipboard {
    readonly writes: string[] = [];

    async writeText(text: string) {
      this.writes.push(text);
    }
  }

  const clipboard = Object.preventExtensions(new BrowserClipboard());
  assert.equal(
    installDeckClipboardTranslation(clipboard, () => true),
    true,
  );
  await clipboard.writeText(hsguruCopiedDeck);

  assert.equal(clipboard.writes[0].split('\n')[0], '### 随从萨');
});
