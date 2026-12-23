import { localizeCardImages, restoreCardImages } from './card-images';
import {
  installChartLabelTranslation,
  nudgeHsguruCharts,
  redrawHsguruCharts,
} from './chart-labels';
import {
  installDeckClipboardTranslation,
  installDeckCopyButtonTranslation,
} from './clipboard';
import {
  loadCardLocalization,
  type CardLocalization,
} from './data/card-dictionary';
import { createDeckClassIconUpdater } from './deck-class-icons';
import { dictionary } from './i18n/dictionary';
import { PageTranslator, translatableAttributes } from './i18n/page-translator';
import { createTranslationResources } from './i18n/resources';
import { findOutermostNodes } from './mutation-roots';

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
  let translationResources = createTranslationResources(dictionary);
  const translator = new PageTranslator(translationResources);
  const updateDeckClassIcons = createDeckClassIconUpdater();
  let cardRenderIdsByDbfId: Readonly<Record<string, string>> = {};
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
  installDeckCopyButtonTranslation(
    () => isEnabled,
    (text) => GM_setClipboard(text),
  );

  function translatePage(): void {
    if (!isEnabled || !document.documentElement) return;
    document.documentElement.lang = 'zh-CN';
    updateDeckClassIcons(true);
    translator.translate(document.documentElement);
    localizeCardImages(document.documentElement, cardRenderIdsByDbfId);
  }

  function toggleTranslation(): void {
    isEnabled = !isEnabled;
    localStorage.setItem(storageKey, String(isEnabled));

    if (isEnabled) {
      translatePage();
    } else if (document.documentElement) {
      updateDeckClassIcons(false);
      translator.restore(document.documentElement);
      restoreCardImages(document.documentElement);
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
        void updateCardTranslations(true);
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

  async function updateCardTranslations(forceRefresh = false): Promise<void> {
    if (forceRefresh && isCardUpdateInProgress) return;
    if (forceRefresh) {
      isCardUpdateInProgress = true;
      showCardUpdateNotice('正在更新卡牌翻译数据…', 'loading');
    }

    try {
      const cardLocalization = await loadCardLocalization(forceRefresh);
      // 同一网络任务可能被启动加载和菜单更新共同等待，只应用一次结果。
      if (appliedCardLocalization !== cardLocalization) {
        // 首次加载前页面只使用界面词典，无需多做一次整页恢复。
        // 后续刷新则先恢复旧资源生成的内容，避免残留旧译文和旧卡图。
        if (appliedCardLocalization && isEnabled && document.documentElement) {
          translator.restore(document.documentElement);
          restoreCardImages(document.documentElement);
        }
        translationResources = createTranslationResources(
          dictionary,
          cardLocalization,
        );
        translator.replaceResources(translationResources);
        cardRenderIdsByDbfId = cardLocalization.renderIdsByDbfId;
        appliedCardLocalization = cardLocalization;
        translatePage();
        registerCardUpdateMenu();
        console.info(
          `[HSGuru 中文助手] 已加载 ${Object.keys(cardLocalization.dictionary).length} 条卡牌翻译。`,
        );
      }

      if (forceRefresh) {
        if (cardLocalization.source === 'network') {
          const cardCount = Object.keys(cardLocalization.namesByDbfId).length;
          showCardUpdateNotice(
            `卡牌翻译数据已更新（${cardCount.toLocaleString('zh-CN')} 张）`,
            'success',
          );
        } else {
          showCardUpdateNotice('更新失败，已继续使用原有缓存', 'error');
        }
      }
    } catch (error) {
      if (forceRefresh) {
        showCardUpdateNotice('卡牌翻译数据更新失败，请稍后重试', 'error');
      }
      console.warn('[HSGuru 中文助手] 卡牌翻译数据加载失败。', error);
    } finally {
      if (forceRefresh) isCardUpdateInProgress = false;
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

    const observer = new MutationObserver((mutations) => {
      if (!isEnabled) return;
      updateDeckClassIcons(true);

      const candidates: Node[] = [];
      for (const mutation of mutations) {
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
      attributeFilter: [...translatableAttributes, 'src'],
    });

    registerMenus();
    void updateCardTranslations();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
}
