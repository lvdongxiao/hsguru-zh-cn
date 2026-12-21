// ==UserScript==
// @name         HSGuru 中文助手
// @namespace    https://github.com/lvdongxiao/hsguru-zh-cn
// @version      26.3.2
// @description  为 HSGuru 网站提供简体中文界面
// @author       lvdongxiao
// @homepageURL  https://github.com/lvdongxiao/hsguru-zh-cn
// @supportURL   https://github.com/lvdongxiao/hsguru-zh-cn/issues
// @match        https://www.hsguru.com/*
// @match        https://hsguru.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=hsguru.com
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_setClipboard
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      api.hearthstonejson.com
// @run-at       document-start
// @downloadURL  https://github.com/lvdongxiao/hsguru-zh-cn/releases/latest/download/hsguru-zh-cn.user.js
// @updateURL    https://github.com/lvdongxiao/hsguru-zh-cn/releases/latest/download/hsguru-zh-cn.user.js
// @license      MIT
// ==/UserScript==

"use strict";
(() => {
  // src/data/card-id.ts
  function getCardDbfIdFromHref(href) {
    return href.match(/(?:^|\/)card\/(\d+)(?:[/?#]|$)/)?.[1];
  }

  // src/card-images.ts
  var renderBaseUrl = "https://art.hearthstonejson.com/v1/render/latest/zhCN/512x";
  var originalSourceAttribute = "data-hsguru-zh-original-card-src";
  var localizedSourceAttribute = "data-hsguru-zh-localized-card-src";
  var originalBackgroundAttribute = "data-hsguru-zh-original-card-background-image";
  var localizedBackgroundAttribute = "data-hsguru-zh-localized-card-background-image";
  var hoverPreviewSelector = '.decklist-card-image, [id^="compact-card-preview-"]';
  function getChineseCardRenderUrl(renderId) {
    return `${renderBaseUrl}/${encodeURIComponent(renderId)}.png`;
  }
  function findCardImages(root) {
    const images = [];
    if (root instanceof HTMLImageElement && root.closest('[card_id], a[href*="/card/"]')) {
      images.push(root);
    }
    if (root instanceof Element || root instanceof Document) {
      images.push(
        ...root.querySelectorAll(
          '[card_id] img, a[href*="/card/"] img'
        )
      );
    }
    return images;
  }
  function findHoverCardPreviews(root) {
    const previews = [];
    if (root instanceof HTMLElement && root.matches(hoverPreviewSelector)) {
      previews.push(root);
    }
    if (root instanceof Element || root instanceof Document) {
      previews.push(...root.querySelectorAll(hoverPreviewSelector));
    }
    return previews;
  }
  function localizeCardImages(root, renderIdsByDbfId) {
    for (const image of findCardImages(root)) {
      const cardId = image.closest("[card_id]")?.getAttribute("card_id");
      const cardHref = image.closest('a[href*="/card/"]')?.getAttribute("href");
      const dbfId = cardId ?? (cardHref ? getCardDbfIdFromHref(cardHref) : null);
      const renderId = dbfId ? renderIdsByDbfId[dbfId] : void 0;
      if (!renderId) continue;
      const localizedSource = getChineseCardRenderUrl(renderId);
      const currentSource = image.getAttribute("src") ?? "";
      const previousLocalizedSource = image.getAttribute(
        localizedSourceAttribute
      );
      if (currentSource !== localizedSource) {
        if (currentSource !== previousLocalizedSource) {
          image.setAttribute(originalSourceAttribute, currentSource);
        }
        image.setAttribute(localizedSourceAttribute, localizedSource);
        image.setAttribute("src", localizedSource);
      }
    }
    for (const preview of findHoverCardPreviews(root)) {
      const cardLink = preview.matches('[id^="compact-card-preview-"]') ? preview.parentElement?.querySelector(':scope > a[href*="/card/"]') : preview.closest('a[href*="/card/"]');
      const cardHref = cardLink?.getAttribute("href");
      const dbfId = cardHref ? getCardDbfIdFromHref(cardHref) : void 0;
      const renderId = dbfId ? renderIdsByDbfId[dbfId] : void 0;
      if (!renderId) continue;
      const localizedBackground = `url("${getChineseCardRenderUrl(renderId)}")`;
      const currentBackground = preview.style.backgroundImage;
      const previousLocalizedBackground = preview.getAttribute(
        localizedBackgroundAttribute
      );
      if (currentBackground !== localizedBackground) {
        if (currentBackground !== previousLocalizedBackground) {
          preview.setAttribute(originalBackgroundAttribute, currentBackground);
        }
        preview.setAttribute(localizedBackgroundAttribute, localizedBackground);
        preview.style.backgroundImage = localizedBackground;
      }
    }
  }
  function restoreCardImages(root) {
    for (const image of findCardImages(root)) {
      const originalSource = image.getAttribute(originalSourceAttribute);
      if (originalSource === null) continue;
      image.setAttribute("src", originalSource);
      image.removeAttribute(originalSourceAttribute);
      image.removeAttribute(localizedSourceAttribute);
    }
    for (const preview of findHoverCardPreviews(root)) {
      const originalBackground = preview.getAttribute(
        originalBackgroundAttribute
      );
      if (originalBackground === null) continue;
      preview.style.backgroundImage = originalBackground;
      preview.removeAttribute(originalBackgroundAttribute);
      preview.removeAttribute(localizedBackgroundAttribute);
    }
  }

  // src/i18n/lookup.ts
  function lookupTranslation(dictionary2, key) {
    return Object.hasOwn(dictionary2, key) ? dictionary2[key] : void 0;
  }

  // src/i18n/deck-names.ts
  var phraseTranslations = [
    ["End of Turnadin", "回合结束骑"],
    ["Splendiferous Whizbang", "威兹班"],
    ["Astral Communion", "星界"],
    ["Rock 'n' Roll", "黑石摇滚"],
    ["'n' Roll", "黑石摇滚"],
    ["Divine Spirit", "心火"],
    ["Heal Burn", "治疗直伤"],
    ["Holy Wrath", "元气"],
    ["No Minion", "法术"],
    ["Cliff Dive", "跳水"],
    ["Dark Gift", "黑暗之赐"],
    ["Dragon Tamer", "驯龙"],
    ["Void Soul", "虚空灵魂"],
    ["Two-Bit", "二费"],
    ["Tick Tock", "新任务"],
    ["Huddle Up", "抱团"],
    ["Alternate Reality", "平行现实"],
    ["Jade Lotus", "青玉莲"],
    ["Grimy Goons", "污手党"],
    ["No Hand", "空手"],
    ["Rat Trap", "捕鼠"],
    ["Sea Shanty", "海上船歌"],
    ["Small Spell", "小法术"],
    ["Spell Damage", "法强"],
    ["Star Grazer", "吞星兽"],
    ["6 7", "六七费"]
  ];
  var wordTranslations = {
    // 玩法与机制
    Face: "打脸",
    Attack: "攻击",
    Aggro: "快攻",
    Alignment: "超凡",
    Amalgam: "融合怪",
    Control: "控制",
    Midrange: "中速",
    Combo: "组合技",
    Discard: "弃牌",
    Quest: "任务",
    Questline: "任务",
    Exodia: "艾克佐迪亚",
    Highlander: "宇宙",
    Handbuff: "污手",
    Handlock: "手牌术",
    Deathrattle: "亡语",
    Secret: "奥秘",
    Sneaky: "潜行",
    Libram: "圣契",
    Miracle: "奇迹",
    Mill: "爆牌",
    Token: "超生",
    Burn: "打脸",
    Big: "大哥",
    Pain: "自伤",
    Pure: "光铸",
    Overload: "过载",
    Weapon: "武器",
    Spell: "法术",
    Location: "地标",
    Discover: "发现",
    Outcast: "流放",
    Starship: "星舰",
    Rainbow: "彩虹",
    Zoo: "动物园",
    Zoolock: "动物园术",
    Egg: "蛋",
    Thief: "脏",
    Fatigue: "疲劳",
    Armor: "叠甲",
    Menagerie: "混合流",
    Odd: "奇数",
    Even: "偶数",
    HL: "宇宙",
    STD: "标准",
    LC: "安戈洛",
    Blood: "血",
    Unholy: "邪",
    Plague: "瘟疫",
    Clone: "复制",
    Aura: "光环",
    Auctioneer: "加基森",
    Automaton: "自动机",
    Boarlock: "野猪术",
    Champions: "勇士",
    Cute: "可爱",
    Freeze: "冰霜",
    Heal: "治疗",
    Hostage: "人质",
    Infinity: "无限",
    JtU: "安戈洛",
    Kingslayer: "弑君",
    SoU: "奥丹姆",
    Taunt: "嘲讽",
    Treant: "树人",
    Warsong: "战歌",
    Void: "虚空",
    Prepared: "预备",
    Rush: "突袭",
    Archmage: "大法师",
    Cycle: "过牌",
    Dino: "恐龙",
    Dude: "报告",
    Enrage: "激怒",
    Gladiator: "角斗",
    Masochist: "受虐",
    Patron: "奴隶",
    Peddler: "精魂",
    Rotten: "烂苹果",
    Sanctum: "圣地",
    Securitybot: "安保机器人",
    Stego: "剑龙",
    "Bot?": "机器人？",
    "J-Lock": "大王控制术",
    "Loh-cky": "洛奇",
    Painlock: "自残术",
    Tauntlock: "嘲讽术",
    Astral: "星界",
    AtT: "穿越时间流",
    Basher: "怒袭甲龙",
    Beetle: "甲虫",
    Blaze: "毁灭之焰",
    Boar: "野猪",
    Burnlock: "直伤术",
    Buttons: "扣子",
    Chad: "大哥",
    Colifero: "可丽菲罗",
    Concierge: "礼宾",
    Curselock: "诅咒术",
    DMH: "亡者之牌",
    Drilling: "发掘",
    Dungar: "杜加尔",
    Evolve: "异变",
    Floppy: "软软多头蛇",
    Gaia: "盖亚",
    Garrote: "锁喉",
    Gauntlet: "源生护手",
    Giants: "巨人",
    Hooktusk: "钩牙",
    Hydration: "补水",
    Insanity: "疲劳",
    Jade: "青玉",
    Kabal: "暗金教",
    LPG: "口袋银河",
    "Mecha'Chad": "机械大哥",
    Mine: "水雷",
    Miner: "矿工",
    "Mug'Zee": "穆格·兹伊",
    Murmur: "摩摩尔",
    Nazmani: "纳兹曼尼",
    Ogre: "食人魔",
    Old: "旧版",
    Other: "其他",
    Overheal: "过疗",
    Quilboar: "野猪人",
    Relic: "圣物",
    Rez: "复活",
    Shark: "鲨鱼",
    Sif: "西芙",
    Sludge: "淤泥",
    Swiftscale: "迅鳞",
    Tentacle: "触须",
    Therazane: "塞拉赞恩",
    Toglock: "托瓦格尔术",
    Totem: "图腾",
    Well: "许愿井",
    // 种族、派系与法术派系
    Beast: "野兽",
    Mech: "机械",
    Dragon: "龙",
    Elemental: "元素",
    Demon: "恶魔",
    Draenei: "德莱尼",
    Pirate: "海盗",
    Murloc: "鱼人",
    Naga: "纳迦",
    Undead: "亡灵",
    Protoss: "星灵",
    Terran: "人族",
    Zerg: "异虫",
    Arcane: "奥术",
    Frost: "冰霜",
    Shadow: "暗影",
    Fel: "邪能",
    Holy: "神圣",
    // HSGuru 常用卡牌或流派简称
    AYAYA: "艾雅",
    Ace: "王牌",
    Chef: "主厨",
    Companion: "伙伴",
    Contraband: "私藏",
    CtA: "战斗号角",
    Deios: "戴欧斯",
    Discolock: "弃牌术",
    Divine: "神圣",
    Egglock: "蛋术",
    Piglock: "野猪术",
    Impformant: "卧底小鬼",
    IMPFERNAL: "小鬼地狱火",
    Mother: "圣母",
    Drake: "土石幼龙",
    Morchie: "米罗克",
    Deckless: "轮盘",
    Evenlock: "偶数术",
    Harold: "兆示",
    Igneous: "火成",
    Lynessa: "莱妮莎",
    Leyline: "魔网",
    Linecracker: "阵线破坏者",
    Manastorm: "牢斯",
    Mug: "法术",
    Seedlock: "任务术",
    Soothsayer: "预言师",
    Imbue: "灌注",
    Tog: "托瓦格尔",
    Vanessa: "梵妮莎",
    Zee: "随从",
    "Alara'shi": "阿莱纳希",
    Animancer: "大哥",
    Shredslock: "撕裂术",
    Tripwire: "绊索",
    Rafaam: "拉法姆",
    Rafaamlock: "拉法姆术",
    "Thal'ena": "萨安娜",
    Bwonsamdi: "邦桑迪",
    Malygos: "玛里苟斯",
    Merithra: "麦琳瑟拉",
    Shudderwock: "沙德沃克",
    Odyn: "奥丁",
    Aviana: "艾维娜",
    Ysera: "伊瑟拉",
    Zarimi: "扎里米",
    Dorian: "多里安",
    Quasar: "类星体",
    Asteroid: "行星",
    Nebula: "星云",
    Alex: "红龙",
    Ashtoungue: "灰舌",
    Ashtongue: "灰舌",
    Broxigar: "布洛克斯加",
    Gnoll: "豺狼人",
    Garona: "迦罗娜",
    Azshara: "艾萨拉",
    Barnes: "巴内斯",
    Godfrey: "高弗雷",
    Golem: "魔像",
    Illusionist: "幻术师",
    "Il'gynoth": "伊格诺斯",
    Kingsbane: "弑君",
    Leoroxx: "莱欧洛克斯",
    "Lo'Gosh": "洛戈什",
    Logosh: "洛戈什",
    "Mecha'thun": "机械克苏恩",
    "Ohn'ahra": "欧恩哈拉",
    Owl: "猫头鹰",
    Reveler: "狂欢者",
    Rivendare: "瑞文戴尔",
    Shudder: "沙德",
    "Sul'thraze": "苏萨斯",
    Switcheroo: "体型互换",
    Toki: "托奇",
    Moragg: "摩拉格",
    Velarok: "威拉罗克",
    Ashamane: "阿莎曼",
    Briarspawn: "棘嗣幼龙",
    Bwomsamdi: "邦桑迪",
    Divergence: "裂解",
    Elise: "伊莉斯",
    Finja: "芬杰",
    Fyrakk: "火龙",
    Herenn: "赫雷恩",
    Krona: "克洛纳",
    Magmaw: "熔喉",
    Maiev: "玛维",
    Medivh: "麦迪文",
    Murozond: "姆诺兹多",
    Raza: "拉兹",
    Toru: "托鲁",
    Tyrande: "泰兰德",
    Ursol: "乌索尔",
    Vyranoth: "威拉诺兹",
    Wallow: "瓦洛",
    Wilted: "枯萎",
    Wo: "沃",
    Ysondre: "伊森德雷",
    Zuramat: "祖拉玛特",
    Ammunae: "阿穆纳伊",
    "C'Thun": "克苏恩",
    "N'Zoth": "恩佐斯",
    Neptulon: "耐普图隆",
    Summoner: "召唤",
    Yogg: "尤格-萨隆",
    "Y'Shaarj": "亚煞极"
  };
  var classSuffixes = [
    ["Demon Hunter", "瞎"],
    ["Death Knight", "DK"],
    ["Warlock", "术"],
    ["Druid", "德"],
    ["Priest", "牧"],
    ["Rogue", "贼"],
    ["Mage", "法"],
    ["Hunter", "猎"],
    ["Paladin", "骑"],
    ["Shaman", "萨"],
    ["Warrior", "战"],
    ["DH", "瞎"],
    ["DK", "DK"]
  ];
  var formatSuffixes = [
    ["Standard", "标准模式"],
    ["Wild", "狂野模式"],
    ["Brawl", "乱斗模式"]
  ];
  function translateRuneToken(token) {
    if (!/^[BFU]{1,4}$/.test(token)) return void 0;
    const runes = {
      B: "血",
      F: "冰",
      U: "邪"
    };
    return [...token].map((rune) => runes[rune]).join("");
  }
  function splitDeckRunePrefix(source) {
    const normalized = source.trim().replace(/\s+/g, " ");
    const match = normalized.match(/^((?:(?:XL|HL|STD) )*)([BFU]{1,4}) (.+)$/);
    if (!match) return void 0;
    return {
      runes: [...match[2]],
      name: `${match[1]}${match[3]}`
    };
  }
  function translateDeckNameWithoutRunes(source) {
    return translateDeckName(splitDeckRunePrefix(source)?.name ?? source);
  }
  function translateDeckName(source) {
    let remaining = source.trim().replace(/\s+/g, " ");
    if (!remaining) return source;
    let classSuffix = "";
    let formatSuffix = "";
    let hasTranslation = false;
    for (const [english, chinese] of formatSuffixes) {
      if (remaining.endsWith(` ${english}`)) {
        remaining = remaining.slice(0, -english.length).trim();
        formatSuffix = ` ${chinese}`;
        break;
      }
    }
    for (const [english, chinese] of classSuffixes) {
      if (remaining === english || remaining.endsWith(` ${english}`)) {
        remaining = remaining.slice(0, -english.length).trim();
        classSuffix = chinese;
        hasTranslation = true;
        break;
      }
    }
    for (const [english, chinese] of phraseTranslations) {
      if (remaining === english || remaining.startsWith(`${english} `) || remaining.endsWith(` ${english}`) || remaining.includes(` ${english} `)) {
        remaining = remaining.replace(english, chinese);
        hasTranslation = true;
      }
    }
    const translatedCore = remaining.split(" ").map((word) => {
      const translated2 = lookupTranslation(wordTranslations, word) ?? translateRuneToken(word);
      if (translated2) hasTranslation = true;
      return translated2 ?? word;
    }).join("");
    if (!hasTranslation) return source;
    const translated = `${translatedCore}${classSuffix}${formatSuffix}`;
    return translated && translated !== source.trim() ? translated : source;
  }

  // src/i18n/dynamic-rules.ts
  var monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec"
  ];
  function translateFavoriteSearchDetail(source) {
    return source.replace(
      /^(\s*)via (.+?)(\s*)$/,
      (_, before, name, after) => `${before}匹配套牌：${translateDeckName(name)}${after}`
    ).replace(/^(\s*)(\d+|\d{1,3}(?:,\d{3})+) games?(\s*)$/, "$1$2 局$3");
  }
  function translateTwitchChannelLabel(source) {
    return source.replace(
      /^(\s*)Twitch Channel ([\p{L}\p{M}\p{N}_]+)(\s*)$/u,
      "$1$2 的 Twitch 频道$3"
    );
  }
  function translateDurationValue(source) {
    return source.replace(/^(\s*)(\d+(?:\.\d+)?)m(\s*)$/, "$1$2 分钟$3");
  }
  function translateDynamicText(content, dictionary2) {
    let match;
    if (match = content.match(/^(.+?)(\s*[↑↓])$/)) {
      const translatedHeader = lookupTranslation(dictionary2, match[1]) ?? translateDynamicText(match[1], dictionary2);
      if (translatedHeader) return `${translatedHeader}${match[2]}`;
    }
    if (match = content.match(/^(.+?) (\d+)\/(\d+)( - DeckBuilder)?$/)) {
      const name = match[1];
      const translatedName = lookupTranslation(dictionary2, name) ?? translateDeckName(name);
      if (translatedName !== name) {
        const titleSuffix = match[4] ? " - 套牌构筑器" : "";
        return `${translatedName} ${match[2]}/${match[3]}${titleSuffix}`;
      }
    }
    if (match = content.match(
      /^(.+?) (Deck|Archetype) Card Stats \((Standard|Wild|Brawl|Classic|Twist)\)$/
    )) {
      const deckName = translateDeckName(match[1]);
      const statsType = match[2] === "Deck" ? "套牌" : "套牌类型";
      const format = dictionary2[match[3]];
      if (format) return `${deckName}${statsType}卡牌数据（${format}）`;
    }
    if (match = content.match(/^(.+?) (Standard|Wild|Brawl|Classic|Twist) stats$/)) {
      const deckName = translateDeckName(match[1]);
      const format = dictionary2[match[2]];
      if (deckName !== match[1] && format) return `${deckName}（${format}）数据`;
    }
    if (match = content.match(/^(.+?) - (Standard|Wild)$/)) {
      const classAliases = {
        DK: "Death Knight",
        DH: "Demon Hunter"
      };
      const className = lookupTranslation(classAliases, match[1]) ?? match[1];
      const translatedClass = lookupTranslation(dictionary2, className);
      const translatedFormat = dictionary2[match[2]];
      if (translatedClass && translatedFormat) {
        return `${translatedClass} - ${translatedFormat}`;
      }
    }
    if (match = content.match(/^(\d+) out of (\d+)$/)) {
      return `已选 ${match[1]} 张，最多 ${match[2]} 张`;
    }
    if (match = content.match(/^Best of (1|3|5|7|9|11|13|15)$/)) {
      const games = Number(match[1]);
      if (games === 1) return "一局定胜负";
      const digits = "零一二三四五六七八九";
      const total = games > 10 ? `十${digits[games - 10]}` : digits[games];
      const wins = games === 3 ? "两" : digits[(games + 1) / 2];
      return `${total}局${wins}胜`;
    }
    if (match = content.match(/^Choose from (\d+) deck archetypes?$/)) {
      return `从 ${match[1]} 种套牌类型中选择`;
    }
    if (match = content.match(
      /^Wild matchups Archetyping is subpar \(better than before but not up to the standard of standard\)\s+Last Updated: ([A-Z][a-z]{2}) ([1-9]|[12]\d|3[01])(?:st|nd|rd|th)$/
    )) {
      const month = monthNames.indexOf(match[1]) + 1;
      if (month)
        return `狂野模式的套牌分类虽有改善，但准确性仍不及标准模式。上次更新：${month} 月 ${match[2]} 日`;
    }
    if (match = content.match(/^Go to (.+)$/)) {
      const deckName = translateDeckName(match[1]);
      if (deckName !== match[1]) return `查看${deckName}`;
    }
    if (match = content.match(
      /^(.+?) versus (.+?) - (\d+(?:\.\d+)?%) ([\d,]+) games?$/
    )) {
      const deckName = translateDeckName(match[1]);
      const opponent = translateDeckName(match[2]);
      if (deckName !== match[1] || opponent !== match[2]) {
        return `${deckName} 对阵 ${opponent}：胜率 ${match[3]}，${match[4]} 局`;
      }
    }
    if ((match = content.match(/^(.+?) - ([\d,]+) games?$/)) && !match[1].includes(" versus ")) {
      const deckName = translateDeckName(match[1]);
      if (deckName !== match[1]) return `${deckName}：${match[2]} 局`;
    }
    if (match = content.match(/^Show ([\d,]+)$/)) {
      return `显示 ${match[1]} 条`;
    }
    if (match = content.match(/^Min ([\d,]+) Finishes?$/)) {
      return `至少完赛 ${match[1]} 次`;
    }
    if (match = content.match(/^Min ([\d,]+)$/)) {
      return `至少 ${match[1]} 局`;
    }
    if (match = content.match(/^(Max|≤) (\d+|\d{1,3}(?:,\d{3})+) Dust$/)) {
      return `${match[1] === "Max" ? "最多" : "≤"} ${match[2]} 尘`;
    }
    if (match = content.match(/^Top ([\d,]+)(k?)$/i)) {
      const value = Number(match[1].replaceAll(",", "")) * (match[2] ? 1e3 : 1);
      return `前 ${value.toLocaleString("zh-CN")} 名`;
    }
    if (match = content.match(/^Total Players: ([\d,]+)$/)) {
      return `玩家总数：${match[1]}`;
    }
    if (match = content.match(/^(\d{4}) Standard$/)) {
      return `${match[1]} 标准模式`;
    }
    if (match = content.match(/^(\d{4}) Announcement$/)) {
      return `${match[1]} 年公告`;
    }
    if (match = content.match(
      /^(?:(China) )?(\d{4}) (Spring|Summer|Fall|Winter)$/
    )) {
      const seasonNames = {
        Spring: "春季",
        Summer: "夏季",
        Fall: "秋季",
        Winter: "冬季"
      };
      const country = match[1] ? "中国 " : "";
      return `${country}${match[2]} 年${seasonNames[match[3]]}`;
    }
    if (match = content.match(/^(\d{4}) Last Chance$/)) {
      return `${match[1]} 年最终资格赛`;
    }
    if (match = content.match(/^Past (\d+) Hours?$/)) {
      return `过去 ${match[1]} 小时`;
    }
    if (content === "Past Day") return "过去 1 天";
    if (match = content.match(/^Past (\d+) Days?$/i)) {
      return `过去 ${match[1]} 天`;
    }
    if (content === "Past Week") return "过去 1 周";
    if (match = content.match(/^Past (\d+) Weeks?$/i)) {
      return `过去 ${match[1]} 周`;
    }
    if (content === "Last hour") return "最近 1 小时";
    if (content === "Last day") return "最近 1 天";
    if (match = content.match(/^Last (\d+) hours?$/i)) {
      return `最近 ${match[1]} 小时`;
    }
    if (match = content.match(/^Last (\d+) days?$/i)) {
      return `最近 ${match[1]} 天`;
    }
    if (match = content.match(/^(\d+) (second|minute|hour|day|week)s? ago$/i)) {
      const units = {
        second: "秒",
        minute: "分钟",
        hour: "小时",
        day: "天",
        week: "周"
      };
      return `${match[1]} ${units[match[2].toLowerCase()]}前`;
    }
    if (match = content.match(/^VS (.+)$/)) {
      const opponent = lookupTranslation(dictionary2, match[1]);
      if (opponent) return `对阵${opponent}`;
    }
    if (match = content.match(/^([\d,]+) Games?$/)) {
      return `${match[1]} 局`;
    }
    if (match = content.match(/^Games: ([\d,]+)$/)) {
      return `对局数：${match[1]}`;
    }
    if (match = content.match(/^Peak: (.+)$/)) {
      return `最佳战绩：${match[1]}`;
    }
    if (match = content.match(/^Peaked by (.+)$/)) {
      return `最佳战绩由 ${match[1]} 达成`;
    }
    if (match = content.match(/^1st: (.+)$/)) {
      return `首播：${match[1]}`;
    }
    if (match = content.match(/^First streamed by (.+)$/)) {
      return `最早使用此套牌直播的主播：${match[1]}`;
    }
    if (match = content.match(/^Streamed: (\d+)$/)) {
      return `主播：${match[1]}`;
    }
    if (match = content.match(/^Streamed by (\d+) streamers?$/)) {
      return `已有 ${match[1]} 位主播使用此套牌直播`;
    }
    if (match = content.match(/^Peaked By: (.+)$/)) {
      return `最高排名玩家：${match[1]}`;
    }
    if (match = content.match(/^First Streamed: (.+)$/)) {
      return `首次直播：${match[1]}`;
    }
    if (match = content.match(/^# Streamed: ([\d,]+)$/)) {
      return `直播次数：${match[1]}`;
    }
    if (match = content.match(/^Connections \((\d+)\/(\d+)\)$/)) {
      return `连接（${match[1]}/${match[2]}）`;
    }
    if (match = content.match(
      /^(Blocked Users|My Submitted Reports|Moderation Notices) \((\d+)\)$/
    )) {
      const heading = dictionary2[match[1]];
      if (heading) return `${heading}（${match[2]}）`;
    }
    if (match = content.match(/^Tier: (.+?) \| Ad Free: (.+)$/)) {
      return `等级：${match[1]} | 无广告：${match[2]}`;
    }
    return void 0;
  }

  // src/i18n/text.ts
  function replacePreservingWhitespace(source, replacement) {
    const match = source.match(/^(\s*)(.*?)(\s*)$/s);
    return match ? `${match[1]}${replacement}${match[3]}` : replacement;
  }
  var chineseRegionNames = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["zh-CN"], { type: "region" }) : void 0;
  function translateCountryOption(source, countryCode) {
    if (!chineseRegionNames || !/^[A-Z]{2}$/.test(countryCode)) return source;
    const translated = chineseRegionNames.of(countryCode);
    return translated && translated !== countryCode ? replacePreservingWhitespace(source, translated) : source;
  }
  function translateText(source, dictionary2) {
    const match = source.match(/^(\s*)(.*?)(\s*)$/s);
    if (!match) return source;
    const content = match[2];
    const translated = lookupTranslation(dictionary2, content) ?? translateDynamicText(content, dictionary2);
    return translated === void 0 ? source : replacePreservingWhitespace(source, translated);
  }

  // src/i18n/card-text.ts
  function lookupCardByHref(href, valuesByDbfId) {
    const dbfId = getCardDbfIdFromHref(href);
    return dbfId ? valuesByDbfId[dbfId] : void 0;
  }
  function translateCardLabelByHref(source, href, namesByDbfId, dictionary2, cardDictionary) {
    const name = lookupCardByHref(href, namesByDbfId);
    if (!name) return source;
    const counted = source.trim().match(/^(\d+)x (.+)$/);
    if (counted && Object.hasOwn(cardDictionary, counted[2])) {
      return replacePreservingWhitespace(source, `${counted[1]}x ${name}`);
    }
    const match = source.trim().match(
      /^(?:(\d+)x )?[^\n]+? \((?:(\d+) mana|(Minion|Spell|Weapon|Location|Hero))\)$/
    );
    if (!match) return source;
    const detail = match[2] !== void 0 ? `${match[2]} 费` : dictionary2[match[3]];
    if (!detail) return source;
    return replacePreservingWhitespace(
      source,
      `${match[1] ? `${match[1]}x ` : ""}${name}（${detail}）`
    );
  }
  function translateCardTextByHref(source, href, valuesByDbfId) {
    if (source.trim() === "") return source;
    const localized = lookupCardByHref(href, valuesByDbfId);
    return localized ? replacePreservingWhitespace(source, localized) : source;
  }
  function translateCardDetailTextByHref(source, href, field, namesByDbfId, textsByDbfId, flavorsByDbfId) {
    const fields = {
      name: namesByDbfId,
      text: textsByDbfId,
      flavor: flavorsByDbfId
    };
    return translateCardTextByHref(source, href, fields[field]);
  }
  function translateCardKeywords(source, dictionary2) {
    const match = source.match(/^(\s*)(.*?)(\s*)$/s);
    if (!match || match[2] === "") return source;
    const keywords = match[2].split(",").map((keyword) => keyword.trim());
    const translated = keywords.map(
      (keyword) => lookupTranslation(dictionary2, keyword)
    );
    if (translated.some((keyword) => keyword === void 0)) return source;
    return `${match[1]}${translated.join("、")}${match[3]}`;
  }

  // src/i18n/dictionary.ts
  var dictionary = {
    // 通用操作
    Home: "首页",
    "Skip to main content": "跳至主要内容",
    "main navigation": "主导航",
    "HSGuru Home": "HSGuru 首页",
    "Navigation Menu": "导航菜单",
    "menu-item": "菜单项",
    Notifications: "通知",
    "Get instant browser alerts for matches & chat.": "通过浏览器即时接收对战和聊天通知。",
    Enable: "启用",
    "Dismiss browser notification prompt": "关闭浏览器通知提示",
    "No notifications yet.": "暂无通知。",
    "View all notifications": "查看全部通知",
    close: "关闭",
    Search: "搜索",
    Submit: "提交",
    Apply: "应用",
    New: "新建",
    Delete: "删除",
    View: "查看",
    Share: "分享",
    Use: "使用",
    Settings: "设置",
    Login: "登录",
    "Log in": "登录",
    Logout: "退出登录",
    "You need to log in to view this page": "你需要登录才能查看此页面",
    "Sign in (Battlenet)": "使用战网登录",
    Previous: "上一页",
    Next: "下一页",
    Loading: "加载中",
    "Loading…": "加载中…",
    "Connection lost": "连接已断开",
    "Attempting to reconnect...": "正在尝试重新连接…",
    "Something went wrong": "出错了",
    "Hang in there while we get back on track...": "正在恢复，请稍候…",
    Grid: "网格",
    Table: "表格",
    "Grid View": "网格视图",
    "Table View": "表格视图",
    "Card Top": "卡牌顶部",
    "Cropped Card": "裁剪卡图",
    "Card Top View (Cut off below rarity gem)": "卡牌顶部视图（截取至稀有度宝石下方）",
    "Cropped Card View (Card art with stat overlays)": "裁剪卡图视图（叠加卡牌数值）",
    "Sort by Winrate": "按胜率排序",
    "Sort by Total Games": "按总对局数排序",
    "Sort by Average Turns": "按平均回合数排序",
    "Sort by Average Duration": "按平均时长排序",
    "Deck code": "套牌代码",
    "Crafting Dust": "合成所需奥术之尘",
    "Arcane Dust": "奥术之尘",
    "Missing Dust": "缺少的奥术之尘",
    "Any Dust": "不限奥术之尘",
    "All Owned (0 Dust)": "已集齐（0 尘）",
    "Custom max...": "自定义上限…",
    "Custom max missing dust": "自定义缺少的奥术之尘上限",
    "You need a synced collection to filter decks by owned cards or missing dust.": "请先同步收藏，再按已拥有的卡牌或缺少的奥术之尘筛选套牌。",
    games: "对局数",
    turns: "回合数",
    duration: "时长",
    "Search Archetypes": "搜索套牌类型",
    "Search Include cards": "搜索包含卡牌",
    "Search Exclude cards": "搜索排除卡牌",
    "Search Include Cards": "搜索包含卡牌",
    "Search Exclude Cards": "搜索排除卡牌",
    "Search Opponent Archetype": "搜索对手套牌类型",
    "No data": "暂无数据",
    "New!": "新功能！",
    Copy: "复制",
    "Copy Deck": "复制套牌",
    "Copy Deck Code": "复制套牌代码",
    "Copy to clipboard": "复制到剪贴板",
    "Copied!": "已复制！",
    Edit: "编辑",
    Add: "添加",
    Clear: "清除",
    Remove: "移除",
    About: "关于",
    Yes: "是",
    No: "否",
    All: "全部",
    "Select All": "全选",
    "Choose Deck Archetype": "选择套牌类型",
    "contains multiple deck archetypes. Select which one you want to view:": "包含多个套牌类型，请选择要查看的类型：",
    "Close modal": "关闭窗口",
    Cancel: "取消",
    Any: "任意",
    Latest: "最新",
    Default: "默认",
    None: "无",
    Blue: "蓝色",
    Green: "绿色",
    Red: "红色",
    "Privacy Policy": "隐私政策",
    "Terms of Service": "服务条款",
    "About HSGuru & YouTube": "关于 HSGuru 和 YouTube",
    "PayPal Donation": "通过 PayPal 捐赠",
    "Discord Community": "Discord 社区",
    "Twitch Channel D0nkeyHS": "D0nkeyHS 的 Twitch 频道",
    "No ads & more": "无广告及更多权益",
    "Type or paste": "输入或粘贴",
    // 卡牌详情页
    Wiki: "维基",
    "Official Site": "官方网站",
    "Find Decks": "查找包含此卡的套牌",
    "Find Streamer Decks": "查找包含此卡的主播套牌",
    Name: "名称",
    Nicknames: "别名",
    Id: "卡牌 ID",
    "Mana Cost": "法力值消耗",
    Attack: "攻击力",
    Health: "生命值",
    Durability: "耐久度",
    Classes: "职业",
    "Minion Types": "随从类型",
    "Dust Cost": "奥术之尘消耗",
    "Dust Free": "无需奥术之尘",
    False: "否",
    True: "是",
    "Spell School": "法术派系",
    "Flavor Text": "趣味描述",
    Text: "卡牌文本",
    Keywords: "关键词",
    Factions: "阵营",
    Collectible: "可收藏",
    "Artist Name": "画师",
    "Crop Image": "裁剪图",
    Image: "卡图",
    "Image Link": "卡图链接",
    "Image Gold": "金色卡图",
    // 主导航及页面入口
    Leaderboards: "排行榜",
    "Player Stats": "玩家数据",
    "HSEsports Points": "炉石电竞积分",
    "Leaderboard Stats": "排行榜数据",
    "HSEsports Leaderboards Points": "炉石电竞排行榜积分",
    "Ladder Leaderboard": "天梯排行榜",
    "Points Season": "积分赛季",
    "Use Current Season": "使用当前赛季",
    "Filter Countries": "筛选国家或地区",
    Country: "国家或地区",
    Regions: "赛区",
    "Show Country Flags": "显示国家旗帜",
    "Show country flags": "显示国家旗帜",
    "Hide country flags": "隐藏国家旗帜",
    "Include Unknown": "包含未知赛区",
    "Don't Include Unknown": "不包含未知赛区",
    Player: "玩家",
    Best: "最佳排名",
    "Average Finish": "平均完赛名次",
    "Total Finishes": "完赛总次数",
    Position: "排名",
    Battletag: "战网昵称",
    history: "历史记录",
    "Updated at": "更新时间",
    "BGs LL/Monthly": "酒馆战棋排行榜/月度数据",
    January: "一月",
    February: "二月",
    March: "三月",
    April: "四月",
    May: "五月",
    June: "六月",
    July: "七月",
    August: "八月",
    September: "九月",
    October: "十月",
    November: "十一月",
    December: "十二月",
    Europe: "欧洲",
    Americas: "美洲",
    "Asia-Pacific": "亚太",
    China: "中国",
    Cards: "卡牌",
    "Hearthstone Cards": "炉石传说卡牌",
    Decks: "套牌",
    "Standard Decks": "标准套牌",
    "Wild Decks": "狂野套牌",
    Matches: "对战",
    Meta: "环境",
    "HS Meta": "炉石传说环境",
    Matchups: "对局优劣",
    "HS Matchups": "炉石传说对局优劣",
    "Streamer Decks": "主播套牌",
    "Streamer decks": "主播套牌",
    "Instructions for streamers": "主播使用说明",
    Esports: "电竞",
    Utilities: "实用工具",
    Deckviewer: "套牌查看器",
    Deckbuilder: "套牌构筑器",
    "Hearthstone DeckBuilder": "炉石传说套牌构筑器",
    "Paste deckcode or link": "粘贴套牌代码或链接",
    "Copy Link": "复制链接",
    "Show Rotation": "显示轮换",
    "Stop Comparing": "停止比较",
    "Class Sort": "按职业排序",
    "Compare to": "对比",
    "Compare Decks": "比较套牌",
    Rotation: "轮换",
    "Copy deck code": "复制套牌代码",
    "Deck code copied!": "套牌代码已复制！",
    Misc: "其他",
    "Legacy HSEsports": "往期炉石电竞",
    Replays: "对局回放",
    "3rd Party Tournaments": "第三方赛事",
    "Battlefy Multi Tournament Stats": "Battlefy 多赛事数据",
    "Streaming Now": "正在直播",
    Fantasy: "梦幻联赛",
    "Batch Lineup Importer": "批量阵容导入",
    "Chat Bot Hooks": "聊天机器人接口",
    "Discord Bot": "Discord 机器人",
    "HDT Plugin": "HDT 插件",
    // 登录后的用户菜单
    "Player Profile": "玩家资料",
    "Deck Sheets": "套牌表",
    "My Matchups": "我的对局",
    "My Games": "我的对局",
    "My Decks": "我的套牌",
    "My Replays": "我的对局回放",
    "My Groups": "我的群组",
    Collection: "我的收藏",
    "All Players": "所有玩家",
    // 对战列表与新建对战
    "New match": "新建对战",
    "New Match": "新建对战",
    "Your matches": "我的对战",
    "No matches yet. Create one and challenge a friend!": "暂无对战。新建一场对战，邀请好友来挑战吧！",
    "Best of": "最多局数",
    "Deck format": "套牌模式",
    "Match format": "赛制",
    "Any/Other": "不限或其他",
    Conquest: "征服赛制",
    "Last Hero Standing (King of the Hill)": "KOF 赛制（擂台制）",
    "Last Hero Standing": "KOF 赛制",
    "Enforce card pool": "限制可用卡池",
    "Unique classes": "套牌职业不得重复",
    "Join link": "邀请链接",
    "Get a link to send to anyone": "生成邀请链接，可分享给任何人",
    "Challenge a battletag": "通过战网昵称邀请",
    "They'll see it on their matches page": "对方会在自己的对战页看到邀请",
    "Opponent's battletag": "对手的战网昵称",
    "Card pool": "卡池",
    "Create match": "创建对战",
    // 登录后的玩家资料页
    Leaderboard: "排行榜",
    "Leaderboard Region": "排行榜赛区",
    Battlegrounds: "酒馆战棋",
    "Battlegrounds Duos": "酒馆战棋双打",
    Mercenaries: "佣兵战纪",
    "Legacy Arena": "传统竞技场",
    "Underground Arena": "地下竞技场",
    Competitions: "赛事",
    Competition: "赛事",
    Qualifiers: "资格赛",
    Leagues: "联赛",
    MTs: "大师巡回赛",
    Place: "名次",
    Score: "积分",
    // 登录后的套牌表与群组页
    Owner: "所有者",
    Group: "群组",
    Actions: "操作",
    "Create Group": "创建群组",
    // 登录后的个人数据页
    "Player: Deck Archetype": "玩家：套牌类型",
    "Deck Archetype": "套牌类型",
    "Opponent: Class": "对手：职业",
    "Percentage %": "百分比 %",
    "Preparing stats...": "正在准备数据…",
    "Powered By": "数据来源：",
    "Powered By Firestone": "数据由 Firestone 提供",
    "Share your public decks": "分享你的公开套牌",
    "Share your public replays": "分享你的公开对局回放",
    "All Formats": "全部模式",
    Restoration: "艾泽拉斯复兴",
    Timeways: "穿越时间流",
    "Black Empire": "黑暗帝国的统治",
    Bans: "禁牌后",
    "Arcane Seal Nerf": "奥术封印削弱后",
    "Azeroth's Most Wanted": "艾泽拉斯头号通缉",
    "Day of Rebirth": "重生之日",
    "Emerald Dream": "漫游翡翠梦境",
    Starcraft: "星际争霸",
    "Great Dark Beyond": "深暗领域",
    "Year of the Wolf": "狼年",
    "Year of the Pegasus": "天马年",
    "Lost City": "安戈洛龟途",
    Embers: "世界之树的余烬",
    "Bronze-Platinum": "青铜至白金",
    Unknown: "未知",
    "Order By": "排序方式",
    "Opponent Archetype": "对手套牌类型",
    "Opponent Archetypes": "对手套牌类型",
    "As Class": "按玩家职业",
    "Vs Class": "按对手职业",
    "Exclude Bugged Deck Tracker Versions": "排除异常的套牌追踪器版本",
    "No decks available for these filters. Maybe try changing one of the highlighted ones?": "当前筛选条件下没有可用套牌，请尝试调整高亮的筛选项。",
    "Any Opponent": "任意对手",
    "In Mulligan": "起手出现",
    "Not In Mulligan": "起手未出现",
    Drawn: "已抽到",
    "Not Drawn": "未抽到",
    Kept: "已留下",
    "Not Kept": "未留下",
    "Class Stats": "职业数据",
    "Win-Loss": "胜负",
    Win: "胜利",
    Loss: "失败",
    Draw: "平局",
    "Loading replays...": "正在加载对局回放…",
    "Search opponent": "搜索对手",
    "No Collection": "暂无收藏数据",
    "You dont have a current collection": "你当前没有收藏数据",
    "Use Firestone": "使用 Firestone",
    "to sync your collections (you need to enable it in settings under third party)": "同步你的收藏（需要在设置的第三方选项中启用）",
    // 登录后的个人设置页
    "Profile & Settings": "个人资料与设置",
    "Creator Page (WIP)": "创作者主页（开发中）",
    "Country & Icon": "国家与图标",
    "Country Flag": "国家旗帜",
    "Select Country": "选择国家或地区",
    "Cross Out Country": "划掉国家旗帜",
    "Show Region Instead of Country": "显示赛区而非国家",
    "Player Icon": "玩家图标",
    "None/Custom": "无/自定义",
    "For custom icons see": "自定义图标请参阅",
    "For custom icons see patreon": "自定义图标请参阅 Patreon",
    "Decklist Colors": "套牌列表颜色",
    "Border Color": "边框颜色",
    "Card Class": "卡牌职业",
    "Deck Class": "套牌职业",
    Rarity: "稀有度",
    "Dark Grey": "深灰色",
    "Deck Format": "套牌模式",
    "Gradient Color": "渐变颜色",
    "Decklist Options": "套牌列表选项",
    "Preferred Deckcode When Copying": "复制时首选的套牌代码格式",
    "Short Deckcode": "短套牌代码",
    "Short Deckcode With Name": "带名称的短套牌代码",
    "Long Deckcode": "长套牌代码",
    "Long Deckcode using ###": "使用 ### 的长套牌代码",
    "Long Deckcode (Invalid - Markdown Code)": "长套牌代码（无效的 Markdown 代码）",
    "Show 1 for singleton cards": "单张卡牌显示数量 1",
    "Show 1 for singleton legendaries": "单张传说卡牌显示数量 1",
    "Show dust+action bar above cards": "在卡牌上方显示奥术之尘与操作栏",
    "Show dust+action bar below cards": "在卡牌下方显示奥术之尘与操作栏",
    "Use missing dust instead of total": "显示缺少的奥术之尘而非总量",
    "Fade missing cards in decks": "淡化套牌中缺少的卡牌",
    "Fade rotating cards in decks": "淡化套牌中即将退环境的卡牌",
    "Default Sheet": "默认套牌表",
    "Default Source": "默认来源",
    "Winrate/Impact Colors": "胜率/影响值颜色",
    "Positive Color": "正值颜色",
    "Negative Color": "负值颜色",
    "Use Custom Hues": "使用自定义色相",
    "Twitch Integration": "Twitch 集成",
    "Stream tracks automatically when connected.": "连接后自动追踪直播。",
    "Connect Twitch": "连接 Twitch",
    "YouTube Channels (WIP)": "YouTube 频道（开发中）",
    "Connect one or more channels you own.": "关联一个或多个你拥有的频道。",
    "Connect YouTube": "连接 YouTube",
    "Patreon Integration": "Patreon 集成",
    "Link your account to unlock perks.": "关联账号以解锁权益。",
    "Connect Patreon": "连接 Patreon",
    "Misc Settings": "其他设置",
    "Current Collection": "当前收藏",
    "Which replays do you want to be public? (Only affects new replays)": "哪些对局回放可以公开？（仅影响新回放）",
    Streamed: "已直播",
    "Battlefy Slug (Open your profile, paste the URL, and I'll grab it)": "Battlefy 标识（打开你的个人资料，粘贴网址即可自动提取）",
    // 通知偏好
    "View notification history →": "查看通知历史 →",
    "Browser Notifications": "浏览器通知",
    "Receive instant browser alerts for challenges, match chat, and league pairings even when tabs are in the background.": "即使标签页在后台，也能即时收到对战邀请、对战聊天和联赛配对的浏览器通知。",
    "Status:": "状态：",
    "Not enabled on this device": "此设备尚未启用",
    "Enable Browser Notifications": "启用浏览器通知",
    "Send Test": "发送测试通知",
    "Auto-mark as Read": "自动标为已读",
    "When opening the notification bell": "打开通知列表时",
    "Automatically mark all unread notifications as read as soon as you open the bell dropdown.": "点击铃铛打开通知列表时，自动将所有未读通知标为已读。",
    "When opening the relevant page": "打开相关页面时",
    "Automatically mark related notifications as read when you open the relevant page": "打开相关页面时，自动将相关通知标为已读。",
    "Notification Bell": "通知铃铛",
    "Hide bell when there are no unread notifications": "没有未读通知时隐藏铃铛",
    "Only show the notification bell in the navbar when you have unread notifications.": "只有在收到未读通知时，导航栏才会显示通知铃铛。",
    "Notification Preferences": "通知偏好",
    On: "开启",
    Off: "关闭",
    "All In-app: On": "全部站内通知：开启",
    "All In-app: Off": "全部站内通知：关闭",
    "All Browser: On": "全部浏览器通知：开启",
    "All Browser: Off": "全部浏览器通知：关闭",
    "In-app: On": "站内通知：开启",
    "In-app: Off": "站内通知：关闭",
    "Browser: On": "浏览器通知：开启",
    "Browser: Off": "浏览器通知：关闭",
    "Match challenge received": "收到对战邀请",
    "When another player challenges you to a match": "其他玩家向你发起对战邀请时",
    "Match challenge accepted": "对战邀请已接受",
    "When a player accepts your challenge or joins via your link": "玩家接受你的对战邀请或通过你的链接加入时",
    "Match challenge declined": "对战邀请已拒绝",
    "When a player declines your match challenge": "玩家拒绝你的对战邀请时",
    "Match abort or undo requested": "收到中止对战或撤销上一局的请求",
    "When your opponent requests to abort the match or undo the last game": "对手请求中止对战或撤销上一局比赛时",
    "Match chat messages": "对战聊天消息",
    Chat: "聊天",
    "New messages in a match you are participating in": "你参与的对战中有新消息时",
    "League match paired": "联赛配对成功",
    "When you are paired into a new league match": "系统为你匹配到新的联赛对手时",
    "League bye awarded": "联赛轮空",
    "When you receive a bye for a league round": "你在某轮联赛中轮空时",
    "League match issue opened": "收到联赛对局问题反馈",
    "When a player opens an issue on a match in a league you manage": "你管理的联赛中有玩家报告对局问题时",
    "Creator URL request reviewed": "创作者短链接申请已审核",
    Creator: "创作者",
    "When your requested creator short URL is approved or rejected": "你申请的创作者短链接获批或被拒绝时",
    "Chat moderation notice": "聊天管理通知",
    "When a moderation action or chat restriction is applied to your account": "管理员对你的账号采取措施或限制你聊天时",
    // 聊天隐私与管理
    "Chat Privacy, Blocked Users & Moderation": "聊天隐私、已屏蔽用户与管理通知",
    "Blocked Users": "已屏蔽的用户",
    "You have not blocked any users.": "你尚未屏蔽任何用户。",
    "My Submitted Reports": "我提交的举报",
    "You have not submitted any content reports.": "你尚未举报过任何内容。",
    "Moderation Notices": "管理通知",
    "No moderation notices on your account.": "你的账号暂无管理通知。",
    "Your Chat Data (GDPR)": "你的聊天数据（GDPR）",
    "Download a JSON copy of your chat messages, reactions, blocks, and moderation records, or erase all your chat messages (clears text, removes your name from them, deletes your reactions, and removes any chat message previews from notifications).": "你可以下载包含聊天消息、表情回应、屏蔽记录和管理记录的 JSON 副本，也可以删除自己的所有聊天消息。删除操作会清空消息文本，从消息中移除你的名字，删除你的表情回应，并清除通知中的聊天消息预览。",
    "Download Chat Data (JSON)": "下载聊天数据（JSON）",
    "Delete All My Chat Messages": "删除我的所有聊天消息",
    "Delete the text of all your chat messages? This cannot be undone.": "确定要清空你发出的所有聊天消息的正文吗？此操作无法撤销。",
    // 模式、职业和排名
    Format: "模式",
    Standard: "标准模式",
    Wild: "狂野模式",
    Brawl: "乱斗模式",
    Classic: "经典模式",
    Twist: "幻变模式",
    "The Past": "历史模式",
    Class: "职业",
    "Player Class": "玩家职业",
    "Opponent Class": "对手职业",
    "Any Class": "任意职业",
    Neutral: "中立",
    "Death Knight": "死亡骑士",
    "Demon Hunter": "恶魔猎手",
    Druid: "德鲁伊",
    Hunter: "猎人",
    Mage: "法师",
    Paladin: "圣骑士",
    Priest: "牧师",
    Rogue: "潜行者",
    Shaman: "萨满祭司",
    Warlock: "术士",
    Warrior: "战士",
    Legend: "传说",
    "Diamond-Legend": "钻石至传说",
    "Diamond 4-1": "钻石 4 至 1",
    Rank: "排名",
    Tier: "梯队",
    // 套牌页筛选与数据列
    Archetype: "套牌类型",
    Archetypes: "套牌类型",
    Deck: "套牌",
    "Any Decks": "任意套牌",
    "Any decks": "任意套牌",
    "Includes Latest Set": "包含最新系列",
    "Include cards": "包含卡牌",
    "Exclude cards": "排除卡牌",
    "Winrate %": "胜率 %",
    Winrate: "胜率",
    "Total Games": "总对局数",
    "Cheapest Deck": "最低造价套牌",
    "Most Expensive Deck": "最高造价套牌",
    "Newest Deck": "最新套牌",
    "Oldest Deck": "最早套牌",
    Games: "对局数",
    Popularity: "热度",
    "Deck Name": "套牌名称",
    "Deck Type": "套牌类型",
    "Stats Explanation": "数据说明",
    "Aggregated Data": "聚合数据",
    "Fresh Data": "最新数据",
    "To contribute use": "贡献数据请使用",
    "or the": "或",
    Chart: "图表",
    "Toggle winrate chart": "显示或隐藏胜率图表",
    "Winrate vs. Popularity": "胜率与热度",
    "Click a class in the legend to toggle": "点击图例中的职业可显示或隐藏该职业的套牌",
    "Winrate (%)": "胜率（%）",
    "Popularity (%)": "热度（%）",
    "Post patch archetyping will be updated a couple days post patch": "补丁更新后，套牌分类将在数日内更新",
    "Card Stats": "卡牌数据",
    "Card Stats (Mulligan)": "卡牌数据（起手留牌）",
    "Deck Stats": "套牌数据",
    "Track Games": "记录对局",
    "Archetype Card Stats": "套牌类型卡牌数据",
    Card: "卡牌",
    "Min Mull Count": "最少起手样本数",
    "Min Drawn Count": "最少抽到样本数",
    "Counts Alongside Impact": "影响值旁显示样本数",
    "Show Counts": "显示样本数",
    "Don't Show Counts": "不显示样本数",
    "Weighted Colors": "加权配色",
    "Positive/Negative Colors": "正负值配色",
    Opponent: "对手",
    "Mulligan Impact": "起手影响",
    "Drawn Impact": "抽到影响",
    "Not Drawn Impact": "未抽到影响",
    "Kept Impact": "留牌影响",
    "Archetype Stats": "套牌类型数据",
    "Archetype Replays": "套牌类型对局回放",
    "Replays Stats": "对局回放数据",
    Stats: "数据",
    "Coin?": "先后手",
    "Opponent's Class": "对手职业",
    "Min Games": "最少对局数",
    "Min Matchup Games": "最少对局样本数",
    "Min Archetype Games": "最少套牌类型对局数",
    "Any Player": "任意先后手",
    "Going First": "先手",
    "On Coin": "后手",
    Total: "总计",
    "Player Name": "玩家名称",
    Streamer: "主播",
    Region: "地区",
    Date: "日期",
    Duration: "时长",
    Turns: "回合数",
    "Climbing Speed": "上分速度",
    "Seed Weights": "按热度填充权重",
    "Reset Weights": "重置权重",
    "Popularity:": "热度：",
    favorite: "收藏",
    Favorite: "收藏",
    "Favorite archetype search": "搜索要收藏的套牌类型",
    "Search archetype to favorite": "搜索要收藏的套牌类型",
    "Favorite archetype...": "搜索套牌类型…",
    "Clear archetype search": "清空套牌类型搜索",
    "Matching archetypes": "匹配的套牌类型",
    "No matching archetypes found": "未找到匹配的套牌类型",
    "Wild archetyping is poor": "狂野模式的套牌分类不够准确",
    Result: "结果",
    Won: "获胜",
    Lost: "失败",
    // 主播套牌页
    "Page Size": "每页数量",
    Peak: "最高排名",
    Worst: "最低排名",
    "Win - Loss": "胜 - 负",
    Links: "链接",
    "Last Played": "最近使用",
    "Black Empire Cards": "“黑暗帝国的统治”卡牌",
    "Includes BE Cards": "包含“黑暗帝国的统治”卡牌",
    "Violed Hold Cards": "紫罗兰监狱卡牌",
    "Includes VH Cards": "包含紫罗兰监狱卡牌",
    "Include Cards": "包含卡牌",
    "Exclude Cards": "排除卡牌",
    "Search Streamer": "搜索主播",
    "Search streamers": "搜索主播",
    "Legend Peak": "传说最高排名",
    "Latest Legend Rank": "传说最新排名",
    "Worst Legend Rank": "传说最低排名",
    Live: "直播中",
    "# You really like to select a lot of stuff, don't ya you beautiful being! 🤎 D0nkey": "# 看来你真的很喜欢选择很多东西，真是个可爱的人！🤎 D0nkey",
    // 卡牌筛选
    "Card Set": "卡牌系列",
    "Any Cost": "任意费用",
    "Any Attack": "任意攻击力",
    "Any Health": "任意生命值",
    "Any Type": "任意卡牌类型",
    "Any Minion Type": "任意随从类型",
    "Any Spell School": "任意法术派系",
    "Any Rarity": "任意稀有度",
    "Any Faction": "任意阵营",
    Minion: "随从",
    Spell: "法术",
    Weapon: "武器",
    Location: "地标",
    Hero: "英雄",
    Beast: "野兽",
    Demon: "恶魔",
    Draenei: "德莱尼",
    Dragon: "龙",
    Elemental: "元素",
    Mech: "机械",
    Murloc: "鱼人",
    Naga: "纳迦",
    Pirate: "海盗",
    Quilboar: "野猪人",
    Totem: "图腾",
    Undead: "亡灵",
    Arcane: "奥术",
    Fel: "邪能",
    Fire: "火焰",
    Frost: "冰霜",
    Holy: "神圣",
    Nature: "自然",
    Shadow: "暗影",
    Common: "普通",
    Rare: "稀有",
    Epic: "史诗",
    Legendary: "传说",
    Free: "免费",
    "Grimy Goons": "污手党",
    "Jade Lotus": "玉莲帮",
    Kabal: "暗金教",
    Protoss: "星灵",
    Terran: "人族",
    Zerg: "异虫",
    Mana: "法力值",
    "Mana in Class": "按职业和法力值",
    "Search name/text": "搜索名称或卡牌文本",
    "Additional Classes": "额外职业",
    "Show cards in deck": "显示套牌中的卡牌",
    "Hide cards in deck": "隐藏套牌中的卡牌",
    // 卡牌系列（按 HSGuru 当前筛选器完整覆盖）
    "Reign of the Black Empire": "黑暗帝国的统治",
    "Escape from Violet Hold": "逃离紫罗兰监狱",
    "Violet Hold": "紫罗兰监狱",
    CATACLYSM: "大灾变",
    "Core 2026": "核心系列 2026",
    "Event 2026": "活动 2026",
    "Across the Timeways": "穿越时间流",
    "The Lost City of Un'Goro": "安戈洛龟途",
    "Into the Emerald Dream": "漫游翡翠梦境",
    "Core 2025": "核心系列 2025",
    "Event 2025": "活动 2025",
    "GDB (Expansion only)": "深暗领域（仅扩展包）",
    "The Great Dark Beyond": "深暗领域",
    "Perils in Paradise": "胜地历险记",
    "Whizbang's Workshop": "威兹班的工坊",
    Core: "核心系列",
    Event: "活动",
    "Showdown in the Badlands": "决战荒芜之地",
    "Caverns of Time": "时光之穴",
    TITANS: "泰坦诸神",
    "Festival of Legends": "传奇音乐节",
    "March of the Lich King": "巫妖王的进军",
    "Path of Arthas": "阿尔萨斯之路",
    "Murder at Castle Nathria": "纳斯利亚堡的悬案",
    "Voyage to the Sunken City": "探寻沉没之城",
    "Fractured in Alterac Valley": "奥特兰克的决裂",
    "United in Stormwind": "暴风城下的集结",
    "Forged in the Barrens": "贫瘠之地的锤炼",
    Legacy: "怀旧",
    "Madness at the Darkmoon Faire": "疯狂的暗月马戏团",
    "Scholomance Academy": "通灵学园",
    "Demon Hunter Initiate": "恶魔猎手新兵",
    "Ashes of Outland": "外域的灰烬",
    "Galakrond’s Awakening": "迦拉克隆的觉醒",
    "Descent of Dragons": "巨龙降临",
    "Saviors of Uldum": "奥丹姆奇兵",
    "Rise of Shadows": "暗影崛起",
    "Rastakhan’s Rumble": "拉斯塔哈的大乱斗",
    "The Boomsday Project": "砰砰计划",
    "The Witchwood": "女巫森林",
    "Kobolds and Catacombs": "狗头人与地下城",
    "Knights of the Frozen Throne": "冰封王座的骑士",
    "Journey to Un’Goro": "勇闯安戈洛",
    "Mean Streets of Gadgetzan": "龙争虎斗加基森",
    "One Night in Karazhan": "卡拉赞之夜",
    "Whispers of the Old Gods": "上古之神的低语",
    "League of Explorers": "探险者协会",
    "The Grand Tournament": "冠军的试炼",
    "Blackrock Mountain": "黑石山的火焰",
    "Goblins vs Gnomes": "地精大战侏儒",
    "Curse of Naxxramas": "纳克萨玛斯的诅咒"
  };
  var matchFormLabels = {
    Bans: "禁用套牌数",
    Decks: "套牌数",
    Enforced: "已限制",
    Unique: "不可重复"
  };

  // src/data/rune-images.ts
  var runeSvgSources = {
    B: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 135 135">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#fff4b2"/><stop offset=".3" stop-color="#d8ad49"/>
      <stop offset=".53" stop-color="#8b5126"/><stop offset=".78" stop-color="#f5d783"/>
      <stop offset="1" stop-color="#68401e"/>
    </linearGradient>
    <linearGradient id="ruby" x1=".15" y1="0" x2=".8" y2="1">
      <stop stop-color="#fa6951"/><stop offset=".48" stop-color="#c92537"/>
      <stop offset="1" stop-color="#631839"/>
    </linearGradient>
  </defs>
  <path d="M67.5 2 133 67.5 67.5 133 2 67.5Z" fill="#241d24" stroke="#111b21" stroke-width="3"/>
  <path d="M67.5 8 127 67.5 67.5 127 8 67.5Z" fill="url(#gold)"/>
  <path d="M67.5 17 118 67.5 67.5 118 17 67.5Z" fill="#49312c" stroke="#fff2ad" stroke-width="1.5"/>
  <path d="M67.5 23 112 67.5 67.5 112 23 67.5Z" fill="url(#ruby)" stroke="#ffad68" stroke-width="2"/>
  <path d="M67.5 23 23 67.5 48 64Z" fill="#ff9a70" opacity=".45"/>
  <path d="m67.5 23 44.5 44.5-29-8Z" fill="#ed4a45" opacity=".6"/>
  <path d="m23 67.5 44.5 44.5-17-27Z" fill="#67213b" opacity=".6"/>
  <path d="M67.5 37C64 51 49 64 49 77c0 24 37 24 37 0 0-13-15-26-18.5-40Z" fill="#351934" stroke="#ec5862" stroke-width="2.5"/>
  <path d="M65 51c-3 9-10 17-10 26 0 10 5 15 12 16" fill="none" stroke="#7c2c51" stroke-width="3" stroke-linecap="round"/>
  <path d="M16 67.5 67.5 16 119 67.5" fill="none" stroke="#fff2b8" stroke-width="2" stroke-linejoin="round"/>
</svg>`,
    F: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 135 135">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2=".8" y2="1">
      <stop stop-color="#fff2a8"/><stop offset=".32" stop-color="#b98130"/>
      <stop offset=".56" stop-color="#fff0a1"/><stop offset="1" stop-color="#745028"/>
    </linearGradient>
    <radialGradient id="ice" cx=".4" cy=".3" r=".8">
      <stop stop-color="#49e3ff"/><stop offset=".48" stop-color="#1e99d9"/>
      <stop offset="1" stop-color="#15528c"/>
    </radialGradient>
  </defs>
  <circle cx="67.5" cy="67.5" r="59" fill="#17262b"/>
  <circle cx="67.5" cy="67.5" r="55" fill="url(#gold)" stroke="#5e412b" stroke-width="2"/>
  <circle cx="67.5" cy="67.5" r="47" fill="#352b35" stroke="#ffeaa3" stroke-width="1.5"/>
  <circle cx="67.5" cy="67.5" r="43" fill="url(#ice)" stroke="#7cf1f6" stroke-width="3"/>
  <circle cx="67.5" cy="67.5" r="37" fill="none" stroke="#98f3ff" stroke-width="1.3" opacity=".65"/>
  <g fill="#202b58" stroke="#4dcbed" stroke-width="1.5" stroke-linejoin="round">
    <path d="M67.5 35C53 43 51 52 61 61l6.5 6.5L74 61c10-9 8-18-6.5-26Z"/>
    <path d="M100 67.5C92 53 83 51 74 61l-6.5 6.5L74 74c9 10 18 8 26-6.5Z"/>
    <path d="M67.5 100C82 92 84 83 74 74l-6.5-6.5L61 74c-10 9-8 18 6.5 26Z"/>
    <path d="M35 67.5C43 82 52 84 61 74l6.5-6.5L61 61c-9-10-18-8-26 6.5Z"/>
  </g>
  <path d="M29 39a48 48 0 0 1 61-17" fill="none" stroke="#fff3b5" stroke-width="3" stroke-linecap="round"/>
  <path d="M104 97a48 48 0 0 1-34 18" fill="none" stroke="#bd852d" stroke-width="3" stroke-linecap="round"/>
</svg>`,
    U: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 135 135">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="#fff6bb"/><stop offset=".3" stop-color="#d5ac4d"/>
      <stop offset=".6" stop-color="#805329"/><stop offset=".82" stop-color="#ebd287"/>
      <stop offset="1" stop-color="#63452a"/>
    </linearGradient>
    <radialGradient id="venom" cx=".35" cy=".2" r="1">
      <stop stop-color="#83ce35"/><stop offset=".55" stop-color="#3c8e3a"/>
      <stop offset="1" stop-color="#1b4e39"/>
    </radialGradient>
  </defs>
  <path d="m21 20 94-1 1 96-95 1Z" fill="#212a23" stroke="#132029" stroke-width="3"/>
  <path d="M25 24h86v87H25Z" fill="url(#gold)"/>
  <path d="m25 24 11 11h64l11-11Z" fill="#fff0a5"/>
  <path d="m25 24 11 11v65l-11 11Z" fill="#d8b65b"/>
  <path d="m111 24-11 11v65l11 11Z" fill="#69462a"/>
  <path d="M35 34h66v67H35Z" fill="url(#venom)" stroke="#bdf263" stroke-width="2.5"/>
  <path d="M40 39h56v57H40Z" fill="none" stroke="#2a5c35" stroke-width="2"/>
  <path d="M68 44c-16-1-25 8-25 21 0 8 3 13 9 17v14h9V85h6v11h7V85h6v11h6V81c6-4 8-10 8-18 0-12-10-20-26-19Z" fill="#243b44" stroke="#9fdd43" stroke-width="2.5" stroke-linejoin="round"/>
  <path d="m50 61 14 5-5 8-8-4Zm35 0-14 5 5 8 8-4ZM67.5 72l-5 8h10Z" fill="#91d443"/>
  <path d="M51 51c8-6 21-7 31-1" fill="none" stroke="#3c6260" stroke-width="2" stroke-linecap="round"/>
  <path d="M30 27h78M28 29v77" fill="none" stroke="#fff7ca" stroke-width="1.5" opacity=".75"/>
</svg>`
  };
  var svgDataUrl = (source) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  var runeImages = {
    B: svgDataUrl(runeSvgSources.B),
    F: svgDataUrl(runeSvgSources.F),
    U: svgDataUrl(runeSvgSources.U)
  };

  // src/i18n/rune-icons.ts
  var runeIconSelector = "[data-hsguru-zh-runes]";
  function describeDeckRunes(runes) {
    const names = {
      B: "鲜血",
      F: "冰霜",
      U: "邪恶"
    };
    return ["B", "F", "U"].flatMap((rune) => {
      const count = runes.filter((item) => item === rune).length;
      return count ? [`${names[rune]} ×${count}`] : [];
    }).join("、");
  }
  function createDeckRuneIcons(runes) {
    const group = document.createElement("span");
    group.setAttribute("data-hsguru-zh-runes", "");
    group.setAttribute("role", "img");
    const description = describeDeckRunes(runes);
    group.setAttribute("aria-label", description);
    group.setAttribute("title", description);
    Object.assign(group.style, {
      display: "inline-flex",
      alignItems: "center",
      verticalAlign: "middle",
      gap: "0",
      marginInlineEnd: "3px",
      lineHeight: "0",
      whiteSpace: "nowrap"
    });
    for (const rune of runes) {
      const image = document.createElement("img");
      image.src = runeImages[rune];
      image.alt = "";
      image.setAttribute("aria-hidden", "true");
      image.width = 18;
      image.height = 18;
      Object.assign(image.style, {
        // 大标题随字号放大；紧凑列表仍保留至少 18px，确保符文可辨认。
        width: "max(18px, 1em)",
        height: "max(18px, 1em)",
        maxWidth: "none",
        display: "block",
        flexShrink: "0",
        objectFit: "contain"
      });
      group.append(image);
    }
    return group;
  }

  // src/i18n/page-translator.ts
  var ignoredElementNames = /* @__PURE__ */ new Set([
    "CODE",
    "NOSCRIPT",
    "PRE",
    "SCRIPT",
    "STYLE",
    "TEXTAREA"
  ]);
  var translatableAttributes = [
    "alt",
    "aria-label",
    "data-confirm",
    "placeholder",
    "title"
  ];
  var classIconNames = {
    deathknight: "Death Knight",
    demonhunter: "Demon Hunter",
    druid: "Druid",
    hunter: "Hunter",
    mage: "Mage",
    paladin: "Paladin",
    priest: "Priest",
    rogue: "Rogue",
    shaman: "Shaman",
    warlock: "Warlock",
    warrior: "Warrior"
  };
  var deckNameDropdownNames = /* @__PURE__ */ new Set([
    "Archetype",
    "Archetypes",
    "Deck Archetype",
    "Opponent Archetype",
    "Opponent Archetypes",
    "套牌类型",
    "对手套牌类型"
  ]);
  function isStreamerName(element) {
    return /^\/streamer-decks\/?$/.test(window.location.pathname) && element.matches(
      'a.is-link[href*="twitch_id="], a[href*="twitch_id="] span.tw-truncate, a[href^="https://www.twitch.tv/"] > span:first-of-type'
    );
  }
  function isDeckNameElement(element) {
    if (element.closest(".deck-title, .archetype-name")) return true;
    if (element.matches("main h1") && /^\/deck\/\d+/.test(window.location.pathname)) {
      return true;
    }
    if (/^\/matchups\/?$/.test(window.location.pathname)) {
      if (element.closest("table td.sticky-column")) return true;
      if (element.closest('table th button[phx-value-sort_by^="opponent_"]')) {
        return true;
      }
      if (element.matches("#deck_archetype_modal .modal-card-body > p > span")) {
        return true;
      }
    }
    const dropdown = element.closest("div[x-data]");
    const dropdownTrigger = dropdown?.querySelector(":scope > a.button");
    const dropdownName = dropdownTrigger?.textContent?.trim();
    if (dropdownName && deckNameDropdownNames.has(dropdownName)) return true;
    const link = element.closest("a[href]");
    if (!link) return false;
    const href = link.getAttribute("href") ?? "";
    return /^(?:https:\/\/www\.hsguru\.com)?\/(?:deck\/\d+|archetype\/)/.test(
      href
    );
  }
  function getCardHref(element) {
    return element.closest('a[href*="/card/"]')?.getAttribute("href");
  }
  function getCardDetailField(element) {
    if (!/^\/card\/\d+/.test(window.location.pathname)) return void 0;
    if (element.matches("main h1")) return "name";
    const cell = element.closest("td");
    const row = cell?.parentElement;
    const cells = row?.querySelectorAll(":scope > td");
    if (!cell || !cells || cells[1] !== cell) return void 0;
    const label = cells[0]?.textContent?.trim();
    if (label === "Name" || label === "名称") return "name";
    if (label === "Text" || label === "卡牌文本") return "text";
    if (label === "Flavor Text" || label === "趣味描述") return "flavor";
    if (label === "Keywords" || label === "关键词") return "keywords";
    return void 0;
  }
  function getCountryCodeFromElement(element) {
    if (element instanceof HTMLOptionElement && element.parentElement?.matches('select[name="country_code"]')) {
      return element.value;
    }
    const countryLabel = element.closest('label[for^="country["]');
    return countryLabel?.getAttribute("for")?.match(/^country\[([A-Z]{2})\]$/)?.[1];
  }
  var PageTranslator = class {
    #resources;
    #translatedText = /* @__PURE__ */ new WeakMap();
    #runeIcons = /* @__PURE__ */ new WeakMap();
    #runeOwners = /* @__PURE__ */ new WeakMap();
    #translatedAttributes = /* @__PURE__ */ new WeakMap();
    constructor(resources) {
      this.#resources = resources;
    }
    replaceResources(resources) {
      this.#resources = resources;
    }
    translate(root) {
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
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT
      );
      let current;
      while (current = walker.nextNode()) {
        if (current instanceof Text) this.#translateTextNode(current);
        else if (current instanceof Element)
          this.#translateElementAttributes(current);
      }
    }
    restore(root) {
      if (root instanceof Text) {
        this.#restoreTextNode(root);
        return;
      }
      if (!(root instanceof Element || root instanceof Document)) return;
      for (const icons of root.querySelectorAll(runeIconSelector)) icons.remove();
      if (root instanceof Element) this.#restoreElementAttributes(root);
      const walker = document.createTreeWalker(
        root,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT
      );
      let current;
      while (current = walker.nextNode()) {
        if (current instanceof Text) this.#restoreTextNode(current);
        else if (current instanceof Element)
          this.#restoreElementAttributes(current);
      }
    }
    #translateTextNode(node) {
      const parent = node.parentElement;
      if (!parent || ignoredElementNames.has(parent.tagName) || parent.matches('select[name="default_sheet_id"] option') || isStreamerName(parent) || parent.closest(runeIconSelector))
        return;
      const previous = this.#translatedText.get(node);
      let original = node.data;
      if (previous && original === previous.translated) {
        const icons = this.#runeIcons.get(node);
        if (!icons || icons.parentNode === parent && icons.nextSibling === node)
          return;
        original = previous.original;
      }
      this.#removeRuneIcons(node);
      const label = original.trim();
      if (!label) return;
      const field = getCardDetailField(parent);
      const href = parent.matches(".card-name") ? getCardHref(parent) : void 0;
      let translated;
      if (href || field === "name") {
        translated = translateCardTextByHref(
          original,
          href ?? window.location.pathname,
          this.#resources.cardNamesByDbfId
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
    #translateLabel(parent, original, label, field) {
      if (Object.hasOwn(matchFormLabels, label) && parent.closest("form#match-new-form")) {
        return replacePreservingWhitespace(original, matchFormLabels[label]);
      }
      const resources = this.#resources;
      const translated = translateText(original, resources.dictionary);
      if (translated !== original) return translated;
      if (parent.closest("#deck_stats_container table") && ["duration", "时长"].includes(
        parent.nextElementSibling?.textContent?.trim() ?? ""
      )) {
        const duration = translateDurationValue(original);
        if (duration !== original) return duration;
      }
      const countryCode = getCountryCodeFromElement(parent);
      if (countryCode) {
        const country = translateCountryOption(original, countryCode);
        if (country !== original) return country;
      }
      if (!field) return original;
      if (field === "keywords") {
        return translateCardKeywords(original, resources.cardKeywordDictionary);
      }
      return translateCardDetailTextByHref(
        original,
        window.location.pathname,
        field,
        resources.cardNamesByDbfId,
        resources.cardTextsByDbfId,
        resources.cardFlavorsByDbfId
      );
    }
    #translateDeckText(node, parent, original, translated) {
      const favoriteOption = /^\/matchups\/?$/.test(window.location.pathname) ? parent.closest(
        "#favorite_archetype_search_results button[phx-value-archetype]"
      ) : null;
      if (!favoriteOption && !isDeckNameElement(parent)) return translated;
      const label = original.trim();
      if (favoriteOption && favoriteOption.getAttribute("phx-value-archetype") !== label) {
        return translated === original ? translateFavoriteSearchDetail(original) : translated;
      }
      const prefix = splitDeckRunePrefix(label);
      if (!prefix || parent.closest("select, option")) {
        return translated === original ? replacePreservingWhitespace(original, translateDeckName(label)) : translated;
      }
      const icons = createDeckRuneIcons(prefix.runes);
      parent.insertBefore(icons, node);
      this.#runeIcons.set(node, icons);
      this.#runeOwners.set(icons, node);
      return replacePreservingWhitespace(
        original,
        translateDeckName(prefix.name)
      );
    }
    #restoreTextNode(node) {
      this.#removeRuneIcons(node);
      const previous = this.#translatedText.get(node);
      if (previous !== void 0 && node.data === previous.translated) {
        node.data = previous.original;
      }
      this.#translatedText.delete(node);
    }
    #removeRuneIcons(node) {
      const icons = this.#runeIcons.get(node);
      icons?.remove();
      if (icons) this.#runeOwners.delete(icons);
      this.#runeIcons.delete(node);
    }
    #pruneRuneIcons(root) {
      const groups = [...root.querySelectorAll(runeIconSelector)];
      if (root instanceof Element && root.matches(runeIconSelector)) {
        groups.push(root);
      }
      for (const icons of groups) {
        const owner = this.#runeOwners.get(icons);
        if (owner && (owner.parentNode !== icons.parentNode || icons.nextSibling !== owner)) {
          icons.remove();
        }
      }
    }
    #translateElementAttributes(element) {
      if (element.closest(runeIconSelector)) return;
      if (ignoredElementNames.has(element.tagName) && element.tagName !== "TEXTAREA") {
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
          translations = /* @__PURE__ */ new Map();
          this.#translatedAttributes.set(element, translations);
        }
        translations.set(attribute, { original: value, translated });
        element.setAttribute(attribute, translated);
      }
    }
    #translateAttribute(element, attribute, value) {
      if (attribute === "data-confirm" && !/^\/profile\/settings\/?$/.test(window.location.pathname)) {
        return value;
      }
      if (attribute === "placeholder" && element.id === "match-invite-battletag" && value === "Name#1234") {
        return "昵称#1234";
      }
      const resources = this.#resources;
      if (attribute === "alt") {
        if (element.tagName === "IMG" && element.getAttribute("src") === `/images/icons/${value}.png` && Object.hasOwn(classIconNames, value)) {
          return resources.dictionary[classIconNames[value]] ?? value;
        }
        const href2 = getCardHref(element);
        if (href2)
          return translateCardTextByHref(value, href2, resources.cardNamesByDbfId);
      }
      const translated = translateText(value, resources.dictionary);
      if (translated !== value || attribute !== "title" && attribute !== "aria-label") {
        return translated;
      }
      if (attribute === "aria-label" && element.matches('a[href^="https://www.twitch.tv/"]')) {
        return translateTwitchChannelLabel(value);
      }
      const href = getCardHref(element);
      if (!href) return value;
      return translateCardLabelByHref(
        value,
        href,
        resources.cardNamesByDbfId,
        resources.dictionary,
        resources.cardDictionary
      );
    }
    #restoreElementAttributes(element) {
      const translations = this.#translatedAttributes.get(element);
      if (!translations) return;
      for (const [attribute, translation] of translations) {
        if (element.getAttribute(attribute) === translation.translated) {
          element.setAttribute(attribute, translation.original);
        }
      }
    }
  };

  // src/chart-labels.ts
  var installedPrototypes = /* @__PURE__ */ new WeakSet();
  function translateChartText(source, dictionary2) {
    const interfaceText = translateText(source, dictionary2);
    if (interfaceText !== source) return interfaceText;
    const tooltip = source.match(/^(.+?)(:\s.*)$/s);
    if (tooltip) {
      const deckName = translateDeckName(tooltip[1]);
      if (deckName !== tooltip[1]) return `${deckName}${tooltip[2]}`;
    }
    return translateDeckName(source);
  }
  function isHsguruChart(context) {
    return Boolean(context.canvas?.closest?.('[phx-hook="ChartJs"]'));
  }
  function installChartLabelTranslation(prototype, dictionary2, isEnabled) {
    if (!prototype || installedPrototypes.has(prototype)) return false;
    installedPrototypes.add(prototype);
    const originalFillText = prototype.fillText;
    const originalMeasureText = prototype.measureText;
    const originalStrokeText = prototype.strokeText;
    const localize = (context, text) => {
      const source = String(text);
      return isEnabled() && isHsguruChart(context) ? translateChartText(source, dictionary2) : source;
    };
    prototype.fillText = function(text, x, y, maxWidth) {
      const translated = localize(this, text);
      if (maxWidth === void 0) originalFillText.call(this, translated, x, y);
      else originalFillText.call(this, translated, x, y, maxWidth);
    };
    prototype.measureText = function(text) {
      return originalMeasureText.call(this, localize(this, text));
    };
    prototype.strokeText = function(text, x, y, maxWidth) {
      const translated = localize(this, text);
      if (maxWidth === void 0) originalStrokeText.call(this, translated, x, y);
      else originalStrokeText.call(this, translated, x, y, maxWidth);
    };
    return true;
  }
  function redrawHsguruCharts(root, liveSocket) {
    const socket = liveSocket;
    if (!socket) return 0;
    let redrawn = 0;
    for (const element of root.querySelectorAll('[phx-hook="ChartJs"]')) {
      let view;
      try {
        view = socket.getViewByEl?.(element) ?? socket.main;
      } catch {
        view = socket.main;
      }
      const hook = view?.getHook?.(element) ?? Object.values(view?.viewHooks ?? {}).find((item) => item.el === element);
      const chart = hook?.chart;
      if (!chart?.update) continue;
      chart.stop?.();
      chart.update("none");
      chart.draw?.();
      redrawn += 1;
    }
    return redrawn;
  }
  function nudgeHsguruCharts(root, restoreLater) {
    let nudged = 0;
    for (const element of root.querySelectorAll('[phx-hook="ChartJs"]')) {
      const container = element;
      const width = container.getBoundingClientRect?.().width;
      if (!width || width <= 1 || !container.style) continue;
      const originalWidth = container.style.width;
      container.style.width = `${Math.floor(width) - 1}px`;
      restoreLater(() => {
        container.style.width = originalWidth;
      });
      nudged += 1;
    }
    return nudged;
  }

  // src/clipboard.ts
  var deckMarkerPattern = /^(?:# (?:Class|Format):|[A-Za-z0-9+/]{40,}={0,2})\r?$/m;
  function translateCopiedDeckText(source) {
    if (!deckMarkerPattern.test(source)) return source;
    return source.replace(
      /^(\uFEFF?[ \t]*###[ \t]+)(.*?)([ \t]*)(\r?)$/m,
      (_line, prefix, deckName, trailing, cr) => `${prefix}${translateDeckNameWithoutRunes(deckName)}${trailing}${cr}`
    );
  }
  function createHsguruDeckCopyText(deckName, deckCode, deckUrl) {
    return [
      `### ${translateDeckNameWithoutRunes(deckName)}`,
      deckCode,
      `### You can view this deck at ${deckUrl}`
    ].join("\n");
  }
  function extractDeckCode(heading) {
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const matches = [];
    let node;
    while (node = walker.nextNode()) {
      matches.push(
        ...node.textContent?.match(/[A-Za-z0-9+/]{40,}={0,2}/g) ?? []
      );
    }
    return matches.sort((a, b) => b.length - a.length)[0];
  }
  function findDeckHeading(trigger) {
    let ancestor = trigger.parentElement;
    while (ancestor && ancestor !== document.body) {
      const headings = [...ancestor.querySelectorAll("h2")].filter(
        (heading) => Boolean(extractDeckCode(heading))
      );
      if (headings.length === 1) return headings[0];
      if (headings.length > 1) break;
      ancestor = ancestor.parentElement;
    }
    const triggerRect = trigger.getBoundingClientRect();
    return [...document.querySelectorAll("main h2")].filter((heading) => Boolean(extractDeckCode(heading))).sort((a, b) => {
      const distanceA = Math.abs(
        a.getBoundingClientRect().top - triggerRect.top
      );
      const distanceB = Math.abs(
        b.getBoundingClientRect().top - triggerRect.top
      );
      return distanceA - distanceB;
    })[0];
  }
  function getDeckUrl(heading) {
    const currentUrl = new URL(window.location.href);
    const deckLink = heading.querySelector('a[href*="/deck/"]');
    const candidate = new URL(deckLink?.href ?? currentUrl.href, currentUrl.href);
    if (!/^\/deck\/\d+/.test(candidate.pathname)) return void 0;
    return `${candidate.origin}${candidate.pathname}`;
  }
  function showCopiedFeedback(button) {
    document.querySelector("[data-hsguru-zh-copy-feedback]")?.remove();
    const originalLabel = button.dataset.hsguruZhOriginalCopyLabel ?? button.getAttribute("aria-label") ?? "";
    const originalBalloonPosition = button.dataset.hsguruZhOriginalBalloonPosition ?? button.getAttribute("data-balloon-pos") ?? "";
    button.dataset.hsguruZhCopyButton = "";
    button.dataset.hsguruZhOriginalCopyLabel = originalLabel;
    button.dataset.hsguruZhOriginalBalloonPosition = originalBalloonPosition;
    button.setAttribute("aria-label", "已复制");
    button.removeAttribute("data-balloon-pos");
    const restoreLabel = () => {
      if (originalLabel) button.setAttribute("aria-label", originalLabel);
      else button.removeAttribute("aria-label");
      if (originalBalloonPosition) {
        button.setAttribute("data-balloon-pos", originalBalloonPosition);
      } else {
        button.removeAttribute("data-balloon-pos");
      }
      delete button.dataset.hsguruZhCopyButton;
      delete button.dataset.hsguruZhOriginalCopyLabel;
      delete button.dataset.hsguruZhOriginalBalloonPosition;
    };
    const restoreAfterPointerExit = () => {
      button.blur();
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(restoreLabel);
      });
    };
    button.addEventListener("pointerleave", restoreAfterPointerExit, {
      once: true
    });
    const badge = document.createElement("span");
    badge.dataset.hsguruZhCopyFeedback = "";
    badge.setAttribute("role", "status");
    badge.setAttribute("aria-live", "polite");
    badge.textContent = "已复制";
    const rect = button.getBoundingClientRect();
    Object.assign(badge.style, {
      position: "fixed",
      zIndex: "2147483647",
      left: `${rect.left + rect.width / 2}px`,
      top: `${rect.top > 44 ? rect.top - 36 : rect.bottom + 8}px`,
      transform: "translateX(-50%)",
      padding: "6px 12px",
      border: "0",
      borderRadius: "2px",
      background: "rgb(16 16 16 / 95%)",
      color: "#ffffff",
      fontSize: "12px",
      lineHeight: "1.2",
      boxShadow: "none",
      pointerEvents: "none",
      opacity: "0",
      transition: "opacity 180ms ease-out 180ms"
    });
    document.body.append(badge);
    window.requestAnimationFrame(() => {
      badge.style.opacity = "1";
    });
    window.setTimeout(() => {
      badge.style.opacity = "0";
      if (!button.matches(":hover")) restoreAfterPointerExit();
      window.setTimeout(() => badge.remove(), 140);
    }, 1200);
  }
  function installDeckCopyButtonTranslation(isEnabled, setClipboard) {
    document.addEventListener(
      "click",
      (event) => {
        if (!isEnabled() || !(event.target instanceof Element)) return;
        const clipboardTrigger = event.target.closest(
          "[data-clipboard-text]"
        );
        const clipboardText = clipboardTrigger?.getAttribute(
          "data-clipboard-text"
        );
        if (clipboardTrigger && clipboardText) {
          const translated = translateCopiedDeckText(clipboardText);
          if (translated !== clipboardText) {
            event.preventDefault();
            event.stopImmediatePropagation();
            setClipboard(translated);
            showCopiedFeedback(clipboardTrigger);
            return;
          }
        }
        const button = event.target.closest("button");
        if (!button) return;
        const label = button.getAttribute("aria-label")?.trim();
        const text = button.textContent?.trim();
        if (!button.hasAttribute("data-hsguru-zh-copy-button") && label !== "Copy" && label !== "复制" && text !== "Copy" && text !== "复制") {
          return;
        }
        const heading = findDeckHeading(button);
        const deckName = heading?.querySelector(
          'a[href*="/deck/"], a[href*="/archetype/"]'
        )?.textContent?.trim();
        const deckCode = heading ? extractDeckCode(heading) : void 0;
        const deckUrl = heading ? getDeckUrl(heading) : void 0;
        if (!deckName || !deckCode || !deckUrl) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        setClipboard(createHsguruDeckCopyText(deckName, deckCode, deckUrl));
        showCopiedFeedback(button);
      },
      { capture: true }
    );
  }
  function installDeckClipboardTranslation(clipboard, isEnabled) {
    if (!clipboard || typeof clipboard.writeText !== "function") return false;
    const prototype = Object.getPrototypeOf(clipboard);
    const target = prototype && typeof prototype.writeText === "function" ? prototype : clipboard;
    const originalWriteText = target.writeText;
    const translatedWriteText = function(text) {
      return originalWriteText.call(
        this,
        isEnabled() ? translateCopiedDeckText(text) : text
      );
    };
    try {
      Object.defineProperty(target, "writeText", {
        configurable: true,
        writable: true,
        value: translatedWriteText
      });
      return true;
    } catch {
      return false;
    }
  }

  // src/data/card-dictionary.ts
  var cacheKey = "hsguru-zh-cn:card-dictionary";
  var cacheLifetime = 7 * 24 * 60 * 60 * 1e3;
  var dataBaseUrl = "https://api.hearthstonejson.com/v1/latest";
  var pendingNetworkLoad;
  function requestJson(url) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: "GET",
        url,
        timeout: 3e4,
        onload(response) {
          if (response.status < 200 || response.status >= 300) {
            reject(new Error(`请求失败：HTTP ${response.status}`));
            return;
          }
          try {
            resolve(JSON.parse(response.responseText));
          } catch (error) {
            reject(error);
          }
        },
        onerror: () => reject(new Error("卡牌数据网络请求失败")),
        ontimeout: () => reject(new Error("卡牌数据网络请求超时"))
      });
    });
  }
  function buildCardDictionary(englishCards, chineseCards) {
    const chineseNames = new Map(
      chineseCards.filter(
        (card) => Boolean(card.name)
      ).map((card) => [card.id, card.name])
    );
    return Object.fromEntries(
      englishCards.flatMap((card) => {
        const chineseName = chineseNames.get(card.id);
        if (!card.name || !chineseName || card.name === chineseName) return [];
        return [[card.name, chineseName]];
      })
    );
  }
  function extractBoldPhrases(text) {
    return [...text.matchAll(/<b>(.*?)<\/b>/gis)].map((match) => match[1]);
  }
  function normalizeKeywordPhrase(source) {
    return source.replaceAll(" ", " ").replace(/[:：].*$/s, "").replace(/\s*[（(]\s*\d+\s*[）)]\s*$/u, "").replace(/\s*[+＋]\s*\d+.*$/u, "").replace(/\s+[-–—]\s*$/u, "").trim();
  }
  function buildCardKeywordDictionary(englishCards, chineseCards) {
    const chineseCardsById = new Map(chineseCards.map((card) => [card.id, card]));
    const entries = [];
    for (const englishCard of englishCards) {
      const chineseCard = chineseCardsById.get(englishCard.id);
      if (!englishCard.text || !chineseCard?.text) continue;
      const englishPhrases = extractBoldPhrases(englishCard.text);
      const chinesePhrases = extractBoldPhrases(chineseCard.text);
      if (englishPhrases.length !== chinesePhrases.length) continue;
      for (let index = 0; index < englishPhrases.length; index += 1) {
        const english = normalizeKeywordPhrase(englishPhrases[index]);
        const chinese = normalizeKeywordPhrase(chinesePhrases[index]);
        if (english && chinese && english !== chinese) {
          entries.push([english, chinese]);
        }
      }
    }
    return Object.fromEntries(entries);
  }
  function buildCardRenderIds(cards) {
    return Object.fromEntries(
      cards.flatMap(
        (card) => typeof card.dbfId === "number" ? [[String(card.dbfId), card.id]] : []
      )
    );
  }
  function buildCardNamesByDbfId(cards) {
    return Object.fromEntries(
      cards.flatMap(
        (card) => typeof card.dbfId === "number" && card.name ? [[String(card.dbfId), card.name]] : []
      )
    );
  }
  function buildCardTextsByDbfId(cards) {
    return Object.fromEntries(
      cards.flatMap(
        (card) => typeof card.dbfId === "number" && card.text ? [[String(card.dbfId), card.text]] : []
      )
    );
  }
  function buildCardFlavorsByDbfId(cards) {
    return Object.fromEntries(
      cards.flatMap(
        (card) => typeof card.dbfId === "number" && card.flavor ? [[String(card.dbfId), card.flavor]] : []
      )
    );
  }
  function isStringEntries(value) {
    if (!Array.isArray(value)) return false;
    for (const entry of value) {
      if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== "string" || typeof entry[1] !== "string") {
        return false;
      }
    }
    return true;
  }
  function isValidCache(value) {
    if (!value || typeof value !== "object") return false;
    const cache = value;
    return (cache.schemaVersion === 1 || cache.schemaVersion === 2 || cache.schemaVersion === 3 || cache.schemaVersion === 4 || cache.schemaVersion === 5 || cache.schemaVersion === 6) && typeof cache.updatedAt === "number" && Number.isFinite(cache.updatedAt) && cache.updatedAt >= 0 && isStringEntries(cache.entries) && [
      cache.renderIdsByDbfId,
      cache.namesByDbfId,
      cache.textsByDbfId,
      cache.flavorsByDbfId,
      cache.keywordEntries
    ].every((entries) => entries === void 0 || isStringEntries(entries));
  }
  function readCardCache() {
    try {
      const cached = GM_getValue(cacheKey);
      return isValidCache(cached) ? cached : void 0;
    } catch {
      return void 0;
    }
  }
  function localizationFromCache(cache, source) {
    return {
      updatedAt: cache.updatedAt,
      dictionary: Object.fromEntries(cache.entries),
      renderIdsByDbfId: Object.fromEntries(cache.renderIdsByDbfId ?? []),
      namesByDbfId: Object.fromEntries(cache.namesByDbfId ?? []),
      textsByDbfId: Object.fromEntries(cache.textsByDbfId ?? []),
      flavorsByDbfId: Object.fromEntries(cache.flavorsByDbfId ?? []),
      keywordDictionary: Object.fromEntries(cache.keywordEntries ?? []),
      source
    };
  }
  async function loadCardLocalization(forceRefresh = false) {
    if (pendingNetworkLoad) return pendingNetworkLoad;
    const validCache = readCardCache();
    const cacheAge = validCache ? Date.now() - validCache.updatedAt : Infinity;
    if (!forceRefresh && validCache && validCache.renderIdsByDbfId !== void 0 && validCache.namesByDbfId !== void 0 && validCache.textsByDbfId !== void 0 && validCache.flavorsByDbfId !== void 0 && validCache.keywordEntries !== void 0 && cacheAge >= 0 && cacheAge < cacheLifetime) {
      return localizationFromCache(validCache, "cache");
    }
    pendingNetworkLoad = fetchCardLocalization(validCache).finally(() => {
      pendingNetworkLoad = void 0;
    });
    return pendingNetworkLoad;
  }
  async function fetchCardLocalization(validCache) {
    try {
      const [englishCards, chineseCards] = await Promise.all([
        requestJson(
          `${dataBaseUrl}/enUS/cards.collectible.json`
        ),
        requestJson(`${dataBaseUrl}/zhCN/cards.json`)
      ]);
      const dictionary2 = buildCardDictionary(englishCards, chineseCards);
      const keywordDictionary = buildCardKeywordDictionary(
        englishCards,
        chineseCards
      );
      const renderIdsByDbfId = buildCardRenderIds(chineseCards);
      const namesByDbfId = buildCardNamesByDbfId(chineseCards);
      const textsByDbfId = buildCardTextsByDbfId(chineseCards);
      const flavorsByDbfId = buildCardFlavorsByDbfId(chineseCards);
      const nextCache = {
        schemaVersion: 6,
        updatedAt: Date.now(),
        entries: Object.entries(dictionary2),
        renderIdsByDbfId: Object.entries(renderIdsByDbfId),
        namesByDbfId: Object.entries(namesByDbfId),
        textsByDbfId: Object.entries(textsByDbfId),
        flavorsByDbfId: Object.entries(flavorsByDbfId),
        keywordEntries: Object.entries(keywordDictionary)
      };
      try {
        GM_setValue(cacheKey, nextCache);
      } catch (error) {
        console.warn("[HSGuru 中文助手] 卡牌翻译数据缓存写入失败。", error);
      }
      return {
        updatedAt: nextCache.updatedAt,
        dictionary: dictionary2,
        renderIdsByDbfId,
        namesByDbfId,
        textsByDbfId,
        flavorsByDbfId,
        keywordDictionary,
        source: "network"
      };
    } catch (error) {
      if (validCache) {
        return localizationFromCache(validCache, "stale-cache");
      }
      throw error;
    }
  }

  // src/i18n/resources.ts
  var emptyDictionary = {};
  function createTranslationResources(interfaceDictionary, cards) {
    return {
      dictionary: { ...cards?.dictionary, ...interfaceDictionary },
      cardDictionary: cards?.dictionary ?? emptyDictionary,
      cardNamesByDbfId: cards?.namesByDbfId ?? emptyDictionary,
      cardTextsByDbfId: cards?.textsByDbfId ?? emptyDictionary,
      cardFlavorsByDbfId: cards?.flavorsByDbfId ?? emptyDictionary,
      cardKeywordDictionary: cards?.keywordDictionary ?? emptyDictionary
    };
  }

  // src/mutation-roots.ts
  function findOutermostNodes(nodes, getParent) {
    const uniqueNodes = [...new Set(nodes)];
    const candidates = new Set(uniqueNodes);
    return uniqueNodes.filter((node) => {
      let parent = getParent(node);
      while (parent) {
        if (candidates.has(parent)) return false;
        parent = getParent(parent);
      }
      return true;
    });
  }

  // src/runtime.ts
  var storageKey = "hsguru-zh-cn:enabled";
  function cardUpdateMenuLabel(updatedAt) {
    const label = "🔄 更新卡牌翻译数据";
    if (!updatedAt || updatedAt > Date.now()) return label;
    const date = new Date(updatedAt);
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${label}（拉取于 ${date.getFullYear()}-${month}-${day}）`;
  }
  function installHsguruZhCn() {
    let translationResources = createTranslationResources(dictionary);
    const translator = new PageTranslator(translationResources);
    let cardRenderIdsByDbfId = {};
    let appliedCardLocalization;
    let isEnabled = localStorage.getItem(storageKey) !== "false";
    const originalDocumentLanguage = document.documentElement?.lang || "en";
    installChartLabelTranslation(
      unsafeWindow.CanvasRenderingContext2D?.prototype,
      dictionary,
      () => isEnabled
    );
    let translationMenuId;
    let updateCardsMenuId;
    let isCardUpdateInProgress = false;
    let isClipboardTranslationInstalled = installDeckClipboardTranslation(
      unsafeWindow.navigator.clipboard,
      () => isEnabled
    );
    installDeckCopyButtonTranslation(
      () => isEnabled,
      (text) => GM_setClipboard(text)
    );
    function translatePage() {
      if (!isEnabled || !document.documentElement) return;
      document.documentElement.lang = "zh-CN";
      translator.translate(document.documentElement);
      localizeCardImages(document.documentElement, cardRenderIdsByDbfId);
    }
    function toggleTranslation() {
      isEnabled = !isEnabled;
      localStorage.setItem(storageKey, String(isEnabled));
      if (isEnabled) {
        translatePage();
      } else if (document.documentElement) {
        translator.restore(document.documentElement);
        restoreCardImages(document.documentElement);
        document.documentElement.lang = originalDocumentLanguage;
      }
      const liveSocket = unsafeWindow.liveSocket;
      unsafeWindow.requestAnimationFrame(() => {
        if (redrawHsguruCharts(document, liveSocket) > 0) return;
        nudgeHsguruCharts(document, (restore) => {
          unsafeWindow.setTimeout(restore, 50);
        });
      });
      registerMenus();
    }
    function registerMenus() {
      if (translationMenuId !== void 0) {
        GM_unregisterMenuCommand(translationMenuId);
      }
      translationMenuId = GM_registerMenuCommand(
        isEnabled ? "🌐 切换为英文" : "🌐 切换为中文",
        toggleTranslation
      );
      registerCardUpdateMenu();
    }
    function registerCardUpdateMenu() {
      if (updateCardsMenuId !== void 0) {
        GM_unregisterMenuCommand(updateCardsMenuId);
      }
      updateCardsMenuId = GM_registerMenuCommand(
        cardUpdateMenuLabel(appliedCardLocalization?.updatedAt),
        () => {
          void updateCardTranslations(true);
        }
      );
    }
    function showCardUpdateNotice(message, type) {
      document.querySelector("[data-hsguru-zh-card-update-notice]")?.remove();
      const notice = document.createElement("div");
      notice.dataset.hsguruZhCardUpdateNotice = "";
      notice.setAttribute("role", type === "error" ? "alert" : "status");
      notice.setAttribute("aria-live", "polite");
      notice.textContent = message;
      const backgrounds = {
        loading: "rgb(30 35 35 / 96%)",
        success: "rgb(35 75 57 / 96%)",
        error: "rgb(112 45 45 / 96%)"
      };
      Object.assign(notice.style, {
        position: "fixed",
        zIndex: "2147483647",
        top: "16px",
        right: "16px",
        maxWidth: "360px",
        padding: "10px 14px",
        border: "1px solid rgb(255 255 255 / 18%)",
        borderRadius: "4px",
        background: backgrounds[type],
        color: "#ffffff",
        fontSize: "14px",
        lineHeight: "1.4",
        boxShadow: "0 4px 16px rgb(0 0 0 / 30%)",
        pointerEvents: "none"
      });
      (document.body ?? document.documentElement).append(notice);
      if (type !== "loading") {
        window.setTimeout(() => notice.remove(), 3200);
      }
    }
    async function updateCardTranslations(forceRefresh = false) {
      if (forceRefresh && isCardUpdateInProgress) return;
      if (forceRefresh) {
        isCardUpdateInProgress = true;
        showCardUpdateNotice("正在更新卡牌翻译数据…", "loading");
      }
      try {
        const cardLocalization = await loadCardLocalization(forceRefresh);
        if (appliedCardLocalization !== cardLocalization) {
          if (appliedCardLocalization && isEnabled && document.documentElement) {
            translator.restore(document.documentElement);
            restoreCardImages(document.documentElement);
          }
          translationResources = createTranslationResources(
            dictionary,
            cardLocalization
          );
          translator.replaceResources(translationResources);
          cardRenderIdsByDbfId = cardLocalization.renderIdsByDbfId;
          appliedCardLocalization = cardLocalization;
          translatePage();
          registerCardUpdateMenu();
          console.info(
            `[HSGuru 中文助手] 已加载 ${Object.keys(cardLocalization.dictionary).length} 条卡牌翻译。`
          );
        }
        if (forceRefresh) {
          if (cardLocalization.source === "network") {
            const cardCount = Object.keys(cardLocalization.namesByDbfId).length;
            showCardUpdateNotice(
              `卡牌翻译数据已更新（${cardCount.toLocaleString("zh-CN")} 张）`,
              "success"
            );
          } else {
            showCardUpdateNotice("更新失败，已继续使用原有缓存", "error");
          }
        }
      } catch (error) {
        if (forceRefresh) {
          showCardUpdateNotice("卡牌翻译数据更新失败，请稍后重试", "error");
        }
        console.warn("[HSGuru 中文助手] 卡牌翻译数据加载失败。", error);
      } finally {
        if (forceRefresh) isCardUpdateInProgress = false;
      }
    }
    function start() {
      if (!isClipboardTranslationInstalled) {
        isClipboardTranslationInstalled = installDeckClipboardTranslation(
          unsafeWindow.navigator.clipboard,
          () => isEnabled
        );
      }
      translatePage();
      const observer = new MutationObserver((mutations) => {
        if (!isEnabled) return;
        const candidates = [];
        for (const mutation of mutations) {
          if (mutation.type === "characterData" || mutation.type === "attributes" || mutation.type === "childList" && mutation.removedNodes.length > 0) {
            candidates.push(mutation.target);
          }
          for (const node of mutation.addedNodes) candidates.push(node);
        }
        const roots = findOutermostNodes(
          candidates,
          (node) => node.parentNode
        );
        for (const root of roots) {
          translator.translate(root);
          localizeCardImages(root, cardRenderIdsByDbfId);
        }
      });
      observer.observe(document.documentElement, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: [...translatableAttributes, "src"]
      });
      registerMenus();
      void updateCardTranslations();
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
      start();
    }
  }

  // src/index.ts
  installHsguruZhCn();
})();
