import {
  lookupCardByHref,
  plainCardText,
  translateCardKeywords,
  translateCardLabelByHref,
  translateCardTextByHref,
} from './card-text.ts';
import { splitDeckRunePrefix, translateDeckName } from './deck-names.ts';
import {
  classIconNames,
  deckSheetRoles,
  matchFormLabels,
} from './dictionary.ts';
import {
  translateClimbingSpeedValue,
  translateDeckSheetEditTitle,
  translateDurationValue,
  translateFavoriteSearchDetail,
  translateTwitchChannelLabel,
} from './dynamic-rules.ts';
import { createDeckRuneIcons, runeIconSelector } from './rune-icons.ts';
import {
  replacePreservingWhitespace,
  translateCountryOption,
  translateText,
  type TranslationDictionary,
} from './text.ts';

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
interface CardField {
  element: Element;
  kind: 'name' | 'text' | 'flavor' | 'keywords';
  href: string;
}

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

function isUserName(element: Element, label?: string): boolean {
  const link = element.closest('a[href]');
  const href = link?.getAttribute('href');
  // 账号菜单和资料页筛选项也指向玩家资料，但链接文字是界面文案。
  if (label && link && href?.startsWith('/player-profile/')) {
    if (label === 'Player Profile' && link.matches('nav a.navbar-item'))
      return false;
    if (
      href.startsWith(`${window.location.pathname}?`) &&
      /[?&](?:limit|ldb_leaderboard_id|ldb_region)=/.test(href) &&
      link.matches('main div[x-data] a')
    )
      return false;
  }
  if (
    href &&
    /^(?:https:\/\/(?:www\.)?hsguru\.com)?\/(?:player|player-profile)\/[^/?#]+/.test(
      href,
    )
  )
    return true;
  if (
    window.location.pathname.startsWith('/player-profile/') &&
    element.closest('main h1')
  )
    return true;

  return (
    /^\/streamer-decks\/?$/.test(window.location.pathname) &&
    !!element.closest(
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

// 卡牌链接本身也可能有 role="button"，只排除独立控件。
const controlSelector = 'button, [role="button"]:not(a[href*="/card/"])';

function getCardField(element: Element): CardField | undefined {
  const name = element.closest('.card-name');
  const href = window.location.pathname;
  const isDetail = /^\/card\/\d+(?:\/|$)/.test(href);
  if (!name && !isDetail) return undefined;
  if (element.closest(controlSelector)) return undefined;
  const link = name && getCardHref(name);
  if (name && link) return { element: name, kind: 'name', href: link };

  if (!isDetail) return undefined;
  const heading = element.closest('main h1');
  if (heading) return { element: heading, kind: 'name', href };

  const cell = element.closest('td');
  const row = cell?.parentElement;
  const cells = row?.querySelectorAll(':scope > td');
  if (!cell || !cells || cells[1] !== cell) return undefined;

  const label = cells[0]?.textContent?.trim();
  if (label === 'Name' || label === '名称')
    return { element: cell, kind: 'name', href };
  if (label === 'Text' || label === '卡牌文本')
    return { element: cell, kind: 'text', href };
  if (label === 'Flavor Text' || label === '趣味描述')
    return { element: cell, kind: 'flavor', href };
  if (label === 'Keywords' || label === '关键词')
    return { element: cell, kind: 'keywords', href };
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

function walkPage(root: Node, visit: (node: Text | Element) => void): void {
  if (root instanceof Text || root instanceof Element) visit(root);
  if (!(root instanceof Element || root instanceof Document)) return;
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (node instanceof Text || node instanceof Element) visit(node);
  }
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
    if (root instanceof Element || root instanceof Document) {
      this.#pruneRuneIcons(root);
      if (root instanceof Element && root.closest(runeIconSelector)) return;
    }
    walkPage(root, (node) => {
      if (node instanceof Text) this.#translateTextNode(node);
      else this.#translateElementAttributes(node);
    });
  }

  restore(root: Node): void {
    if (root instanceof Element || root instanceof Document) {
      // 先移除装饰，保留原 Text 节点供下方遍历恢复。
      for (const icons of root.querySelectorAll(runeIconSelector))
        icons.remove();
    }
    walkPage(root, (node) => {
      if (node instanceof Text) this.#restoreTextNode(node);
      else this.#restoreElementAttributes(node);
    });
  }

  #translateTextNode(node: Text): void {
    const parent = node.parentElement;
    if (
      !parent ||
      ignoredElementNames.has(parent.tagName) ||
      parent.matches(
        'select[name="default_sheet_id"] option, select[name="deck_sheet[group_id]"] option:not([value=""])',
      ) ||
      (window.location.pathname === '/deck-sheets' &&
        parent.closest('table a[href^="/deck-sheets/"]')) ||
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
    if (!label || isUserName(parent, label)) return;

    // 卡牌字段可能与界面文案重名。资源就绪前保留原文，避免记录错误的界面译文。
    const field = getCardField(parent);
    if (field) {
      this.#translateCardField(field, node);
      return;
    }
    const translated = this.#translateDeckText(
      node,
      parent,
      original,
      this.#translateLabel(parent, original, label),
    );
    this.#setTranslation(node, original, translated);
  }

  #setTranslation(node: Text, original: string, translated: string): void {
    if (translated === original) this.#translatedText.delete(node);
    else this.#translatedText.set(node, { original, translated });
    if (node.data !== translated) node.data = translated;
  }

  #translateCardField({ element, kind, href }: CardField, node: Text): void {
    const resources = this.#resources;
    if (kind === 'keywords') {
      this.#setTranslation(
        node,
        node.data,
        translateCardKeywords(node.data, resources.cardKeywordDictionary),
      );
      return;
    }
    const values = {
      name: resources.cardNamesByDbfId,
      text: resources.cardTextsByDbfId,
      flavor: resources.cardFlavorsByDbfId,
    }[kind];
    const value = lookupCardByHref(href, values);
    if (!value) return;
    const localized = kind === 'name' ? value : plainCardText(value);
    if (!localized) return;
    if (element.firstChild === node && element.lastChild === node) {
      this.#setTranslation(
        node,
        node.data,
        replacePreservingWhitespace(node.data, localized),
      );
      return;
    }

    // 一个字段只有一份完整译文。保留粗体等标签中的原节点，并排除同级按钮等独立控件。
    const parts: { node: Text; original: string }[] = [];
    walkPage(element, (part) => {
      if (!(part instanceof Text)) return;
      const parent = part.parentElement;
      if (
        !parent ||
        ignoredElementNames.has(parent.tagName) ||
        isUserName(parent) ||
        getCardField(parent)?.element !== element
      )
        return;
      const previous = this.#translatedText.get(part);
      const original =
        previous?.translated === part.data ? previous.original : part.data;
      parts.push({ node: part, original });
    });
    const source = parts.map((part) => part.original).join('');
    const translated = replacePreservingWhitespace(source, localized);
    if (translated === source) return;
    const target =
      parts.find(
        (part) => part.node.parentElement === element && part.original.trim(),
      ) ?? parts.find((part) => part.original.trim());
    for (const part of parts) {
      this.#setTranslation(
        part.node,
        part.original,
        part === target ? translated : '',
      );
    }
  }

  #translateLabel(parent: Element, original: string, label: string): string {
    if (
      parent.matches('.modal-card-title') &&
      parent
        .closest('.modal')
        ?.querySelector('form[id^="sheet_form_edit_deck_sheet_inner_"]')
    ) {
      return translateDeckSheetEditTitle(original);
    }
    if (
      Object.hasOwn(deckSheetRoles, label) &&
      parent.matches(
        'select[name="deck_sheet[public_role]"] option, select[name="deck_sheet[group_role]"] option',
      )
    ) {
      return replacePreservingWhitespace(original, deckSheetRoles[label]);
    }
    if (
      Object.hasOwn(matchFormLabels, label) &&
      parent.closest('form#match-new-form')
    ) {
      return replacePreservingWhitespace(original, matchFormLabels[label]);
    }

    const translated = translateText(original, this.#resources.dictionary);
    if (translated !== original) return translated;

    const summaryId = parent.parentElement?.id;
    if (summaryId === 'deck_summary_climbing_speed')
      return translateClimbingSpeedValue(original);
    if (
      summaryId === 'deck_summary_duration' ||
      (parent.closest('#deck_stats_container table') &&
        ['duration', '时长'].includes(
          parent.nextElementSibling?.textContent?.trim() ?? '',
        ))
    ) {
      const duration = translateDurationValue(original);
      if (duration !== original) return duration;
    }
    const countryCode = getCountryCodeFromElement(parent);
    return countryCode
      ? translateCountryOption(original, countryCode)
      : original;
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

    if (
      (attribute === 'alt' ||
        attribute === 'title' ||
        attribute === 'aria-label') &&
      isUserName(element)
    ) {
      return value;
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

    if (attribute === 'title' || attribute === 'aria-label') {
      const href = getCardHref(element);
      if (href && !element.closest(controlSelector)) {
        return translateCardLabelByHref(
          value,
          href,
          resources.cardNamesByDbfId,
          resources.dictionary,
          resources.cardDictionary,
        );
      }
      if (
        attribute === 'aria-label' &&
        element.matches('a[href^="https://www.twitch.tv/"]')
      ) {
        const channel = translateTwitchChannelLabel(value);
        if (channel !== value) return channel;
      }
    }
    return translateText(value, resources.dictionary);
  }

  #restoreElementAttributes(element: Element): void {
    const translations = this.#translatedAttributes.get(element);
    if (!translations) return;

    this.#translatedAttributes.delete(element);
    for (const [attribute, translation] of translations) {
      if (element.getAttribute(attribute) === translation.translated) {
        element.setAttribute(attribute, translation.original);
      }
    }
  }
}
