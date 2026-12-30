// ==UserScript==
// @name         HSGuru 中文助手
// @namespace    https://github.com/lvdongxiao/hsguru-zh-cn
// @version      26.3.5
// @description  HSGuru 炉石传说汉化助手，提供简体中文界面、套牌名称翻译、简中卡图及环境数据图表翻译。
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
    return href.match(
      /^(?:https:\/\/(?:www\.)?hsguru\.com\/|\/?)card\/(\d+)(?:[/?#]|$)/
    )?.[1];
  }

  // src/card-images.ts
  var renderBaseUrl = "https://art.hearthstonejson.com/v1/render/latest/zhCN/512x";
  var originalSourceAttribute = "data-hsguru-zh-original-card-src";
  var localizedSourceAttribute = "data-hsguru-zh-localized-card-src";
  var originalBackgroundAttribute = "data-hsguru-zh-original-card-background-image";
  var localizedBackgroundAttribute = "data-hsguru-zh-localized-card-background-image";
  var localizedImageSelector = `img[${localizedSourceAttribute}]`;
  var localizedPreviewSelector = `[${localizedBackgroundAttribute}]`;
  var compactPreviewSelector = '[id^="compact-card-preview-"]';
  var imageSelector = `[card_id] img, a[href*="/card/"] img, ${localizedImageSelector}`;
  var hoverPreviewSelector = `.decklist-card-image, ${compactPreviewSelector}, ${localizedPreviewSelector}`;
  function getChineseCardRenderUrl(renderId) {
    return `${renderBaseUrl}/${encodeURIComponent(renderId)}.png`;
  }
  function previewCardLink(preview) {
    if (!preview.matches(compactPreviewSelector)) {
      return preview.closest('a[href*="/card/"]');
    }
    const links = preview.parentElement?.querySelectorAll(
      ':scope > a[href*="/card/"]'
    );
    return links?.length === 1 ? links[0] : null;
  }
  function matchingElements(root, selector) {
    if (!(root instanceof Element || root instanceof Document)) return [];
    const elements = [...root.querySelectorAll(selector)];
    if (root instanceof HTMLElement && root.matches(selector))
      elements.unshift(root);
    return elements;
  }
  function localizeCardImages(root, renderIdsByDbfId) {
    for (const image of matchingElements(root, imageSelector)) {
      const cardId = image.closest("[card_id]")?.getAttribute("card_id");
      const cardHref = image.closest('a[href*="/card/"]')?.getAttribute("href");
      const dbfId = cardId ?? (cardHref ? getCardDbfIdFromHref(cardHref) : null);
      const renderId = dbfId ? renderIdsByDbfId[dbfId] : void 0;
      if (!renderId) {
        restoreImage(image);
        continue;
      }
      const localizedSource = getChineseCardRenderUrl(renderId);
      const currentSource = image.getAttribute("src");
      const previousLocalizedSource = image.getAttribute(
        localizedSourceAttribute
      );
      if (currentSource !== localizedSource) {
        if (currentSource !== previousLocalizedSource) {
          if (currentSource === null)
            image.removeAttribute(originalSourceAttribute);
          else image.setAttribute(originalSourceAttribute, currentSource);
        }
        image.setAttribute(localizedSourceAttribute, localizedSource);
        image.setAttribute("src", localizedSource);
      }
    }
    for (const preview of matchingElements(root, hoverPreviewSelector)) {
      const cardHref = previewCardLink(preview)?.getAttribute("href");
      const dbfId = cardHref ? getCardDbfIdFromHref(cardHref) : void 0;
      const renderId = dbfId ? renderIdsByDbfId[dbfId] : void 0;
      if (!renderId) {
        restorePreview(preview);
        continue;
      }
      const localizedBackground = `url("${getChineseCardRenderUrl(renderId)}")`;
      const currentBackground = preview.style.backgroundImage ?? "";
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
  function restoreImage(image) {
    const localized = image.getAttribute(localizedSourceAttribute);
    if (localized === null) return;
    if (image.getAttribute("src") === localized) {
      const original = image.getAttribute(originalSourceAttribute);
      if (original === null) image.removeAttribute("src");
      else image.setAttribute("src", original);
    }
    image.removeAttribute(originalSourceAttribute);
    image.removeAttribute(localizedSourceAttribute);
  }
  function restorePreview(preview) {
    const original = preview.getAttribute(originalBackgroundAttribute);
    if (original === null) return;
    if (preview.style.backgroundImage === preview.getAttribute(localizedBackgroundAttribute)) {
      preview.style.backgroundImage = original;
    }
    preview.removeAttribute(originalBackgroundAttribute);
    preview.removeAttribute(localizedBackgroundAttribute);
  }
  function restoreCardImages(root) {
    for (const image of matchingElements(root, localizedImageSelector))
      restoreImage(image);
    for (const preview of matchingElements(root, localizedPreviewSelector))
      restorePreview(preview);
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
    ["Tick Tock", "时光任务"],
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
    ["6 7", "6/7"]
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
    Hybrid: "混合",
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
    Burn: "直伤",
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
    CaprioDi: "子李小",
    // 倒写“小李子”，呼应 DiCaprio → CaprioDi。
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
    Manastorm: "米尔牢斯",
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
    Fyrakk: "菲莱克",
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
  function translateDeckSheetEditTitle(source) {
    return source.replace(/^(\s*)Edit(?=\s+\S)/, "$1编辑");
  }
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
  function translateClimbingSpeedValue(source) {
    return source.replace(/^(\s*-?\d+(?:\.\d+)?⭐)\/h(\s*)$/, "$1/小时$2");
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
  var deckCodePattern = /^[A-Za-z0-9+/]{40,}={0,2}$/gm;
  var deckFooterPattern = /(\n[ \t]*###[ \t]+)You can view this deck at(?=[ \t]+https:\/\/(?:www\.)?hsguru\.com\/(?:deck\/\d+|deckviewer)(?:[?#]\S*)?\s*$)/;
  var deckLinkLabel = "查看套牌：";
  function translateCopiedDeckText(source) {
    if (source.match(deckCodePattern)?.length !== 1) return source;
    const translated = source.replace(
      /^(\uFEFF?[ \t]*###[ \t]+)(.*?)([ \t]*)(\r?)$/m,
      (_line, prefix, deckName, trailing, cr) => `${prefix}${translateDeckNameWithoutRunes(deckName)}${trailing}${cr}`
    );
    return translated.replace(deckFooterPattern, "$1" + deckLinkLabel);
  }
  function createHsguruDeckCopyText(deckName, deckCode, deckUrl) {
    return [
      `### ${translateDeckNameWithoutRunes(deckName)}`,
      deckCode,
      `### ${deckLinkLabel} ${deckUrl}`
    ].join("\n");
  }
  function extractDeckCode(heading) {
    const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
    const matches = [];
    let node;
    while (node = walker.nextNode()) {
      matches.push(...node.textContent?.trim().match(deckCodePattern) ?? []);
    }
    return matches.length === 1 ? matches[0] : void 0;
  }
  function findDeckHeading(trigger) {
    const heading = trigger.closest("h2");
    if (heading) return heading;
    const container = trigger.closest(".decklist-info, tr");
    const headings = container ? container.querySelectorAll("h2") : trigger.parentElement?.querySelectorAll(":scope > h2");
    return headings?.length === 1 ? headings[0] : void 0;
  }
  function getDeckUrl(heading) {
    const currentUrl = new URL(window.location.href);
    const deckLink = heading.querySelector('a[href*="/deck/"]');
    const candidate = new URL(deckLink?.href ?? currentUrl.href, currentUrl.href);
    if (!/^\/deck\/\d+/.test(candidate.pathname)) return void 0;
    return `${candidate.origin}${candidate.pathname}`;
  }
  function showCopiedFeedback(button, onFinish) {
    const originalLabel = button.getAttribute("aria-label");
    const originalBalloonPosition = button.getAttribute("data-balloon-pos");
    let restored = false;
    button.setAttribute("aria-label", "已复制");
    button.removeAttribute("data-balloon-pos");
    const restoreLabel = () => {
      if (restored) return;
      restored = true;
      button.removeEventListener("pointerleave", restoreAfterPointerExit);
      if (button.getAttribute("aria-label") === "已复制") {
        if (originalLabel === null) button.removeAttribute("aria-label");
        else button.setAttribute("aria-label", originalLabel);
      }
      if (originalBalloonPosition !== null && !button.hasAttribute("data-balloon-pos")) {
        button.setAttribute("data-balloon-pos", originalBalloonPosition);
      }
      if (!badge.isConnected) onFinish();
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
    const timer = window.setTimeout(() => {
      badge.style.opacity = "0";
      if (!restored && !button.matches(":hover")) restoreAfterPointerExit();
      window.setTimeout(() => {
        badge.remove();
        if (restored) onFinish();
      }, 140);
    }, 1200);
    return () => {
      window.clearTimeout(timer);
      restoreLabel();
      badge.remove();
    };
  }
  function installDeckCopyButtonTranslation(isEnabled, setClipboard) {
    let feedback;
    function copy(event, button, text) {
      event.preventDefault();
      event.stopImmediatePropagation();
      setClipboard(text);
      feedback?.clear();
      const clear = showCopiedFeedback(button, () => {
        if (feedback?.clear === clear) feedback = void 0;
      });
      feedback = { button, clear };
    }
    document.addEventListener(
      "click",
      (event) => {
        if (!isEnabled() || !(event.target instanceof Element)) return;
        if (event.target.closest("[data-clipboard-target]")) return;
        const clipboardTrigger = event.target.closest(
          "[data-clipboard-text]"
        );
        if (clipboardTrigger) {
          const clipboardText = clipboardTrigger.getAttribute("data-clipboard-text") ?? "";
          const translated = translateCopiedDeckText(clipboardText);
          if (translated !== clipboardText)
            copy(event, clipboardTrigger, translated);
          return;
        }
        const button = event.target.closest("button");
        if (!button) return;
        const label = button.getAttribute("aria-label")?.trim() || button.textContent?.trim();
        if (button !== feedback?.button && label !== "Copy" && label !== "复制")
          return;
        const heading = findDeckHeading(button);
        if (!heading) return;
        const deckName = heading.querySelector(
          'a[href*="/deck/"], a[href*="/archetype/"]'
        )?.textContent?.trim();
        const deckCode = extractDeckCode(heading);
        const deckUrl = getDeckUrl(heading);
        if (!deckName || !deckCode || !deckUrl) return;
        copy(
          event,
          button,
          createHsguruDeckCopyText(deckName, deckCode, deckUrl)
        );
      },
      { capture: true }
    );
    return () => {
      feedback?.clear();
      feedback = void 0;
    };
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
  var cacheSchemaVersion = 6;
  var cacheKey = "hsguru-zh-cn:card-dictionary";
  var cacheLifetime = 7 * 24 * 60 * 60 * 1e3;
  var dataBaseUrl = "https://api.hearthstonejson.com/v1/latest";
  var pendingNetworkLoad;
  function isCard(value) {
    if (!value || typeof value !== "object") return false;
    const card = value;
    return typeof card.id === "string" && card.id.length > 0 && (card.dbfId === void 0 || Number.isSafeInteger(card.dbfId)) && (card.name === void 0 || typeof card.name === "string") && (card.text === void 0 || typeof card.text === "string") && (card.flavor === void 0 || typeof card.flavor === "string");
  }
  function requestCards(url) {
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
            const cards = JSON.parse(response.responseText);
            if (!Array.isArray(cards) || !cards.length || !cards.every(isCard)) {
              throw new Error("卡牌数据为空或格式无效");
            }
            resolve(cards);
          } catch (error) {
            reject(error);
          }
        },
        onerror: () => reject(new Error("卡牌数据网络请求失败")),
        ontimeout: () => reject(new Error("卡牌数据网络请求超时"))
      });
    });
  }
  function extractBoldPhrases(text) {
    return [...text.matchAll(/<b>(.*?)<\/b>/gis)].map((match) => match[1]);
  }
  function normalizeKeywordPhrase(source) {
    return source.replaceAll(" ", " ").replace(/[:：].*$/s, "").replace(/\s*[（(]\s*\d+\s*[）)]\s*$/u, "").replace(/\s*[+＋]\s*\d+.*$/u, "").replace(/\s+[-–—]\s*$/u, "").trim();
  }
  function buildCardDictionaries(englishCards, chineseCards) {
    const chineseCardsById = /* @__PURE__ */ new Map();
    for (const card of chineseCards) chineseCardsById.set(card.id, card);
    const names = [];
    const keywords = [];
    for (const englishCard of englishCards) {
      const chineseCard = chineseCardsById.get(englishCard.id);
      if (!chineseCard) continue;
      if (englishCard.name && chineseCard.name && englishCard.name !== chineseCard.name) {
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
      keywordDictionary: Object.fromEntries(keywords)
    };
  }
  function buildCardIndexes(cards) {
    const renderIdsByDbfId = {};
    const namesByDbfId = {};
    const textsByDbfId = {};
    const flavorsByDbfId = {};
    for (const { dbfId, id, name, text, flavor } of cards) {
      if (dbfId === void 0) continue;
      renderIdsByDbfId[dbfId] = id;
      if (name) namesByDbfId[dbfId] = name;
      if (text) textsByDbfId[dbfId] = text;
      if (flavor) flavorsByDbfId[dbfId] = flavor;
    }
    return { renderIdsByDbfId, namesByDbfId, textsByDbfId, flavorsByDbfId };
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
    return cache.schemaVersion === cacheSchemaVersion && typeof cache.updatedAt === "number" && Number.isFinite(cache.updatedAt) && cache.updatedAt >= 0 && isStringEntries(cache.entries) && cache.entries.length > 0 && isStringEntries(cache.renderIdsByDbfId) && cache.renderIdsByDbfId.length > 0 && isStringEntries(cache.namesByDbfId) && cache.namesByDbfId.length > 0 && isStringEntries(cache.textsByDbfId) && isStringEntries(cache.flavorsByDbfId) && isStringEntries(cache.keywordEntries);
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
      renderIdsByDbfId: Object.fromEntries(cache.renderIdsByDbfId),
      namesByDbfId: Object.fromEntries(cache.namesByDbfId),
      textsByDbfId: Object.fromEntries(cache.textsByDbfId),
      flavorsByDbfId: Object.fromEntries(cache.flavorsByDbfId),
      keywordDictionary: Object.fromEntries(cache.keywordEntries),
      source
    };
  }
  async function loadCardLocalization(forceRefresh = false) {
    if (pendingNetworkLoad) return pendingNetworkLoad;
    const validCache = readCardCache();
    const cacheAge = validCache ? Date.now() - validCache.updatedAt : Infinity;
    if (!forceRefresh && validCache && cacheAge >= 0 && cacheAge < cacheLifetime) {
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
        requestCards(`${dataBaseUrl}/enUS/cards.collectible.json`),
        requestCards(`${dataBaseUrl}/zhCN/cards.json`)
      ]);
      const { dictionary: dictionary2, keywordDictionary } = buildCardDictionaries(
        englishCards,
        chineseCards
      );
      const indexes = buildCardIndexes(chineseCards);
      const nextCache = {
        schemaVersion: cacheSchemaVersion,
        updatedAt: Date.now(),
        entries: Object.entries(dictionary2),
        renderIdsByDbfId: Object.entries(indexes.renderIdsByDbfId),
        namesByDbfId: Object.entries(indexes.namesByDbfId),
        textsByDbfId: Object.entries(indexes.textsByDbfId),
        flavorsByDbfId: Object.entries(indexes.flavorsByDbfId),
        keywordEntries: Object.entries(keywordDictionary)
      };
      if (!isValidCache(nextCache)) throw new Error("卡牌翻译数据不完整");
      try {
        GM_setValue(cacheKey, nextCache);
      } catch (error) {
        console.warn("[HSGuru 中文助手] 卡牌翻译数据缓存写入失败。", error);
      }
      return {
        updatedAt: nextCache.updatedAt,
        dictionary: dictionary2,
        ...indexes,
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

  // src/data/class-emblems.ts
  var classEmblems = {
    deathknight: "data:image/webp;base64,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",
    demonhunter: "data:image/webp;base64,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",
    druid: "data:image/webp;base64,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",
    hunter: "data:image/webp;base64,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",
    mage: "data:image/webp;base64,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",
    paladin: "data:image/webp;base64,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",
    priest: "data:image/webp;base64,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",
    rogue: "data:image/webp;base64,UklGRv4GAABXRUJQVlA4WAoAAAAQAAAALwAALwAAQUxQSJ8CAAABx+WgbSRJWqdnhj/nfe4gRERe/skzBuMRg6AYf+TeQyPIM2gkCImEQdpezWCtORCFUvJMKGgjScnCwYN/w6Qhov8hAfb4gORpAxrOvSVQsm1bbSTd+/4XOEjpzGJm5moxV02gmjXAGkKNgpmZ2SjZ0n+3ESD7jyAiJgBjg/UAUNO9B4AAF3bPaD2uv/HW6685Mvn6t9++/nGWknFnMabpc8/eeU2J87d/fPJkQLLdhAJXXn7jqRKQRAggCbzy5isR5DhajLc/f1+JRBLnS0LxwOsPInFUsKMHb4CSEWMtCXc+TnGEhfqmY3ggdsjgmNx1jIuLxSFE7NwSTuwiFibVoxCxRwrdBjqHtd12A/b/dxv8FBlDcxv3poDPwVNgoRuovUH8+304ABV+zZG4Pwif/BgcgRimRI4K3dsAirCqCjEHON5531LliwmRp8LsLWCy3NRgHkzNc2D9ByhkSjxSqPwDRL5XX+flL5YP0dyI6s9IZuPFjSj+hJCtMEX8ixkBDcq/8yLpYE4iErJuXX1OxP/w+UDlItO/6LseGS9+CT6b5SP880/ctoucvpmh3fw5MBOF7UfJ21KlKQsq3NAW/7bRqmMyC0zZ27JTOQQoB/HS/9G7DZG8Zg5s1hvTsHUP68HAfdHpf0WH3NPG5z21L5h+kgOQp2HbzoS9p587nIK877bLf/ZmX/3jA86kFbFgc1UNcEciBoYYcC7NyMlhc0xwF5Jh1cdgPO/Mw7poDiIFjpAM69/+xVjBq2JiVtYBEgCeEkCi//3rTsMY0EOINYeB04YAdIqAFj98+GvXDz4KogXzIrWorhxWpRmkzWz5579fzzbd1jUOFIDUp/T/gqBBPmzB8prlar1N2LHkqR8KDKn3RHk1iSWWXZIuBABWUDggOAQAAFATAJ0BKjAAMAA+dS6PR6SioSE8ffCQDolsAJ0zDkh5E/7r6+0r6C9sfz5HoQ/1W+MdFd6k3+Ir6rFNzp+rPaTjR2G7wXbiYG9sp5RHg3+Aeerz9Pozz1/SXsEfrF/z+xp6In7Rukl+lPFI4H9IjR49ztoatlGupqUeqOTnsp1YIFTOC3m8hn0f4yqP09/R2Urr77nqj+FBbuvA3UKfeXB6QAAA/v+H+fenEBKKjfGw2bAeWhi5snmFGhgUPT5k8DBlWaulggqw5mhPjDXe0ZgGbJHClxquNmMds9VXilx4HnB8aepaw6QPlk4jlwpfiumtKvq2F+e/f3bPpsC04T328Ar+BGdF8vYEjyG9/C7jA4DUN5siwtPe7xkbHjxwiniVyfn+wtSF4eu68OAC8LphdxQdxF4+9LzvC7aJVEYOIK0hLgeiIZRa7PWcsGveSv//39KSjQgoAtSNtiJqMRXwS08CIkRTVWX9ctIxCujtiTD7nk5RF2nJ1Bunp/LjgmyTbCmoDniIJEhZfaqS0OtxvWnkFbtitBRcQyemY7mfb+oFQb/M8J/Wn+dUxXTsVe8Kj1pL6O5qI3x7xwxPpO0ap42ESJbnrF2uzfhbOymZUgx2jaU3Bj0P3CxdIqpDqtlOcZpAw/BwJAiHQ4uhZoVk9RrjGcsidgT3L9O9rEnOcvGx9lz5wc5WJ4yL0EP3WS10VPDYP2/cSYa9o9xgaqBidBOFsfj8l8hmMZTTfn/mIB7z3QlGO1sjf5jPTzoyDtxjPXY6oxfjYEfub7qHkD5vgYFOrwZZ7jS9AgBTg4L4jZ2Ws18/2hb/bap62k4FqzSFpW8XMt8O2qwjL1cpnyQ3x71+4wcFnyxs12PcjX+TID9MpjIemUHr/1momb7vX9Kg8xuF72QRFF10zo2alhbncD0roEM7BTcMW5wc+nN0qD9w2VO2zlsgQUSurodsU4hnCcZz5Nnti300eImopXwujSw+ZfR3ZahkWK07jJZv5vWmeT6iNW34dgv1yE7jOZ7kc9Hp9XTqx7DF5Vrjq8xAouv7Q7j4aaIvuigQxfB0Ej1H/LU9hXsvmep3wxLdwgv90o6evjqKo46l71kPvHb+xpo7f9B3cb+YAa5ZW3hynclWuOgrtqzw93Sdu63RewRT3JjckqoFElEOvRCoY8qzrkS0TievspBWWb6tLSEeAxVH+svkzBGYLwmGPjt+aSH1Z3dE4pLXiUXrVSbkAzreAyQpfwrHfQ2z+zJEPs0XpHMN5eqin4/j0mTltvq5JF9pYw6YSBUjDzmERCmMSOf6VZ+Tuj6hQUP5N8NR/p8YOk7bh/p9Hep0WfO9ae+ZnK51CaoXwnwEO9Gk/vEfvpKVuihn8ijEL6mS4DZKeQgLr9z8eSgL1yMNYPZiiiLEmg0+VqGZ2eBhAG4GtSwpZqnc1EKake8AAA==",
    shaman: "data:image/webp;base64,UklGRoAHAABXRUJQVlA4WAoAAAAQAAAALwAALwAAQUxQSJsCAAAB/+WgjSRHOtcG/pwv/iOIiDz8t0juOSNBUh5CkpFCELkkGo1i7CGJNIgGGgxnJZecCYVt2zaQ7aTz/4tzRET/w4bkDAnQ3Bt80nwbdGxrUyQ53/dHRFJxzUjDzK6YyZc1RxuV9kC2PKZmxqLM+P/hqowVRMQEYFlxUQF4JzYDAKEaWvSuxuDercvXSm9o9tb++3Ndo3Blzsfinc+e3OjgDbf//naEKFwJg1SffffNADAz0ACSwEdPn16CcjmKl6ufvjuAgsTrzcxw66vPYbKUOP/odkAksawzxbX3LmNZ+uLSJUQhVilQXLm8lCtKgFi1KLrhjSQPDwCiXZ3CXsMQLt1D+6cbsFfQZcXtYO1h7cDpSwh2uWto3Rx+BgGYZ3VFpD0Y//4RETQ/qaBI0fDLkTOHKCMyCXUb30MzHAOKVH/YdHl1+zqYiOFDp53iTs9SEdy+b0X/LRiSHT5EMRiDqTDiLsKgg5Tfpu+WCRFlkeVMCOh1Xe7AhOgZIywhNUZDyrM56iathc6nCRkOF3ExSUiwFheT43SMk39lPjtqmAw2/vGzxc4pLBHg9wM7z0IowTR4yeR06jw7RIrUfHQWJjNmZhmYgozmEfXCgDoQ7VODOwyqaoZmlrE9SNg1hak2dTw/I9gWs61zGgCLzTyezGht+a0dNHjZ6vmsPjgnrJ21NdT2CooLHr3RgODqGnXOE6+lI/vZYEyAq1DB8Yl4J3hTs24nlFVBgEuYCrC1ZwbyjYCiyDNhngMGgC8ZjAL89/++qiqWNBdC7qPWl0ceryVok7/++G3SzCNsGYBOIFgMxsNRWTgSVp8cHR78ejCdzNSwWrNGu1WZVaUXaDMHssHRyemiMayUZto0vbKbeSEMyPJCcDSpzfCmAFZQOCC+BAAAUBQAnQEqMAAwAD55MpBHpKMhoTjdvACQDwlsALEehIG0gSq9R4KncW9AG2A5430Pbwb6AHSP/3//j+wB+0fqAf//F27y/DH9nzT4G78MpPrpvrf8Z6M8EB4MPi/nw/znpif8fll+hPYG/l39m/6TJE+YIKBa6Y4knNOhmmEjKJniE2GoU+DASI/gBxWRXHisvW8WBadf4QHjKs+VcQ3HE/CAfsRexqb9ZYAAAP7/h/n5uYgxfvAiKGeo5BB4BPyxiMrcmNvj0H+jMNtdHxmKordZAAn3LTvn/aHD+2R7YNCW60097I6f8WhYC2NTwuuuS+qxLw8jqpIlVX1z/HYwAqXCIIofW2dYXWUmf18mwqjMHpyV3e8pbhXtWtnKtUpbqRqMHrejLIfdP9jcDa4F//gcX9C7Mg6OZi8yKN16SaupaA/2B2OU3s4dSshD3m0aWh4M63yAwUoIdyC1H+oiMde5bKO9OzhUnt9vjLFaNh6Dx7f8jG5vnnpmnmQL5z2eGN1CXNRvHVvVl7dcToXkK4i4e0ZK8OGoNogN7oI7FUPfwbwaE8Cdki/1Y8kVYuH9R+/z6f9xd/TcqSajcB57BK1VeCzhqUbAIeiTWOG58twgcfpV9CWszu0qqPLwJ3Uz7AecKBR/OHvQkzIKfu5o/xQ3ush3+sUXjj3Z1UXqgtCwd2AkoiTlamhoXMhRYnvK8GKfELzWTajM4MbKDPOr7iOhFdmqETUgoWzIJq6iSFkiRu/xPRb6GEdGIpAv/Ltjcu431Kpt9/VPt+ZzYXOnKiykUabCOa2mW5qzBDUNC3dqrCPN+6C7oUvZ7w/hh9R164D4yiuF6C8VyLbdjvLF9KW7u+DH/3zgUc+hXTV+IaGcTD+LiLPL2P1QTYm1LuLNj65S8X6/+W3of8o1YHXBelR+/T05Q0qhluPHcFhcKz8BpPwxnIfBHWh/5eE2+jz02XADaP76FZNkBZHSFtr95U2xcbzx4I6VOjef42CEJolm1nuVv1MEs79dSj7J9kVsThHUZZkb4V5/6f9V0ETp9PXSf7VvoQB4kjWZ7eCMoRm/ZCgnq0nUrEcdVnkraerAHF/+KGOQePLbx+cvDmwMGj27RQfrKHp7WzCMU6ysgNUxYvocR0J0vnPfFlmCydPPHmUw5HqQMZanRF9gqF/ZxM0C1N/xtoBUx5frNPqMRqHHvhF1Zh6h+L3ZaF1095rcGnrpVCwsvKcWZDwmGefuVfoJePwE7CYig+hzOrL66EEaxz3pNHn5oGOyPJINkiDx0i6EbdsS0n1uc1D1wlydr/9iSbeiucEGW0CY5Y8F5iRrCZCKMse0XpOc/863F8x0WXF0q4eZDomWOh6qLrYKe/Lthse6noazoKXUEWxt4OK1296HxkH31Tpi/bkHuw9XfAPP+zAQLz17I6SSfGqXEGnsYs4qagX9hKdL0XEnqZPonI0Vluw7N3g5dd8JpjeMm42pqEf95Kd0N3sGl+uLElyFXhH/6cHa0Ud7RsAXrSZHfukKk1e4O4/H7WdzGPOqZFfw7U4nv9RNviXu6rNCcNyc8HtpweTl5OkcpmLMGoxK75ncwPn95hHFEPz/B0vlV6vfzgSJTNNsvb4AAAA=",
    warlock: "data:image/webp;base64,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",
    warrior: "data:image/webp;base64,UklGRqwGAABXRUJQVlA4WAoAAAAQAAAALwAALwAAQUxQSJ8CAAAB/8UwkiQReu7JP+d/pBARefmMfBT5rOzs5MiONSSfEQtCldd4jbhl0EiPCUMojKP8JBS2bdtAtpPO/y/OERH9DxuSMyRAcwd80v/boGPbtmpbmXPto/fe7+4u0c9ccHfKSQWIyGlk7u7w9OqRvddCHuees0sQEROANSn0AMpSFMsKAF0w9M9UfHbq2sUTx0oa643ffvrkR/PCvpgyHHvu0eUT6PrXd28cRnDsRVKeeOn1ewTUuIdBiDtvv3kcgT04ya7fu0kEAdHRVHHxqfswrkOR0c3zUBViXYeA87ePgt0oMjozgQnRp1Bx4gi6m8tKGNG7KErp5Ir0FowYNsxhe1Eyd+ksMfjuBnQvJ/suEoMTX66cATBJ5Yyz4cy17wMA4cLB/cbhoPj8QygI1AeJKAXv1oklbpUVxiiUn7yHkNs0I+I0sXcqV46unATjYOCTQDG+CEWkxPnDoTh6HNESZ84hO3gAjMaKi8gOjhGv4TiS/c4Y0TGkJaKeuMTFRUcflxo9GA9RmbWKmLdU50tYNMTvFuoK0Rqr3+ln2xHh919dtdyKB/hlS1btH1NaJGIfNLrMJM/BKJTHq2S6ck72EzHSDueVW9WWqzkwAuN4V7RpDKHJiAh5aLV0CN4C2zonh6JC/xKFqYY2TGewoSDNjwoDYNr6ZrvCwET4cWEB/1W/XNUbAtgABvliU4PtQZE0ceMjBwn2ZERtSeIE/yuOGOcHjxBgD2aC7do5oiMBm5T5KB8RALuZCXY3ZjSiu4W8yLKQZgWgnUgsvv98oUHXMpckGVjp8SNFJ7/5xUe/N3VjhnWNQtKFUOlkMilS0rTa3tlYfT+tKx8MPdIA7xWLuTaqTi145uND0+myUfRspsG3qWtNvaciL0k3q4NZJwBWUDgg5gMAADAQAJ0BKjAAMAA+dSyRR6SioaE4zACQDolsAKwyxpAWhb/r43aS9AG2L55j0Gf67fOufn9i3/EecBdyv2nwf8l38Y1M5uWppKZmvjc+nfYM/Wrfa3OgMi9iSgbQS7l9orfOpEWk73EGB+dl33gAFdqJKSdNI165+//l8ImhVtVSVlIIn1tPget3IAD+/4f5+bVUB94ofvIZ7HjCIxSEq5RhO9SIS7KOsZwEs+xGRofeSACqOmO/5akIS9RgP4xik5aUB0BemHIWQq0hfmbmR4lUfMrUwter0D/e3CyWZHXc7c8nUc12eETdJzOKMeZiwdRjsqYNonWkbNRhxfZnVjj7vOrdDgK0rkfhk0l0DDM5Dz2cYykTP4zZ+bnXv5Ou4t8HHdi3Tnckv7fYgT8wi3vGR9uIqEubK6Yd5iXpsaf2sUp35DqyjXqn9RF0mwwnklXXIFtAfGpg4wiyjZlaAQvEuH3iJSfV8536UNyyXJzpx338k9g3Ztv78g66e7xsI8ixpicsZ98Ld8YqkVAjm8sig9crHeu3TnV72YtvHuSjHc4Qw4ZNGNqYybP9bmq9Op+fdhQCH2baX6ZCASqZI8FcqNCJJrNE7Cgs9PzsGuo0bDjXreVZ1E9hp0E+EiN5sf/n4KW/3yKXOsxjjl2WEf/ZSbUK9Wa57u9wvOn3Jr0npMF3eY4JptLrX+YpJxUgl9Le61FjXvxAGjqx/byVS2v+p0kp2rCCsT270vHniG6pv/EVvf0zOXh5Mv6Mw8V9HqCz2zz0y0bO9nN/H4y9PTzeeOKrWjrN322DlAkXC/u6oSSFE38Geou0ZVj4lG7sgAAqThZLE5x1x2+tREsHAjK7tbzdTr0JBrCc3iJSwvSFnALwMqTpezUhYrDxEgXRQ5S4BlxFP+72xeFfD0ypqjAGEfYTfx6/5BlzOz4i5KYaIpu0APKqRl73CIbfXc5s0BAptHrUKjMX/DPI8ZqjLRil6aUlciG6IjyTOU6P6YFCuFKX+jJlvw2nHDctUIU0nre/k5n7urLn/r/QBXGxg8O/f22eTTNJ1ycJV00/26i6E1KOLmJFig2SxnJepEdlIwbFRNvgVoYd1RKMFpsMtsOKAac2qDjQVTzfob6m2GO736LEYaLpeBMV/hgVyBvFwRm7PYRSP/bJxLG2YjF5yUpHDjrWg97ubK45qtlmq7AxRdGc/h5JnCQoLYlr9bMYw/DAz1Y9nnkPPpTd+kCDDRXSvabe87+Vo8eW00+twAzP7/CTkw3jR+zT/cbRNKXZNR662aQ9H5g+glYFjpzal8nsnAa+GWhnOtCvcHLncfnkhRzId4AA"
  };

  // src/data/rune-images.ts
  var runeImages = {
    B: "data:image/webp;base64,UklGRkoEAABXRUJQVlA4WAoAAAAQAAAALwAALwAAQUxQSPsBAAABCQVt20iqHP6k78EQ0f/YVHOgCqoPQyCQtL/5BBGRNAAE4b9dQMQEpNza2hxJ+b6q6tF6ZnddtMoAfz1kDiSASRAkQA4yBg4mBx9by9G6u+tDjKjqCCJiAiShYaFoBF8k1m4/e/7kjCwKvb1459H56QwqhvyPClGCGwrFTPqbBDQEei2yAN6vtsTOHBMplvyPRNhvPnrENu1J+RD5XjMOc79dEQen+YQRhKEVjqT7YX0421UNx/tulaGy7XyBgEw300AabYWgsl9NEDZ9E8EH1QDKtjOEX2eLY6RJ6hFeSL7xCLTVhsKBxEnlIHk/BhF3g9Uh040QWyp/574mulAskL5TEgBCfgiiiGttAGC5ylFMofJOYO3C66cDFoE8fXtugNq1x7dMIYD84YVESk6uVhOoCEn5QtMCNNXFb4rxNJxaEgAcMEgRPeuSRvjfQHVbguI4NiRit3KuRgCjDGcSDrXgIEXErENjDgPY9A4K5Vj3Ig6XN6sZwUDDOYSj6YhehqBZh2IA0LCFBDrOsSYETrmcCjxqOKdnIDmi43Fk2jUwQmjSN6w7zPkaoio189FBHC2QMwaQwHezfZsOaIW4hugkya4kr3ghulLOf2nH7yU840ElqJ2BaVeyQhENVDeJ8xUIBdXWTN+8X/icRQGS2Yepp1BcLT5tEBoAVlA4ICgCAABwCwCdASowADAAPo06k0elI6GhMdzKAKARiWwNvAcYB+gGKbROeO3YBvGr4+MnT/Q0PyP8a1mASZldbe7UsQMyO3DYWo8uds1EwftVh6m0muMmxy3eSBzTmkO0ycHheCCEzBAAAP7/nRj+WDiXih+XVle/E7ybHgZx+ERoomgjnwbP42vBVdhvnyfS31+LTU0UP3y8FIe6Ty/EXlFyxoVJlnRll/rM5JOvF6AOWto1btKzBRLycFKNDtSjRYfH8F+7pL9rQspff/KBRc+jRl/L8YSzbRfXVa4lFAf2iCJadLsdb39zIQXkZdYajqwKpBU/tofqb5j/Gl5XPU5LYk+e06f1GPDjAfVhIRdW1DHy3VhfDdiuZ4a3CUc5IKoqJ8pSNANUQb4tW6+GBdaRn3FjJOkIPauJzNL/WUn+kQzHXKa2rZxwpAlC9sZCwwvO/Mn+sGA969Zc7bn4HdOecG2U9jGuCTPbu+fAfh9VL8tQ2/wjfHAG9/a78ft2eC76BfAlvDgKUgw/z/ah84vxT6A3JFE/CYxbJXUpAdmJdaLhcSiktj7JmuXpqHzk7wNe1kmariwydlvI+5X/xPzEA5bvrKOxgDeHT8/QgQNu/sL21hszClyq5x/vC6rjtT+YjDxjtwdNlpi/fRvArbuWUQHKebNM1PKoq9Vn0BoU6ukyQU9bl+hMD6sZuRXCHDEqX4BU+NEugM43JEwV2o7nEPH5aQd4l4TlwAA=",
    F: "data:image/webp;base64,UklGRvgEAABXRUJQVlA4WAoAAAAQAAAALwAALwAAQUxQSEoCAAABh8WgbSNJ58xo+YO+D0JE5OVP8oh8HcS4rVu5J6aWhKohzFkkVjvDWoZJRgu55SO3hIK2baSl7e7nj/hARPQ/quCcbciSAP0rwV6D9wxqtrWnzavnkeQYwvRRmZm5o6CJdBAdUAfDzMwNJ7Lekh3L7b2/I2IC8J9MgBAKpAwEqEOj6dx0DvGnGKysr6+HFbr54P2bJ9+gvKgg3nzicLueBBDKYvz93S0sfFSax64d6gFCEBABFC4drUpRKly/ev0GhMgr2HLxzNoXVYx2a2tWiGWJYK0RsQjVrXY1Cq73q8vRGTsFCyKsfF9Kv546gUf1HMzH+G1AL/zay+eI+/Artj5hHmvDofgB6ukkD21IeJak/Z5ZOty7Ff737ZUMhrWNsATJAc2MqLeBMu7qZSizukJ6I1r9DJN0jMC/RB2TYaooZdjIYKCkFCZkhtIoJYlsy1KkNkPEooy006z5ACwBpt/kT9Z++iL+hIPPacZi9B7iDfJpmOGm408O3slnQ/cnmYxevPUnD266rNm3j68X4klmD79M5U8AAre1Qi+s7NxTVciUVAbtjnhBd2uikVMcOmvaB3sb/YR54OZhJ1Ye0I8jg3xTVtJUCltME6OZD6mKlaIrRKDTICaWpoGy3xeU5TiyM2cKAOx08uXty5GI5BC470+ffptYFMso0mZtdb2hAEIokA8fBvNOL1RFKcK02p1OvRknwWI4Gg5SZdpRQBQuaVpvViMTh9oao0PVDsKA8KvDKKrERjkYSCAVBe+k0gFJKqMV8f8XVlA4IIgCAAAwDQCdASowADAAPpE2lUgloqIhMdZsALASCWwAyI+FCLDBgkQAbajcW7wB6AH6AdZnMpxUJgHaeGxK2+43zmtkPE5sNSn/XvRdN8GrCt1POo3yCIrnYZw7aX+byY7O/eonW9ZamAuI5dFw0aqkCm7+WQAA/v98gcranausIvW6iihpCqXCMISZbCaIpu9phvzCs+bdDb/i43Um0/nk1idtzlzbpexXNdqAgMcMD97OPGLBoLB4ulxjv84m3MMfiQoPkyPLFtvoNdBWDjkmGmWCi3O1wyWOmd+RyUXTqii+PawZ+VMfgEDbuQv/H/EoIGjOyHVsbtZr8Iq4pk7S7r6FX5vS3w0rcgvveK+GmgUKHTLHw1wWYZKMCTkcecfRIOJ+xE51tJtt3/+A+jgSe0jUsha1vuCigNHsK20QJBU3ckz8NLZ4eZB5yymi62kqh0//iv1zbhhyHT5BSZYqB/3lXYxbcPBpK31X75cUDDZfEqsWfPhm4P6EvzZVAFLdiy7Y6WOim+aeaJAi8UG1QODwnfcc9ssaD2fM1mVfVKt95BTht8Dixwbfsfq5aRjmnfIDYTxWLelPzSWrnTZcezgyQ2Z6+dbz/VpuDOjelRsyyvrN5/uCzMfstwimColVtzoS4ZdzP2RsV0Uh+WZWs2/YUp7wY1dzyW+lTagmzrQ0Uc+i6O1t2ht5+oED2wu2RX2sQwux0BMIIb8LlWMlaKQ0uoPDeU1DMsMZbzXUTvrcOUGmZFXdACE98vOlCpm6YqNCTTTweq3t3iZmduupW+Djn0aGfmq58YDwCcD8h2nesjoucb+PrIN2lNyw7N0qjT+JLlX8bcB46uYLHNLlRnTSJ42tl64I0AA=",
    U: "data:image/webp;base64,UklGRoADAABXRUJQVlA4WAoAAAAQAAAALwAALwAAQUxQSMMAAAABcFtbm6LMDO5uIRviRFRA5FKAZlRAKfRABSsp7tICoRawsxH/4h5EBCO3bSOJXWfmPn9ArwLG5EIYy5yUKs2lVISAB5WvIXCCwJ8SeFkC244QaDcnWCrSy4jHlBqIOFIdSi9tm9dCuQoDKl2I7opgnnz/Gmmg3FdIhFN4CtdZ/o0ulEqX3fZFLXjJ9aSLbVLgYk+2Vsv1an3+bTUfNxkl9J/ShTLl+kVq5VLcQRD0od0fDF8kFGDsKgQiSvWllAS9aAgAVlA4IJYCAABwCwCdASowADAAPpFCmUqlo6Iho4z4sBIJbDOOnhUBJAAvWJfdc+gzbAc8J0YHUl/sdwJi/BWv6FPeZ4ZeoArmv3OVDyNIONs/2Ohp/gPum0QpAzRMxA9oDIMSwHlaTh/Q8FvAAP7+4mvpsnlqp70GOigRcIueaaJgeycW4pqS3vRVKluLw22Lw/+xZnib+oDJ80UfjTiHtDUI0hY45MnU/vor1TzbUPgwqeO/HIQqnb7+hsce7G1Ac/MvFvoI+Fd+BhWjqyWhHEcDY8Ct7v4C/yqeTTj1vdfOTn5d0ZGY5/xrDkAnSch21CnsH6b4HkbrzE+n0aY8Klu71ODWdfekw92EO/7hNHhklp1XRtI5Pf3uEBpn3KsbEb19A6aFNRGImPoD//ErIsXh98/WesMn9rVpL3Km0BU+MpJTp40T5/Wh8p5GLdTBK6hg+ochmwSnY7cUD2+uEAXcaDxYqe6jxph8E5DZyFFn1zJYHUaOKTDvwAZwAAZPgT4aDS24/V/T598VykrvJ3l3kKLg+AJi1oumn1ZkUHtqaT2IGxuMXE6Onab7+riT+q8UFSKVf0+VEKbs4bLk18r2nKbtP0CzHffs/DDP53SGzS5c7e79dO51ArZjs3kM4DZRb9if4wWTdgPhrb9cqrLQ62hOW1jpkrHsJdEcjWTp/4fExayTc4GjYIh0Hu7ZxZbFI9ff7p50EEPP7AP+NSuYqpCGjtB+9KbAR2Q3MJ23dby66qsXPhsn9zV8ts1XYnETVifytKkutf+0YjrP/9j4akXc9Pti/4g18PmdcxXP3S3XC2g/Gl/WubqGqbn1xoaKDQjqW9IIbJM+PgXiIW9Da1N9H0gJDWdddDCCF8B0qJVrBYHRFoYGjwAAAA=="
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
    group.setAttribute("aria-label", describeDeckRunes(runes));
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

  // src/deck-icon-tooltip.ts
  function createDeckIconTooltip(classLabel) {
    const tip = document.createElement("div");
    tip.setAttribute("role", "tooltip");
    tip.setAttribute("data-hsguru-zh-icon-tooltip", "");
    tip.style.cssText = `
    position: fixed; top: 0; left: 0; z-index: 2147483647; pointer-events: none; user-select: none;
    box-sizing: border-box; width: max-content; max-width: calc(100vw - 16px);
    padding: 5px 9px; border-radius: 6px; background: #182131; color: white;
    font: 500 13px/18px system-ui, sans-serif; text-align: center;
    box-shadow: 0 2px 8px #0004, inset 0 0 0 1px #ffffff24;
  `;
    let listening = false;
    let active;
    const classObserver = new MutationObserver(checkActive);
    function checkActive() {
      if (active && (!active.icon.isConnected || labelFor(active.icon) !== active.label)) {
        hide();
      }
    }
    function hide() {
      if (!active) return;
      const { icon, originalTitle, timer } = active;
      active = void 0;
      classObserver.disconnect();
      clearTimeout(timer);
      tip.hidden = true;
      if (icon.getAttribute("title") !== "") return;
      if (originalTitle === null) icon.removeAttribute("title");
      else if (originalTitle) icon.setAttribute("title", originalTitle);
    }
    function labelFor(icon) {
      return icon.matches(runeIconSelector) ? icon.getAttribute("aria-label") : classLabel(icon);
    }
    function show({ target }) {
      if (!(target instanceof Element)) return;
      const icon = target.closest(runeIconSelector) ?? target;
      if (icon === active?.icon) return;
      hide();
      const label = labelFor(icon);
      if (!label) return;
      const originalTitle = icon.getAttribute("title");
      if (originalTitle !== "" && icon.closest("[title]"))
        icon.setAttribute("title", "");
      const timer = setTimeout(() => {
        if (!icon.isConnected || labelFor(icon) !== label) return hide();
        const rect = icon.getBoundingClientRect();
        tip.textContent = label;
        tip.hidden = false;
        if (!tip.isConnected) document.body.append(tip);
        const { width, height } = tip.getBoundingClientRect();
        const anchorWidth = icon.matches(".level-right:has(> button.delete)") ? rect.height : rect.width;
        const center = rect.left + (anchorWidth - width) / 2;
        const gap = 6;
        const above = rect.top - height - gap;
        const top = above >= gap ? above : rect.bottom + gap;
        tip.style.left = `${Math.max(8, Math.min(center, window.innerWidth - width - 8))}px`;
        tip.style.top = `${Math.max(gap, Math.min(top, window.innerHeight - height - gap))}px`;
      }, 150);
      active = { icon, label, timer, originalTitle };
      if (icon.matches(".level-right")) {
        const grid2 = icon.closest(".decklist-info");
        if (grid2) classObserver.observe(grid2, { attributeFilter: ["class"] });
      }
    }
    function leave({ relatedTarget }) {
      if (relatedTarget instanceof Element && active?.icon.contains(relatedTarget))
        return;
      hide();
    }
    return (enabled) => {
      if (enabled) checkActive();
      else hide();
      if (enabled === listening) return;
      listening = enabled;
      if (enabled) {
        document.addEventListener("mouseover", show, true);
        document.addEventListener("mouseout", leave, true);
        document.addEventListener("scroll", hide, true);
        window.addEventListener("resize", hide);
      } else {
        document.removeEventListener("mouseover", show, true);
        document.removeEventListener("mouseout", leave, true);
        document.removeEventListener("scroll", hide, true);
        window.removeEventListener("resize", hide);
        tip.remove();
      }
    };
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
    Save: "保存",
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
    "Omni Bar": "万能搜索框",
    "Type or paste something to get relevant links. Currently supported:": "输入或粘贴内容，即可获取相关链接。目前支持：",
    "Battlefy link": "Battlefy 链接",
    Deckcode: "套牌代码",
    Battletags: "战网昵称",
    "More is planned! If you have an idea join my discord to share it after checking the pinned post": "更多功能正在计划中！如果你有好的想法，欢迎加入我的 Discord，查看置顶消息后分享你的建议。",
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
    Vertical: "纵向",
    Horizontal: "横向",
    "Vertical View": "纵向视图",
    "Horizontal View": "横向视图",
    "Remove deck": "移除套牌",
    "Show Rotation": "显示轮换",
    "Highlight cards rotating out of Standard": "高亮显示即将退出标准模式的卡牌",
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
    "Format Guide": "赛制说明（英文）",
    "Conquest vs LHS guide": "征服与 KOF 赛制对比（英文）",
    "Full explanation in Esports Guide →": "查看完整赛制说明（英文）→",
    "No matches yet. Create one and challenge a friend!": "暂无对战。新建一场对战，邀请好友来挑战吧！",
    "Best of": "最多局数",
    "Deck format": "套牌模式",
    "Match format": "赛制",
    "Any/Other": "不限或其他",
    Conquest: "征服赛制",
    "Last Hero Standing (King of the Hill)": "KOF 赛制（擂台制）",
    "Last Hero Standing": "KOF 赛制",
    "Conquest: winning with a deck retires it; losing lets you switch or replay. Win with every unbanned deck.": "征服赛制：获胜后必须更换套牌，落败后可自行决定是否更换。每套未被禁用的套牌各赢一局即可获胜。",
    "Last Hero Standing (King of the Hill): winning decks must stay queued; losing decks are eliminated. Knock out every unbanned deck.": "KOF 赛制：获胜后继续使用同一套牌，落败后该套牌被淘汰。淘汰对手所有未被禁用的套牌即可获胜。",
    "Goal: win one game with each of your unbanned decks.": "目标：用每套未被禁用的套牌各赢一局。",
    "After winning: that deck is retired for the rest of the match.": "获胜后：本场对战不能再使用这套牌。",
    "After losing: keep queuing it or switch to another unbanned deck.": "落败后：可以继续使用这套牌，也可以换用其他未被禁用的套牌。",
    "Goal: eliminate all of your opponent's unbanned decks.": "目标：淘汰对手所有未被禁用的套牌。",
    "After winning: you must keep playing the same deck.": "获胜后：必须继续使用同一套牌。",
    "After losing: that deck is out — pick another unbanned deck.": "落败后：这套牌被淘汰，须换用其他未被禁用的套牌。",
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
    "New Deck Sheet": "新建套牌表",
    "Public Role": "公开权限",
    "Group Role": "群组权限",
    "Default Sort": "默认排序",
    Oldest: "最早",
    Comment: "备注",
    Source: "来源",
    Owner: "所有者",
    Group: "群组",
    Actions: "操作",
    "Create Group": "创建群组",
    "Discord link (optional)": "Discord 链接（可选）",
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
    "Winrate/Impact Colors": "胜率/胜率差配色",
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
    "Winrate %": "胜率（%）",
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
    "Counts Alongside Impact": "在胜率差旁显示样本数",
    "Show Counts": "显示样本数",
    "Don't Show Counts": "不显示样本数",
    "Weighted Colors": "加权配色",
    "Positive/Negative Colors": "正负值配色",
    Opponent: "对手",
    "Mulligan Impact": "起手胜率差",
    "Drawn Impact": "抽到胜率差",
    "Not Drawn Impact": "未抽到胜率差",
    "Kept Impact": "留牌胜率差",
    "Archetype Stats": "套牌类型数据",
    "Loading top decks...": "正在加载热门套牌…",
    "Most Played": "对局数最多",
    "Highest Winrate": "胜率最高",
    "Most Played & Highest Winrate": "对局数最多且胜率最高",
    "View all →": "查看全部 →",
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
    "Avg Turns": "平均回合数",
    "Avg Duration": "平均时长",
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
  var matchFormLabels = {
    "Last Hero Standing (LHS)": "KOF 赛制（擂台制）",
    Bans: "禁用套牌数",
    Decks: "套牌数",
    Enforced: "已限制",
    Unique: "不可重复"
  };
  var deckSheetRoles = {
    Admin: "管理员",
    Contributor: "贡献者",
    Submitter: "提交者",
    Viewer: "查看者",
    Nothing: "无权限"
  };

  // src/deck-class-icons.ts
  var grid = "main .decklist-info:not(.dust-bar)";
  var right = "> .level:has(> .deck-text > .deck-title) > .level-right";
  var removeDeck = 'button.delete[phx-click="delete"]';
  var horizontalRow = `.tw-flex:has(> ${removeDeck}) > .tw-flex`;
  var figure = `main :is(td .tw-flex, ${horizontalRow}):has(> div > button[data-clipboard-text]) > figure.image`;
  var classImage = (name) => `img[src="/images/icons/${name}.png"]`;
  var emblems = Object.entries(classEmblems).map(([name, url]) => ({
    gridHost: `${grid}.${name} ${right}`,
    classImageSelector: `${figure} > ${classImage(name)}`,
    title: lookupTranslation(dictionary, classIconNames[name]),
    url
  }));
  function deckClassStyles() {
    const names = Object.keys(classEmblems);
    const images = `:is(${names.map(classImage).join(", ")})`;
    const knownGrid = `${grid}:is(.${names.join(", .")})`;
    const viewerLevel = `${knownGrid} > .level:has(> .level-right > ${removeDeck})`;
    const rules = emblems.map(
      ({ gridHost, classImageSelector, url }) => `
    ${gridHost}::after,
    ${classImageSelector} {
      --hsguru-zh-emblem: url("${url}");
    }`
    );
    return `
    ${rules.join("\n")}
    ${knownGrid} ${right}::after {
      content: "";
      background: var(--hsguru-zh-emblem) center / contain no-repeat;
      display: block;
      width: 22px;
      height: 22px;
      margin-inline: 1px;
      pointer-events: none;
    }
    /* 纵向查看器的名称有固定宽度，给两侧按钮和徽记留出空间。 */
    ${viewerLevel} {
      column-gap: 5px;
    }
    ${viewerLevel} > .deck-text {
      flex: 1 1 0;
      min-width: 0;
    }
    ${viewerLevel} > .deck-text > .deck-title {
      text-overflow: ellipsis;
    }
    ${viewerLevel} > .level-right::after {
      order: -1;
      margin-inline-end: 5px;
    }
    ${figure}:has(> ${images}) {
      order: 1;
      flex-shrink: 0;
      margin-inline-start: auto;
    }
    ${figure} > ${images} {
      content: var(--hsguru-zh-emblem);
      width: 24px;
      height: 24px;
      /* 原图加载失败时，Chrome 可能按替换图片的固有尺寸显示。 */
      max-width: 24px;
      max-height: 24px;
    }
  `;
  }
  function createDeckClassIconUpdater() {
    let style;
    const updateTooltip = createDeckIconTooltip((target) => {
      if (!style?.isConnected || !target.matches(".level-right, figure.image > img"))
        return;
      return emblems.find(
        ({ gridHost, classImageSelector }) => target.matches(target.tagName === "IMG" ? classImageSelector : gridHost)
      )?.title;
    });
    return (enabled) => {
      const { pathname } = window.location;
      const showEmblems = pathname === "/" || /^\/(?:decks|deckviewer|deck\/\d+|archetype\/[^/]+)\/?$/.test(pathname);
      if (!enabled || !showEmblems) {
        style?.remove();
        style = void 0;
      } else if (!style?.isConnected) {
        style = document.createElement("style");
        style.setAttribute("data-hsguru-zh-deck-classes", "");
        style.textContent = deckClassStyles();
        document.head.append(style);
      }
      updateTooltip(enabled);
    };
  }

  // src/i18n/card-text.ts
  function plainCardText(source) {
    return source.replace(/<br\s*\/?>/gi, "\n").replace(/<\/?(?:b|i|u|s|strong|em)>/gi, "");
  }
  function lookupCardByHref(href, valuesByDbfId) {
    const dbfId = getCardDbfIdFromHref(href);
    return dbfId ? valuesByDbfId[dbfId] : void 0;
  }
  function translateCardLabelByHref(source, href, namesByDbfId, dictionary2, cardDictionary) {
    const name = lookupCardByHref(href, namesByDbfId);
    if (!name) return source;
    const label = source.trim();
    const count = label.match(/^\d+x /)?.[0] ?? "";
    const card = label.slice(count.length);
    if (Object.hasOwn(cardDictionary, card)) {
      return replacePreservingWhitespace(source, count + name);
    }
    const match = card.match(
      /^[^\n]+? \((?:(\d+) mana|(Minion|Spell|Weapon|Location|Hero))\)$/
    );
    if (!match) return source;
    const detail = match[1] ? `${match[1]} 费` : dictionary2[match[2]];
    if (!detail) return source;
    return replacePreservingWhitespace(source, `${count}${name}（${detail}）`);
  }
  function translateCardTextByHref(source, href, valuesByDbfId) {
    if (source.trim() === "") return source;
    const localized = lookupCardByHref(href, valuesByDbfId);
    return localized ? replacePreservingWhitespace(source, localized) : source;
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
  var deckNameDropdownNames = /* @__PURE__ */ new Set([
    "Archetype",
    "Archetypes",
    "Deck Archetype",
    "Opponent Archetype",
    "Opponent Archetypes",
    "套牌类型",
    "对手套牌类型"
  ]);
  function isUserName(element, label) {
    const link = element.closest("a[href]");
    const href = link?.getAttribute("href");
    if (label && link && href?.startsWith("/player-profile/")) {
      if (label === "Player Profile" && link.matches("nav a.navbar-item"))
        return false;
      if (href.startsWith(`${window.location.pathname}?`) && /[?&](?:limit|ldb_leaderboard_id|ldb_region)=/.test(href) && link.matches("main div[x-data] a"))
        return false;
    }
    if (href && /^(?:https:\/\/(?:www\.)?hsguru\.com)?\/(?:player|player-profile)\/[^/?#]+/.test(
      href
    ))
      return true;
    if (window.location.pathname.startsWith("/player-profile/") && element.closest("main h1"))
      return true;
    return /^\/streamer-decks\/?$/.test(window.location.pathname) && !!element.closest(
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
  var controlSelector = 'button, [role="button"]:not(a[href*="/card/"])';
  function getCardField(element) {
    const name = element.closest(".card-name");
    const href = window.location.pathname;
    const isDetail = /^\/card\/\d+(?:\/|$)/.test(href);
    if (!name && !isDetail) return void 0;
    if (element.closest(controlSelector)) return void 0;
    const link = name && getCardHref(name);
    if (name && link) return { element: name, kind: "name", href: link };
    if (!isDetail) return void 0;
    const heading = element.closest("main h1");
    if (heading) return { element: heading, kind: "name", href };
    const cell = element.closest("td");
    const row = cell?.parentElement;
    const cells = row?.querySelectorAll(":scope > td");
    if (!cell || !cells || cells[1] !== cell) return void 0;
    const label = cells[0]?.textContent?.trim();
    if (label === "Name" || label === "名称")
      return { element: cell, kind: "name", href };
    if (label === "Text" || label === "卡牌文本")
      return { element: cell, kind: "text", href };
    if (label === "Flavor Text" || label === "趣味描述")
      return { element: cell, kind: "flavor", href };
    if (label === "Keywords" || label === "关键词")
      return { element: cell, kind: "keywords", href };
    return void 0;
  }
  function getCountryCodeFromElement(element) {
    if (element instanceof HTMLOptionElement && element.parentElement?.matches('select[name="country_code"]')) {
      return element.value;
    }
    const countryLabel = element.closest('label[for^="country["]');
    return countryLabel?.getAttribute("for")?.match(/^country\[([A-Z]{2})\]$/)?.[1];
  }
  function walkPage(root, visit) {
    if (root instanceof Text || root instanceof Element) visit(root);
    if (!(root instanceof Element || root instanceof Document)) return;
    const walker = document.createTreeWalker(
      root,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT
    );
    let node;
    while (node = walker.nextNode()) {
      if (node instanceof Text || node instanceof Element) visit(node);
    }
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
      if (root instanceof Element || root instanceof Document) {
        this.#pruneRuneIcons(root);
        if (root instanceof Element && root.closest(runeIconSelector)) return;
      }
      walkPage(root, (node) => {
        if (node instanceof Text) this.#translateTextNode(node);
        else this.#translateElementAttributes(node);
      });
    }
    restore(root) {
      if (root instanceof Element || root instanceof Document) {
        for (const icons of root.querySelectorAll(runeIconSelector))
          icons.remove();
      }
      walkPage(root, (node) => {
        if (node instanceof Text) this.#restoreTextNode(node);
        else this.#restoreElementAttributes(node);
      });
    }
    #translateTextNode(node) {
      const parent = node.parentElement;
      if (!parent || ignoredElementNames.has(parent.tagName) || parent.matches(
        'select[name="default_sheet_id"] option, select[name="deck_sheet[group_id]"] option:not([value=""])'
      ) || window.location.pathname === "/deck-sheets" && parent.closest('table a[href^="/deck-sheets/"]') || parent.closest(runeIconSelector))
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
      if (!label || isUserName(parent, label)) return;
      const field = getCardField(parent);
      if (field) {
        this.#translateCardField(field, node);
        return;
      }
      const translated = this.#translateDeckText(
        node,
        parent,
        original,
        this.#translateLabel(parent, original, label)
      );
      this.#setTranslation(node, original, translated);
    }
    #setTranslation(node, original, translated) {
      if (translated === original) this.#translatedText.delete(node);
      else this.#translatedText.set(node, { original, translated });
      if (node.data !== translated) node.data = translated;
    }
    #translateCardField({ element, kind, href }, node) {
      const resources = this.#resources;
      if (kind === "keywords") {
        this.#setTranslation(
          node,
          node.data,
          translateCardKeywords(node.data, resources.cardKeywordDictionary)
        );
        return;
      }
      const values = {
        name: resources.cardNamesByDbfId,
        text: resources.cardTextsByDbfId,
        flavor: resources.cardFlavorsByDbfId
      }[kind];
      const value = lookupCardByHref(href, values);
      if (!value) return;
      const localized = kind === "name" ? value : plainCardText(value);
      if (!localized) return;
      if (element.firstChild === node && element.lastChild === node) {
        this.#setTranslation(
          node,
          node.data,
          replacePreservingWhitespace(node.data, localized)
        );
        return;
      }
      const parts = [];
      walkPage(element, (part) => {
        if (!(part instanceof Text)) return;
        const parent = part.parentElement;
        if (!parent || ignoredElementNames.has(parent.tagName) || isUserName(parent) || getCardField(parent)?.element !== element)
          return;
        const previous = this.#translatedText.get(part);
        const original = previous?.translated === part.data ? previous.original : part.data;
        parts.push({ node: part, original });
      });
      const source = parts.map((part) => part.original).join("");
      const translated = replacePreservingWhitespace(source, localized);
      if (translated === source) return;
      const target = parts.find(
        (part) => part.node.parentElement === element && part.original.trim()
      ) ?? parts.find((part) => part.original.trim());
      for (const part of parts) {
        this.#setTranslation(
          part.node,
          part.original,
          part === target ? translated : ""
        );
      }
    }
    #translateLabel(parent, original, label) {
      if (parent.matches(".modal-card-title") && parent.closest(".modal")?.querySelector('form[id^="sheet_form_edit_deck_sheet_inner_"]')) {
        return translateDeckSheetEditTitle(original);
      }
      if (Object.hasOwn(deckSheetRoles, label) && parent.matches(
        'select[name="deck_sheet[public_role]"] option, select[name="deck_sheet[group_role]"] option'
      )) {
        return replacePreservingWhitespace(original, deckSheetRoles[label]);
      }
      if (Object.hasOwn(matchFormLabels, label) && parent.closest("form#match-new-form")) {
        return replacePreservingWhitespace(original, matchFormLabels[label]);
      }
      const translated = translateText(original, this.#resources.dictionary);
      if (translated !== original) return translated;
      const summaryId = parent.parentElement?.id;
      if (summaryId === "deck_summary_climbing_speed")
        return translateClimbingSpeedValue(original);
      if (summaryId === "deck_summary_duration" || parent.closest("#deck_stats_container table") && ["duration", "时长"].includes(
        parent.nextElementSibling?.textContent?.trim() ?? ""
      )) {
        const duration = translateDurationValue(original);
        if (duration !== original) return duration;
      }
      const countryCode = getCountryCodeFromElement(parent);
      return countryCode ? translateCountryOption(original, countryCode) : original;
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
      if ((attribute === "alt" || attribute === "title" || attribute === "aria-label") && isUserName(element)) {
        return value;
      }
      const resources = this.#resources;
      if (attribute === "alt") {
        if (element.tagName === "IMG" && element.getAttribute("src") === `/images/icons/${value}.png` && Object.hasOwn(classIconNames, value)) {
          return resources.dictionary[classIconNames[value]] ?? value;
        }
        const href = getCardHref(element);
        if (href)
          return translateCardTextByHref(value, href, resources.cardNamesByDbfId);
      }
      if (attribute === "title" || attribute === "aria-label") {
        const href = getCardHref(element);
        if (href && !element.closest(controlSelector)) {
          return translateCardLabelByHref(
            value,
            href,
            resources.cardNamesByDbfId,
            resources.dictionary,
            resources.cardDictionary
          );
        }
        if (attribute === "aria-label" && element.matches('a[href^="https://www.twitch.tv/"]')) {
          const channel = translateTwitchChannelLabel(value);
          if (channel !== value) return channel;
        }
      }
      return translateText(value, resources.dictionary);
    }
    #restoreElementAttributes(element) {
      const translations = this.#translatedAttributes.get(element);
      if (!translations) return;
      this.#translatedAttributes.delete(element);
      for (const [attribute, translation] of translations) {
        if (element.getAttribute(attribute) === translation.translated) {
          element.setAttribute(attribute, translation.original);
        }
      }
    }
  };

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
    const candidates = new Set(nodes);
    return [...candidates].filter((node) => {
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
    const translator = new PageTranslator(createTranslationResources(dictionary));
    const updateDeckClassIcons = createDeckClassIconUpdater();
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
    const clearCopyFeedback = installDeckCopyButtonTranslation(
      () => isEnabled,
      (text) => GM_setClipboard(text)
    );
    function translateRoot(root) {
      translator.translate(root);
      if (appliedCardLocalization) {
        localizeCardImages(root, appliedCardLocalization.renderIdsByDbfId);
      }
    }
    function translatePage() {
      if (!isEnabled || !document.documentElement) return;
      document.documentElement.lang = "zh-CN";
      updateDeckClassIcons(true);
      translateRoot(document.documentElement);
    }
    function restorePage() {
      clearCopyFeedback();
      translator.restore(document.documentElement);
      restoreCardImages(document.documentElement);
    }
    function toggleTranslation() {
      isEnabled = !isEnabled;
      localStorage.setItem(storageKey, String(isEnabled));
      if (isEnabled) {
        translatePage();
      } else if (document.documentElement) {
        updateDeckClassIcons(false);
        restorePage();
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
          void refreshCardTranslations();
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
    function applyCardTranslations(cards) {
      if (appliedCardLocalization === cards || appliedCardLocalization && cards.source === "stale-cache")
        return;
      if (appliedCardLocalization && isEnabled && document.documentElement) {
        restorePage();
      }
      translator.replaceResources(createTranslationResources(dictionary, cards));
      appliedCardLocalization = cards;
      translatePage();
      registerCardUpdateMenu();
      console.info(
        `[HSGuru 中文助手] 已加载 ${Object.keys(cards.dictionary).length} 条卡牌翻译。`
      );
    }
    function logCardLoadError(error) {
      console.warn("[HSGuru 中文助手] 卡牌翻译数据加载失败。", error);
    }
    async function refreshCardTranslations() {
      if (isCardUpdateInProgress) return;
      isCardUpdateInProgress = true;
      try {
        showCardUpdateNotice("正在更新卡牌翻译数据…", "loading");
        const cards = await loadCardLocalization(true);
        applyCardTranslations(cards);
        if (cards.source !== "network") {
          showCardUpdateNotice(
            appliedCardLocalization?.source === "network" ? "更新失败，已保留当前卡牌翻译" : "更新失败，已继续使用原有缓存",
            "error"
          );
          return;
        }
        const cardCount = Object.keys(cards.namesByDbfId).length;
        showCardUpdateNotice(
          `卡牌翻译数据已更新（${cardCount.toLocaleString("zh-CN")} 张）`,
          "success"
        );
      } catch (error) {
        showCardUpdateNotice("卡牌翻译数据更新失败，请稍后重试", "error");
        logCardLoadError(error);
      } finally {
        isCardUpdateInProgress = false;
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
      let detailId = getCardDbfIdFromHref(window.location.pathname);
      const observer = new MutationObserver((mutations) => {
        if (!isEnabled) return;
        updateDeckClassIcons(true);
        const candidates = [];
        const nextDetailId = getCardDbfIdFromHref(window.location.pathname);
        if (detailId !== nextDetailId) {
          detailId = nextDetailId;
          const main = document.querySelector("main");
          if (main) {
            translator.restore(main);
            candidates.push(main);
          }
        }
        for (const mutation of mutations) {
          if (mutation.attributeName === "href") {
            const link = mutation.target;
            if (!(link instanceof Element) || link.tagName !== "A") continue;
            const previous = getCardDbfIdFromHref(mutation.oldValue ?? "");
            const current = getCardDbfIdFromHref(link.getAttribute("href") ?? "");
            if (previous === current) continue;
            translator.restore(link);
            link.parentElement?.querySelectorAll(`:scope > ${compactPreviewSelector}`).forEach((preview) => candidates.push(preview));
          }
          if (mutation.type === "characterData" || mutation.type === "attributes" || mutation.type === "childList" && mutation.removedNodes.length > 0) {
            candidates.push(mutation.target);
          }
          for (const node of mutation.addedNodes) candidates.push(node);
        }
        const roots = findOutermostNodes(
          candidates,
          (node) => node.parentNode
        );
        for (const root of roots) translateRoot(root);
      });
      observer.observe(document.documentElement, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: [...translatableAttributes, "src", "href", "card_id"]
      });
      registerMenus();
      void loadCardLocalization().then(applyCardTranslations).catch(logCardLoadError);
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
