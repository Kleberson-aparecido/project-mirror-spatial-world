'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const V = require('../src/engine.js');

function claim(over) {
  return {
    entity: 'Loja Exemplo',
    attribute: 'horário de fechamento',
    value: '23:00',
    source: 'portal da loja',
    factDate: '2026-12-01',
    recordedDate: '2026-12-02',
    evidence: 'print do portal com horário visível',
    reliability: 'alta',
    ...over
  };
}

test('concordância: origens independentes com mesmo valor', () => {
  const r = V.reconcile([
    claim({}),
    claim({ source: 'visita presencial', evidence: 'foto da placa na porta da loja' })
  ]);
  assert.equal(r.ok, true);
  assert.equal(r.groups[0].classification, 'concordancia');
  assert.equal(r.groups[0].support[0].independentSupport, 2);
  assert.equal(r.groups[0].suggestion.suggestedValue, '23:00');
});

test('contradição direta: valores diferentes na mesma data do fato', () => {
  const r = V.reconcile([
    claim({}),
    claim({ value: '22:00', source: 'app de delivery', evidence: 'tela do app mostrando fechamento' })
  ]);
  assert.equal(r.groups[0].classification, 'contradicao');
  assert.equal(r.groups[0].suggestion.suggestedValue, null);
  assert.ok(r.groups[0].nextSteps.length >= 1);
});

test('contradição temporal: valores diferentes em datas distintas', () => {
  const r = V.reconcile([
    claim({ value: '22:00', factDate: '2026-11-01' }),
    claim({ value: '23:00', factDate: '2026-12-15', source: 'app de delivery', evidence: 'tela atual do app de delivery' })
  ]);
  assert.equal(r.groups[0].classification, 'contradicao-temporal');
  assert.equal(r.groups[0].suggestion.suggestedValue, '23:00');
  assert.equal(r.groups[0].timeline[0].value, '22:00');
});

test('insuficiência: afirmação única não decide nada', () => {
  const r = V.reconcile([claim({})]);
  assert.equal(r.groups[0].classification, 'insuficiencia');
  assert.equal(r.groups[0].suggestion.suggestedValue, null);
});

test('cópia não corrobora: mesma evidência republicada conta uma origem só', () => {
  const r = V.reconcile([
    claim({ source: 'site A' }),
    claim({ source: 'site B' }),
    claim({ source: 'site C' })
  ]);
  assert.equal(r.groups[0].classification, 'insuficiencia');
  assert.equal(r.groups[0].support[0].independentSupport, 1);
  assert.equal(r.groups[0].support[0].copies, 2);
});

test('normalização: acento, caixa, vírgula decimal e sinônimo booleano concordam', () => {
  const r = V.reconcile([
    { entity: 'Adega São José', attribute: 'preço do combo', value: 'R$ 49,90', source: 'cardápio', factDate: '2026-12-01', evidence: 'foto do cardápio impresso' },
    { entity: 'adega sao jose', attribute: 'Preço do Combo', value: '49.9', source: 'app', factDate: '01/12/2026', evidence: 'tela do aplicativo de pedidos' },
    { entity: 'Loja Exemplo', attribute: 'aberta agora', value: 'sim', source: 'portal', factDate: '2026-12-01', evidence: 'status exibido no portal oficial' },
    { entity: 'Loja Exemplo', attribute: 'aberta agora', value: 'aberto', source: 'telefone', factDate: '2026-12-01', evidence: 'atendente confirmou por telefone' }
  ]);
  assert.equal(r.ok, true);
  assert.equal(r.summary.totalGroups, 2);
  assert.equal(r.summary.concordancia, 2);
});

test('entrada inválida é rejeitada com erros claros', () => {
  const r = V.reconcile([
    { entity: '', attribute: 'x', value: '1', source: 'a' },
    claim({ factDate: '32/13/2026' }),
    claim({ reliability: 'altíssima' })
  ]);
  assert.equal(r.ok, false);
  assert.ok(r.errors.length >= 3);
  assert.equal(V.reconcile([]).ok, false);
  assert.equal(V.reconcile('não é lista').ok, false);
});

test('decisão manual preserva todas as afirmações e o conflito', () => {
  const r = V.reconcile([
    claim({}),
    claim({ value: '22:00', source: 'app de delivery', evidence: 'tela do app mostrando fechamento' })
  ]);
  const decided = V.applyDecision(r.groups[0], {
    value: '23:00', decidedBy: 'Kleberson', note: 'conferido no local', decidedAt: '2027-01-02'
  });
  assert.equal(decided.decision.value, '23:00');
  assert.equal(decided.claims.length, 2);
  assert.deepEqual(decided.decision.preservedClaimIds, ['a1', 'a2']);
  assert.equal(decided.classification, 'contradicao');
  assert.throws(() => V.applyDecision(r.groups[0], { value: '00:00' }), /não está entre/);
});

test('importação local aceita JSON e CSV com ponto e vírgula', () => {
  const fromJson = V.parseClaimsInput(JSON.stringify([claim({})]));
  assert.equal(fromJson.length, 1);
  const csv = [
    'entidade;atributo;valor;fonte;data_do_fato;evidencia;confiabilidade',
    'Loja Exemplo;telefone;(11) 90000-0000;portal;2026-12-01;página oficial da loja;alta',
    'Loja Exemplo;telefone;(11) 90000-0000;app;2026-12-01;tela do aplicativo;media'
  ].join('\n');
  const fromCsv = V.parseClaimsInput(csv);
  assert.equal(fromCsv.length, 2);
  const r = V.reconcile(fromCsv);
  assert.equal(r.ok, true);
  assert.equal(r.groups[0].classification, 'concordancia');
  assert.throws(() => V.parseClaimsInput('{quebrado'), /JSON inválido/);
});

test('sem data do fato, valores diferentes viram contradição a verificar', () => {
  const r = V.reconcile([
    claim({ factDate: '' }),
    claim({ value: '22:00', factDate: '2026-12-01', source: 'app', evidence: 'tela do aplicativo de pedidos' })
  ]);
  assert.equal(r.groups[0].classification, 'contradicao');
  assert.ok(r.groups[0].missing.some((m) => m.includes('data do fato')));
});

test('resumo conta grupos por classificação', () => {
  const r = V.reconcile([
    claim({}),
    claim({ source: 'visita', evidence: 'foto da placa na porta' }),
    claim({ attribute: 'telefone', value: '111', evidence: 'página oficial da loja' }),
    claim({ attribute: 'telefone', value: '222', source: 'app', evidence: 'tela do aplicativo' })
  ]);
  assert.equal(r.summary.totalClaims, 4);
  assert.equal(r.summary.concordancia, 1);
  assert.equal(r.summary.contradicao, 1);
});
