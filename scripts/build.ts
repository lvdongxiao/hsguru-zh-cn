import process from 'node:process';
import { build, context, type BuildOptions } from 'esbuild';
import { resolveBuildVersion } from './build-version.ts';

const isWatch = process.argv.includes('--watch');
const outputFile = 'dist/hsguru-zh-cn.user.js';
const repository = process.env.GITHUB_REPOSITORY;
const version = resolveBuildVersion({
  releaseTag: process.env.RELEASE_TAG,
  ci: Boolean(process.env.CI),
  watch: isWatch,
});

const metadata = [
  '// ==UserScript==',
  '// @name         HSGuru 中文助手',
  '// @namespace    https://github.com/lvdongxiao/hsguru-zh-cn',
  `// @version      ${version}`,
  '// @description  HSGuru 炉石传说汉化助手，提供简体中文界面、套牌名称翻译、简中卡图及环境数据图表翻译。',
  '// @author       lvdongxiao',
  '// @homepageURL  https://github.com/lvdongxiao/hsguru-zh-cn',
  '// @supportURL   https://github.com/lvdongxiao/hsguru-zh-cn/issues',
  '// @match        https://www.hsguru.com/*',
  '// @match        https://hsguru.com/*',
  '// @icon         https://www.google.com/s2/favicons?sz=64&domain=hsguru.com',
  '// @grant        GM_registerMenuCommand',
  '// @grant        GM_unregisterMenuCommand',
  '// @grant        GM_getValue',
  '// @grant        GM_setValue',
  '// @grant        GM_setClipboard',
  '// @grant        GM_xmlhttpRequest',
  '// @grant        unsafeWindow',
  '// @connect      api.hearthstonejson.com',
  '// @run-at       document-start',
  ...(repository
    ? [
        `// @downloadURL  https://github.com/${repository}/releases/latest/download/hsguru-zh-cn.user.js`,
        `// @updateURL    https://github.com/${repository}/releases/latest/download/hsguru-zh-cn.user.js`,
      ]
    : []),
  '// @license      MIT',
  '// ==/UserScript==',
  '',
].join('\n');

const options: BuildOptions = {
  entryPoints: ['src/index.ts'],
  outfile: outputFile,
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome105'],
  charset: 'utf8',
  legalComments: 'none',
  minify: false,
  sourcemap: isWatch ? 'inline' : false,
  banner: { js: metadata },
};

if (isWatch) {
  const buildContext = await context(options);
  await buildContext.watch();
  console.log(`Watching source files; output: ${outputFile}`);
} else {
  await build(options);
  console.log(`Built ${outputFile}`);
}
