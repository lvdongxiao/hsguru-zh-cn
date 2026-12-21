import assert from 'node:assert/strict';
import test from 'node:test';
import { dictionary as siteDictionary } from '../src/i18n/dictionary';
import {
  translateCardDetailTextByHref,
  translateCardKeywords,
  translateCardTextByHref,
  translateCountryOption,
  translateText,
} from '../src/i18n/translator';

const dictionary = {
  Home: '首页',
  Loading: '加载中',
  'Death Knight': '死亡骑士',
};

test('translates an exact dictionary entry', () => {
  assert.equal(translateText('Home', dictionary), '首页');
});

test('does not turn inherited properties into UI, deck or keyword translations', () => {
  for (const source of [
    'constructor',
    ' toString ',
    '__proto__',
    'VS constructor',
    'constructor ↑',
    'toString 1/30',
    'Go to constructor',
    'constructor - Standard',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
  assert.equal(translateCardKeywords('constructor', {}), 'constructor');
  assert.equal(
    translateText('constructor', { constructor: '构造器' }),
    '构造器',
  );
});

test('translates the homepage input placeholder', () => {
  assert.equal(translateText('Type or paste', siteDictionary), '输入或粘贴');
});

test('translates the select-all dropdown option', () => {
  assert.equal(translateText('Select All', siteDictionary), '全选');
});

test('translates deck filter search labels, view controls and loading text', () => {
  const expected: Readonly<Record<string, string>> = {
    'Standard Decks': '标准套牌',
    'Wild Decks': '狂野套牌',
    Grid: '网格',
    Table: '表格',
    'Grid View': '网格视图',
    'Table View': '表格视图',
    'Loading…': '加载中…',
    'Search Archetypes': '搜索套牌类型',
    'Search Include cards': '搜索包含卡牌',
    'Search Exclude cards': '搜索排除卡牌',
    'Search Opponent Archetype': '搜索对手套牌类型',
  };
  for (const [source, translated] of Object.entries(expected)) {
    assert.equal(translateText(source, siteDictionary), translated);
    assert.equal(
      translateText(`  ${source}\n`, siteDictionary),
      `  ${translated}\n`,
    );
  }
  for (const source of ['Gridiron', 'Tabletop', 'grid', 'Loading… more']) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates the Arcane Seal period without matching card names or partial labels', () => {
  assert.equal(
    translateText('  Arcane Seal Nerf\n', siteDictionary),
    '  奥术封印削弱后\n',
  );
  for (const source of [
    'Arcane Seal',
    'Arcane Seal nerf',
    'Arcane Seal Nerfs',
    'Other Nerf',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates missing dust presets and selected limits without changing numbers', () => {
  const expected = {
    'Arcane Dust': '奥术之尘',
    'Missing Dust': '缺少的奥术之尘',
    'Any Dust': '不限奥术之尘',
    'All Owned (0 Dust)': '已集齐（0 尘）',
    'You need a synced collection to filter decks by owned cards or missing dust.':
      '请先同步收藏，再按已拥有的卡牌或缺少的奥术之尘筛选套牌。',
  };
  for (const [source, translated] of Object.entries(expected)) {
    assert.equal(translateText(source, siteDictionary), translated);
  }
  for (const amount of [
    '40',
    '100',
    '400',
    '800',
    '1,600',
    '3,200',
    '4,800',
    '6,400',
    '12340',
    '1,234,560',
  ]) {
    assert.equal(
      translateText(` Max ${amount} Dust\n`, siteDictionary),
      ` 最多 ${amount} 尘\n`,
    );
    assert.equal(
      translateText(`≤ ${amount} Dust`, siteDictionary),
      `≤ ${amount} 尘`,
    );
  }
  for (const source of [
    'Max 1,60 Dust',
    'Max -40 Dust',
    'Max 40 dust',
    '≤ 40 Dust left',
    'Max 40',
    'Missing Dust Cost',
    'All Owned (10 Dust)',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates navigation, notification prompts and footer labels on decks pages', () => {
  const expected = {
    'Skip to main content': '跳至主要内容',
    'main navigation': '主导航',
    'HSGuru Home': 'HSGuru 首页',
    'Navigation Menu': '导航菜单',
    'menu-item': '菜单项',
    Matches: '对战',
    Notifications: '通知',
    'Get instant browser alerts for matches & chat.':
      '通过浏览器即时接收对战和聊天通知。',
    Enable: '启用',
    'Dismiss browser notification prompt': '关闭浏览器通知提示',
    'No notifications yet.': '暂无通知。',
    'View all notifications': '查看全部通知',
    close: '关闭',
    'Connection lost': '连接已断开',
    'Attempting to reconnect...': '正在尝试重新连接…',
    'Something went wrong': '出错了',
    'Hang in there while we get back on track...': '正在恢复，请稍候…',
    'Terms of Service': '服务条款',
    'About HSGuru & YouTube': '关于 HSGuru 和 YouTube',
    'PayPal Donation': '通过 PayPal 捐赠',
    'Discord Community': 'Discord 社区',
    'Twitch Channel D0nkeyHS': 'D0nkeyHS 的 Twitch 频道',
  };
  for (const [source, translated] of Object.entries(expected)) {
    assert.equal(translateText(source, siteDictionary), translated);
  }
  for (const source of [
    'Enable notifications',
    'Matches today',
    'Twitch Channel Other',
    'D0nkeyHS',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates player-scope dropdown options', () => {
  assert.equal(translateText('All Players', siteDictionary), '所有玩家');
  assert.equal(translateText('My Games', siteDictionary), '我的对局');
});

test('translates the current deck statistics period', () => {
  assert.equal(
    translateText("Azeroth's Most Wanted", siteDictionary),
    '艾泽拉斯头号通缉',
  );
});

test('translates the Black Empire period and expansion with exact matching', () => {
  for (const source of ['Black Empire', 'Reign of the Black Empire']) {
    assert.equal(translateText(source, siteDictionary), '黑暗帝国的统治');
    assert.equal(
      translateText(`  ${source}\n`, siteDictionary),
      '  黑暗帝国的统治\n',
    );
  }
  for (const source of [
    'black empire',
    'Black Empire decks',
    'Black Empire!',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates the post-ban statistics period with exact matching', () => {
  assert.equal(translateText('Bans', siteDictionary), '禁牌后');
  assert.equal(translateText('  Bans\n', siteDictionary), '  禁牌后\n');

  for (const source of ['Ban', 'bans', 'Banshee', 'Bans applied']) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates the signed-out player stats page', () => {
  assert.equal(
    translateText('You need to log in to view this page', siteDictionary),
    '你需要登录才能查看此页面',
  );
  assert.equal(translateText('Log in', siteDictionary), '登录');
});

test('translates every desktop navigation dropdown item', () => {
  const expected: Readonly<Record<string, string>> = {
    'Player Profile': '玩家资料',
    'Deck Sheets': '套牌表',
    'My Matchups': '我的对局',
    'My Decks': '我的套牌',
    'My Replays': '我的对局回放',
    'My Groups': '我的群组',
    Collection: '我的收藏',
    Settings: '设置',
    Logout: '退出登录',
    'Player Stats': '玩家数据',
    'HSEsports Points': '炉石电竞积分',
    Europe: '欧洲',
    Americas: '美洲',
    'Asia-Pacific': '亚太',
    China: '中国',
    Standard: '标准模式',
    Wild: '狂野模式',
    Brawl: '乱斗模式',
    Deckviewer: '套牌查看器',
    Deckbuilder: '套牌构筑器',
    Cards: '卡牌',
    'Legacy HSEsports': '往期炉石电竞',
    Replays: '对局回放',
    '3rd Party Tournaments': '第三方赛事',
    'Battlefy Multi Tournament Stats': 'Battlefy 多赛事数据',
    'Streaming Now': '正在直播',
    Fantasy: '梦幻联赛',
    'Batch Lineup Importer': '批量阵容导入',
    'Chat Bot Hooks': '聊天机器人接口',
    'Discord Bot': 'Discord 机器人',
    'HDT Plugin': 'HDT 插件',
    About: '关于',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }
});

test('translates the matches list, formats and invitation options as complete labels', () => {
  const expected = {
    'New match': '新建对战',
    'New Match': '新建对战',
    'Your matches': '我的对战',
    'No matches yet. Create one and challenge a friend!':
      '暂无对战。新建一场对战，邀请好友来挑战吧！',
    'Best of': '最多局数',
    'Deck format': '套牌模式',
    'Match format': '赛制',
    'Any/Other': '不限或其他',
    Conquest: '征服赛制',
    'Last Hero Standing (King of the Hill)': 'KOF 赛制（擂台制）',
    'Last Hero Standing': 'KOF 赛制',
    'Enforce card pool': '限制可用卡池',
    'Unique classes': '套牌职业不得重复',
    'Join link': '邀请链接',
    'Get a link to send to anyone': '生成邀请链接，可分享给任何人',
    'Challenge a battletag': '通过战网昵称邀请',
    "They'll see it on their matches page": '对方会在自己的对战页看到邀请',
    "Opponent's battletag": '对手的战网昵称',
    'Card pool': '卡池',
    'Create match': '创建对战',
  };
  for (const [source, translated] of Object.entries(expected)) {
    assert.equal(
      translateText(`  ${source}\n`, siteDictionary),
      `  ${translated}\n`,
    );
  }
  for (const source of [
    'Your matches today',
    'New matchups',
    'Conquest#1234',
    'Name#1234',
    'Unique',
    'Enforced',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates only the eight available best-of series lengths', () => {
  const series = [
    '一局定胜负',
    '三局两胜',
    '五局三胜',
    '七局四胜',
    '九局五胜',
    '十一局六胜',
    '十三局七胜',
    '十五局八胜',
  ];
  for (const [index, text] of series.entries()) {
    assert.equal(
      translateText(`Best of ${2 * index + 1}`, siteDictionary),
      text,
    );
  }
  for (const source of [
    'Best of 0',
    'Best of 2',
    'Best of 05',
    'Best of 17',
    'Best of 5 games',
    'best of 3',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates signed-in user pages', () => {
  const expected: Readonly<Record<string, string>> = {
    Leaderboard: '排行榜',
    'Leaderboard Region': '排行榜赛区',
    Battlegrounds: '酒馆战棋',
    'Battlegrounds Duos': '酒馆战棋双打',
    Mercenaries: '佣兵战纪',
    'Legacy Arena': '传统竞技场',
    'Underground Arena': '地下竞技场',
    Competitions: '赛事',
    Competition: '赛事',
    Qualifiers: '资格赛',
    Leagues: '联赛',
    MTs: '大师巡回赛',
    Place: '名次',
    Score: '积分',
    Submit: '提交',
    New: '新建',
    Delete: '删除',
    Owner: '所有者',
    Group: '群组',
    Actions: '操作',
    'Player: Deck Archetype': '玩家：套牌类型',
    'Deck Archetype': '套牌类型',
    'Opponent: Class': '对手：职业',
    'Percentage %': '百分比 %',
    'Preparing stats...': '正在准备数据…',
    Share: '分享',
    Use: '使用',
    'Powered By': '数据来源：',
    'Share your public decks': '分享你的公开套牌',
    'Share your public replays': '分享你的公开对局回放',
    'All Formats': '全部模式',
    Restoration: '艾泽拉斯复兴',
    Timeways: '穿越时间流',
    'Day of Rebirth': '重生之日',
    'Emerald Dream': '漫游翡翠梦境',
    Starcraft: '星际争霸',
    'Great Dark Beyond': '深暗领域',
    'Year of the Wolf': '狼年',
    'Year of the Pegasus': '天马年',
    'Lost City': '安戈洛龟途',
    Embers: '世界之树的余烬',
    'Bronze-Platinum': '青铜至白金',
    Unknown: '未知',
    'Order By': '排序方式',
    'Opponent Archetype': '对手套牌类型',
    'Opponent Archetypes': '对手套牌类型',
    'As Class': '按玩家职业',
    'Vs Class': '按对手职业',
    'Exclude Bugged Deck Tracker Versions': '排除异常的套牌追踪器版本',
    'No decks available for these filters. Maybe try changing one of the highlighted ones?':
      '当前筛选条件下没有可用套牌，请尝试调整高亮的筛选项。',
    'Any Opponent': '任意对手',
    'In Mulligan': '起手出现',
    'Not In Mulligan': '起手未出现',
    Drawn: '已抽到',
    'Not Drawn': '未抽到',
    Kept: '已留下',
    'Not Kept': '未留下',
    'Class Stats': '职业数据',
    'Win-Loss': '胜负',
    Win: '胜利',
    Loss: '失败',
    Draw: '平局',
    'Loading replays...': '正在加载对局回放…',
    'Search opponent': '搜索对手',
    'Create Group': '创建群组',
    View: '查看',
    'No Collection': '暂无收藏数据',
    'You dont have a current collection': '你当前没有收藏数据',
    'Use Firestone': '使用 Firestone',
    'to sync your collections (you need to enable it in settings under third party)':
      '同步你的收藏（需要在设置的第三方选项中启用）',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }
});

test('translates leaderboard pages and filters', () => {
  const expected: Readonly<Record<string, string>> = {
    'Leaderboard Stats': '排行榜数据',
    'HSEsports Leaderboards Points': '炉石电竞排行榜积分',
    'Ladder Leaderboard': '天梯排行榜',
    'Points Season': '积分赛季',
    'Use Current Season': '使用当前赛季',
    'Filter Countries': '筛选国家或地区',
    Country: '国家或地区',
    Regions: '赛区',
    'Show Country Flags': '显示国家旗帜',
    'Show country flags': '显示国家旗帜',
    'Hide country flags': '隐藏国家旗帜',
    'Include Unknown': '包含未知赛区',
    "Don't Include Unknown": '不包含未知赛区',
    Player: '玩家',
    Best: '最佳排名',
    'Average Finish': '平均完赛名次',
    'Total Finishes': '完赛总次数',
    Position: '排名',
    Battletag: '战网昵称',
    history: '历史记录',
    'Updated at': '更新时间',
    'BGs LL/Monthly': '酒馆战棋排行榜/月度数据',
    January: '一月',
    August: '八月',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }

  assert.equal(
    translateText('Min 5 Finishes', siteDictionary),
    '至少完赛 5 次',
  );
  assert.equal(translateText('Top 200↑', siteDictionary), '前 200 名↑');
  assert.equal(
    translateText('Total Players: 7,377', siteDictionary),
    '玩家总数：7,377',
  );
  assert.equal(translateText('2026 Standard', siteDictionary), '2026 标准模式');
  assert.equal(
    translateText('2026 Announcement', siteDictionary),
    '2026 年公告',
  );
  assert.equal(translateText('2025 Spring', siteDictionary), '2025 年春季');
  assert.equal(
    translateText('China 2026 Summer', siteDictionary),
    '中国 2026 年夏季',
  );
  assert.equal(
    translateText('2025 Last Chance', siteDictionary),
    '2025 年最终资格赛',
  );
});

test('translates profile settings and ISO country options', () => {
  const expected: Readonly<Record<string, string>> = {
    'Profile & Settings': '个人资料与设置',
    'Creator Page (WIP)': '创作者主页（开发中）',
    'YouTube Channels (WIP)': 'YouTube 频道（开发中）',
    'Connect one or more channels you own.': '关联一个或多个你拥有的频道。',
    'Connect YouTube': '连接 YouTube',
    'Country & Icon': '国家与图标',
    'Country Flag': '国家旗帜',
    'Select Country': '选择国家或地区',
    'Cross Out Country': '划掉国家旗帜',
    'Show Region Instead of Country': '显示赛区而非国家',
    'Player Icon': '玩家图标',
    'None/Custom': '无/自定义',
    'For custom icons see patreon': '自定义图标请参阅 Patreon',
    'For custom icons see': '自定义图标请参阅',
    'Decklist Colors': '套牌列表颜色',
    'Border Color': '边框颜色',
    'Card Class': '卡牌职业',
    'Deck Class': '套牌职业',
    Rarity: '稀有度',
    'Dark Grey': '深灰色',
    'Deck Format': '套牌模式',
    'Gradient Color': '渐变颜色',
    'Decklist Options': '套牌列表选项',
    'Preferred Deckcode When Copying': '复制时首选的套牌代码格式',
    'Short Deckcode': '短套牌代码',
    'Short Deckcode With Name': '带名称的短套牌代码',
    'Long Deckcode': '长套牌代码',
    'Long Deckcode using ###': '使用 ### 的长套牌代码',
    'Long Deckcode (Invalid - Markdown Code)':
      '长套牌代码（无效的 Markdown 代码）',
    'Show 1 for singleton cards': '单张卡牌显示数量 1',
    'Show 1 for singleton legendaries': '单张传说卡牌显示数量 1',
    'Show dust+action bar above cards': '在卡牌上方显示奥术之尘与操作栏',
    'Show dust+action bar below cards': '在卡牌下方显示奥术之尘与操作栏',
    'Use missing dust instead of total': '显示缺少的奥术之尘而非总量',
    'Fade missing cards in decks': '淡化套牌中缺少的卡牌',
    'Fade rotating cards in decks': '淡化套牌中即将退环境的卡牌',
    'Default Sheet': '默认套牌表',
    'Default Source': '默认来源',
    'Winrate/Impact Colors': '胜率/影响值颜色',
    'Positive Color': '正值颜色',
    'Negative Color': '负值颜色',
    'Use Custom Hues': '使用自定义色相',
    'Twitch Integration': 'Twitch 集成',
    'Stream tracks automatically when connected.': '连接后自动追踪直播。',
    'Connect Twitch': '连接 Twitch',
    'Patreon Integration': 'Patreon 集成',
    'Link your account to unlock perks.': '关联账号以解锁权益。',
    'Connect Patreon': '连接 Patreon',
    'Misc Settings': '其他设置',
    'Current Collection': '当前收藏',
    'Which replays do you want to be public? (Only affects new replays)':
      '哪些对局回放可以公开？（仅影响新回放）',
    Streamed: '已直播',
    "Battlefy Slug (Open your profile, paste the URL, and I'll grab it)":
      'Battlefy 标识（打开你的个人资料，粘贴网址即可自动提取）',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }

  assert.equal(
    translateCountryOption('United States of America', 'US'),
    '美国',
  );
  assert.equal(translateCountryOption('  Japan\n', 'JP'), '  日本\n');
  assert.equal(
    translateCountryOption('Unknown country', 'invalid'),
    'Unknown country',
  );
  assert.equal(
    translateText('Connections (0/2)', siteDictionary),
    '连接（0/2）',
  );
  assert.equal(
    translateText('Tier: Gold | Ad Free: Yes', siteDictionary),
    '等级：Gold | 无广告：Yes',
  );
});

test('translates notification preferences and both states of each switch', () => {
  const expected = {
    'View notification history →': '查看通知历史 →',
    'Browser Notifications': '浏览器通知',
    'Receive instant browser alerts for challenges, match chat, and league pairings even when tabs are in the background.':
      '即使标签页在后台，也能即时收到对战邀请、对战聊天和联赛配对的浏览器通知。',
    'Status:': '状态：',
    'Not enabled on this device': '此设备尚未启用',
    'Enable Browser Notifications': '启用浏览器通知',
    'Send Test': '发送测试通知',
    'Auto-mark as Read': '自动标为已读',
    'When opening the notification bell': '打开通知列表时',
    'Automatically mark all unread notifications as read as soon as you open the bell dropdown.':
      '点击铃铛打开通知列表时，自动将所有未读通知标为已读。',
    'When opening the relevant page': '打开相关页面时',
    'Automatically mark related notifications as read when you open the relevant page':
      '打开相关页面时，自动将相关通知标为已读。',
    'Notification Bell': '通知铃铛',
    'Hide bell when there are no unread notifications':
      '没有未读通知时隐藏铃铛',
    'Only show the notification bell in the navbar when you have unread notifications.':
      '只有在收到未读通知时，导航栏才会显示通知铃铛。',
    'Notification Preferences': '通知偏好',
    On: '开启',
    Off: '关闭',
    'All In-app: On': '全部站内通知：开启',
    'All In-app: Off': '全部站内通知：关闭',
    'All Browser: On': '全部浏览器通知：开启',
    'All Browser: Off': '全部浏览器通知：关闭',
    'In-app: On': '站内通知：开启',
    'In-app: Off': '站内通知：关闭',
    'Browser: On': '浏览器通知：开启',
    'Browser: Off': '浏览器通知：关闭',
    'Match challenge received': '收到对战邀请',
    'When another player challenges you to a match':
      '其他玩家向你发起对战邀请时',
    'Match challenge accepted': '对战邀请已接受',
    'When a player accepts your challenge or joins via your link':
      '玩家接受你的对战邀请或通过你的链接加入时',
    'Match challenge declined': '对战邀请已拒绝',
    'When a player declines your match challenge': '玩家拒绝你的对战邀请时',
    'Match abort or undo requested': '收到中止对战或撤销上一局的请求',
    'When your opponent requests to abort the match or undo the last game':
      '对手请求中止对战或撤销上一局比赛时',
    'Match chat messages': '对战聊天消息',
    Chat: '聊天',
    'New messages in a match you are participating in':
      '你参与的对战中有新消息时',
    'League match paired': '联赛配对成功',
    'When you are paired into a new league match':
      '系统为你匹配到新的联赛对手时',
    'League bye awarded': '联赛轮空',
    'When you receive a bye for a league round': '你在某轮联赛中轮空时',
    'League match issue opened': '收到联赛对局问题反馈',
    'When a player opens an issue on a match in a league you manage':
      '你管理的联赛中有玩家报告对局问题时',
    'Creator URL request reviewed': '创作者短链接申请已审核',
    Creator: '创作者',
    'When your requested creator short URL is approved or rejected':
      '你申请的创作者短链接获批或被拒绝时',
    'Chat moderation notice': '聊天管理通知',
    'When a moderation action or chat restriction is applied to your account':
      '管理员对你的账号采取措施或限制你聊天时',
  };
  for (const [source, translated] of Object.entries(expected)) {
    assert.equal(
      translateText(`  ${source}\n`, siteDictionary),
      `  ${translated}\n`,
    );
  }
  for (const source of [
    'Only',
    'Offline',
    'Browser: Online',
    'In-app: on',
    'All Browser: Off today',
    'Send Test Message',
    'League',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates chat privacy notices, changing counts and the scope of deletion', () => {
  const expected = {
    'Chat Privacy, Blocked Users & Moderation':
      '聊天隐私、已屏蔽用户与管理通知',
    'Blocked Users': '已屏蔽的用户',
    'You have not blocked any users.': '你尚未屏蔽任何用户。',
    'My Submitted Reports': '我提交的举报',
    'You have not submitted any content reports.': '你尚未举报过任何内容。',
    'Moderation Notices': '管理通知',
    'No moderation notices on your account.': '你的账号暂无管理通知。',
    'Your Chat Data (GDPR)': '你的聊天数据（GDPR）',
    'Download a JSON copy of your chat messages, reactions, blocks, and moderation records, or erase all your chat messages (clears text, removes your name from them, deletes your reactions, and removes any chat message previews from notifications).':
      '你可以下载包含聊天消息、表情回应、屏蔽记录和管理记录的 JSON 副本，也可以删除自己的所有聊天消息。删除操作会清空消息文本，从消息中移除你的名字，删除你的表情回应，并清除通知中的聊天消息预览。',
    'Download Chat Data (JSON)': '下载聊天数据（JSON）',
    'Delete All My Chat Messages': '删除我的所有聊天消息',
    'Delete the text of all your chat messages? This cannot be undone.':
      '确定要清空你发出的所有聊天消息的正文吗？此操作无法撤销。',
    'Blocked Users (0)': '已屏蔽的用户（0）',
    'My Submitted Reports (12)': '我提交的举报（12）',
    'Moderation Notices (3)': '管理通知（3）',
  };
  for (const [source, translated] of Object.entries(expected)) {
    assert.equal(translateText(source, siteDictionary), translated);
  }
  for (const source of [
    'Blocked Users (-1)',
    'My Submitted Reports (new)',
    'Moderation Notices (2) today',
    'Reports (2)',
    'Delete All My Chat Messages?',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('preserves surrounding whitespace', () => {
  assert.equal(translateText('  Loading\n', dictionary), '  加载中\n');
});

test('leaves unknown and partial text unchanged', () => {
  assert.equal(translateText('Homepage', dictionary), 'Homepage');
  assert.equal(translateText('Open Home', dictionary), 'Open Home');
});

test('translates attached card names from their dbf ids', () => {
  const namesByDbfId = {
    '119705': '游侠队长奥蕾莉亚',
    '119706': '游侠新兵温蕾萨',
  };

  assert.equal(
    translateCardTextByHref(
      '  Ranger Captain Alleria\n',
      '/card/119705',
      namesByDbfId,
    ),
    '  游侠队长奥蕾莉亚\n',
  );
  assert.equal(
    translateCardTextByHref(
      'Ranger Initiate Vereesa',
      'https://www.hsguru.com/card/119706?foo=bar',
      namesByDbfId,
    ),
    '游侠新兵温蕾萨',
  );
  assert.equal(
    translateCardTextByHref('  \n', '/card/119705', namesByDbfId),
    '  \n',
  );
});

test('translates card detail names and text from their dbf ids', () => {
  const namesByDbfId = { '110446': '奇利亚斯豪华版3000型' };
  const textsByDbfId = {
    '110446': '来自 JSON 的中文卡牌文本',
  };
  const flavorsByDbfId = {
    '119707': '来自 JSON 的中文趣味描述',
  };

  assert.equal(
    translateCardDetailTextByHref(
      'Zilliax Deluxe 3000',
      '/card/110446',
      'name',
      namesByDbfId,
      textsByDbfId,
      flavorsByDbfId,
    ),
    '奇利亚斯豪华版3000型',
  );
  assert.equal(
    translateCardDetailTextByHref(
      'English card text',
      '/card/110446',
      'text',
      namesByDbfId,
      textsByDbfId,
      flavorsByDbfId,
    ),
    '来自 JSON 的中文卡牌文本',
  );
  assert.equal(
    translateCardDetailTextByHref(
      'English flavor text',
      '/card/119707',
      'flavor',
      namesByDbfId,
      textsByDbfId,
      flavorsByDbfId,
    ),
    '来自 JSON 的中文趣味描述',
  );
  assert.equal(
    translateCardDetailTextByHref(
      'English card text without JSON data',
      '/card/999999',
      'text',
      namesByDbfId,
      textsByDbfId,
      flavorsByDbfId,
    ),
    'English card text without JSON data',
  );
  assert.equal(
    translateCardDetailTextByHref(
      'English flavor text without JSON data',
      '/card/999999',
      'flavor',
      namesByDbfId,
      textsByDbfId,
      flavorsByDbfId,
    ),
    'English flavor text without JSON data',
  );
});

test('keeps surrounding whitespace and empty nodes for all card detail fields', () => {
  for (const [field, expected] of [
    ['name', '译名'],
    ['text', '正文'],
    ['flavor', '趣味描述'],
  ] as const) {
    const translate = (source: string, href = '/card/1') =>
      translateCardDetailTextByHref(
        source,
        href,
        field,
        { '1': '译名' },
        { '1': '正文' },
        { '1': '趣味描述' },
      );
    assert.equal(translate(' \nExample\t'), ` \n${expected}\t`);
    assert.equal(translate(' \n\t'), ' \n\t');
    assert.equal(translate('Example', '/deck/1'), 'Example');
  }
});

test('translates comma-separated card keywords', () => {
  const keywordDictionary = {
    Battlecry: '战吼',
    Fabled: '奇闻',
  };
  assert.equal(
    translateCardKeywords('Battlecry, Fabled', keywordDictionary),
    '战吼、奇闻',
  );
  assert.equal(
    translateCardKeywords('Battlecry, Unknown', keywordDictionary),
    'Battlecry, Unknown',
  );
});

test('translates dynamic filter labels', () => {
  assert.equal(translateText('Show 50', dictionary), '显示 50 条');
  assert.equal(translateText('Min 200', dictionary), '至少 200 局');
  assert.equal(translateText('Top 1k', dictionary), '前 1,000 名');
  assert.equal(translateText('Past 6 Hours', dictionary), '过去 6 小时');
  assert.equal(translateText('Past 2 Weeks', dictionary), '过去 2 周');
  assert.equal(translateText('Past 30 days', dictionary), '过去 30 天');
  assert.equal(translateText('VS Death Knight', dictionary), '对阵死亡骑士');
});

test('translates homepage deck badges and tooltips while preserving streamer names', () => {
  const expected: Readonly<Record<string, string>> = {
    'Peak: Maxiebon1234': '最佳战绩：Maxiebon1234',
    'Peaked by Maxiebon1234': '最佳战绩由 Maxiebon1234 达成',
    '1st: pacifist_hs': '首播：pacifist_hs',
    'First streamed by pacifist_hs': '最早使用此套牌直播的主播：pacifist_hs',
    'Peak: 뀨효미': '最佳战绩：뀨효미',
    '1st: No Hands #1234': '首播：No Hands #1234',
    'Streamed: 6': '主播：6',
    'Streamed by 6 streamers': '已有 6 位主播使用此套牌直播',
    'Streamed by 1 streamers': '已有 1 位主播使用此套牌直播',
    'Streamed by 1 streamer': '已有 1 位主播使用此套牌直播',
  };
  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
    assert.equal(
      translateText(` \n${english}\t `, siteDictionary),
      ` \n${chinese}\t `,
    );
  }
  for (const text of [
    'Peak:',
    '1st:',
    'Peaked by',
    'First streamed by',
    'peak: foo',
    'See Peak: foo',
    'Streamed: many',
    'Streamed: 6 times',
    'Streamed by 6 viewers',
    'Streamed by 6 streamers today',
    '13',
  ]) {
    assert.equal(translateText(text, siteDictionary), text);
  }
});

test('translates dynamic stream metadata', () => {
  assert.equal(translateText('# Streamed: 4', dictionary), '直播次数：4');
  assert.equal(
    translateText('First Streamed: foo', dictionary),
    '首次直播：foo',
  );
});

test('translates meta page update timestamps', () => {
  assert.equal(translateText('5 minutes ago', dictionary), '5 分钟前');
  assert.equal(translateText('1 hour ago', dictionary), '1 小时前');
  assert.equal(translateText('7 hours ago', dictionary), '7 小时前');
});

test('translates the Standard, Wild, and Brawl meta page controls', () => {
  const expected: Readonly<Record<string, string>> = {
    Meta: '环境',
    'HS Meta': '炉石传说环境',
    'Stats Explanation': '数据说明',
    'Aggregated Data': '聚合数据',
    'Fresh Data': '最新数据',
    'To contribute use': '贡献数据请使用',
    'or the': '或',
    Chart: '图表',
    "Opponent's Class": '对手职业',
    'Min Games': '最少对局数',
    'Coin?': '先后手',
    Archetype: '套牌类型',
    Winrate: '胜率',
    Popularity: '热度',
    Turns: '回合数',
    Duration: '时长',
    'Climbing Speed': '上分速度',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }

  assert.equal(translateText('Chart ↓', siteDictionary), '图表 ↓');
  assert.equal(translateText('Chart ↑', siteDictionary), '图表 ↑');
  assert.equal(translateText('Winrate↓', siteDictionary), '胜率↓');
  assert.equal(translateText('Winrate↑', siteDictionary), '胜率↑');
  assert.equal(translateText('Popularity↓', siteDictionary), '热度↓');
  assert.equal(translateText('Turns↑', siteDictionary), '回合数↑');
  assert.equal(translateText('Duration↓', siteDictionary), '时长↓');
  assert.equal(translateText('Climbing Speed ↑', siteDictionary), '上分速度 ↑');
});

test('translates matchup matrix controls and explanations', () => {
  const expected: Readonly<Record<string, string>> = {
    Matchups: '对局优劣',
    'HS Matchups': '炉石传说对局优劣',
    'Post patch archetyping will be updated a couple days post patch':
      '补丁更新后，套牌分类将在数日内更新',
    'Min Matchup Games': '最少对局样本数',
    'Min Archetype Games': '最少套牌类型对局数',
    'Seed Weights': '按热度填充权重',
    'Reset Weights': '重置权重',
    'Popularity:': '热度：',
    favorite: '收藏',
    Favorite: '收藏',
    'Favorite archetype search': '搜索要收藏的套牌类型',
    'Search archetype to favorite': '搜索要收藏的套牌类型',
    'Favorite archetype...': '搜索套牌类型…',
    'Clear archetype search': '清空套牌类型搜索',
    'Matching archetypes': '匹配的套牌类型',
    'No matching archetypes found': '未找到匹配的套牌类型',
    'Wild archetyping is poor': '狂野模式的套牌分类不够准确',
    'Choose Deck Archetype': '选择套牌类型',
    'contains multiple deck archetypes. Select which one you want to view:':
      '包含多个套牌类型，请选择要查看的类型：',
    'Close modal': '关闭窗口',
    Cancel: '取消',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }
});

test('translates the Wild matchup warning with its update date only as a complete notice', () => {
  const notice =
    'Wild matchups Archetyping is subpar (better than before but not up to the standard of standard)';
  for (const [date, expected] of [
    ['Nov 20th', '11 月 20 日'],
    ['Jan 1st', '1 月 1 日'],
    ['Mar 22nd', '3 月 22 日'],
    ['Dec 3rd', '12 月 3 日'],
  ]) {
    assert.equal(
      translateText(`\n  ${notice}\n  Last Updated: ${date}\n`, siteDictionary),
      `\n  狂野模式的套牌分类虽有改善，但准确性仍不及标准模式。上次更新：${expected}\n`,
    );
  }
  for (const source of [
    'Last Updated: Nov 20th',
    `${notice} Last Updated: Foo 1st`,
    `${notice} Last Updated: Nov 20th extra`,
    'via Dragon Pirate Warrior',
    'Favorite archetype',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates complete matchup tooltip templates with deck names and unchanged statistics', () => {
  const expected: Readonly<Record<string, string>> = {
    'Choose from 5 deck archetypes': '从 5 种套牌类型中选择',
    'Choose from 1 deck archetype': '从 1 种套牌类型中选择',
    "Go to C'Thun DH": '查看克苏恩瞎',
    'Go to Highlander Druid': '查看宇宙德',
    'Aggro Warlock - 581917 games': '快攻术：581917 局',
    'XL HL Thief Priest - 1,000 games': 'XL宇宙脏牧：1,000 局',
    "Aggro Warlock versus C'Thun DH - 54.4% 67947 games":
      '快攻术 对阵 克苏恩瞎：胜率 54.4%，67947 局',
    'Highlander Druid versus Mill Druid - 0% 0 games':
      '宇宙德 对阵 爆牌德：胜率 0%，0 局',
    'XL HL Thief Priest versus Quasar Rogue - 100.0% 1 game':
      'XL宇宙脏牧 对阵 类星体贼：胜率 100.0%，1 局',
  };
  for (const [source, translated] of Object.entries(expected)) {
    assert.equal(translateText(source, siteDictionary), translated);
    assert.equal(
      translateText(` \n${source}\t `, siteDictionary),
      ` \n${translated}\t `,
    );
  }
  for (const source of [
    'Go to Settings',
    'Please Go to Highlander Druid',
    'Choose from 5 cards',
    'Choose from 5 deck archetypes today',
    'Aggro Warlock - many games',
    'Aggro Warlock - 2 games today',
    'CPU versus GPU - 50% 2 games',
    'Aggro Warlock versus Mill Druid - 50% 2 games today',
    'Aggro Warlock versus Mill Druid - unknown 2 games',
    'Aggro Warlock versus Mill Druid - 50% 2 viewers',
  ]) {
    assert.equal(translateText(source, siteDictionary), source);
  }
});

test('translates streamer deck filters and table headings', () => {
  const expected: Readonly<Record<string, string>> = {
    'Streamer Decks': '主播套牌',
    'Streamer decks': '主播套牌',
    'Instructions for streamers': '主播使用说明',
    'Page Size': '每页数量',
    Peak: '最高排名',
    Classic: '经典模式',
    Twist: '幻变模式',
    'Violed Hold Cards': '紫罗兰监狱卡牌',
    'Includes VH Cards': '包含紫罗兰监狱卡牌',
    'Black Empire Cards': '“黑暗帝国的统治”卡牌',
    'Includes BE Cards': '包含“黑暗帝国的统治”卡牌',
    'Any decks': '任意套牌',
    'Last Played': '最近使用',
    'Include Cards': '包含卡牌',
    'Exclude Cards': '排除卡牌',
    'Search Streamer': '搜索主播',
    'Search streamers': '搜索主播',
    'Search Include Cards': '搜索包含卡牌',
    'Search Exclude Cards': '搜索排除卡牌',
    'Legend Peak': '传说最高排名',
    'Latest Legend Rank': '传说最新排名',
    'Worst Legend Rank': '传说最低排名',
    Live: '直播中',
    Deck: '套牌',
    Streamer: '主播',
    Latest: '最新',
    Worst: '最低排名',
    'Win - Loss': '胜 - 负',
    Links: '链接',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }

  assert.equal(translateText('Last hour', siteDictionary), '最近 1 小时');
  assert.equal(translateText('Last day', siteDictionary), '最近 1 天');
  assert.equal(translateText('Last 30 days', siteDictionary), '最近 30 天');
});

test('translates deck builder headings, controls, and card counts', () => {
  const expected: Readonly<Record<string, string>> = {
    'Hearthstone DeckBuilder': '炉石传说套牌构筑器',
    'Additional Classes': '额外职业',
    'Show cards in deck': '显示套牌中的卡牌',
    'Hide cards in deck': '隐藏套牌中的卡牌',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }

  assert.equal(
    translateText('Demon Hunter 0/30', siteDictionary),
    '恶魔猎手 0/30',
  );
  assert.equal(
    translateText('Demon Hunter 1/30 - DeckBuilder', siteDictionary),
    '恶魔猎手 1/30 - 套牌构筑器',
  );
  assert.equal(
    translateText('1 out of 2', siteDictionary),
    '已选 1 张，最多 2 张',
  );
});

test('translates the deck builder start page', () => {
  assert.equal(
    translateText('Paste deckcode or link', siteDictionary),
    '粘贴套牌代码或链接',
  );
  assert.equal(
    translateText('DK - Wild', siteDictionary),
    '死亡骑士 - 狂野模式',
  );
  assert.equal(
    translateText('DH - Standard', siteDictionary),
    '恶魔猎手 - 标准模式',
  );
  assert.equal(
    translateText('Druid - Standard', siteDictionary),
    '德鲁伊 - 标准模式',
  );
  assert.equal(
    translateText('Warrior - Wild', siteDictionary),
    '战士 - 狂野模式',
  );
});

test('translates deck viewer controls', () => {
  const expected: Readonly<Record<string, string>> = {
    Add: '添加',
    'Copy Deck': '复制套牌',
    'Copy Deck Code': '复制套牌代码',
    'Copy to clipboard': '复制到剪贴板',
    'Copied!': '已复制！',
    'Copy Link': '复制链接',
    'Show Rotation': '显示轮换',
    'Stop Comparing': '停止比较',
    'Class Sort': '按职业排序',
    Clear: '清除',
    Remove: '移除',
    'Compare to': '对比',
    'Compare Decks': '比较套牌',
    Rotation: '轮换',
    'Copy deck code': '复制套牌代码',
    'Deck code copied!': '套牌代码已复制！',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }
});

test('translates deck detail page controls and statistics', () => {
  const expected: Readonly<Record<string, string>> = {
    Edit: '编辑',
    'Stats Explanation': '数据说明',
    'Card Stats (Mulligan)': '卡牌数据（起手留牌）',
    'Archetype Stats': '套牌类型数据',
    'Archetype Replays': '套牌类型对局回放',
    'Coin?': '先后手',
    'Any Player': '任意先后手',
    'Going First': '先手',
    'On Coin': '后手',
    Total: '总计',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }
});

test('translates the Track Games button with exact matching', () => {
  assert.equal(translateText('Track Games', siteDictionary), '记录对局');
  assert.equal(
    translateText(' \nTrack Games\t ', siteDictionary),
    ' \n记录对局\t ',
  );
  for (const text of ['Track Game', 'track games', 'Track Games Now']) {
    assert.equal(translateText(text, siteDictionary), text);
  }
});

test('translates archetype detail page headings and tabs', () => {
  assert.equal(
    translateText('Zee Shaman Standard stats', siteDictionary),
    '随从萨（标准模式）数据',
  );
  assert.equal(translateText('Replays Stats', siteDictionary), '对局回放数据');
});

test('translates card detail page links, fields, and values', () => {
  const expected: Readonly<Record<string, string>> = {
    Wiki: '维基',
    'Official Site': '官方网站',
    'Find Decks': '查找包含此卡的套牌',
    'Find Streamer Decks': '查找包含此卡的主播套牌',
    Name: '名称',
    Nicknames: '别名',
    'Mana Cost': '法力值消耗',
    'Minion Types': '随从类型',
    'Dust Cost': '奥术之尘消耗',
    'Flavor Text': '趣味描述',
    Collectible: '可收藏',
    'Artist Name': '画师',
    'Image Link': '卡图链接',
    False: '否',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }
});

test('translates deck card stats headings, filters, and columns', () => {
  const expected: Readonly<Record<string, string>> = {
    'Deck Stats': '套牌数据',
    'Archetype Card Stats': '套牌类型卡牌数据',
    'Min Mull Count': '最少起手样本数',
    'Min Drawn Count': '最少抽到样本数',
    'Counts Alongside Impact': '影响值旁显示样本数',
    'Show Counts': '显示样本数',
    "Don't Show Counts": '不显示样本数',
    'Weighted Colors': '加权配色',
    'Positive/Negative Colors': '正负值配色',
    Opponent: '对手',
    Card: '卡牌',
    'Mulligan Impact': '起手影响',
    'Drawn Impact': '抽到影响',
    'Not Drawn Impact': '未抽到影响',
    'Kept Impact': '留牌影响',
    'New!': '新功能！',
  };

  for (const [english, chinese] of Object.entries(expected)) {
    assert.equal(translateText(english, siteDictionary), chinese);
  }

  assert.equal(translateText('Mulligan Impact↓', siteDictionary), '起手影响↓');
  assert.equal(translateText('Mulligan Impact↑', siteDictionary), '起手影响↑');
  assert.equal(translateText('Drawn Impact↓', siteDictionary), '抽到影响↓');
  assert.equal(
    translateText('Not Drawn Impact↑', siteDictionary),
    '未抽到影响↑',
  );
  assert.equal(translateText('Kept Impact ↓', siteDictionary), '留牌影响 ↓');

  assert.equal(
    translateText('Two-Bit Rogue Deck Card Stats (Standard)', siteDictionary),
    '二费贼套牌卡牌数据（标准模式）',
  );
  assert.equal(
    translateText('Two-Bit Rogue Archetype Card Stats (Wild)', siteDictionary),
    '二费贼套牌类型卡牌数据（狂野模式）',
  );
  assert.equal(translateText('Games: 394', siteDictionary), '对局数：394');
});
