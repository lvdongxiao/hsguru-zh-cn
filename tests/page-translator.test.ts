import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { parseHTML } from 'linkedom';
import { installDeckCopyButtonTranslation } from '../src/clipboard.ts';
import { runeImages } from '../src/data/rune-images.ts';
import { dictionary } from '../src/i18n/dictionary.ts';
import { PageTranslator } from '../src/i18n/page-translator.ts';
import { createTranslationResources } from '../src/i18n/resources.ts';
import { describeDeckRunes, runeIconSelector } from '../src/i18n/rune-icons.ts';
import { installTestGlobals } from './helpers/card-localization.ts';
import { assertTransparentWebpIcons } from './helpers/webp.ts';

function setupDOM(t: TestContext, markup: string, path = '/decks') {
  const dom = parseHTML(`<html><body>${markup}</body></html>`);
  const { document } = dom;
  installTestGlobals(t, {
    document,
    window: {
      location: new URL(path, 'https://www.hsguru.com'),
      requestAnimationFrame: () => 0,
      setTimeout: () => 0,
      clearTimeout: () => {},
    },
    Element: dom.window.Element,
    Text: dom.window.Text,
    Document: dom.window.Document,
    HTMLElement: dom.window.HTMLElement,
    HTMLOptionElement: dom.window.HTMLOptionElement,
    NodeFilter: { SHOW_ELEMENT: 1, SHOW_TEXT: 4 },
  });
  const translator = new PageTranslator(createTranslationResources(dictionary));
  return { document, translator, Event: dom.window.Event };
}

test('keeps match labels local and translates the changing summary without altering form values', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><nav><a>Decks</a><a>Bans</a></nav>
    <form id="match-new-form" phx-change="validate" phx-submit="create">
      <label for="match_ban_count"><span> Bans </span></label>
      <input name="match[ban_count]" id="match_ban_count" type="number" value="1">
      <label><span>Decks</span></label>
      <select name="match[best_of]"><option value="5" selected>Best of 5</option><option value="15">Best of 15</option></select>
      <select name="match[match_format]"><option value="lhs">Last Hero Standing (King of the Hill)</option></select>
      <div id="summary"><span>Bans</span><span>1</span><span>Decks</span><span>4</span><span>Enforced</span><span>Unique</span></div>
      <button type="submit">Create match</button>
    </form></main>`,
    '/matches/new',
  );
  const root = document.querySelector('main')!;
  const original = root.innerHTML;
  const form = root.querySelector('form')!;
  const summary = form.querySelector('#summary')!;
  translator.translate(root);
  assert.equal(root.querySelector('nav')!.textContent, '套牌禁牌后');
  assert.equal(form.querySelector('label')!.textContent, ' 禁用套牌数 ');
  assert.equal(form.querySelector('input')!.value, '1');
  assert.equal(form.getAttribute('phx-submit'), 'create');
  assert.equal(form.getAttribute('phx-change'), 'validate');
  assert.deepEqual(
    [...form.querySelectorAll('option')].map((o) => [o.value, o.textContent]),
    [
      ['5', '五局三胜'],
      ['15', '十五局八胜'],
      ['lhs', 'KOF 赛制（擂台制）'],
    ],
  );
  assert.deepEqual(
    [...summary.children].map((e) => e.textContent),
    ['禁用套牌数', '1', '套牌数', '4', '已限制', '不可重复'],
  );
  translator.restore(root);
  assert.equal(root.innerHTML, original);
  translator.translate(root);
  summary.innerHTML =
    '<span>Decks</span><span>9</span><span>Last Hero Standing</span><span>Any</span>';
  translator.translate(summary);
  assert.deepEqual(
    [...summary.children].map((e) => e.textContent),
    ['套牌数', '9', 'KOF 赛制', '任意'],
  );
  const invite = document.createElement('input');
  invite.id = 'match-invite-battletag';
  invite.placeholder = 'Name#1234';
  invite.value = 'Name#1234';
  form.append(invite);
  translator.translate(invite);
  assert.equal(invite.placeholder, '昵称#1234');
  assert.equal(invite.value, 'Name#1234');
  translator.restore(root);
  assert.equal(invite.placeholder, 'Name#1234');
  assert.equal(summary.firstElementChild!.textContent, 'Decks');
});

test('updates the match format tooltip and popover without changing guide links', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><form id="match-new-form">
      <button type="button" popovertarget="match-settings-format-help" aria-label="Explain Conquest"
        title="Conquest: winning with a deck retires it; losing lets you switch or replay. Win with every unbanned deck.">?</button>
      <div id="match-settings-format-help" popover="auto" role="note">
        <span>Conquest</span>
        <ul><li>Goal: win one game with each of your unbanned decks.</li>
          <li>After winning: that deck is retired for the rest of the match.</li>
          <li>After losing: keep queuing it or switch to another unbanned deck.</li></ul>
        <a href="/esports/guide#conquest">Full explanation in Esports Guide →</a>
      </div>
    </form></main>`,
    '/matches/new',
  );
  const form = document.querySelector('form')!;
  const button = form.querySelector('button')!;
  const note = form.querySelector('[role="note"]')!;
  const rules = () =>
    [...note.querySelectorAll('li')].map((li) => li.textContent);
  const original = form.innerHTML;
  translator.translate(form);
  assert.equal(
    button.title,
    '征服赛制：获胜后必须更换套牌，落败后可自行决定是否更换。每套未被禁用的套牌各赢一局即可获胜。',
  );
  assert.equal(button.getAttribute('aria-label'), 'Explain Conquest');
  assert.equal(button.getAttribute('popovertarget'), note.id);
  assert.deepEqual(rules(), [
    '目标：用每套未被禁用的套牌各赢一局。',
    '获胜后：本场对战不能再使用这套牌。',
    '落败后：可以继续使用这套牌，也可以换用其他未被禁用的套牌。',
  ]);
  assert.equal(
    note.querySelector('a')!.getAttribute('href'),
    '/esports/guide#conquest',
  );
  translator.restore(form);
  assert.equal(form.innerHTML, original);
  translator.translate(form);

  const lhs =
    'Last Hero Standing (King of the Hill): winning decks must stay queued; losing decks are eliminated. Knock out every unbanned deck.';
  button.title = lhs;
  note.innerHTML = `<span>Last Hero Standing (LHS)</span>
    <ul><li>Goal: eliminate all of your opponent's unbanned decks.</li>
      <li>After winning: you must keep playing the same deck.</li>
      <li>After losing: that deck is out — pick another unbanned deck.</li></ul>
    <a href="/esports/guide#lhs">Full explanation in Esports Guide →</a>`;
  const refreshed = note.innerHTML;
  translator.translate(form);
  assert.equal(
    button.title,
    'KOF 赛制：获胜后继续使用同一套牌，落败后该套牌被淘汰。淘汰对手所有未被禁用的套牌即可获胜。',
  );
  assert.equal(note.querySelector('span')!.textContent, 'KOF 赛制（擂台制）');
  assert.deepEqual(rules(), [
    '目标：淘汰对手所有未被禁用的套牌。',
    '获胜后：必须继续使用同一套牌。',
    '落败后：这套牌被淘汰，须换用其他未被禁用的套牌。',
  ]);
  assert.equal(
    note.querySelector('a')!.getAttribute('href'),
    '/esports/guide#lhs',
  );
  translator.restore(form);
  assert.equal(button.title, lhs);
  assert.equal(note.innerHTML, refreshed);
});

test('keeps player and streamer names distinct from identical UI labels', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main>
    <h1><span>Hunter</span>#1234</h1>
    <a href="/player/123" title="Hunter"><span>Hunter</span></a>
    <a href="/player-profile/Live%231234">Live</a>
    <a href="/streamer-decks?twitch_id=12" class="is-link"><b>Live</b></a>
    <label>Hunter</label></main>`,
    '/player-profile/Hunter%231234',
  );
  translator.translate(document);
  assert.equal(document.querySelector('h1')!.textContent, 'Hunter#1234');
  const [player, profile, streamer] = document.querySelectorAll('a');
  assert.equal(player.textContent, 'Hunter');
  assert.equal(player.title, 'Hunter');
  assert.equal(profile.textContent, 'Live');
  assert.equal(document.querySelector('label')!.textContent, '猎人');
  translator.restore(document);
  window.location.pathname = '/streamer-decks';
  translator.translate(document);
  assert.equal(streamer.textContent, 'Live');
});

test('protects avatar names and accessible player labels without hiding class labels', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main>
    <a href="/player/123" aria-label="Hunter" title="Hunter"><img alt="Hunter" title="Hunter"></a>
    <a href="/player-profile/Live%231234" aria-label="Live" title="Live"><img alt="Live"><span>Live</span><small>#1234</small></a>
    <span title="Hunter">Hunter</span></main>`,
  );
  const original = document.body.innerHTML;
  translator.translate(document);
  const [player, profile] = document.querySelectorAll('a');
  assert.equal(player.getAttribute('aria-label'), 'Hunter');
  assert.equal(player.title, 'Hunter');
  assert.equal(player.querySelector('img')!.alt, 'Hunter');
  assert.equal(player.querySelector('img')!.title, 'Hunter');
  assert.equal(profile.getAttribute('aria-label'), 'Live');
  assert.equal(profile.title, 'Live');
  assert.equal(profile.textContent, 'Live#1234');
  assert.equal(profile.querySelector('img')!.alt, 'Live');
  assert.equal(
    document.querySelector('main > span')!.getAttribute('title'),
    '猎人',
  );
  translator.restore(document);
  assert.equal(document.body.innerHTML, original);
});

test('distinguishes the account menu entry from player names linking to profiles', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<nav><a class="navbar-item" href="/player-profile/Live%231234"> Player Profile </a>
    <a class="navbar-item" href="/player-profile/Live%231234">Live</a></nav>
    <main><a href="/player-profile/Live%231234">Player Profile</a></main>`,
    '/',
  );
  const original = document.body.innerHTML;
  translator.translate(document);
  const [menu, nickname, player] = document.querySelectorAll('a');
  assert.equal(menu.textContent, ' 玩家资料 ');
  assert.equal(menu.getAttribute('href'), '/player-profile/Live%231234');
  assert.equal(nickname.textContent, 'Live');
  assert.equal(player.textContent, 'Player Profile');
  translator.restore(document);
  assert.equal(document.body.innerHTML, original);
});

test('translates player profile dropdown links and refreshed options without changing names or URLs', (t) => {
  const path = '/player-profile/Wild%231234';
  const { document, translator } = setupDOM(
    t,
    `<main><h1><span>Wild</span>#1234</h1>
    <div x-data><a class="button" href="#">Page Size</a>
      <a href="${path}?limit=5000"><div>Show 5000</div></a></div>
    <div x-data><a class="button" href="#">Leaderboard</a>
      <a href="${path}?ldb_leaderboard_id=STD"><div>Standard</div></a></div>
    <div x-data><a class="button" href="#">Leaderboard Region</a>
      <a href="${path}?ldb_region=CN"><div>China</div></a></div>
    <a href="${path}?ldb_region=CN"><span>Wild</span></a></main>`,
    path,
  );
  const root = document.querySelector('main')!;
  const original = root.innerHTML;
  const options = root.querySelectorAll('a[href^="/player-profile/"]');
  const hrefs = () => [...options].map((a) => a.getAttribute('href'));
  const urls = hrefs();
  translator.translate(root);
  assert.equal(root.querySelector('h1')!.textContent, 'Wild#1234');
  assert.deepEqual(
    [...options].map((a) => a.textContent),
    ['显示 5000 条', '标准模式', '中国', 'Wild'],
  );
  assert.deepEqual(hrefs(), urls);
  translator.restore(root);
  assert.equal(root.innerHTML, original);

  translator.translate(root);
  const mode = options[1];
  const href = `${path}?ldb_leaderboard_id=WLD&ldb_region=CN`;
  mode.setAttribute('href', href);
  mode.innerHTML = '<div>Wild</div>';
  translator.translate(mode);
  assert.equal(mode.textContent, '狂野模式');
  assert.equal(mode.getAttribute('href'), href);
  translator.restore(root);
  assert.equal(mode.textContent, 'Wild');
});

test('translates league filters without changing the BattleTag or option value', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><h1>Leagues#1234</h1><a href="#"><label><input type="checkbox" value="Leagues">Leagues</label></a></main>`,
    '/player-profile/Leagues%231234',
  );
  translator.translate(document);
  assert.equal(document.querySelector('h1')!.textContent, 'Leagues#1234');
  assert.equal(document.querySelector('label')!.textContent, '联赛');
  assert.equal(document.querySelector('input')!.value, 'Leagues');
  translator.restore(document);
  assert.equal(document.querySelector('label')!.textContent, 'Leagues');
});

test('translates the new deck sheet dialog while preserving custom names and form values', (t) => {
  const { document, translator } = setupDOM(
    t,
    '<main><table><tr><td><a href="/deck-sheets/42">Source</a></td><td>Nothing</td></tr></table></main>',
    '/deck-sheets',
  );
  const root = document.querySelector('main')!;
  translator.translate(root);
  const roles = ['Admin', 'Contributor', 'Submitter', 'Viewer', 'Nothing'];
  const roleOptions = roles
    .map((role) => `<option value="${role.toLowerCase()}">${role}</option>`)
    .join('');
  const modal = document.createElement('div');
  modal.innerHTML = `<p>New Deck Sheet</p>
    <form id="sheet_form_new_deck_sheet_inner" phx-submit="submit">
      <label>Name</label><input name="deck_sheet[name]" value="Save">
      <label>Public Role</label><select name="deck_sheet[public_role]">${roleOptions}</select>
      <label>Group</label><select name="deck_sheet[group_id]"><option value="">None</option><option value="42">Admin</option></select>
      <label>Group Role</label><select name="deck_sheet[group_role]">${roleOptions}</select>
      <label>Default Sort</label><select name="deck_sheet[default_sort]">
        <option value="asc_inserted_at">Oldest</option><option value="desc_inserted_at">Latest</option>
        <option value="asc_deck_class">Deck Class ↓</option><option value="desc_deck_class">Deck Class ↑</option>
        <option value="asc_comment" selected>Comment ↓</option><option value="desc_comment">Comment ↑</option>
        <option value="asc_source">Source ↓</option><option value="desc_source">Source ↑</option>
      </select>
    </form><button>Save</button><button>Cancel</button>`;
  root.append(modal);
  const original = modal.innerHTML;
  const values = () =>
    [...modal.querySelectorAll('option')].map((o) => [o.value, o.selected]);
  const before = values();
  translator.translate(modal);
  assert.equal(root.querySelector('a')!.textContent, 'Source');
  assert.equal(root.querySelector('td:last-child')!.textContent, 'Nothing');
  assert.deepEqual(
    [...modal.querySelectorAll('p, label, button')].map((e) => e.textContent),
    [
      '新建套牌表',
      '名称',
      '公开权限',
      '群组',
      '群组权限',
      '默认排序',
      '保存',
      '取消',
    ],
  );
  const translatedRoles = ['管理员', '贡献者', '提交者', '查看者', '无权限'];
  assert.deepEqual(
    [...modal.querySelectorAll('select')].map((select) =>
      [...select.options].map((o) => o.textContent),
    ),
    [
      translatedRoles,
      ['无', 'Admin'],
      translatedRoles,
      [
        '最早',
        '最新',
        '套牌职业 ↓',
        '套牌职业 ↑',
        '备注 ↓',
        '备注 ↑',
        '来源 ↓',
        '来源 ↑',
      ],
    ],
  );
  assert.deepEqual(values(), before);
  assert.equal(modal.querySelector('input')!.value, 'Save');
  assert.equal(
    modal.querySelector('form')!.getAttribute('phx-submit'),
    'submit',
  );
  translator.restore(root);
  assert.equal(modal.innerHTML, original);
});

test('translates only the Edit prefix in a deck sheet dialog title', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><div class="modal"><p class="modal-card-title">Edit First Sheet</p></div></main>`,
    '/deck-sheets',
  );
  const root = document.querySelector('main')!;
  translator.translate(root);
  assert.equal(root.textContent, 'Edit First Sheet');

  const modal = document.createElement('div');
  modal.className = 'modal is-active';
  modal.innerHTML = `<header class="modal-card-head"><p class="modal-card-title">Edit First Sheet</p></header>
    <form id="sheet_form_edit_deck_sheet_inner_42" phx-submit="submit">
      <input name="deck_sheet[name]" value="First Sheet">
    </form>`;
  root.append(modal);
  const original = modal.innerHTML;
  const title = modal.querySelector('p')!;
  translator.translate(modal);
  assert.equal(title.textContent, '编辑 First Sheet');
  assert.equal(modal.querySelector('input')!.value, 'First Sheet');
  translator.restore(modal);
  assert.equal(modal.innerHTML, original);

  title.textContent = '  Edit Save  ';
  translator.translate(title);
  assert.equal(title.textContent, '  编辑 Save  ');
  title.textContent = 'Edit Dragon Warrior';
  translator.translate(title);
  assert.equal(title.textContent, '编辑 Dragon Warrior');
  translator.restore(title);
  assert.equal(title.textContent, 'Edit Dragon Warrior');
});

test('restores settings after notification and moderation updates without changing controls or sheet names', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><select name="default_sheet_id"><option value="42">Chat</option><option value="46">On</option></select>
    <span>Chat</span><button phx-click="toggle" phx-value-channel="browser">Browser: On</button>
    <h3>Blocked Users (0)</h3>
    <button phx-click="erase" data-confirm="Delete the text of all your chat messages? This cannot be undone.">Delete All My Chat Messages</button></main>`,
    '/profile/settings',
  );
  const root = document.querySelector('main')!;
  const [toggle, erase] = root.querySelectorAll('button');
  const heading = root.querySelector('h3')!;
  const original = root.innerHTML;
  translator.translate(root);
  assert.deepEqual(
    [...root.querySelectorAll('option')].map((o) => o.textContent),
    ['Chat', 'On'],
  );
  assert.equal(root.querySelector('span')!.textContent, '聊天');
  assert.equal(toggle.textContent, '浏览器通知：开启');
  assert.equal(toggle.getAttribute('phx-value-channel'), 'browser');
  assert.equal(heading.textContent, '已屏蔽的用户（0）');
  assert.equal(erase.textContent, '删除我的所有聊天消息');
  assert.equal(
    erase.getAttribute('data-confirm'),
    '确定要清空你发出的所有聊天消息的正文吗？此操作无法撤销。',
  );
  assert.equal(erase.getAttribute('phx-click'), 'erase');
  translator.restore(root);
  assert.equal(root.innerHTML, original);
  translator.translate(root);
  toggle.textContent = 'Browser: Off';
  heading.textContent = 'Blocked Users (12)';
  translator.translate(root);
  assert.equal(toggle.textContent, '浏览器通知：关闭');
  assert.equal(heading.textContent, '已屏蔽的用户（12）');
  translator.restore(root);
  assert.equal(toggle.textContent, 'Browser: Off');
  assert.equal(heading.textContent, 'Blocked Users (12)');
});

test('translates and restores the meta chart toggle and dynamically inserted legend hint', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><button phx-click="toggle_chart" phx-target="1" title="Toggle winrate chart"><span>Chart</span></button></main>`,
    '/meta?format=2',
  );
  const root = document.querySelector('main')!;
  const button = root.querySelector('button')!;
  translator.translate(root);
  assert.equal(button.title, '显示或隐藏胜率图表');
  assert.equal(button.getAttribute('phx-click'), 'toggle_chart');
  assert.equal(button.getAttribute('phx-target'), '1');

  const chart = document.createElement('section');
  chart.innerHTML = `<h2>Winrate vs. Popularity</h2><span> Click a class in the legend to toggle </span>`;
  root.append(chart);
  const original = chart.innerHTML;
  translator.translate(chart);
  assert.equal(chart.querySelector('h2')!.textContent, '胜率与热度');
  assert.equal(
    chart.querySelector('span')!.textContent,
    ' 点击图例中的职业可显示或隐藏该职业的套牌 ',
  );
  translator.restore(root);
  assert.equal(button.title, 'Toggle winrate chart');
  assert.equal(chart.innerHTML, original);
});

test('restores deck filters and translates updated limits without changing filter values', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><a href="#"><span>Arcane Seal Nerf</span></a>
    <div hidden><a href="/decks?format=2&amp;period=arcane_seal_nerf">Arcane Seal Nerf</a></div>
    <a href="#"><span>Missing Dust</span></a>
    <div x-data><a class="button">Opponent Archetype</a><a href="#" phx-value-value="Handlock"><span>Handlock</span></a></div>
    <input name="max_missing_dust" placeholder="Custom max..." aria-label="Custom max missing dust">
    <button>Apply</button></main>`,
  );
  const root = document.querySelector('main')!;
  const original = root.innerHTML;
  const [trigger, option, dust, , archetype] = root.querySelectorAll('a');
  const input = root.querySelector('input')!;
  translator.translate(root);
  assert.equal(trigger.textContent, '奥术封印削弱后');
  assert.equal(option.textContent, '奥术封印削弱后');
  assert.equal(
    option.getAttribute('href'),
    '/decks?format=2&period=arcane_seal_nerf',
  );
  assert.equal(dust.textContent, '缺少的奥术之尘');
  assert.equal(archetype.textContent, '手牌术');
  assert.equal(archetype.getAttribute('phx-value-value'), 'Handlock');
  assert.equal(input.getAttribute('placeholder'), '自定义上限…');
  assert.equal(input.getAttribute('aria-label'), '自定义缺少的奥术之尘上限');
  assert.equal(root.querySelector('button')!.textContent, '应用');
  translator.restore(root);
  assert.equal(root.innerHTML, original);
  translator.translate(root);
  const label = dust.querySelector('span')!.firstChild as Text;
  label.data = '≤ 1,600 Dust';
  translator.translate(label);
  assert.equal(dust.textContent, '≤ 1,600 尘');
  translator.restore(root);
  assert.equal(dust.textContent, '≤ 1,600 Dust');
});

test('translates deck summary labels and units and restores the latest values', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><div id="deck_summary_stats">
      <div id="deck_summary_turns"><span>7.9</span><span> Avg Turns </span></div>
      <div id="deck_summary_duration"><span> 6.7m </span><span>Avg Duration</span></div>
      <div id="deck_summary_climbing_speed"><span>1.6⭐/h</span><span>Climbing Speed</span></div>
    </div><span>6.7m</span><span>1.6⭐/h</span></main>`,
    '/deck/43304272',
  );
  const root = document.querySelector('main')!;
  const original = root.innerHTML;
  translator.translate(root);
  assert.deepEqual(
    [...root.querySelectorAll('span')].map((span) => span.textContent),
    [
      '7.9',
      ' 平均回合数 ',
      ' 6.7 分钟 ',
      '平均时长',
      '1.6⭐/小时',
      '上分速度',
      '6.7m',
      '1.6⭐/h',
    ],
  );
  translator.restore(root);
  assert.equal(root.innerHTML, original);

  translator.translate(root);
  const duration = root.querySelector('#deck_summary_duration span')!
    .firstChild as Text;
  duration.data = '8m';
  translator.translate(duration);
  assert.equal(duration.data, '8 分钟');
  translator.restore(root);
  assert.equal(duration.data, '8m');
});

test('translates deck grid card counts and class icon alt text only in their own contexts', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><a href="/card/130790" aria-label="2x Witch's Apprentice"></a>
    <a href="/deck/130790" aria-label="2x Witch's Apprentice"></a>
    <img src="/images/icons/druid.png" alt="druid">
    <img src="/images/icons/deathknight.png" alt="deathknight">
    <img src="/avatar.png" alt="druid"><span>druid</span></main>`,
  );
  const root = document.querySelector('main')!;
  const original = root.innerHTML;
  const [card, deck] = root.querySelectorAll('a');
  translator.translate(root);
  assert.equal(card.getAttribute('aria-label'), "2x Witch's Apprentice");
  assert.deepEqual(
    [...root.querySelectorAll('img')].map((img) => img.alt),
    ['德鲁伊', '死亡骑士', 'druid'],
  );
  assert.equal(root.querySelector('span')!.textContent, 'druid');
  translator.replaceResources({
    ...createTranslationResources(dictionary),
    cardDictionary: { "Witch's Apprentice": '女巫的学徒' },
    cardNamesByDbfId: { '130790': '女巫的学徒' },
  });
  translator.translate(root);
  assert.equal(card.getAttribute('aria-label'), '2x 女巫的学徒');
  assert.equal(deck.getAttribute('aria-label'), "2x Witch's Apprentice");
  translator.restore(root);
  assert.equal(root.innerHTML, original);
});

test('resolves card names independently of game modes after card data arrives', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><nav>Brawl</nav><h1> Brawl </h1>
      <table><tr><td>Name</td><td>Brawl</td></tr></table>
      <a href="/card/75" aria-label="2x Brawl" title="Brawl (Spell)"><img alt="Brawl"><span class="card-name"> Brawl </span></a>
    </main>`,
    '/card/75',
  );
  const root = document.querySelector('main')!;
  const original = root.innerHTML;
  const card = root.querySelector('a')!;
  translator.translate(root);
  assert.equal(root.querySelector('nav')!.textContent, '乱斗模式');
  assert.equal(root.querySelector('h1')!.textContent, ' Brawl ');
  assert.equal(card.textContent, ' Brawl ');
  assert.equal(card.querySelector('img')!.alt, 'Brawl');
  translator.replaceResources(
    createTranslationResources(dictionary, {
      dictionary: { Brawl: '绝命乱斗' },
      namesByDbfId: { '75': '绝命乱斗' },
      textsByDbfId: {},
      flavorsByDbfId: {},
      keywordDictionary: {},
    }),
  );
  translator.translate(root);
  assert.equal(root.querySelector('nav')!.textContent, '乱斗模式');
  assert.equal(root.querySelector('h1')!.textContent, ' 绝命乱斗 ');
  assert.equal(root.querySelector('td:last-child')!.textContent, '绝命乱斗');
  assert.equal(card.textContent, ' 绝命乱斗 ');
  assert.equal(card.querySelector('img')!.alt, '绝命乱斗');
  assert.equal(card.getAttribute('aria-label'), '2x 绝命乱斗');
  assert.equal(card.title, '绝命乱斗（法术）');
  translator.restore(root);
  assert.equal(root.innerHTML, original);
});

test('translates nested card fields and bare labels once after loading and restores each node', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main>
    <h1><span>Brawl</span><button phx-click="copy">Copy</button></h1>
    <a href="/card/75" title="Brawl" aria-label=" Brawl "><span class="card-name"><b>Brawl</b></span></a>
    <table><tr><td>Text</td><td> <b>Draw</b> a card. </td></tr></table>
  </main>`,
    '/card/75',
  );
  const root = document.querySelector('main')!;
  const original = root.innerHTML;
  const card = root.querySelector('a')!;
  const cell = root.querySelector('td:last-child')!;
  const bold = cell.querySelector('b')!;
  translator.translate(root);
  assert.equal(root.querySelector('h1 span')!.textContent, 'Brawl');
  assert.equal(root.querySelector('button')!.textContent, '复制');
  assert.equal(card.textContent, 'Brawl');
  assert.equal(card.title, 'Brawl');
  assert.equal(card.getAttribute('aria-label'), ' Brawl ');
  assert.equal(cell.textContent, ' Draw a card. ');
  translator.replaceResources({
    ...createTranslationResources(dictionary),
    cardDictionary: { Brawl: '绝命乱斗' },
    cardNamesByDbfId: { '75': '绝命乱斗' },
    cardTextsByDbfId: { '75': '抽一张牌。' },
  });
  translator.translate(root);
  translator.translate(root);
  assert.equal(root.querySelector('h1 span')!.textContent, '绝命乱斗');
  assert.equal(root.querySelector('button')!.textContent, '复制');
  assert.equal(root.querySelector('button')!.getAttribute('phx-click'), 'copy');
  assert.equal(card.textContent, '绝命乱斗');
  assert.equal(card.title, '绝命乱斗');
  assert.equal(card.getAttribute('aria-label'), ' 绝命乱斗 ');
  assert.equal(cell.textContent, ' 抽一张牌。 ');
  translator.restore(root);
  assert.equal(cell.querySelector('b'), bold);
  assert.equal(root.innerHTML, original);
});

test('card links acting as buttons keep card semantics while nested controls translate normally', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main>
    <a href="/card/75" role="button" title="Brawl" aria-label="2x Brawl" phx-click="preview">
      <span class="card-name"><b>Brawl</b></span><span role="button" title="Copy">Copy</span>
    </a><button>Brawl</button></main>`,
  );
  const original = document.body.innerHTML;
  const card = document.querySelector('a')!;
  const name = card.querySelector('b')!;
  translator.translate(document);
  assert.equal(name.textContent, 'Brawl');
  assert.equal(card.title, 'Brawl');
  assert.equal(document.querySelector('button')!.textContent, '乱斗模式');
  translator.replaceResources({
    ...createTranslationResources(dictionary),
    cardDictionary: { Brawl: '绝命乱斗' },
    cardNamesByDbfId: { '75': '绝命乱斗' },
  });
  translator.translate(document);
  assert.equal(name.textContent, '绝命乱斗');
  assert.equal(card.title, '绝命乱斗');
  assert.equal(card.getAttribute('aria-label'), '2x 绝命乱斗');
  assert.equal(card.getAttribute('phx-click'), 'preview');
  assert.equal(
    card.querySelector<HTMLElement>('[role="button"]')!.title,
    '复制',
  );
  translator.restore(document);
  assert.equal(document.body.innerHTML, original);
});

test('shows formatted card data as plain text and restores original markup', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><table>
  <tr><td>Text</td><td> <b>Battlecry:</b> Draw a card. </td></tr>
  <tr><td>Flavor Text</td><td>Flavor</td></tr>
  </table></main>`,
    '/card/1',
  );
  const original = document.body.innerHTML;
  translator.replaceResources({
    ...createTranslationResources(dictionary),
    cardTextsByDbfId: {
      '1': '<b>战吼：</b>抽一张牌。<br/>若 1 < 2，<i>再抽一张。</i>',
    },
    cardFlavorsByDbfId: { '1': '<i>趣味描述</i>' },
  });
  translator.translate(document);
  const [text, flavor] = document.querySelectorAll('td:last-child');
  assert.equal(text.textContent, ' 战吼：抽一张牌。\n若 1 < 2，再抽一张。 ');
  assert.equal(flavor.textContent, '趣味描述');
  assert.equal(document.querySelector('i'), null);
  translator.restore(document);
  assert.equal(document.body.innerHTML, original);
});

test('keeps card detail values separate from matching UI labels while data loads', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><span>Draw</span><table>
      <tr><td>Text</td><td>Draw</td></tr>
      <tr><td>Flavor Text</td><td>Brawl</td></tr>
      <tr><td>Keywords</td><td>Attack</td></tr>
    </table></main>`,
    '/card/1',
  );
  const root = document.querySelector('main')!;
  const original = root.innerHTML;
  const values = () =>
    [...root.querySelectorAll('td:last-child')].map((cell) => cell.textContent);
  translator.translate(root);
  assert.equal(root.querySelector('span')!.textContent, '平局');
  assert.deepEqual(values(), ['Draw', 'Brawl', 'Attack']);

  translator.replaceResources({
    ...createTranslationResources(dictionary),
    cardTextsByDbfId: { '1': '抽牌' },
    cardFlavorsByDbfId: { '1': '一场混战' },
    cardKeywordDictionary: { Attack: '攻击' },
  });
  translator.translate(root);
  assert.deepEqual(values(), ['抽牌', '一场混战', '攻击']);
  translator.restore(root);
  assert.equal(root.innerHTML, original);
});

test('translates card detail fields by dbf id and restores whitespace and empty cells', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><table>
    <tr><td>Text</td><td> \nExample text\t</td></tr>
    <tr><td>Flavor Text</td><td> Example flavor </td></tr>
    <tr><td>Keywords</td><td>Battlecry</td></tr>
    <tr><td>Text</td><td> \n\t</td></tr>
  </table></main>`,
    '/card/1',
  );
  const root = document.querySelector('main')!;
  const original = root.innerHTML;
  const values = () =>
    [...root.querySelectorAll('td:last-child')].map((cell) => cell.textContent);
  const english = values();
  translator.replaceResources({
    ...createTranslationResources(dictionary),
    cardTextsByDbfId: { '1': '正文' },
    cardFlavorsByDbfId: { '1': '趣味文字' },
    cardKeywordDictionary: { Battlecry: '战吼' },
  });
  translator.translate(root);
  assert.deepEqual(values(), [' \n正文\t', ' 趣味文字 ', '战吼', ' \n\t']);
  translator.restore(root);
  assert.equal(root.innerHTML, original);

  window.location.pathname = '/card/2';
  translator.translate(root);
  assert.deepEqual(values().slice(0, 2), english.slice(0, 2));
  translator.restore(root);
  window.location.pathname = '/deck/1';
  translator.translate(root);
  assert.deepEqual(values(), english);
});

test('preserves whitespace in deck names and native rune options', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<div class="deck-title"> \nAttack Druid\t</div><div class="deck-title"><select><option> BUU Egg DK </option></select></div>`,
  );
  const original = document.body.innerHTML;
  translator.translate(document);
  assert.equal(document.querySelector('div')!.textContent, ' \n攻击德\t');
  assert.equal(document.querySelector('option')!.textContent, ' 血邪邪蛋DK ');
  translator.restore(document);
  assert.equal(document.body.innerHTML, original);
});

test('translates the homepage Omni Bar help without changing the search label or input', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><form id="omni_bar_form" phx-change="change">
    <input name="search" aria-label="Search HSGuru" value="Deckcode">
    </form></main>`,
    '/',
  );
  const root = document.querySelector('main')!;
  translator.translate(root);
  const input = root.querySelector('input')!;
  assert.equal(input.getAttribute('aria-label'), 'Search HSGuru');
  assert.equal(input.value, 'Deckcode');

  const modal = document.createElement('div');
  modal.innerHTML = `<p>Omni Bar</p>
    <div>Type or paste something to get relevant links. Currently supported:</div>
    <ul><li>Battlefy link</li><li>Deckcode</li><li>Battletags</li></ul>
    <div>More is planned! If you have an idea join my discord to share it after checking the pinned post</div>`;
  root.append(modal);
  const original = modal.innerHTML;
  translator.translate(modal);
  assert.deepEqual(
    [...modal.querySelectorAll('p, div, li')].map((el) => el.textContent),
    [
      '万能搜索框',
      '输入或粘贴内容，即可获取相关链接。目前支持：',
      'Battlefy 链接',
      '套牌代码',
      '战网昵称',
      '更多功能正在计划中！如果你有好的想法，欢迎加入我的 Discord，查看置顶消息后分享你的建议。',
    ],
  );
  translator.restore(root);
  assert.equal(modal.innerHTML, original);
});

test('translates and restores homepage badges, tooltips and dynamically added streamers', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><div title="Peaked by Maxiebon1234"><svg></svg><span>Peak: Maxiebon1234</span></div>
    <span class="legend-rank">13</span>
    <div title="First streamed by pacifist_hs"><span>1st: pacifist_hs</span></div>
    <a href="/streamer-decks?deck_id=42689082" title="Streamed by 6 streamers"><span>Streamed: 6</span></a></main>`,
    '/',
  );
  const root = document.querySelector('main')!;
  const originalMarkup = root.innerHTML;
  translator.translate(root);
  assert.equal(
    root.querySelector('div span')!.textContent,
    '最佳战绩：Maxiebon1234',
  );
  assert.equal(
    root.querySelector('div')!.getAttribute('title'),
    '最佳战绩由 Maxiebon1234 达成',
  );
  assert.equal(
    root.querySelectorAll('div')[1].textContent,
    '首播：pacifist_hs',
  );
  assert.equal(
    root.querySelectorAll('div')[1].getAttribute('title'),
    '最早使用此套牌直播的主播：pacifist_hs',
  );
  assert.equal(root.querySelector('.legend-rank')!.textContent, '13');
  assert.equal(root.querySelector('a')!.textContent, '主播：6');
  assert.equal(
    root.querySelector('a')!.getAttribute('title'),
    '已有 6 位主播使用此套牌直播',
  );
  assert.equal(
    root.querySelector('a')!.getAttribute('href'),
    '/streamer-decks?deck_id=42689082',
  );
  const translatedMarkup = root.innerHTML;
  translator.translate(root);
  assert.equal(root.innerHTML, translatedMarkup);

  const added = document.createElement('div');
  added.setAttribute('title', 'First streamed by 뀨효미');
  added.textContent = '1st: 뀨효미';
  root.append(added);
  translator.translate(added);
  assert.equal(added.textContent, '首播：뀨효미');
  assert.equal(added.getAttribute('title'), '最早使用此套牌直播的主播：뀨효미');
  translator.restore(root);
  assert.equal(added.textContent, '1st: 뀨효미');
  assert.equal(added.getAttribute('title'), 'First streamed by 뀨효미');
  added.remove();
  assert.equal(root.innerHTML, originalMarkup);
});

test('embeds distinct 48px transparent WebP images for blood, frost and unholy runes', () => {
  assertTransparentWebpIcons([runeImages.B, runeImages.F, runeImages.U], 3);
});

test('describes the counts of each rune in a deck title', () => {
  assert.equal(describeDeckRunes(['B', 'U', 'U']), '鲜血 ×1、邪恶 ×2');
  assert.equal(describeDeckRunes(['B', 'F', 'U']), '鲜血 ×1、冰霜 ×1、邪恶 ×1');
  assert.equal(describeDeckRunes(['B', 'B', 'U', 'U']), '鲜血 ×2、邪恶 ×2');
});

test('decorates deck titles without replacing their text node or altering site attributes', (t) => {
  const { document, translator } = setupDOM(
    t,
    '<main><h2><a href="/deck/123" phx-value-name="BUU Egg DK"> \nBUU Egg DK\t </a></h2></main>',
  );
  const link = document.querySelector('a')!;
  const node = link.firstChild!;
  const originalMarkup = link.outerHTML;
  translator.translate(document);
  assert.equal(node.parentNode, link);
  assert.equal(link.lastChild, node);
  assert.equal(node.textContent, ' \n蛋DK\t ');
  assert.equal(link.getAttribute('phx-value-name'), 'BUU Egg DK');
  const icons = link.querySelector(runeIconSelector)!;
  assert.equal(icons.getAttribute('aria-label'), '鲜血 ×1、邪恶 ×2');
  assert.equal(icons.hasAttribute('title'), false);
  assert.equal(icons.getAttribute('role'), 'img');
  assert.equal(icons.textContent, '');
  assert.deepEqual(
    [...icons.querySelectorAll('img')].map((img) => img.getAttribute('src')),
    [runeImages.B, runeImages.U, runeImages.U],
  );
  assert.ok(
    [...icons.querySelectorAll('img')].every(
      (img) =>
        img.getAttribute('alt') === '' &&
        img.getAttribute('width') === '18' &&
        img.style.width === 'max(18px, 1em)' &&
        img.style.height === 'max(18px, 1em)',
    ),
  );

  translator.translate(document);
  translator.translate(node);
  translator.translate(icons);
  translator.translate(icons.firstChild!);
  assert.equal(link.querySelectorAll(runeIconSelector).length, 1);
  assert.equal(link.querySelectorAll('img').length, 3);
  translator.restore(document);
  assert.equal(link.outerHTML, originalMarkup);
  translator.translate(document);
  assert.equal(link.querySelectorAll('img').length, 3);
  translator.restore(node);
  assert.equal(link.outerHTML, originalMarkup);
});

test('decorates detail headings, table cells, archetype links and filter options', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main>
    <h1>BBF Control DK Standard</h1>
    <div class="deck-title">BFU Rainbow DK</div>
    <div class="archetype-name">FFF Frost DK</div>
    <a href="/archetype/123">XL BUU Egg DK</a>
    <div x-data="{}"><a class="button">Archetypes</a><div><a phx-value-value="BUU Egg DK">BUU Egg DK</a></div></div>
    <div x-data="{}"><a class="button">Opponent Archetype</a><div><a phx-value-value="BBF Control DK">BBF Control DK</a></div></div>
    <div class="deck-title"><select><option>BUU Egg DK</option></select></div>
    <p>BUU Egg DK</p><a href="/player/123">BUU Egg DK</a>
  </main>`,
    '/deck/123',
  );
  translator.translate(document);
  assert.equal(document.querySelectorAll(runeIconSelector).length, 6);
  assert.equal(document.querySelector('h1')!.textContent, '控制DK 标准模式');
  assert.equal(document.querySelector('option')!.textContent, '血邪邪蛋DK');
  assert.equal(document.querySelector('option img'), null);
  assert.equal(document.querySelector('p')!.textContent, 'BUU Egg DK');
  assert.equal(
    document.querySelector('a[href="/player/123"]')!.textContent,
    'BUU Egg DK',
  );
  const option = document.querySelector('[phx-value-value="BUU Egg DK"]')!;
  assert.equal(option.textContent, '蛋DK');
  assert.equal(option.getAttribute('phx-value-value'), 'BUU Egg DK');
  translator.restore(document);
  assert.equal(document.querySelectorAll(runeIconSelector).length, 0);
  assert.equal(option.textContent, 'BUU Egg DK');
});

test('translates asynchronously loaded favorite results without changing search or selection values', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><search aria-label="Favorite archetype search">
    <label>Search archetype to favorite</label>
    <input type="search" value="Warrior" placeholder="Favorite archetype...">
    <button aria-label="Clear archetype search"></button></search>
    <p>via Dragon Pirate Warrior</p></main>`,
    '/matchups',
  );
  const root = document.querySelector('main')!;
  const search = root.querySelector('search')!;
  const original = root.innerHTML;
  translator.translate(root);
  assert.equal(search.getAttribute('aria-label'), '搜索要收藏的套牌类型');
  assert.equal(search.querySelector('input')!.placeholder, '搜索套牌类型…');
  assert.equal(search.querySelector('input')!.value, 'Warrior');
  assert.equal(
    root.querySelector('p')!.textContent,
    'via Dragon Pirate Warrior',
  );

  const results = document.createElement('div');
  results.id = 'favorite_archetype_search_results';
  results.setAttribute('aria-label', 'Matching archetypes');
  results.innerHTML = `<button role="option" data-archetype="Dragon Warrior" phx-click="toggle_favorite_from_search" phx-value-archetype="Dragon Warrior">
    <div><div> Dragon Warrior </div><div>via Dragon Pirate Warrior</div></div>
    <span> 2722 games </span><span>Favorite</span></button>
    <button phx-value-archetype="XL HL Blood DK"><div>XL HL Blood DK</div><span>1 game</span></button>
    <button phx-value-archetype="BUU Egg DK"><div>BUU Egg DK</div><span>1,600 games</span></button>`;
  search.append(results);
  const originalResults = results.outerHTML;
  translator.translate(results);
  const [warrior, wild, runes] = results.querySelectorAll('button');
  assert.equal(results.getAttribute('aria-label'), '匹配的套牌类型');
  assert.equal(warrior.getAttribute('phx-value-archetype'), 'Dragon Warrior');
  assert.equal(warrior.getAttribute('data-archetype'), 'Dragon Warrior');
  assert.equal(
    warrior.getAttribute('phx-click'),
    'toggle_favorite_from_search',
  );
  assert.equal(warrior.querySelector('div > div')!.textContent, ' 龙战 ');
  assert.ok(warrior.textContent!.includes('匹配套牌：龙海盗战'));
  assert.equal(warrior.querySelector('span')!.textContent, ' 2722 局 ');
  assert.equal(warrior.lastElementChild!.textContent, '收藏');
  assert.equal(wild.textContent, 'XL宇宙血DK1 局');
  assert.equal(runes.textContent, '蛋DK1,600 局');
  assert.equal(runes.querySelectorAll(runeIconSelector).length, 1);
  translator.restore(root);
  assert.equal(results.outerHTML, originalResults);
  results.remove();
  assert.equal(root.innerHTML, original);
});

test('translates streamer badges, filters and Twitch labels while preserving streamers and links', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><a href="/streamer-decks?black_empire=yes">Includes BE Cards</a>
    <input placeholder="Search streamers" aria-label="Search streamers">
    <abbr title="Legend Peak">Peak</abbr>
    <a href="/streamer-decks?twitch_id=12" class="is-link">Live</a>
    <a href="/streamer-decks?twitch_id=13"><span class="tw-truncate">Hunter</span></a>
    <a href="https://www.twitch.tv/live" aria-label="Twitch Channel Live"><svg></svg><span>Live</span><span class="tw-uppercase"><span></span> Live </span></a>
    <a href="https://www.twitch.tv/example" aria-label=" Twitch Channel 西陵珩 "></a>
    <a href="/other" aria-label="Twitch Channel Other"></a></main>`,
    '/streamer-decks',
  );
  const root = document.querySelector('main')!;
  const original = root.innerHTML;
  translator.translate(root);
  const [filter, name, option, channel, localized, other] =
    root.querySelectorAll('a');
  assert.equal(filter.textContent, '包含“黑暗帝国的统治”卡牌');
  assert.equal(filter.getAttribute('href'), '/streamer-decks?black_empire=yes');
  assert.equal(root.querySelector('input')!.placeholder, '搜索主播');
  assert.equal(root.querySelector('abbr')!.title, '传说最高排名');
  assert.equal(name.textContent, 'Live');
  assert.equal(option.textContent, 'Hunter');
  assert.equal(channel.getAttribute('aria-label'), 'Live 的 Twitch 频道');
  assert.equal(channel.textContent, 'Live 直播中 ');
  assert.equal(localized.getAttribute('aria-label'), ' 西陵珩 的 Twitch 频道 ');
  assert.equal(other.getAttribute('aria-label'), 'Twitch Channel Other');
  translator.restore(root);
  assert.equal(root.innerHTML, original);
});

test('decorates matchup row and column headers', (t) => {
  const { document, translator } = setupDOM(
    t,
    '<main><table><thead><tr><th><button phx-value-sort_by="opponent_123">BBF Control DK</button></th></tr></thead><tbody><tr><td class="sticky-column">BUU Egg DK</td></tr></tbody></table></main>',
    '/matchups',
  );
  translator.translate(document);
  assert.equal(document.querySelectorAll(runeIconSelector).length, 2);
  assert.equal(document.querySelector('td')!.textContent, '蛋DK');
});

test('translates nested matchup buttons and tooltip attributes across standard and wild updates', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><table><thead><tr><th><button phx-value-sort_by="opponent_Aggro Warlock"><span>Aggro Warlock</span></button></th></tr></thead>
    <tbody><tr>
      <td data-balloon-pos="right" aria-label="Aggro Warlock - 581917 games"><span>57.9</span></td>
      <td class="sticky-column"><button aria-label="favorite" phx-value-archetype="Aggro Warlock"></button><span><button phx-click="choose_deck_archetype" phx-value-archetype="Aggro Warlock" title="Choose from 5 deck archetypes"><span>Aggro Warlock</span><span><svg></svg></span></button></span></td>
      <td data-balloon-pos="up" aria-label="Aggro Warlock versus C'Thun DH - 54.4% 67947 games"><span>54.4</span></td>
      <td class="sticky-column"><a href="/archetype/Quest%20Priest" title="Go to Quest Priest"><span>Quest Priest</span></a></td>
    </tr></tbody></table><p>Aggro Warlock</p><button phx-value-archetype="Aggro Warlock"><span>Aggro Warlock</span></button></main>`,
    '/matchups',
  );
  const root = document.querySelector('main')!;
  const originalMarkup = root.innerHTML;
  translator.translate(root);
  const button = root.querySelector(
    'button[phx-click="choose_deck_archetype"]',
  )!;
  assert.equal(button.textContent, '快攻术');
  assert.equal(button.getAttribute('title'), '从 5 种套牌类型中选择');
  assert.equal(button.getAttribute('phx-value-archetype'), 'Aggro Warlock');
  assert.equal(root.querySelector('th button')!.textContent, '快攻术');
  assert.equal(
    root.querySelectorAll('td')[0].getAttribute('aria-label'),
    '快攻术：581917 局',
  );
  assert.equal(root.querySelectorAll('td')[0].textContent, '57.9');
  assert.equal(
    root.querySelectorAll('td')[2].getAttribute('aria-label'),
    '快攻术 对阵 克苏恩瞎：胜率 54.4%，67947 局',
  );
  assert.equal(root.querySelector('a')!.getAttribute('title'), '查看任务牧');
  assert.equal(root.querySelector('p')!.textContent, 'Aggro Warlock');
  assert.equal(
    root.querySelector(':scope > button')!.textContent,
    'Aggro Warlock',
  );
  const translatedMarkup = root.innerHTML;
  translator.translate(root);
  assert.equal(root.innerHTML, translatedMarkup);
  translator.restore(root);
  assert.equal(root.innerHTML, originalMarkup);

  // 模式切换后站点异步替换表体；新节点应翻译，站点事件参数保持原文。
  const body = root.querySelector('tbody')!;
  body.innerHTML = `<tr><td class="sticky-column"><span><button phx-click="choose_deck_archetype" phx-value-archetype="Highlander Druid" title="Choose from 4 deck archetypes"><span>Highlander Druid</span></button></span></td>
    <td class="sticky-column"><span><button phx-click="choose_deck_archetype" phx-value-archetype="Mill Druid"><span>Mill Druid</span></button></span></td>
    <td class="sticky-column"><span><button phx-click="choose_deck_archetype" phx-value-archetype="Linecracker Druid"><span>Linecracker Druid</span></button></span></td>
    <td class="sticky-column"><span>BFU Handbuff DK</span></td>
    <td aria-label="Highlander Druid versus Mill Druid - 0% 0 games">0</td></tr>`;
  const wildMarkup = body.innerHTML;
  translator.translate(body);
  assert.deepEqual(
    [...body.querySelectorAll('button')].map((el) => el.textContent),
    ['宇宙德', '爆牌德', '阵线破坏者德'],
  );
  assert.equal(
    body.querySelector('button')!.getAttribute('phx-value-archetype'),
    'Highlander Druid',
  );
  assert.equal(
    body.querySelector('button')!.getAttribute('title'),
    '从 4 种套牌类型中选择',
  );
  assert.equal(
    body.querySelector('td[aria-label]')!.getAttribute('aria-label'),
    '宇宙德 对阵 爆牌德：胜率 0%，0 局',
  );
  assert.equal(body.querySelectorAll(runeIconSelector).length, 1);
  translator.restore(body);
  assert.equal(body.innerHTML, wildMarkup);
});

test('translates the matchup archetype chooser without replacing its name span or links', (t) => {
  const { document, translator } = setupDOM(
    t,
    `<main><div id="deck_archetype_modal" role="dialog" aria-label="Choose Deck Archetype"><header><p>Choose Deck Archetype</p><button aria-label="Close modal"></button></header>
    <section class="modal-card-body"><p><span>Highlander Druid</span> contains multiple deck archetypes. Select which one you want to view:</p>
    <a href="/archetype/Highlander%20Druid"><span>Highlander Druid</span></a>
    <a href="/archetype/XL%20Highlander%20Druid"><span>XL Highlander Druid</span></a></section><footer><button>Cancel</button></footer></div></main>`,
    '/matchups',
  );
  const modal = document.querySelector('[role="dialog"]')!;
  const originalMarkup = modal.outerHTML;
  const name = modal.querySelector('.modal-card-body p span');
  translator.translate(modal);
  assert.equal(modal.getAttribute('aria-label'), '选择套牌类型');
  assert.equal(modal.querySelector('header p')!.textContent, '选择套牌类型');
  assert.equal(
    modal.querySelector('header button')!.getAttribute('aria-label'),
    '关闭窗口',
  );
  assert.equal(
    modal.querySelector('.modal-card-body p')!.textContent,
    '宇宙德 包含多个套牌类型，请选择要查看的类型：',
  );
  assert.strictEqual(modal.querySelector('.modal-card-body p span'), name);
  assert.equal(
    modal.querySelector('a')!.getAttribute('href'),
    '/archetype/Highlander%20Druid',
  );
  assert.equal(modal.querySelector('footer button')!.textContent, '取消');
  translator.restore(modal);
  assert.equal(modal.outerHTML, originalMarkup);
});

test('handles new, changed, removed and site-replaced rune titles', (t) => {
  const { document, translator } = setupDOM(
    t,
    '<main><a href="/deck/123">BUU Egg DK</a></main>',
  );
  const root = document.querySelector('main')!;
  const link = root.querySelector('a')!;
  const node = link.firstChild as unknown as Text;
  translator.translate(root);
  node.data = 'FFF Frost DK';
  translator.translate(node);
  assert.equal(
    link.querySelector(runeIconSelector)!.getAttribute('aria-label'),
    '冰霜 ×3',
  );
  assert.equal(link.textContent, '冰霜DK');
  link.querySelector(runeIconSelector)!.remove();
  translator.translate(link);
  assert.equal(link.querySelectorAll('img').length, 3);
  translator.restore(root);
  assert.equal(link.textContent, 'FFF Frost DK');
  translator.translate(root);
  node.data = 'Blood DK';
  translator.translate(node);
  assert.equal(link.querySelector(runeIconSelector), null);
  assert.equal(link.textContent, '血DK');
  translator.restore(link);
  assert.equal(link.textContent, 'Blood DK');

  link.textContent = 'BBUU Chef Druid';
  translator.translate(link);
  assert.equal(link.querySelectorAll('img').length, 4);
  translator.restore(link);
  assert.equal(link.textContent, 'BBUU Chef Druid');

  const added = document.createElement('a');
  added.setAttribute('href', '/deck/456');
  added.textContent = 'BUU Egg DK';
  root.append(added);
  translator.translate(added);
  assert.equal(added.querySelectorAll('img').length, 3);
  added.lastChild!.remove();
  translator.translate(added);
  assert.equal(added.childNodes.length, 0);
});

test('leaves explicit clipboard content alone even beside a copyable deck', (t) => {
  const { document, Event } = setupDOM(
    t,
    `<main><button aria-label="Copy"></button>
    <h2><a href="/deck/123">Face Hunter</a><span>${'A'.repeat(50)}</span></h2></main>`,
  );
  const button = document.querySelector('button')!;
  const writes: string[] = [];
  installDeckCopyButtonTranslation(
    () => true,
    (text) => writes.push(text),
  );
  for (const value of [
    'https://www.hsguru.com/deck/456',
    '',
    '### 猎人\n# Class: Hunter',
  ]) {
    button.setAttribute('data-clipboard-text', value);
    assert.ok(
      button.dispatchEvent(
        new Event('click', { bubbles: true, cancelable: true }),
      ),
    );
  }
  assert.deepEqual(writes, []);
});

test('does not take over separate copy buttons or explicit ClipboardJS targets', (t) => {
  const { document, Event } = setupDOM(
    t,
    `<main>
    <section class="decklist-info"><h2><a href="/deck/123">Face Hunter</a><span>${'A'.repeat(50)}</span></h2>
    <button data-clipboard-target="#link" aria-label="Copy"></button>
    <button aria-label="Copy link">Copy</button></section>
    <aside><input id="link" value="https://example.com"><button>Copy</button></aside>
  </main>`,
  );
  const writes: string[] = [];
  installDeckCopyButtonTranslation(
    () => true,
    (text) => writes.push(text),
  );
  for (const button of document.querySelectorAll('button')) {
    assert.ok(
      button.dispatchEvent(
        new Event('click', { bubbles: true, cancelable: true }),
      ),
    );
  }
  assert.deepEqual(writes, []);
});

test('uses the title in the clicked grid entry and skips ambiguous copy targets', (t) => {
  const entry = (
    id: number,
    code: string,
  ) => `<div class="decklist-info"><div class="level">
    <div><button aria-label="Copy"></button></div>
    <div class="deck-text"><h2 class="deck-title"><a href="/deck/${id}">XL BUU Egg DK</a><span>${code}</span></h2></div>
    <div class="level-right"></div></div></div>`;
  const code = 'B'.repeat(50);
  const { document, Event, translator } = setupDOM(
    t,
    `<main>${entry(1, 'A'.repeat(50))}${entry(2, code)}</main>`,
  );
  const writes: string[] = [];
  const clear = installDeckCopyButtonTranslation(
    () => true,
    (text) => writes.push(text),
  );
  translator.translate(document);
  const button = document.querySelectorAll('button')[1];
  const click = () =>
    button.dispatchEvent(
      new Event('click', { bubbles: true, cancelable: true }),
    );
  assert.equal(click(), false);
  assert.deepEqual(writes, [
    `### XL蛋DK\n${code}\n### 查看套牌： https://www.hsguru.com/deck/2`,
  ]);
  clear();
  const container = button.closest('.decklist-info')!;
  const secondCode = document.createElement('span');
  secondCode.textContent = 'C'.repeat(60);
  container.querySelector('h2')!.append(secondCode);
  assert.equal(click(), true);
  secondCode.remove();
  const extra = document.createElement('h2');
  extra.textContent = 'Decks';
  container.append(extra);
  assert.equal(click(), true);
  extra.replaceWith(document.querySelector('h2')!);
  assert.equal(click(), true);
  assert.equal(writes.length, 1);
});

test('the real copy button copies a rune-free decorated title and honors the toggle', (t) => {
  const code =
    'AAECAaIHBpegBM2eBoaoB4eoB4ioB4jZBwz3nwTQngbZogb3gQfBlweaswf5wwfVxQeh2AeN2ge/9wfl9wcAAA==';
  const { document, translator, Event } = setupDOM(
    t,
    `<main><div><button aria-label="Copy">Copy</button><h2>### <a href="/deck/123">BUU Egg DK</a><span>${code}</span></h2></div></main>`,
  );
  const button = document.querySelector('button')!;
  button.getBoundingClientRect = () =>
    ({ top: 100, left: 10, width: 20, height: 20, bottom: 120 }) as DOMRect;
  const writes: string[] = [];
  let enabled = true;
  installDeckCopyButtonTranslation(
    () => enabled,
    (text) => writes.push(text),
  );
  translator.translate(document);
  button.dispatchEvent(new Event('click', { bubbles: true, cancelable: true }));
  assert.deepEqual(writes, [
    `### 蛋DK\n${code}\n### 查看套牌： https://www.hsguru.com/deck/123`,
  ]);
  enabled = false;
  translator.restore(document);
  button.dispatchEvent(new Event('click', { bubbles: true, cancelable: true }));
  assert.equal(writes.length, 1);
  assert.equal(document.querySelector('a')!.textContent, 'BUU Egg DK');
});
