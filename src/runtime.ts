import {
  compactPreviewSelector,
  localizeCardImages,
  restoreCardImages,
} from './card-images.ts';
import {
  installChartLabelTranslation,
  nudgeHsguruCharts,
  redrawHsguruCharts,
} from './chart-labels.ts';
import {
  installDeckClipboardTranslation,
  installDeckCopyButtonTranslation,
} from './clipboard.ts';
import {
  loadCardLocalization,
  type CardLocalization,
} from './data/card-dictionary.ts';
import { getCardDbfIdFromHref } from './data/card-id.ts';
import { createDeckClassIconUpdater } from './deck-class-icons.ts';
import { dictionary } from './i18n/dictionary.ts';
import {
  PageTranslator,
  translatableAttributes,
} from './i18n/page-translator.ts';
import { createTranslationResources } from './i18n/resources.ts';
import { findOutermostNodes } from './mutation-roots.ts';

const storageKey = 'hsguru-zh-cn:enabled';

function cardUpdateMenuLabel(updatedAt?: number): string {
  const label = '🔄 更新卡牌翻译数据';
  if (!updatedAt || updatedAt > Date.now()) return label;

  // 使用浏览器的本地日期，避免午夜附近的拉取时间被换算成另一天。
  const date = new Date(updatedAt);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${label}（拉取于 ${date.getFullYear()}-${month}-${day}）`;
}

/** 安装用户脚本运行时。模块导入本身不会修改页面或浏览器原型。 */
export function installHsguruZhCn(): void {
  const translator = new PageTranslator(createTranslationResources(dictionary));
  const updateDeckClassIcons = createDeckClassIconUpdater();
  let appliedCardLocalization: CardLocalization | undefined;
  let isEnabled = localStorage.getItem(storageKey) !== 'false';
  const originalDocumentLanguage = document.documentElement?.lang || 'en';

  installChartLabelTranslation(
    unsafeWindow.CanvasRenderingContext2D?.prototype,
    dictionary,
    () => isEnabled,
  );

  let translationMenuId: number | undefined;
  let updateCardsMenuId: number | undefined;
  let isCardUpdateInProgress = false;
  let isClipboardTranslationInstalled = installDeckClipboardTranslation(
    unsafeWindow.navigator.clipboard,
    () => isEnabled,
  );
  const clearCopyFeedback = installDeckCopyButtonTranslation(
    () => isEnabled,
    (text) => GM_setClipboard(text),
  );

  function translateRoot(root: Node): void {
    translator.translate(root);
    if (appliedCardLocalization) {
      localizeCardImages(root, appliedCardLocalization.renderIdsByDbfId);
    }
  }

  function translatePage(): void {
    if (!isEnabled || !document.documentElement) return;
    document.documentElement.lang = 'zh-CN';
    updateDeckClassIcons(true);
    translateRoot(document.documentElement);
  }

  function restorePage(): void {
    clearCopyFeedback();
    translator.restore(document.documentElement);
    restoreCardImages(document.documentElement);
  }

  function toggleTranslation(): void {
    isEnabled = !isEnabled;
    localStorage.setItem(storageKey, String(isEnabled));

    if (isEnabled) {
      translatePage();
    } else if (document.documentElement) {
      updateDeckClassIcons(false);
      restorePage();
      document.documentElement.lang = originalDocumentLanguage;
    }

    // Chart.js 的内容绘制在 Canvas 中，切换语言后直接更新当前图表实例。
    const liveSocket = (
      unsafeWindow as typeof window & { liveSocket?: unknown }
    ).liveSocket;
    unsafeWindow.requestAnimationFrame(() => {
      if (redrawHsguruCharts(document, liveSocket) > 0) return;
      nudgeHsguruCharts(document, (restore) => {
        unsafeWindow.setTimeout(restore, 50);
      });
    });

    registerMenus();
  }

  function registerMenus(): void {
    if (translationMenuId !== undefined) {
      GM_unregisterMenuCommand(translationMenuId);
    }
    translationMenuId = GM_registerMenuCommand(
      isEnabled ? '🌐 切换为英文' : '🌐 切换为中文',
      toggleTranslation,
    );
    registerCardUpdateMenu();
  }

  function registerCardUpdateMenu(): void {
    if (updateCardsMenuId !== undefined) {
      GM_unregisterMenuCommand(updateCardsMenuId);
    }
    updateCardsMenuId = GM_registerMenuCommand(
      cardUpdateMenuLabel(appliedCardLocalization?.updatedAt),
      () => {
        void refreshCardTranslations();
      },
    );
  }

  function showCardUpdateNotice(
    message: string,
    type: 'loading' | 'success' | 'error',
  ): void {
    document.querySelector('[data-hsguru-zh-card-update-notice]')?.remove();

    const notice = document.createElement('div');
    notice.dataset.hsguruZhCardUpdateNotice = '';
    notice.setAttribute('role', type === 'error' ? 'alert' : 'status');
    notice.setAttribute('aria-live', 'polite');
    notice.textContent = message;

    const backgrounds = {
      loading: 'rgb(30 35 35 / 96%)',
      success: 'rgb(35 75 57 / 96%)',
      error: 'rgb(112 45 45 / 96%)',
    } as const;
    Object.assign(notice.style, {
      position: 'fixed',
      zIndex: '2147483647',
      top: '16px',
      right: '16px',
      maxWidth: '360px',
      padding: '10px 14px',
      border: '1px solid rgb(255 255 255 / 18%)',
      borderRadius: '4px',
      background: backgrounds[type],
      color: '#ffffff',
      fontSize: '14px',
      lineHeight: '1.4',
      boxShadow: '0 4px 16px rgb(0 0 0 / 30%)',
      pointerEvents: 'none',
    });
    (document.body ?? document.documentElement).append(notice);

    if (type !== 'loading') {
      window.setTimeout(() => notice.remove(), 3200);
    }
  }

  function applyCardTranslations(cards: CardLocalization): void {
    // 启动和手动更新可能共享一次下载。失败时也不能用旧缓存覆盖内存中的新数据。
    if (
      appliedCardLocalization === cards ||
      (appliedCardLocalization && cards.source === 'stale-cache')
    )
      return;

    if (appliedCardLocalization && isEnabled && document.documentElement) {
      restorePage();
    }
    translator.replaceResources(createTranslationResources(dictionary, cards));
    appliedCardLocalization = cards;
    translatePage();
    registerCardUpdateMenu();
    console.info(
      `[HSGuru 中文助手] 已加载 ${Object.keys(cards.dictionary).length} 条卡牌翻译。`,
    );
  }

  function logCardLoadError(error: unknown): void {
    console.warn('[HSGuru 中文助手] 卡牌翻译数据加载失败。', error);
  }

  async function refreshCardTranslations(): Promise<void> {
    if (isCardUpdateInProgress) return;
    isCardUpdateInProgress = true;
    try {
      showCardUpdateNotice('正在更新卡牌翻译数据…', 'loading');
      const cards = await loadCardLocalization(true);
      applyCardTranslations(cards);
      if (cards.source !== 'network') {
        showCardUpdateNotice(
          appliedCardLocalization?.source === 'network'
            ? '更新失败，已保留当前卡牌翻译'
            : '更新失败，已继续使用原有缓存',
          'error',
        );
        return;
      }
      const cardCount = Object.keys(cards.namesByDbfId).length;
      showCardUpdateNotice(
        `卡牌翻译数据已更新（${cardCount.toLocaleString('zh-CN')} 张）`,
        'success',
      );
    } catch (error) {
      showCardUpdateNotice('卡牌翻译数据更新失败，请稍后重试', 'error');
      logCardLoadError(error);
    } finally {
      isCardUpdateInProgress = false;
    }
  }

  function start(): void {
    if (!isClipboardTranslationInstalled) {
      isClipboardTranslationInstalled = installDeckClipboardTranslation(
        unsafeWindow.navigator.clipboard,
        () => isEnabled,
      );
    }
    translatePage();

    let detailId = getCardDbfIdFromHref(window.location.pathname);
    const observer = new MutationObserver((mutations) => {
      if (!isEnabled) return;
      updateDeckClassIcons(true);

      const candidates: Node[] = [];
      const nextDetailId = getCardDbfIdFromHref(window.location.pathname);
      if (detailId !== nextDetailId) {
        detailId = nextDetailId;
        const main = document.querySelector('main');
        if (main) {
          translator.restore(main);
          candidates.push(main);
        }
      }
      for (const mutation of mutations) {
        if (mutation.attributeName === 'href') {
          const link = mutation.target;
          if (!(link instanceof Element) || link.tagName !== 'A') continue;
          const previous = getCardDbfIdFromHref(mutation.oldValue ?? '');
          const current = getCardDbfIdFromHref(link.getAttribute('href') ?? '');
          if (previous === current) continue;
          // 链接变了，复用的文字、提示和卡图可能都没变。
          translator.restore(link);
          link.parentElement
            ?.querySelectorAll(`:scope > ${compactPreviewSelector}`)
            .forEach((preview) => candidates.push(preview));
        }
        if (
          mutation.type === 'characterData' ||
          mutation.type === 'attributes' ||
          (mutation.type === 'childList' && mutation.removedNodes.length > 0)
        ) {
          candidates.push(mutation.target);
        }
        for (const node of mutation.addedNodes) candidates.push(node);
      }

      const roots = findOutermostNodes(
        candidates,
        (node) => node.parentNode as Node | null,
      );
      for (const root of roots) translateRoot(root);
    });

    observer.observe(document.documentElement, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: [...translatableAttributes, 'src', 'href', 'card_id'],
    });

    registerMenus();
    void loadCardLocalization()
      .then(applyCardTranslations)
      .catch(logCardLoadError);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}
