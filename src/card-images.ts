import { getCardDbfIdFromHref } from './data/card-id.ts';

const renderBaseUrl =
  'https://art.hearthstonejson.com/v1/render/latest/zhCN/512x';

const originalSourceAttribute = 'data-hsguru-zh-original-card-src';
const localizedSourceAttribute = 'data-hsguru-zh-localized-card-src';
const originalBackgroundAttribute =
  'data-hsguru-zh-original-card-background-image';
const localizedBackgroundAttribute =
  'data-hsguru-zh-localized-card-background-image';
const localizedImageSelector = `img[${localizedSourceAttribute}]`;
const localizedPreviewSelector = `[${localizedBackgroundAttribute}]`;
export const compactPreviewSelector = '[id^="compact-card-preview-"]';
const imageSelector = `[card_id] img, a[href*="/card/"] img, ${localizedImageSelector}`;
const hoverPreviewSelector = `.decklist-card-image, ${compactPreviewSelector}, ${localizedPreviewSelector}`;

export function getChineseCardRenderUrl(renderId: string): string {
  return `${renderBaseUrl}/${encodeURIComponent(renderId)}.png`;
}

function previewCardLink(preview: HTMLElement) {
  if (!preview.matches(compactPreviewSelector)) {
    return preview.closest('a[href*="/card/"]');
  }
  const links = preview.parentElement?.querySelectorAll(
    ':scope > a[href*="/card/"]',
  );
  return links?.length === 1 ? links[0] : null;
}

function matchingElements(root: Node, selector: string): HTMLElement[] {
  if (!(root instanceof Element || root instanceof Document)) return [];
  const elements = [...root.querySelectorAll<HTMLElement>(selector)];
  if (root instanceof HTMLElement && root.matches(selector))
    elements.unshift(root);
  return elements;
}

export function localizeCardImages(
  root: Node,
  renderIdsByDbfId: Readonly<Record<string, string>>,
): void {
  for (const image of matchingElements(root, imageSelector)) {
    const cardId = image.closest('[card_id]')?.getAttribute('card_id');
    const cardHref = image.closest('a[href*="/card/"]')?.getAttribute('href');
    const dbfId = cardId ?? (cardHref ? getCardDbfIdFromHref(cardHref) : null);
    const renderId = dbfId ? renderIdsByDbfId[dbfId] : undefined;
    if (!renderId) {
      restoreImage(image);
      continue;
    }

    const localizedSource = getChineseCardRenderUrl(renderId);
    const currentSource = image.getAttribute('src');
    const previousLocalizedSource = image.getAttribute(
      localizedSourceAttribute,
    );
    if (currentSource !== localizedSource) {
      if (currentSource !== previousLocalizedSource) {
        if (currentSource === null)
          image.removeAttribute(originalSourceAttribute);
        else image.setAttribute(originalSourceAttribute, currentSource);
      }
      image.setAttribute(localizedSourceAttribute, localizedSource);
      image.setAttribute('src', localizedSource);
    }
  }

  for (const preview of matchingElements(root, hoverPreviewSelector)) {
    const cardHref = previewCardLink(preview)?.getAttribute('href');
    const dbfId = cardHref ? getCardDbfIdFromHref(cardHref) : undefined;
    const renderId = dbfId ? renderIdsByDbfId[dbfId] : undefined;
    if (!renderId) {
      restorePreview(preview);
      continue;
    }

    const localizedBackground = `url("${getChineseCardRenderUrl(renderId)}")`;
    const currentBackground = preview.style.backgroundImage ?? '';
    const previousLocalizedBackground = preview.getAttribute(
      localizedBackgroundAttribute,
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

function restoreImage(image: HTMLElement): void {
  const localized = image.getAttribute(localizedSourceAttribute);
  if (localized === null) return;
  if (image.getAttribute('src') === localized) {
    const original = image.getAttribute(originalSourceAttribute);
    if (original === null) image.removeAttribute('src');
    else image.setAttribute('src', original);
  }
  image.removeAttribute(originalSourceAttribute);
  image.removeAttribute(localizedSourceAttribute);
}

function restorePreview(preview: HTMLElement): void {
  const original = preview.getAttribute(originalBackgroundAttribute);
  if (original === null) return;
  if (
    preview.style.backgroundImage ===
    preview.getAttribute(localizedBackgroundAttribute)
  ) {
    preview.style.backgroundImage = original;
  }
  preview.removeAttribute(originalBackgroundAttribute);
  preview.removeAttribute(localizedBackgroundAttribute);
}

// LiveView 可能已移除原链接或预览样式，恢复时只依赖脚本自己的标记。
export function restoreCardImages(root: Node): void {
  for (const image of matchingElements(root, localizedImageSelector))
    restoreImage(image);
  for (const preview of matchingElements(root, localizedPreviewSelector))
    restorePreview(preview);
}
