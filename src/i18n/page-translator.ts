import {
  translateCardDetailTextByHref,
  translateCardKeywords,
  translateCardLabelByHref,
  translateCardTextByHref,
} from './card-text';
import { splitDeckRunePrefix, translateDeckName } from './deck-names';
import { matchFormLabels } from './dictionary';
import {
  translateDurationValue,
  translateFavoriteSearchDetail,
  translateTwitchChannelLabel,
} from './dynamic-rules';
import { createDeckRuneIcons, runeIconSelector } from './rune-icons';
import {
  replacePreservingWhitespace,
  translateCountryOption,
  translateText,
  type TranslationDictionary,
} from './text';

const ignoredElementNames = new Set([
  'CODE',
  'NOSCRIPT',
  'PRE',
  'SCRIPT',
  'STYLE',
  'TEXTAREA',
]);

export const translatableAttributes = [
  'alt',
  'aria-label',
  'data-confirm',
  'placeholder',
  'title',
] as const;

type TranslatableAttribute = (typeof translatableAttributes)[number];
type CardDetailField = 'name' | 'text' | 'flavor' | 'keywords';

const classIconNames: Readonly<Record<string, string>> = {
  deathknight: 'Death Knight',
  demonhunter: 'Demon Hunter',
  druid: 'Druid',
  hunter: 'Hunter',
  mage: 'Mage',
  paladin: 'Paladin',
  priest: 'Priest',
  rogue: 'Rogue',
  shaman: 'Shaman',
  warlock: 'Warlock',
  warrior: 'Warrior',
};

const deckNameDropdownNames = new Set([
  'Archetype',
  'Archetypes',
  'Deck Archetype',
  'Opponent Archetype',
  'Opponent Archetypes',
  '套牌类型',
  '对手套牌类型',
]);

export interface TranslationResources {
  dictionary: TranslationDictionary;
  cardDictionary: TranslationDictionary;
  cardNamesByDbfId: TranslationDictionary;
  cardTextsByDbfId: TranslationDictionary;
  cardFlavorsByDbfId: TranslationDictionary;
  cardKeywordDictionary: TranslationDictionary;
}

function isStreamerName(element: Element): boolean {
  return (
    /^\/streamer-decks\/?$/.test(window.location.pathname) &&
    element.matches(
      'a.is-link[href*="twitch_id="], a[href*="twitch_id="] span.tw-truncate, a[href^="https://www.twitch.tv/"] > span:first-of-type',
    )
  );
}

function isDeckNameElement(element: Element): boolean {
  if (element.closest('.deck-title, .archetype-name')) return true;
  if (
    element.matches('main h1') &&
    /^\/deck\/\d+/.test(window.location.pathname)
  ) {
    return true;
  }
  if (/^\/matchups\/?$/.test(window.location.pathname)) {
    if (element.closest('table td.sticky-column')) return true;
    if (element.closest('table th button[phx-value-sort_by^="opponent_"]')) {
      return true;
    }
    if (element.matches('#deck_archetype_modal .modal-card-body > p > span')) {
      return true;
    }
  }

  const dropdown = element.closest('div[x-data]');
  const dropdownTrigger = dropdown?.querySelector(':scope > a.button');
  const dropdownName = dropdownTrigger?.textContent?.trim();
  if (dropdownName && deckNameDropdownNames.has(dropdownName)) return true;

  const link = element.closest('a[href]');
  if (!link) return false;
  const href = link.getAttribute('href') ?? '';
  return /^(?:https:\/\/www\.hsguru\.com)?\/(?:deck\/\d+|archetype\/)/.test(
    href,
  );
}

function getCardHref(element: Element) {
  return element.closest('a[href*="/card/"]')?.getAttribute('href');
}

function getCardDetailField(element: Element): CardDetailField | undefined {
  if (!/^\/card\/\d+/.test(window.location.pathname)) return undefined;
  if (element.matches('main h1')) return 'name';

  const cell = element.closest('td');
  const row = cell?.parentElement;
  const cells = row?.querySelectorAll(':scope > td');
  if (!cell || !cells || cells[1] !== cell) return undefined;

  const label = cells[0]?.textContent?.trim();
  if (label === 'Name' || label === '名称') return 'name';
  if (label === 'Text' || label === '卡牌文本') return 'text';
  if (label === 'Flavor Text' || label === '趣味描述') return 'flavor';
  if (label === 'Keywords' || label === '关键词') return 'keywords';
  return undefined;
}

function getCountryCodeFromElement(element: Element): string | undefined {
  if (
    element instanceof HTMLOptionElement &&
    element.parentElement?.matches('select[name="country_code"]')
  ) {
    return element.value;
  }

  const countryLabel = element.closest('label[for^="country["]');
  return countryLabel
    ?.getAttribute('for')
    ?.match(/^country\[([A-Z]{2})\]$/)?.[1];
}

export class PageTranslator {
  #resources: TranslationResources;
  readonly #translatedText = new WeakMap<
    Text,
    { original: string; translated: string }
  >();
  readonly #runeIcons = new WeakMap<Text, HTMLElement>();
  readonly #runeOwners = new WeakMap<Element, Text>();
  readonly #translatedAttributes = new WeakMap<
    Element,
    Map<TranslatableAttribute, { original: string; translated: string }>
  >();

  constructor(resources: TranslationResources) {
    this.#resources = resources;
  }

  replaceResources(resources: TranslationResources): void {
    this.#resources = resources;
  }

  translate(root: Node): void {
    if (root instanceof Text) {
      this.#translateTextNode(root);
      return;
    }

    if (!(root instanceof Element || root instanceof Document)) return;
    this.#pruneRuneIcons(root);
    if (root instanceof Element && root.closest(runeIconSelector)) return;
    if (root instanceof Element) this.#translateElementAttributes(root);

    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    );

    let current: Node | null;
    while ((current = walker.nextNode())) {
      if (current instanceof Text) this.#translateTextNode(current);
      else if (current instanceof Element)
        this.#translateElementAttributes(current);
    }
  }

  restore(root: Node): void {
    if (root instanceof Text) {
      this.#restoreTextNode(root);
      return;
    }

    if (!(root instanceof Element || root instanceof Document)) return;
    // 先移除装饰，保留原 Text 节点供下方遍历恢复。
    for (const icons of root.querySelectorAll(runeIconSelector)) icons.remove();
    if (root instanceof Element) this.#restoreElementAttributes(root);

    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    );

    let current: Node | null;
    while ((current = walker.nextNode())) {
      if (current instanceof Text) this.#restoreTextNode(current);
      else if (current instanceof Element)
        this.#restoreElementAttributes(current);
    }
  }

  #translateTextNode(node: Text): void {
    const parent = node.parentElement;
    if (
      !parent ||
      ignoredElementNames.has(parent.tagName) ||
      parent.matches('select[name="default_sheet_id"] option') ||
      isStreamerName(parent) ||
      parent.closest(runeIconSelector)
    )
      return;

    const previous = this.#translatedText.get(node);
    let original = node.data;
    if (previous && original === previous.translated) {
      const icons = this.#runeIcons.get(node);
      if (!icons || (icons.parentNode === parent && icons.nextSibling === node))
        return;
      original = previous.original;
    }

    this.#removeRuneIcons(node);
    const label = original.trim();
    if (!label) return;

    // 卡名可能与界面文案重名（如 Brawl）。资源加载前保留原名，避免缓存错误的界面译文。
    const field = getCardDetailField(parent);
    const href = parent.matches('.card-name') ? getCardHref(parent) : undefined;
    let translated: string;
    if (href || field === 'name') {
      translated = translateCardTextByHref(
        original,
        href ?? window.location.pathname,
        this.#resources.cardNamesByDbfId,
      );
      if (translated === original) return;
    } else {
      translated = this.#translateLabel(parent, original, label, field);
    }

    translated = this.#translateDeckText(node, parent, original, translated);
    if (translated === original) return;
    this.#translatedText.set(node, { original, translated });
    node.data = translated;
  }

  #translateLabel(
    parent: Element,
    original: string,
    label: string,
    field: CardDetailField | undefined,
  ): string {
    if (
      Object.hasOwn(matchFormLabels, label) &&
      parent.closest('form#match-new-form')
    ) {
      return replacePreservingWhitespace(original, matchFormLabels[label]);
    }

    const resources = this.#resources;
    const translated = translateText(original, resources.dictionary);
    if (translated !== original) return translated;

    if (
      parent.closest('#deck_stats_container table') &&
      ['duration', '时长'].includes(
        parent.nextElementSibling?.textContent?.trim() ?? '',
      )
    ) {
      const duration = translateDurationValue(original);
      if (duration !== original) return duration;
    }
    const countryCode = getCountryCodeFromElement(parent);
    if (countryCode) {
      const country = translateCountryOption(original, countryCode);
      if (country !== original) return country;
    }
    if (!field) return original;
    if (field === 'keywords') {
      return translateCardKeywords(original, resources.cardKeywordDictionary);
    }
    return translateCardDetailTextByHref(
      original,
      window.location.pathname,
      field,
      resources.cardNamesByDbfId,
      resources.cardTextsByDbfId,
      resources.cardFlavorsByDbfId,
    );
  }

  #translateDeckText(
    node: Text,
    parent: Element,
    original: string,
    translated: string,
  ): string {
    const favoriteOption = /^\/matchups\/?$/.test(window.location.pathname)
      ? parent.closest(
          '#favorite_archetype_search_results button[phx-value-archetype]',
        )
      : null;
    if (!favoriteOption && !isDeckNameElement(parent)) return translated;

    // 搜索结果中只有主名称与收藏参数一致，匹配来源和局数是独立的文案。
    const label = original.trim();
    if (
      favoriteOption &&
      favoriteOption.getAttribute('phx-value-archetype') !== label
    ) {
      return translated === original
        ? translateFavoriteSearchDetail(original)
        : translated;
    }

    // 原生 select 只能使用纯文本；HSGuru 的自定义菜单可正常展示图标。
    const prefix = splitDeckRunePrefix(label);
    if (!prefix || parent.closest('select, option')) {
      return translated === original
        ? replacePreservingWhitespace(original, translateDeckName(label))
        : translated;
    }
    const icons = createDeckRuneIcons(prefix.runes);
    parent.insertBefore(icons, node);
    this.#runeIcons.set(node, icons);
    this.#runeOwners.set(icons, node);
    return replacePreservingWhitespace(
      original,
      translateDeckName(prefix.name),
    );
  }

  #restoreTextNode(node: Text): void {
    this.#removeRuneIcons(node);
    const previous = this.#translatedText.get(node);
    if (previous !== undefined && node.data === previous.translated) {
      node.data = previous.original;
    }
    this.#translatedText.delete(node);
  }

  #removeRuneIcons(node: Text): void {
    const icons = this.#runeIcons.get(node);
    icons?.remove();
    if (icons) this.#runeOwners.delete(icons);
    this.#runeIcons.delete(node);
  }

  #pruneRuneIcons(root: Element | Document): void {
    const groups = [...root.querySelectorAll(runeIconSelector)];
    if (root instanceof Element && root.matches(runeIconSelector)) {
      groups.push(root);
    }
    for (const icons of groups) {
      const owner = this.#runeOwners.get(icons);
      if (
        owner &&
        (owner.parentNode !== icons.parentNode || icons.nextSibling !== owner)
      ) {
        icons.remove();
      }
    }
  }

  #translateElementAttributes(element: Element): void {
    if (element.closest(runeIconSelector)) return;
    // textarea 的正文不应改写，但 placeholder 等界面属性仍需翻译。
    if (
      ignoredElementNames.has(element.tagName) &&
      element.tagName !== 'TEXTAREA'
    ) {
      return;
    }

    let translations = this.#translatedAttributes.get(element);
    for (const attribute of translatableAttributes) {
      const value = element.getAttribute(attribute);
      if (value === null) continue;
      if (value === translations?.get(attribute)?.translated) continue;

      const translated = this.#translateAttribute(element, attribute, value);
      if (translated === value) continue;

      if (!translations) {
        translations = new Map();
        this.#translatedAttributes.set(element, translations);
      }
      translations.set(attribute, { original: value, translated });
      element.setAttribute(attribute, translated);
    }
  }

  #translateAttribute(
    element: Element,
    attribute: TranslatableAttribute,
    value: string,
  ): string {
    if (
      attribute === 'data-confirm' &&
      !/^\/profile\/settings\/?$/.test(window.location.pathname)
    ) {
      return value;
    }
    if (
      attribute === 'placeholder' &&
      element.id === 'match-invite-battletag' &&
      value === 'Name#1234'
    ) {
      return '昵称#1234';
    }

    const resources = this.#resources;
    if (attribute === 'alt') {
      if (
        element.tagName === 'IMG' &&
        element.getAttribute('src') === `/images/icons/${value}.png` &&
        Object.hasOwn(classIconNames, value)
      ) {
        return resources.dictionary[classIconNames[value]] ?? value;
      }
      const href = getCardHref(element);
      if (href)
        return translateCardTextByHref(value, href, resources.cardNamesByDbfId);
    }

    const translated = translateText(value, resources.dictionary);
    if (
      translated !== value ||
      (attribute !== 'title' && attribute !== 'aria-label')
    ) {
      return translated;
    }
    if (
      attribute === 'aria-label' &&
      element.matches('a[href^="https://www.twitch.tv/"]')
    ) {
      return translateTwitchChannelLabel(value);
    }
    const href = getCardHref(element);
    if (!href) return value;
    return translateCardLabelByHref(
      value,
      href,
      resources.cardNamesByDbfId,
      resources.dictionary,
      resources.cardDictionary,
    );
  }

  #restoreElementAttributes(element: Element): void {
    const translations = this.#translatedAttributes.get(element);
    if (!translations) return;

    for (const [attribute, translation] of translations) {
      if (element.getAttribute(attribute) === translation.translated) {
        element.setAttribute(attribute, translation.original);
      }
    }
  }
}
