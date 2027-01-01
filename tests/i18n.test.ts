import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';
import { language, preferredLanguage, translate } from '../lib/i18n';
import english from '../lib/en.json';
import { LISTS, SECTIONS } from '../lib/types';
import { PERIODS } from '../lib/trend';
import { evaluate } from '../lib/skills';

test('Language links respect explicit preferences and ignore unsupported input', () => {
  assert.equal(preferredLanguage('?lang=en&u=42'), 'en');
  assert.equal(preferredLanguage('?lang=ru'), 'ru');
  assert.equal(preferredLanguage('?lang=unknown'), 'ru');
  assert.equal(language(), 'ru');
  assert.equal(translate('Сравнение', 'en'), 'Compare');
  assert.equal(translate('Сравнение', 'ru'), 'Сравнение');
  assert.equal(translate('toString', 'en'), 'toString');
  assert.equal(translate('Player123', 'en'), 'Player123');
});

test('All literal messages, tab names and skill descriptions have English copy', () => {
  const keys = new Set([...Object.values(LISTS), ...Object.values(SECTIONS), ...Object.values(PERIODS)]);
  for (const mode of ['osu', 'mania', 'fruits', 'taiko'] as const) {
    for (const skill of evaluate([], mode)) {
      keys.add(skill.name);
      keys.add(skill.hint);
      keys.add(skill.guide);
    }
  }
  for (const dir of ['components', 'lib']) {
    for (const name of readdirSync(dir).filter((n) => /\.tsx?$/.test(n))) {
      const file = dir + '/' + name;
      const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
      function visit(n: ts.Node) {
        if (
          ts.isCallExpression(n) &&
          ts.isIdentifier(n.expression) &&
          n.expression.text === 'translate' &&
          n.arguments[0] &&
          ts.isStringLiteral(n.arguments[0])
        )
          keys.add(n.arguments[0].text);
        ts.forEachChild(n, visit);
      }
      visit(source);
    }
  }
  const missing = [...keys].filter((k) => !Object.hasOwn(english, k));
  assert.deepEqual(missing, []);
  for (const key of keys) {
    assert.equal(translate(key, 'ru'), key);
    assert.doesNotMatch(translate(key, 'en'), /[А-Яа-яЁё]|^\s*$/);
  }
});
