interface LocalizedCard {
  id: string;
  dbfId?: number;
  name?: string;
  text?: string;
  flavor?: string;
}

const cacheSchemaVersion = 6;

interface CardDictionaryCache {
  schemaVersion: typeof cacheSchemaVersion;
  updatedAt: number;
  entries: Array<[string, string]>;
  renderIdsByDbfId: Array<[string, string]>;
  namesByDbfId: Array<[string, string]>;
  textsByDbfId: Array<[string, string]>;
  flavorsByDbfId: Array<[string, string]>;
  keywordEntries: Array<[string, string]>;
}

export interface CardLocalization {
  /** 当前数据成功拉取的时间，读取缓存时沿用原值。 */
  updatedAt: number;
  dictionary: Record<string, string>;
  renderIdsByDbfId: Record<string, string>;
  namesByDbfId: Record<string, string>;
  textsByDbfId: Record<string, string>;
  flavorsByDbfId: Record<string, string>;
  keywordDictionary: Record<string, string>;
  source: 'cache' | 'network' | 'stale-cache';
}

const cacheKey = 'hsguru-zh-cn:card-dictionary';
const cacheLifetime = 7 * 24 * 60 * 60 * 1000;
const dataBaseUrl = 'https://api.hearthstonejson.com/v1/latest';
let pendingNetworkLoad: Promise<CardLocalization> | undefined;

function isCard(value: unknown): value is LocalizedCard {
  if (!value || typeof value !== 'object') return false;
  const card = value as Partial<LocalizedCard>;
  return (
    typeof card.id === 'string' &&
    card.id.length > 0 &&
    (card.dbfId === undefined || Number.isSafeInteger(card.dbfId)) &&
    (card.name === undefined || typeof card.name === 'string') &&
    (card.text === undefined || typeof card.text === 'string') &&
    (card.flavor === undefined || typeof card.flavor === 'string')
  );
}

function requestCards(url: string): Promise<LocalizedCard[]> {
  return new Promise((resolve, reject) => {
    GM_xmlhttpRequest({
      method: 'GET',
      url,
      timeout: 30_000,
      onload(response) {
        if (response.status < 200 || response.status >= 300) {
          reject(new Error(`请求失败：HTTP ${response.status}`));
          return;
        }

        try {
          const cards: unknown = JSON.parse(response.responseText);
          if (!Array.isArray(cards) || !cards.length || !cards.every(isCard)) {
            throw new Error('卡牌数据为空或格式无效');
          }
          resolve(cards);
        } catch (error) {
          reject(error);
        }
      },
      onerror: () => reject(new Error('卡牌数据网络请求失败')),
      ontimeout: () => reject(new Error('卡牌数据网络请求超时')),
    });
  });
}

function extractBoldPhrases(text: string): string[] {
  return [...text.matchAll(/<b>(.*?)<\/b>/gis)].map((match) => match[1]);
}

function normalizeKeywordPhrase(source: string): string {
  return source
    .replaceAll('\u00a0', ' ')
    .replace(/[:：].*$/s, '')
    .replace(/\s*[（(]\s*\d+\s*[）)]\s*$/u, '')
    .replace(/\s*[+＋]\s*\d+.*$/u, '')
    .replace(/\s+[-–—]\s*$/u, '')
    .trim();
}

export function buildCardDictionaries(
  englishCards: ReadonlyArray<LocalizedCard>,
  chineseCards: ReadonlyArray<LocalizedCard>,
) {
  const chineseCardsById = new Map<string, LocalizedCard>();
  for (const card of chineseCards) chineseCardsById.set(card.id, card);
  const names: Array<[string, string]> = [];
  const keywords: Array<[string, string]> = [];

  for (const englishCard of englishCards) {
    const chineseCard = chineseCardsById.get(englishCard.id);
    if (!chineseCard) continue;
    if (
      englishCard.name &&
      chineseCard.name &&
      englishCard.name !== chineseCard.name
    ) {
      names.push([englishCard.name, chineseCard.name]);
    }
    if (!englishCard.text || !chineseCard.text) continue;

    const englishPhrases = extractBoldPhrases(englishCard.text);
    const chinesePhrases = extractBoldPhrases(chineseCard.text);
    if (englishPhrases.length !== chinesePhrases.length) continue;

    for (let index = 0; index < englishPhrases.length; index += 1) {
      const english = normalizeKeywordPhrase(englishPhrases[index]);
      const chinese = normalizeKeywordPhrase(chinesePhrases[index]);
      if (english && chinese && english !== chinese) {
        keywords.push([english, chinese]);
      }
    }
  }

  return {
    dictionary: Object.fromEntries(names),
    keywordDictionary: Object.fromEntries(keywords),
  };
}

export function buildCardIndexes(cards: ReadonlyArray<LocalizedCard>) {
  const renderIdsByDbfId: Record<string, string> = {};
  const namesByDbfId: Record<string, string> = {};
  const textsByDbfId: Record<string, string> = {};
  const flavorsByDbfId: Record<string, string> = {};
  for (const { dbfId, id, name, text, flavor } of cards) {
    if (dbfId === undefined) continue;
    renderIdsByDbfId[dbfId] = id;
    if (name) namesByDbfId[dbfId] = name;
    if (text) textsByDbfId[dbfId] = text;
    if (flavor) flavorsByDbfId[dbfId] = flavor;
  }
  return { renderIdsByDbfId, namesByDbfId, textsByDbfId, flavorsByDbfId };
}

function isStringEntries(value: unknown): value is Array<[string, string]> {
  if (!Array.isArray(value)) return false;
  // for...of 也检查稀疏数组中的空位，避免 Object.fromEntries 随后抛错。
  for (const entry of value) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      typeof entry[0] !== 'string' ||
      typeof entry[1] !== 'string'
    ) {
      return false;
    }
  }
  return true;
}

function isValidCache(value: unknown): value is CardDictionaryCache {
  if (!value || typeof value !== 'object') return false;
  const cache = value as Partial<CardDictionaryCache>;
  return (
    cache.schemaVersion === cacheSchemaVersion &&
    typeof cache.updatedAt === 'number' &&
    Number.isFinite(cache.updatedAt) &&
    cache.updatedAt >= 0 &&
    isStringEntries(cache.entries) &&
    cache.entries.length > 0 &&
    isStringEntries(cache.renderIdsByDbfId) &&
    cache.renderIdsByDbfId.length > 0 &&
    isStringEntries(cache.namesByDbfId) &&
    cache.namesByDbfId.length > 0 &&
    isStringEntries(cache.textsByDbfId) &&
    isStringEntries(cache.flavorsByDbfId) &&
    isStringEntries(cache.keywordEntries)
  );
}

function readCardCache(): CardDictionaryCache | undefined {
  try {
    const cached = GM_getValue<unknown>(cacheKey);
    return isValidCache(cached) ? cached : undefined;
  } catch {
    // 存储不可读时仍可下载数据，不让缓存阻断翻译。
    return undefined;
  }
}

function localizationFromCache(
  cache: CardDictionaryCache,
  source: 'cache' | 'stale-cache',
): CardLocalization {
  return {
    updatedAt: cache.updatedAt,
    dictionary: Object.fromEntries(cache.entries),
    renderIdsByDbfId: Object.fromEntries(cache.renderIdsByDbfId),
    namesByDbfId: Object.fromEntries(cache.namesByDbfId),
    textsByDbfId: Object.fromEntries(cache.textsByDbfId),
    flavorsByDbfId: Object.fromEntries(cache.flavorsByDbfId),
    keywordDictionary: Object.fromEntries(cache.keywordEntries),
    source,
  };
}

export async function loadCardLocalization(
  forceRefresh = false,
): Promise<CardLocalization> {
  // 自动加载与手动更新共享真正进行中的网络任务，避免旧结果覆盖新资源。
  if (pendingNetworkLoad) return pendingNetworkLoad;
  const validCache = readCardCache();
  const cacheAge = validCache ? Date.now() - validCache.updatedAt : Infinity;

  if (
    !forceRefresh &&
    validCache &&
    cacheAge >= 0 &&
    cacheAge < cacheLifetime
  ) {
    return localizationFromCache(validCache, 'cache');
  }

  pendingNetworkLoad = fetchCardLocalization(validCache).finally(() => {
    pendingNetworkLoad = undefined;
  });
  return pendingNetworkLoad;
}

async function fetchCardLocalization(
  validCache: CardDictionaryCache | undefined,
): Promise<CardLocalization> {
  try {
    const [englishCards, chineseCards] = await Promise.all([
      requestCards(`${dataBaseUrl}/enUS/cards.collectible.json`),
      requestCards(`${dataBaseUrl}/zhCN/cards.json`),
    ]);
    const { dictionary, keywordDictionary } = buildCardDictionaries(
      englishCards,
      chineseCards,
    );
    const indexes = buildCardIndexes(chineseCards);
    const nextCache: CardDictionaryCache = {
      schemaVersion: cacheSchemaVersion,
      updatedAt: Date.now(),
      entries: Object.entries(dictionary),
      renderIdsByDbfId: Object.entries(indexes.renderIdsByDbfId),
      namesByDbfId: Object.entries(indexes.namesByDbfId),
      textsByDbfId: Object.entries(indexes.textsByDbfId),
      flavorsByDbfId: Object.entries(indexes.flavorsByDbfId),
      keywordEntries: Object.entries(keywordDictionary),
    };
    if (!isValidCache(nextCache)) throw new Error('卡牌翻译数据不完整');
    try {
      GM_setValue(cacheKey, nextCache);
    } catch (error) {
      // 写入失败不应丢弃已经下载成功的数据。
      console.warn('[HSGuru 中文助手] 卡牌翻译数据缓存写入失败。', error);
    }
    return {
      updatedAt: nextCache.updatedAt,
      dictionary,
      ...indexes,
      keywordDictionary,
      source: 'network',
    };
  } catch (error) {
    if (validCache) {
      return localizationFromCache(validCache, 'stale-cache');
    }
    throw error;
  }
}
