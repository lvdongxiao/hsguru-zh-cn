import { translateDeckNameWithoutRunes } from './i18n/deck-names.ts';

interface ClipboardWriter {
  writeText(text: string): Promise<void>;
}

type ClipboardSetter = (text: string) => void;

const deckCodePattern = /^[A-Za-z0-9+/]{40,}={0,2}$/gm;
const deckFooterPattern =
  /(\n[ \t]*###[ \t]+)You can view this deck at(?=[ \t]+https:\/\/(?:www\.)?hsguru\.com\/(?:deck\/\d+|deckviewer)(?:[?#]\S*)?\s*$)/;
const deckLinkLabel = '查看套牌：';

/** 翻译套牌名和末尾的 HSGuru 链接说明，保留代码、网址和原有换行。 */
export function translateCopiedDeckText(source: string): string {
  if (source.match(deckCodePattern)?.length !== 1) return source;

  const translated = source.replace(
    /^(\uFEFF?[ \t]*###[ \t]+)(.*?)([ \t]*)(\r?)$/m,
    (_line, prefix: string, deckName: string, trailing: string, cr: string) =>
      `${prefix}${translateDeckNameWithoutRunes(deckName)}${trailing}${cr}`,
  );
  return translated.replace(deckFooterPattern, '$1' + deckLinkLabel);
}

export function createHsguruDeckCopyText(
  deckName: string,
  deckCode: string,
  deckUrl: string,
): string {
  return [
    `### ${translateDeckNameWithoutRunes(deckName)}`,
    deckCode,
    `### ${deckLinkLabel} ${deckUrl}`,
  ].join('\n');
}

function extractDeckCode(heading: Element): string | undefined {
  // 按文本节点查找，避免无空格相邻的“DK”和套牌代码被连成一个匹配。
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const matches: string[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) {
    matches.push(...(node.textContent?.trim().match(deckCodePattern) ?? []));
  }
  return matches.length === 1 ? matches[0] : undefined;
}

function findDeckHeading(trigger: HTMLElement): Element | undefined {
  const heading = trigger.closest('h2');
  if (heading) return heading;
  // 有多个标题时交给网站处理。
  const container = trigger.closest('.decklist-info, tr');
  const headings = container
    ? container.querySelectorAll('h2')
    : trigger.parentElement?.querySelectorAll(':scope > h2');
  return headings?.length === 1 ? headings[0] : undefined;
}

function getDeckUrl(heading: Element): string | undefined {
  const currentUrl = new URL(window.location.href);
  const deckLink =
    heading.querySelector<HTMLAnchorElement>('a[href*="/deck/"]');
  const candidate = new URL(deckLink?.href ?? currentUrl.href, currentUrl.href);
  if (!/^\/deck\/\d+/.test(candidate.pathname)) return undefined;
  return `${candidate.origin}${candidate.pathname}`;
}

function showCopiedFeedback(
  button: HTMLElement,
  onFinish: () => void,
): () => void {
  const originalLabel = button.getAttribute('aria-label');
  const originalBalloonPosition = button.getAttribute('data-balloon-pos');
  let restored = false;
  // HSGuru 会用 aria-label 生成悬停提示。复制后暂时隐藏气泡，
  // 等鼠标离开再恢复，避免“复制”气泡一直停留。
  button.setAttribute('aria-label', '已复制');
  button.removeAttribute('data-balloon-pos');

  const restoreLabel = () => {
    if (restored) return;
    restored = true;
    button.removeEventListener('pointerleave', restoreAfterPointerExit);
    if (button.getAttribute('aria-label') === '已复制') {
      if (originalLabel === null) button.removeAttribute('aria-label');
      else button.setAttribute('aria-label', originalLabel);
    }
    if (
      originalBalloonPosition !== null &&
      !button.hasAttribute('data-balloon-pos')
    ) {
      button.setAttribute('data-balloon-pos', originalBalloonPosition);
    }
    if (!badge.isConnected) onFinish();
  };
  const restoreAfterPointerExit = () => {
    // HSGuru 的气泡同时响应 hover 和 focus。先清除点击留下的焦点，
    // 再等待浏览器完成鼠标离开状态，避免恢复属性时闪现“复制”。
    button.blur();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(restoreLabel);
    });
  };
  button.addEventListener('pointerleave', restoreAfterPointerExit, {
    once: true,
  });

  const badge = document.createElement('span');
  badge.dataset.hsguruZhCopyFeedback = '';
  badge.setAttribute('role', 'status');
  badge.setAttribute('aria-live', 'polite');
  badge.textContent = '已复制';

  const rect = button.getBoundingClientRect();
  Object.assign(badge.style, {
    position: 'fixed',
    zIndex: '2147483647',
    left: `${rect.left + rect.width / 2}px`,
    top: `${rect.top > 44 ? rect.top - 36 : rect.bottom + 8}px`,
    transform: 'translateX(-50%)',
    padding: '6px 12px',
    border: '0',
    borderRadius: '2px',
    background: 'rgb(16 16 16 / 95%)',
    color: '#ffffff',
    fontSize: '12px',
    lineHeight: '1.2',
    boxShadow: 'none',
    pointerEvents: 'none',
    opacity: '0',
    transition: 'opacity 180ms ease-out 180ms',
  });
  document.body.append(badge);
  window.requestAnimationFrame(() => {
    badge.style.opacity = '1';
  });

  const timer = window.setTimeout(() => {
    badge.style.opacity = '0';
    if (!restored && !button.matches(':hover')) restoreAfterPointerExit();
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

/** 直接接管 HSGuru 的套牌复制按钮，避免站点的英文写入覆盖翻译结果。 */
export function installDeckCopyButtonTranslation(
  isEnabled: () => boolean,
  setClipboard: ClipboardSetter,
): () => void {
  let feedback: { button: HTMLElement; clear: () => void } | undefined;

  function copy(event: Event, button: HTMLElement, text: string): void {
    event.preventDefault();
    event.stopImmediatePropagation();
    setClipboard(text);
    feedback?.clear();
    const clear = showCopiedFeedback(button, () => {
      if (feedback?.clear === clear) feedback = undefined;
    });
    feedback = { button, clear };
  }

  document.addEventListener(
    'click',
    (event) => {
      if (!isEnabled() || !(event.target instanceof Element)) return;
      if (event.target.closest('[data-clipboard-target]')) return;

      // 牌组查看器通过 ClipboardJS 提供完整套牌文本。
      const clipboardTrigger = event.target.closest<HTMLElement>(
        '[data-clipboard-text]',
      );
      if (clipboardTrigger) {
        const clipboardText =
          clipboardTrigger.getAttribute('data-clipboard-text') ?? '';
        const translated = translateCopiedDeckText(clipboardText);
        if (translated !== clipboardText)
          copy(event, clipboardTrigger, translated);
        return;
      }

      const button = event.target.closest<HTMLButtonElement>('button');
      if (!button) return;
      const label =
        button.getAttribute('aria-label')?.trim() || button.textContent?.trim();
      if (button !== feedback?.button && label !== 'Copy' && label !== '复制')
        return;

      const heading = findDeckHeading(button);
      if (!heading) return;
      const deckName = heading
        .querySelector<HTMLAnchorElement>(
          'a[href*="/deck/"], a[href*="/archetype/"]',
        )
        ?.textContent?.trim();
      const deckCode = extractDeckCode(heading);
      const deckUrl = getDeckUrl(heading);
      if (!deckName || !deckCode || !deckUrl) return;

      copy(
        event,
        button,
        createHsguruDeckCopyText(deckName, deckCode, deckUrl),
      );
    },
    { capture: true },
  );

  return () => {
    feedback?.clear();
    feedback = undefined;
  };
}

/** 包装网页剪贴板写入，让 HSGuru 原有的复制按钮继续工作。 */
export function installDeckClipboardTranslation(
  clipboard: ClipboardWriter | undefined,
  isEnabled: () => boolean,
): boolean {
  if (!clipboard || typeof clipboard.writeText !== 'function') return false;

  const prototype = Object.getPrototypeOf(clipboard) as
    ClipboardWriter | undefined;
  // 浏览器的 Clipboard 实例通常不允许添加自有方法；
  // 站点也可能每次重新读取 navigator.clipboard。因此优先包装原型方法。
  const target =
    prototype && typeof prototype.writeText === 'function'
      ? prototype
      : clipboard;
  const originalWriteText = target.writeText;
  const translatedWriteText = function (
    this: ClipboardWriter,
    text: string,
  ): Promise<void> {
    return originalWriteText.call(
      this,
      isEnabled() ? translateCopiedDeckText(text) : text,
    );
  };

  try {
    Object.defineProperty(target, 'writeText', {
      configurable: true,
      writable: true,
      value: translatedWriteText,
    });
    return true;
  } catch {
    return false;
  }
}
