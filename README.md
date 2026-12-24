# HSGuru 中文助手

这是一款为《炉石传说》数据网站 [HSGuru](https://www.hsguru.com/) 提供汉化的 Tampermonkey 用户脚本，支持简体中文界面、套牌名称翻译、简中卡图及环境数据图表翻译。

[![CI](https://github.com/lvdongxiao/hsguru-zh-cn/actions/workflows/ci.yml/badge.svg)](https://github.com/lvdongxiao/hsguru-zh-cn/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## 安装

先安装浏览器扩展 [Tampermonkey](https://www.tampermonkey.net/)，再任选一种方式安装脚本。

### 从 Greasy Fork 安装（推荐）

打开 [HSGuru 中文助手](https://greasyfork.org/zh-CN/scripts/590116-hsguru-%E4%B8%AD%E6%96%87%E5%8A%A9%E6%89%8B)，点击“安装此脚本”，在 Tampermonkey 中确认安装。

### 从 GitHub Release 安装

从 [Releases](https://github.com/lvdongxiao/hsguru-zh-cn/releases) 下载最新版 `hsguru-zh-cn.user.js`，用 Tampermonkey 打开并确认安装。

## 功能

- **页面翻译**　覆盖首页、导航、筛选器、弹窗和表格。翻页、滚动加载或切换筛选条件后，新内容会自动翻译。
- **套牌浏览与构筑**　翻译套牌列表、详情、主播套牌、构筑器和查看器中的套牌名称。复制时保留 `XL` 等标记和原始套牌代码。
- **职业徽记与符文**　套牌列表和详情页显示金框职业徽记及死亡骑士符文。悬停可查看中文职业名或各类符文数量。
- **环境与图表**　支持标准、狂野和乱斗模式的环境数据与对局优劣分析，翻译图表坐标轴、职业、套牌名称和悬停提示。
- **卡牌详情**　显示中文卡名、规则文本、趣味描述和关键词，并替换详情页卡图及套牌中的悬停预览图。
- **玩家与赛事**　翻译玩家数据、炉石电竞积分、各赛区排行榜和相关筛选项。
- **个人页面**　支持个人资料、设置、套牌表、对局回放、群组和收藏。识别出的玩家名、主播名、战网昵称和自定义名称保留原文。

## 使用说明

安装后打开或刷新 [HSGuru](https://www.hsguru.com/)，中文翻译默认启用。打开 Tampermonkey 扩展菜单，找到“HSGuru 中文助手”。

| 菜单命令                | 作用                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------- |
| 切换为英文 / 切换为中文 | 恢复原文和原始卡图，或重新启用翻译。刷新页面后仍保留语言选择。                         |
| 更新卡牌翻译数据        | 立即重新下载卡牌数据。页面右上角显示更新结果，菜单中的“拉取于”表示当前数据的下载日期。 |

## 常见问题

### 为什么界面已经是中文，卡牌还是英文？

首次使用时，脚本会在后台下载卡牌数据，加载完成后自动更新当前页面。若仍显示英文，请在脚本菜单中选择“更新卡牌翻译数据”。缺少对应译文的卡牌字段会保留原文。

### 卡牌数据更新失败怎么办？

稍后重新尝试即可。卡牌翻译数据缓存在 Tampermonkey 中，有效期为 7 天。下载失败时，脚本会继续使用通过校验的旧缓存，即使已超过 7 天。切换语言不会清除缓存。

### 为什么复制的死亡骑士套牌名称里没有符文？

复制时会省略符文前缀。例如，`XL BUU Egg DK` 会复制为 `XL蛋DK`。套牌代码保持不变，导入游戏不受影响。

### 发现漏译或误译怎么办？

两种安装方式都支持在 Tampermonkey 中检查脚本更新。菜单中的“更新卡牌翻译数据”只更新卡牌数据。若更新脚本并刷新页面后问题仍在，请在 [GitHub Issues](https://github.com/lvdongxiao/hsguru-zh-cn/issues) 提供页面地址、游戏模式、英文原文和复现步骤。可切换为英文核对原文。

## 开发

### 本地构建

使用 Node.js 26 或更高版本，在项目根目录运行以下命令。

```bash
npm ci
npm run build
```

生成的脚本位于 `dist/hsguru-zh-cn.user.js`。请修改源码后重新构建，避免直接编辑生成文件。

### 常用命令

```bash
npm run dev          # 监听源码并持续构建
npm run build        # 生成用户脚本
npm test             # 运行单元测试
npm run typecheck    # 检查 TypeScript 类型
npm run format       # 格式化项目文件
npm run check        # 依次执行类型检查、格式检查、测试和构建
```

### 项目结构

- [src/](src/) 包含脚本入口、页面翻译、卡图替换、图表和套牌复制逻辑。
- [src/data/](src/data/) 管理卡牌数据、缓存和内嵌图标。
- [tests/](tests/) 包含单元测试和页面翻译回归测试。
- [scripts/](scripts/) 负责构建脚本、解析版本号和生成发行说明。

### 添加翻译

| 文案类型                                      | 修改位置                                          |
| --------------------------------------------- | ------------------------------------------------- |
| 固定界面文案                                  | [dictionary.ts](src/i18n/dictionary.ts)           |
| 包含数字、时间或赛季的文案，如 `Past 6 Hours` | [dynamic-rules.ts](src/i18n/dynamic-rules.ts)     |
| 套牌名称、词根和别名                          | [deck-names.ts](src/i18n/deck-names.ts)           |
| 同一词语在不同页面或字段中的含义              | [page-translator.ts](src/i18n/page-translator.ts) |

卡名、规则文本、趣味描述和关键词使用 HearthstoneJSON 数据，避免在词典中重复维护。新增翻译时，请补充匹配和不应匹配的测试用例，并运行 `npm run check`。

## 版本号规则

正式版本号取自 Git 标签。例如，`v26.3.4` 对应脚本的 `@version 26.3.4`。

版本号采用 `YY.E.R` 格式。`YY` 是年份后两位，`E` 是当年炉石大版本的上线序号（1 至 3），`R` 是脚本迭代次数。首次适配大版本时 `R` 为 `0`，后续每次发布递增。迷你系列沿用所属大版本。

本地运行 `npm run build` 时，若工作区干净且当前提交带有有效版本标签，脚本会使用其中的最高版本号。其他本地构建、`npm run dev` 和普通 CI 构建使用 `0.0.0`。

## 数据来源和声明

- 卡牌数据和中文卡图由 [HearthstoneJSON](https://hearthstonejson.com/) 提供，脚本运行时按需加载。仓库不包含卡牌数据库或卡图。
- 金框职业徽记和死亡骑士符文分别来自《炉石传说》客户端的 `ClassIcons` 和 `CardRunes_DeathKnight` 图集，均以 48×48 透明 WebP（质量 75）内嵌于脚本中。
- 部分早期翻译参考了深海之鱼的《HSGuru 中文美化脚本》。

本项目是非官方社区用户脚本，与 HSGuru、HearthSim 或 Blizzard Entertainment 无隶属或认可关系。HSGuru、HearthstoneJSON、Hearthstone 及相关名称、商标和卡牌素材归各自权利人所有。

## 许可证

本项目贡献者原创的代码采用 [MIT License](LICENSE)。第三方脚本贡献、翻译数据、卡牌数据、商标和素材不包含在本项目 MIT 许可证的授权范围内，仍受各自权利声明约束。
