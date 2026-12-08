import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const sections = [];
for (const line of read('../data/rules/comprehensive_rules.md').split(/\r?\n/)) {
  const heading = line.match(/^#{1,3}\s+(.+)/);
  if (heading) sections.push({ id: String(sections.length), title: heading[1], lines: [] });
  else sections.at(-1)?.lines.push(line);
}
const createAnswers = runInNewContext(read('../manual/rule-answers.js') + '\ncreateRuleAnswers');
const answer = createAnswers(sections);

for (const [question, expected] of [
  ['Artefato', 'Artefato'],
  ['O que são os artefatos?', 'Artefato'],
  ['Artefato Equipável', '16.4.2'],
  ['ARTEFATOS EQUIPAVEIS!', '16.4.2'],
  ['Como usar artefato equipável', '16.1.7'],
  ['como jogar um artefato equipável num personagem', '16.1.6'],
  ['Como eu jogo um equipamento no meu personagem?', '16.1.6'],
  ['Como jogar um artefato equipavel em um personagem?', '16.1.7'],
  ['Como eu uso um equipamento?', '16.1.5'],
  ['Como equipar um artefato de novo?', '16.2.3'],
  ['Como ativar a habilidade do equipamento?', '16.4.6']
]) {
  test(question, () => {
    const result = answer(question);
    assert.ok(result.rules.some(rule => (rule.number || rule.term) === expected));
  });
}

test('preserva consultas por regra, glossário, perguntas anteriores e ausência de evidência', () => {
  assert.equal(answer('16.2.2').rules[0].number, '16.2.2');
  assert.equal(answer('O que é PRONTIDÃO?').rules[0].term, 'PRONTIDÃO');
  assert.ok(answer('Como funciona o mulligan?').rules.some(rule => rule.number === '5.5.3'));
  assert.equal(answer('Previsão meteorológica amanhã?').rules.length, 0);
});

test('explica o efeito no Personagem em diferentes formulações', () => {
  for (const question of [
    'como funciona o efeito do artefato no personagem',
    'Qual bônus meu personagem recebe do equipamento?',
    'Quais os efeitos dos artefatos nos personagens?'
  ]) {
    const result = answer(question);
    assert.ok(result.rules.some(rule => /anexado/i.test(rule.text)), question);
    assert.ok(result.rules.some(rule => rule.number === '16.4.3'));
    assert.ok(result.rules.some(rule => rule.number === '16.4.4'));
  }
});

test('as respostas acompanham a redação, a numeração e a remoção de uma regra na fonte', () => {
  function manual(number, limit) {
    return [{ id: 'teste', title: 'Limite de mão', lines: [
      `${number}. O limite de mão é ${limit} cartas.`
    ] }];
  }
  const q = 'Qual o limite de cartas na mão?';
  for (const [number, limit] of [['31.2.1', 4], ['52.8.9', 11]]) {
    const { rules } = createAnswers(manual(number, limit))(q);
    assert.equal(rules[0].text, `O limite de mão é ${limit} cartas.`);
    assert.equal(rules[0].number, number);
  }
  assert.equal(createAnswers([])(q).rules.length, 0);
});

test('uma dúvida sobre o subtipo Sagrado mantém sua própria referência', () => {
  const result = answer('O que é um artefato sagrado?');
  assert.ok(result.rules.some(rule => ['7.7.5', '7.7.6'].includes(rule.number)));
  assert.ok(result.rules.every(rule => !rule.number?.startsWith('16.4.')));
});
