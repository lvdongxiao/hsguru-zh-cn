/** 从 HSGuru 卡牌链接中提取 dbf id。 */
export function getCardDbfIdFromHref(href: string): string | undefined {
  return href.match(
    /^(?:https:\/\/(?:www\.)?hsguru\.com\/|\/?)card\/(\d+)(?:[/?#]|$)/,
  )?.[1];
}
