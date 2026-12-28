import { classEmblems } from './data/class-emblems.ts';
import { createDeckIconTooltip } from './deck-icon-tooltip.ts';
import { classIconNames, dictionary } from './i18n/dictionary.ts';
import { lookupTranslation } from './i18n/lookup.ts';

// 套牌网格和详情页共用标题栏末端的 .level-right。表格复用已有职业图片。
const grid = 'main .decklist-info:not(.dust-bar)';
const right = '> .level:has(> .deck-text > .deck-title) > .level-right';
const figure =
  'main td .tw-flex:has(> div > button[data-clipboard-text]) > figure.image';
const classImage = (name: string) => `img[src="/images/icons/${name}.png"]`;

const emblems = Object.entries(classEmblems).map(([name, url]) => ({
  gridHost: `${grid}.${name} ${right}`,
  tableImage: `${figure} > ${classImage(name)}`,
  title: lookupTranslation(dictionary, classIconNames[name]),
  url,
}));

function deckClassStyles(): string {
  const names = Object.keys(classEmblems);
  const images = `:is(${names.map(classImage).join(', ')})`;
  const rules = emblems.map(
    ({ gridHost, tableImage, url }) => `
    ${gridHost}::after,
    ${tableImage} {
      --hsguru-zh-emblem: url("${url}");
    }`,
  );

  // 伪元素用背景图，避免原图按固有尺寸溢出标题栏。
  return `
    ${rules.join('\n')}
    ${grid}:is(.${names.join(', .')}) ${right}::after {
      content: "";
      background: var(--hsguru-zh-emblem) center / contain no-repeat;
      display: block;
      width: 22px;
      height: 22px;
      margin-inline: 1px;
      pointer-events: none;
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
    }
  `;
}

/** LiveView 在首页、套牌类型页、套牌列表和详情页间跳转时复用样式。 */
export function createDeckClassIconUpdater() {
  let style: HTMLStyleElement | undefined;
  const updateTooltip = createDeckIconTooltip((target) => {
    if (
      !style?.isConnected ||
      !target.matches('.level-right, figure.image > img')
    )
      return;
    return emblems.find(({ gridHost, tableImage }) =>
      target.matches(target.tagName === 'IMG' ? tableImage : gridHost),
    )?.title;
  });

  return (enabled: boolean) => {
    const { pathname } = window.location;
    const showEmblems =
      pathname === '/' ||
      /^\/(?:decks|deck\/\d+|archetype\/[^/]+)\/?$/.test(pathname);
    if (!enabled || !showEmblems) {
      style?.remove();
      style = undefined;
    } else if (!style?.isConnected) {
      style = document.createElement('style');
      style.setAttribute('data-hsguru-zh-deck-classes', '');
      style.textContent = deckClassStyles();
      document.head.append(style);
    }
    // 收藏和筛选项中也会出现符文，提示不能随职业徽记一起限制到套牌页。
    updateTooltip(enabled);
  };
}
