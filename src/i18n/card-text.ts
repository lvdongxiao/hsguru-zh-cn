import { getCardDbfIdFromHref } from '../data/card-id.ts';
import { lookupTranslation } from './lookup.ts';
import {
  replacePreservingWhitespace,
  type TranslationDictionary,
} from './text.ts';

/** 仅在显示时处理卡牌排版标记，保留原始数据供关键词提取。 */
export function plainCardText(source: string): string {
  return source
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:b|i|u|s|strong|em)>/gi, '');
}

export function lookupCardByHref(
  href: string,
  valuesByDbfId: TranslationDictionary,
) {
  const dbfId = getCardDbfIdFromHref(href);
  return dbfId ? valuesByDbfId[dbfId] : undefined;
}

/** 翻译卡牌链接提示，保留数量和费用，不从英文名称猜测卡牌身份。 */
export function translateCardLabelByHref(
  source: string,
  href: string,
  namesByDbfId: TranslationDictionary,
  dictionary: TranslationDictionary,
  cardDictionary: TranslationDictionary,
): string {
  const name = lookupCardByHref(href, namesByDbfId);
  if (!name) return source;

  const label = source.trim();
  const count = label.match(/^\d+x /)?.[0] ?? '';
  const card = label.slice(count.length);
  if (Object.hasOwn(cardDictionary, card)) {
    return replacePreservingWhitespace(source, count + name);
  }

  const match = card.match(
    /^[^\n]+? \((?:(\d+) mana|(Minion|Spell|Weapon|Location|Hero))\)$/,
  );
  if (!match) return source;
  const detail = match[1] ? `${match[1]} 费` : dictionary[match[2]];
  if (!detail) return source;
  return replacePreservingWhitespace(source, `${count}${name}（${detail}）`);
}

export function translateCardTextByHref(
  source: string,
  href: string,
  valuesByDbfId: TranslationDictionary,
): string {
  if (source.trim() === '') return source;
  const localized = lookupCardByHref(href, valuesByDbfId);
  return localized ? replacePreservingWhitespace(source, localized) : source;
}

export function translateCardKeywords(
  source: string,
  dictionary: TranslationDictionary,
): string {
  const match = source.match(/^(\s*)(.*?)(\s*)$/s);
  if (!match || match[2] === '') return source;

  const keywords = match[2].split(',').map((keyword) => keyword.trim());
  const translated = keywords.map((keyword) =>
    lookupTranslation(dictionary, keyword),
  );
  if (translated.some((keyword) => keyword === undefined)) return source;

  return `${match[1]}${translated.join('、')}${match[3]}`;
}
