import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Dashboard from '../components/dashboard';
import {
  initialRoute,
  namedPlayer,
  nextRoute,
  normalizePlayer,
  readRoute,
  routeURL,
  validPlayerName,
  validQuery,
  type Route,
} from '../lib/client';

const origin = 'https://example.test';
const renderURL = (r: Route) => routeURL(r, origin);
const reread = (r: Route) => readRoute(new URL(renderURL(r)).search);

test('Server markup contains one search, all game modes and a menu without a profile', () => {
  const html = renderToStaticMarkup(createElement(Dashboard, {}));
  assert.match(html, /offset!/);
  assert.match(html, /Главное меню/);
  for (const view of ['rankings', 'comparison', 'favorites']) {
    assert.ok(html.includes('href="/?view=' + view + '"'));
  }
  assert.match(html, /Сравнение/);
  assert.match(html, /Избранное/);
  assert.match(html, /Рейтинг/);
  assert.equal(html.match(/role="combobox"/g)?.length, 1);
  const modes = html.match(/class="rulesets"[\s\S]*?<\/div>/)?.[0];
  assert.equal(modes?.match(/aria-pressed=/g)?.length, 4);
  assert.match(html, /lang="ru" aria-pressed="true"/);
  assert.match(html, /lang="en" aria-pressed="false"/);
  assert.doesNotMatch(html, /mrekk|7562902|profile-card|Загружаем профиль|kuro!/i);
});

test('Each mode has a local vector illustration and keeps a single search field', () => {
  for (const mode of ['osu', 'taiko', 'fruits', 'mania']) {
    const html = renderToStaticMarkup(createElement(Dashboard, { initialSearch: '?mode=' + mode }));
    assert.ok(html.includes('data-mode="' + mode + '"'));
    assert.match(html, /class="intro-art" aria-hidden="true"><svg/);
    assert.doesNotMatch(html, /<image\b|background-image|offset\.webp|\/covers\//i);
    assert.equal(html.match(/role="combobox"/g)?.length, 1);
  }
});

test('Direct profile and comparison links start on their requested screen during server rendering', () => {
  const render = (initialSearch: string) => renderToStaticMarkup(createElement(Dashboard, { initialSearch }));
  const profile = render('?u=WhiteCat&tab=skills');
  assert.match(profile, /Загружаем профиль/);
  assert.match(profile, /WhiteCat/);
  assert.doesNotMatch(profile, /Главное меню|mrekk/);
  const compare = render('?view=comparison');
  assert.match(compare, /Первый игрок/);
  assert.match(compare, /Второй игрок/);
  assert.doesNotMatch(compare, /Загружаем профиль|Главное меню/);
});

test('Pair picker validates links and keeps a numeric username distinct from an ID', () => {
  assert.equal(normalizePlayer('White_Cat'), normalizePlayer('@white CAT'));
  assert.equal(normalizePlayer(validQuery('https://osu.ppy.sh/users/WhiteCat/osu')), 'whitecat');
  assert.equal(namedPlayer('123'), '@123');
  assert.notEqual(normalizePlayer('123'), normalizePlayer('@123'));
  assert.ok(validPlayerName('@123') && validPlayerName('[player]'));
  assert.ok(
    !validPlayerName('') && !validPlayerName('@@a') && !validPlayerName('   ') && !validPlayerName('名字'),
  );
});

test('First visit, a blank query or an orphaned tab open the main menu without a player', () => {
  for (const search of [
    '',
    '?',
    '?u=',
    '?u=+++',
    '?tab=skills',
    '?view=profile',
    '?view=home&u=mrekk',
    '?vs=WhiteCat',
    '?mode=unknown&u=',
  ]) {
    assert.deepEqual(readRoute(search), initialRoute);
  }
  assert.equal(initialRoute.screen, 'home');
  assert.equal(initialRoute.q, '');
  assert.equal(renderURL(initialRoute), origin + '/');
});

test('A game mode can be selected before searching or opening another screen', () => {
  for (const mode of ['osu', 'mania', 'fruits', 'taiko'] as const) {
    const base = nextRoute(initialRoute, { mode });
    assert.equal(base.screen, 'home');
    assert.equal(base.mode, mode);
    for (const screen of ['home', 'rankings', 'comparison', 'favorites'] as const) {
      const r = nextRoute(base, { screen });
      assert.deepEqual(reread(r), r);
      assert.equal(new URL(renderURL(r)).searchParams.has('u'), false);
      assert.equal(r.q, '');
      assert.equal(r.screen, screen);
    }
    const chosen = nextRoute(base, { screen: 'profile', q: 'WhiteCat' });
    assert.equal(chosen.mode, mode);
    assert.deepEqual(reread(chosen), chosen);
  }
});

test('Existing deep links keep the requested profile, tab, filter and opponent', () => {
  const cases = [
    '?u=mrekk',
    '?u=WhiteCat&tab=skills',
    '?u=123&mode=mania&tab=scores&list=records',
    '?u=mrekk&tab=maps&focus=stream',
    '?u=mrekk&view=comparison&vs=WhiteCat',
    '?u=7562902&view=rankings',
    '?u=Name+With+Spaces&mode=taiko&tab=history',
  ];
  for (const query of cases) {
    const r = readRoute(query);
    assert.equal(renderURL(r), origin + '/' + query);
    assert.deepEqual(reread(r), r);
    const home = nextRoute(r, { screen: 'home', mode: 'osu' });
    assert.deepEqual(home, initialRoute);
    assert.equal(renderURL(home), origin + '/');
  }
});

test('Switching sections removes stale player, filter and comparison state', () => {
  const fromScores = readRoute('?u=mrekk&tab=scores&list=records');
  const pair = nextRoute(fromScores, { screen: 'comparison', vs: 'Vaxei' });
  assert.equal(pair.list, 'best');
  assert.equal(pair.section, 'overview');
  assert.equal(pair.vs, 'Vaxei');
  const reset = nextRoute(pair, { q: '' });
  assert.equal(reset.vs, '');
  assert.equal(renderURL(reset), origin + '/?view=comparison');
  assert.equal(nextRoute(reset, { screen: 'profile' }).screen, 'home');
  assert.deepEqual(nextRoute(fromScores, { screen: 'home' }), initialRoute);
});
