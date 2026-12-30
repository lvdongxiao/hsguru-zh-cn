import { classEmblems } from './data/class-emblems.ts';
import { createDeckIconTooltip } from './deck-icon-tooltip.ts';
import { classIconNames, dictionary } from './i18n/dictionary.ts';
import { lookupTranslation } from './i18n/lookup.ts';

// 纵向查看器和网格共用标题栏。横向查看器和表格复用已有职业图片。
const grid = 'main .decklist-info:not(.dust-bar)';
const right = '> .level:has(> .deck-text > .deck-title) > .level-right';
const removeDeck = 'button.delete[phx-click="delete"]';
const horizontalRow = `.tw-flex:has(> ${removeDeck}) > .tw-flex`;
const figure = `main :is(td .tw-flex, ${horizontalRow}):has(> div > button[data-clipboard-text]) > figure.image`;
const classImage = (name: string) => `img[src="/images/icons/${name}.png"]`;

const emblems = Object.entries(classEmblems).map(([name, url]) => ({
  gridHost: `${grid}.${name} ${right}`,
  classImageSelector: `${figure} > ${classImage(name)}`,
  title: lookupTranslation(dictionary, classIconNames[name]),
  url,
}));

function deckClassStyles(): string {
  const names = Object.keys(classEmblems);
  const images = `:is(${names.map(classImage).join(', ')})`;
  const knownGrid = `${grid}:is(.${names.join(', .')})`;
  const viewerLevel = `${knownGrid} > .level:has(> .level-right > ${removeDeck})`;
  const rules = emblems.map(
    ({ gridHost, classImageSelector, url }) => `
    ${gridHost}::after,
    ${classImageSelector} {
      --hsguru-zh-emblem: url("${url}");
    }`,
  );

  // 伪元素用背景图，避免原图按固有尺寸溢出标题栏。
  return `
    ${rules.join('\n')}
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

/** LiveView 在各套牌页面间跳转时复用样式。 */
export function createDeckClassIconUpdater() {
  let style: HTMLStyleElement | undefined;
  const updateTooltip = createDeckIconTooltip((target) => {
    if (
      !style?.isConnected ||
      !target.matches('.level-right, figure.image > img')
    )
      return;
    return emblems.find(({ gridHost, classImageSelector }) =>
      target.matches(target.tagName === 'IMG' ? classImageSelector : gridHost),
    )?.title;
  });

  return (enabled: boolean) => {
    const { pathname } = window.location;
    const showEmblems =
      pathname === '/' ||
      /^\/(?:decks|deckviewer|deck\/\d+|archetype\/[^/]+)\/?$/.test(pathname);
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
