import { translateDeckName } from './deck-names.ts';
import { lookupTranslation } from './lookup.ts';
import type { TranslationDictionary } from './text.ts';

const monthNames = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** 套牌表名称由用户填写，即使与词条同名也保留原文。 */
export function translateDeckSheetEditTitle(source: string): string {
  return source.replace(/^(\s*)Edit(?=\s+\S)/, '$1编辑');
}

/** 仅在对局页收藏搜索结果中解释匹配来源和对局数。 */
export function translateFavoriteSearchDetail(source: string): string {
  return source
    .replace(
      /^(\s*)via (.+?)(\s*)$/,
      (_, before, name, after) =>
        `${before}匹配套牌：${translateDeckName(name)}${after}`,
    )
    .replace(/^(\s*)(\d+|\d{1,3}(?:,\d{3})+) games?(\s*)$/, '$1$2 局$3');
}

export function translateTwitchChannelLabel(source: string): string {
  return source.replace(
    /^(\s*)Twitch Channel ([\p{L}\p{M}\p{N}_]+)(\s*)$/u,
    '$1$2 的 Twitch 频道$3',
  );
}

/** 仅用于已确认的时长字段，避免把其他语境的 m 当作分钟。 */
export function translateDurationValue(source: string): string {
  return source.replace(/^(\s*)(\d+(?:\.\d+)?)m(\s*)$/, '$1$2 分钟$3');
}

export function translateClimbingSpeedValue(source: string): string {
  return source.replace(/^(\s*-?\d+(?:\.\d+)?⭐)\/h(\s*)$/, '$1/小时$2');
}

/** 翻译包含数字、时间、赛季等变量的受控界面文案。 */
export function translateDynamicText(
  content: string,
  dictionary: TranslationDictionary,
): string | undefined {
  let match: RegExpMatchArray | null;

  if ((match = content.match(/^(.+?)(\s*[↑↓])$/))) {
    const translatedHeader =
      lookupTranslation(dictionary, match[1]) ??
      translateDynamicText(match[1], dictionary);
    if (translatedHeader) return `${translatedHeader}${match[2]}`;
  }

  if ((match = content.match(/^(.+?) (\d+)\/(\d+)( - DeckBuilder)?$/))) {
    const name = match[1];
    const translatedName =
      lookupTranslation(dictionary, name) ?? translateDeckName(name);
    if (translatedName !== name) {
      const titleSuffix = match[4] ? ' - 套牌构筑器' : '';
      return `${translatedName} ${match[2]}/${match[3]}${titleSuffix}`;
    }
  }
  if (
    (match = content.match(
      /^(.+?) (Deck|Archetype) Card Stats \((Standard|Wild|Brawl|Classic|Twist)\)$/,
    ))
  ) {
    const deckName = translateDeckName(match[1]);
    const statsType = match[2] === 'Deck' ? '套牌' : '套牌类型';
    const format = dictionary[match[3]];
    if (format) return `${deckName}${statsType}卡牌数据（${format}）`;
  }
  if (
    (match = content.match(/^(.+?) (Standard|Wild|Brawl|Classic|Twist) stats$/))
  ) {
    const deckName = translateDeckName(match[1]);
    const format = dictionary[match[2]];
    if (deckName !== match[1] && format) return `${deckName}（${format}）数据`;
  }
  if ((match = content.match(/^(.+?) - (Standard|Wild)$/))) {
    const classAliases: Readonly<Record<string, string>> = {
      DK: 'Death Knight',
      DH: 'Demon Hunter',
    };
    const className = lookupTranslation(classAliases, match[1]) ?? match[1];
    const translatedClass = lookupTranslation(dictionary, className);
    const translatedFormat = dictionary[match[2]];
    if (translatedClass && translatedFormat) {
      return `${translatedClass} - ${translatedFormat}`;
    }
  }
  if ((match = content.match(/^(\d+) out of (\d+)$/))) {
    return `已选 ${match[1]} 张，最多 ${match[2]} 张`;
  }
  if ((match = content.match(/^Best of (1|3|5|7|9|11|13|15)$/))) {
    const games = Number(match[1]);
    if (games === 1) return '一局定胜负';
    const digits = '零一二三四五六七八九';
    const total = games > 10 ? `十${digits[games - 10]}` : digits[games];
    const wins = games === 3 ? '两' : digits[(games + 1) / 2];
    return `${total}局${wins}胜`;
  }

  if ((match = content.match(/^Choose from (\d+) deck archetypes?$/))) {
    return `从 ${match[1]} 种套牌类型中选择`;
  }
  if (
    (match = content.match(
      /^Wild matchups Archetyping is subpar \(better than before but not up to the standard of standard\)\s+Last Updated: ([A-Z][a-z]{2}) ([1-9]|[12]\d|3[01])(?:st|nd|rd|th)$/,
    ))
  ) {
    const month = monthNames.indexOf(match[1]) + 1;
    if (month)
      return `狂野模式的套牌分类虽有改善，但准确性仍不及标准模式。上次更新：${month} 月 ${match[2]} 日`;
  }
  if ((match = content.match(/^Go to (.+)$/))) {
    const deckName = translateDeckName(match[1]);
    if (deckName !== match[1]) return `查看${deckName}`;
  }
  if (
    (match = content.match(
      /^(.+?) versus (.+?) - (\d+(?:\.\d+)?%) ([\d,]+) games?$/,
    ))
  ) {
    const deckName = translateDeckName(match[1]);
    const opponent = translateDeckName(match[2]);
    if (deckName !== match[1] || opponent !== match[2]) {
      return `${deckName} 对阵 ${opponent}：胜率 ${match[3]}，${match[4]} 局`;
    }
  }
  if (
    (match = content.match(/^(.+?) - ([\d,]+) games?$/)) &&
    !match[1].includes(' versus ')
  ) {
    const deckName = translateDeckName(match[1]);
    if (deckName !== match[1]) return `${deckName}：${match[2]} 局`;
  }

  if ((match = content.match(/^Show ([\d,]+)$/))) {
    return `显示 ${match[1]} 条`;
  }
  if ((match = content.match(/^Min ([\d,]+) Finishes?$/))) {
    return `至少完赛 ${match[1]} 次`;
  }
  if ((match = content.match(/^Min ([\d,]+)$/))) {
    return `至少 ${match[1]} 局`;
  }
  if ((match = content.match(/^(Max|≤) (\d+|\d{1,3}(?:,\d{3})+) Dust$/))) {
    return `${match[1] === 'Max' ? '最多' : '≤'} ${match[2]} 尘`;
  }
  if ((match = content.match(/^Top ([\d,]+)(k?)$/i))) {
    const value = Number(match[1].replaceAll(',', '')) * (match[2] ? 1000 : 1);
    return `前 ${value.toLocaleString('zh-CN')} 名`;
  }
  if ((match = content.match(/^Total Players: ([\d,]+)$/))) {
    return `玩家总数：${match[1]}`;
  }
  if ((match = content.match(/^(\d{4}) Standard$/))) {
    return `${match[1]} 标准模式`;
  }
  if ((match = content.match(/^(\d{4}) Announcement$/))) {
    return `${match[1]} 年公告`;
  }
  if (
    (match = content.match(
      /^(?:(China) )?(\d{4}) (Spring|Summer|Fall|Winter)$/,
    ))
  ) {
    const seasonNames: Readonly<Record<string, string>> = {
      Spring: '春季',
      Summer: '夏季',
      Fall: '秋季',
      Winter: '冬季',
    };
    const country = match[1] ? '中国 ' : '';
    return `${country}${match[2]} 年${seasonNames[match[3]]}`;
  }
  if ((match = content.match(/^(\d{4}) Last Chance$/))) {
    return `${match[1]} 年最终资格赛`;
  }
  if ((match = content.match(/^Past (\d+) Hours?$/))) {
    return `过去 ${match[1]} 小时`;
  }
  if (content === 'Past Day') return '过去 1 天';
  if ((match = content.match(/^Past (\d+) Days?$/i))) {
    return `过去 ${match[1]} 天`;
  }
  if (content === 'Past Week') return '过去 1 周';
  if ((match = content.match(/^Past (\d+) Weeks?$/i))) {
    return `过去 ${match[1]} 周`;
  }
  if (content === 'Last hour') return '最近 1 小时';
  if (content === 'Last day') return '最近 1 天';
  if ((match = content.match(/^Last (\d+) hours?$/i))) {
    return `最近 ${match[1]} 小时`;
  }
  if ((match = content.match(/^Last (\d+) days?$/i))) {
    return `最近 ${match[1]} 天`;
  }
  if ((match = content.match(/^(\d+) (second|minute|hour|day|week)s? ago$/i))) {
    const units: Readonly<Record<string, string>> = {
      second: '秒',
      minute: '分钟',
      hour: '小时',
      day: '天',
      week: '周',
    };
    return `${match[1]} ${units[match[2].toLowerCase()]}前`;
  }
  if ((match = content.match(/^VS (.+)$/))) {
    const opponent = lookupTranslation(dictionary, match[1]);
    if (opponent) return `对阵${opponent}`;
  }
  if ((match = content.match(/^([\d,]+) Games?$/))) {
    return `${match[1]} 局`;
  }
  if ((match = content.match(/^Games: ([\d,]+)$/))) {
    return `对局数：${match[1]}`;
  }
  if ((match = content.match(/^Peak: (.+)$/))) {
    return `最佳战绩：${match[1]}`;
  }
  if ((match = content.match(/^Peaked by (.+)$/))) {
    return `最佳战绩由 ${match[1]} 达成`;
  }
  if ((match = content.match(/^1st: (.+)$/))) {
    return `首播：${match[1]}`;
  }
  if ((match = content.match(/^First streamed by (.+)$/))) {
    return `最早使用此套牌直播的主播：${match[1]}`;
  }
  if ((match = content.match(/^Streamed: (\d+)$/))) {
    return `主播：${match[1]}`;
  }
  if ((match = content.match(/^Streamed by (\d+) streamers?$/))) {
    return `已有 ${match[1]} 位主播使用此套牌直播`;
  }
  if ((match = content.match(/^Peaked By: (.+)$/))) {
    return `最高排名玩家：${match[1]}`;
  }
  if ((match = content.match(/^First Streamed: (.+)$/))) {
    return `首次直播：${match[1]}`;
  }
  if ((match = content.match(/^# Streamed: ([\d,]+)$/))) {
    return `直播次数：${match[1]}`;
  }
  if ((match = content.match(/^Connections \((\d+)\/(\d+)\)$/))) {
    return `连接（${match[1]}/${match[2]}）`;
  }
  if (
    (match = content.match(
      /^(Blocked Users|My Submitted Reports|Moderation Notices) \((\d+)\)$/,
    ))
  ) {
    const heading = dictionary[match[1]];
    if (heading) return `${heading}（${match[2]}）`;
  }
  if ((match = content.match(/^Tier: (.+?) \| Ad Free: (.+)$/))) {
    return `等级：${match[1]} | 无广告：${match[2]}`;
  }

  return undefined;
}
