/** 页面中的名称可能恰好是 constructor 等原型属性，只读取词典自身的词条。 */
export function lookupTranslation(
  dictionary: Readonly<Record<string, string>>,
  key: string,
): string | undefined {
  return Object.hasOwn(dictionary, key) ? dictionary[key] : undefined;
}
