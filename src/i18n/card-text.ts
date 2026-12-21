import { getCardDbfIdFromHref } from '../data/card-id';
import { lookupTranslation } from './lookup';
import {
  replacePreservingWhitespace,
  type TranslationDictionary,
} from './text';

function lookupCardByHref(href: string, valuesByDbfId: TranslationDictionary) {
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

  // 网格视图只标注数量和完整卡名。英文同名卡仍按链接中的 dbf id 选取译名。
  const counted = source.trim().match(/^(\d+)x (.+)$/);
  if (counted && Object.hasOwn(cardDictionary, counted[2])) {
    return replacePreservingWhitespace(source, `${counted[1]}x ${name}`);
  }

  const match = source
    .trim()
    .match(
      /^(?:(\d+)x )?[^\n]+? \((?:(\d+) mana|(Minion|Spell|Weapon|Location|Hero))\)$/,
    );
  if (!match) return source;
  const detail =
    match[2] !== undefined ? `${match[2]} 费` : dictionary[match[3]];
  if (!detail) return source;
  return replacePreservingWhitespace(
    source,
    `${match[1] ? `${match[1]}x ` : ''}${name}（${detail}）`,
  );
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

export function translateCardDetailTextByHref(
  source: string,
  href: string,
  field: 'name' | 'text' | 'flavor',
  namesByDbfId: TranslationDictionary,
  textsByDbfId: TranslationDictionary,
  flavorsByDbfId: TranslationDictionary,
): string {
  const fields = {
    name: namesByDbfId,
    text: textsByDbfId,
    flavor: flavorsByDbfId,
  };
  return translateCardTextByHref(source, href, fields[field]);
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
