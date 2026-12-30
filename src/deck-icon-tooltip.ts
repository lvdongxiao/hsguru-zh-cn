import { runeIconSelector } from './i18n/rune-icons.ts';

/** 徽记和整组符文共用一个提示框，放在标题栏外，避免被 overflow: hidden 裁剪。 */
export function createDeckIconTooltip(
  classLabel: (icon: Element) => string | undefined,
) {
  const tip = document.createElement('div');
  tip.setAttribute('role', 'tooltip');
  tip.setAttribute('data-hsguru-zh-icon-tooltip', '');
  tip.style.cssText = `
    position: fixed; top: 0; left: 0; z-index: 2147483647; pointer-events: none; user-select: none;
    box-sizing: border-box; width: max-content; max-width: calc(100vw - 16px);
    padding: 5px 9px; border-radius: 6px; background: #182131; color: white;
    font: 500 13px/18px system-ui, sans-serif; text-align: center;
    box-shadow: 0 2px 8px #0004, inset 0 0 0 1px #ffffff24;
  `;

  let listening = false;
  let active:
    | {
        icon: Element;
        label: string;
        timer: ReturnType<typeof setTimeout>;
        originalTitle: string | null;
      }
    | undefined;

  const classObserver = new MutationObserver(checkActive);

  function checkActive() {
    if (
      active &&
      (!active.icon.isConnected || labelFor(active.icon) !== active.label)
    ) {
      hide();
    }
  }

  function hide() {
    if (!active) return;
    const { icon, originalTitle, timer } = active;
    active = undefined;
    classObserver.disconnect();
    clearTimeout(timer);
    tip.hidden = true;
    if (icon.getAttribute('title') !== '') return;
    if (originalTitle === null) icon.removeAttribute('title');
    else if (originalTitle) icon.setAttribute('title', originalTitle);
  }

  function labelFor(icon: Element) {
    return icon.matches(runeIconSelector)
      ? icon.getAttribute('aria-label')
      : classLabel(icon);
  }

  function show({ target }: MouseEvent) {
    if (!(target instanceof Element)) return;
    const icon = target.closest(runeIconSelector) ?? target;
    if (icon === active?.icon) return;
    hide();
    const label = labelFor(icon);
    if (!label) return;
    // 暂时屏蔽站点自身及父级的原生提示，避免重复弹出。
    const originalTitle = icon.getAttribute('title');
    if (originalTitle !== '' && icon.closest('[title]'))
      icon.setAttribute('title', '');
    const timer = setTimeout(() => {
      if (!icon.isConnected || labelFor(icon) !== label) return hide();
      const rect = icon.getBoundingClientRect();
      tip.textContent = label;
      tip.hidden = false;
      if (!tip.isConnected) document.body.append(tip);
      const { width, height } = tip.getBoundingClientRect();
      // 查看器右侧还包含移除按钮，提示对准左侧的方形徽记。
      const anchorWidth = icon.matches('.level-right:has(> button.delete)')
        ? rect.height
        : rect.width;
      const center = rect.left + (anchorWidth - width) / 2;
      const gap = 6;
      const above = rect.top - height - gap;
      const top = above >= gap ? above : rect.bottom + gap;
      tip.style.left = `${Math.max(8, Math.min(center, window.innerWidth - width - 8))}px`;
      tip.style.top = `${Math.max(gap, Math.min(top, window.innerHeight - height - gap))}px`;
    }, 150);
    active = { icon, label, timer, originalTitle };
    // LiveView 可只替换网格职业类名。仅观察当前徽记，避免全页监听 class。
    if (icon.matches('.level-right')) {
      const grid = icon.closest('.decklist-info');
      if (grid) classObserver.observe(grid, { attributeFilter: ['class'] });
    }
  }

  function leave({ relatedTarget }: MouseEvent) {
    if (
      relatedTarget instanceof Element &&
      active?.icon.contains(relatedTarget)
    )
      return;
    hide();
  }

  return (enabled: boolean) => {
    if (enabled) checkActive();
    else hide();
    if (enabled === listening) return;
    listening = enabled;
    if (enabled) {
      document.addEventListener('mouseover', show, true);
      document.addEventListener('mouseout', leave, true);
      document.addEventListener('scroll', hide, true);
      window.addEventListener('resize', hide);
    } else {
      document.removeEventListener('mouseover', show, true);
      document.removeEventListener('mouseout', leave, true);
      document.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
      tip.remove();
    }
  };
}
