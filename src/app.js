'use strict';
/* Interface do VÉRTICE — separada do motor (src/engine.js). */

const EXAMPLES = {
  loja: [
    { entidade: 'Adega Exemplo 24h', atributo: 'horário de fechamento', valor: '23:00', fonte: 'portal da loja', dataFato: '2026-12-01', dataRegistro: '2026-12-02', evidencia: 'print do portal com horário visível', confiabilidade: 'alta' },
    { entidade: 'Adega Exemplo 24h', atributo: 'horário de fechamento', valor: '22:00', fonte: 'app de delivery', dataFato: '2026-12-01', dataRegistro: '2026-12-03', evidencia: 'tela do app mostrando fechamento às 22h', confiabilidade: 'media' },
    { entidade: 'Adega Exemplo 24h', atributo: 'taxa de entrega', valor: 'R$ 4,99', fonte: 'app de delivery', dataFato: '2026-11-15', dataRegistro: '2026-11-15', evidencia: 'tela de checkout do app em novembro', confiabilidade: 'alta' },
    { entidade: 'Adega Exemplo 24h', atributo: 'taxa de entrega', valor: '6,99', fonte: 'portal da loja', dataFato: '2026-12-20', dataRegistro: '2026-12-20', evidencia: 'configuração atual no portal da loja', confiabilidade: 'alta' },
    { entidade: 'Adega Exemplo 24h', atributo: 'telefone', valor: '(11) 90000-0000', fonte: 'site A', dataFato: '2026-12-01', dataRegistro: '2026-12-01', evidencia: 'página de contato republicada do cadastro antigo', confiabilidade: 'baixa' },
    { entidade: 'Adega Exemplo 24h', atributo: 'telefone', valor: '(11) 90000-0000', fonte: 'site B', dataFato: '2026-12-05', dataRegistro: '2026-12-05', evidencia: 'página de contato republicada do cadastro antigo', confiabilidade: 'baixa' },
    { entidade: 'Adega Exemplo 24h', atributo: 'telefone', valor: '(11) 90000-0000', fonte: 'site C', dataFato: '2026-12-10', dataRegistro: '2026-12-10', evidencia: 'página de contato republicada do cadastro antigo', confiabilidade: 'baixa' },
    { entidade: 'Adega Exemplo 24h', atributo: 'aceita Pix', valor: 'sim', fonte: 'portal da loja', dataFato: '2026-12-01', dataRegistro: '2026-12-01', evidencia: 'formas de pagamento no portal oficial', confiabilidade: 'alta' },
    { entidade: 'Adega Exemplo 24h', atributo: 'aceita Pix', valor: 'ativo', fonte: 'atendimento', dataFato: '2026-12-02', dataRegistro: '2026-12-02', evidencia: 'atendente confirmou por mensagem', confiabilidade: 'media' }
  ],
  cadastro: [
    { entidade: 'Empresa Exemplo LTDA', atributo: 'cidade da sede', valor: 'Guarulhos', fonte: 'contrato social', dataFato: '2025-03-10', dataRegistro: '2025-03-12', evidencia: 'cláusula de sede no contrato arquivado', confiabilidade: 'alta' },
    { entidade: 'Empresa Exemplo LTDA', atributo: 'cidade da sede', valor: 'São Paulo', fonte: 'site institucional', dataFato: '2025-03-10', dataRegistro: '2026-01-05', evidencia: 'rodapé do site institucional atual', confiabilidade: 'media' },
    { entidade: 'Empresa Exemplo LTDA', atributo: 'número de funcionários', valor: '12', fonte: 'relatório interno', dataFato: '2026-06-01', dataRegistro: '2026-06-03', evidencia: 'relatório de quadro de junho', confiabilidade: 'media' },
    { entidade: 'Empresa Exemplo LTDA', atributo: 'número de funcionários', valor: '18', fonte: 'relatório interno', dataFato: '2026-12-01', dataRegistro: '2026-12-03', evidencia: 'relatório de quadro de dezembro', confiabilidade: 'media' },
    { entidade: 'Empresa Exemplo LTDA', atributo: 'responsável comercial', valor: 'Equipe de vendas', fonte: 'cartão de visita', dataFato: '', dataRegistro: '2026-12-01', evidencia: '', confiabilidade: 'baixa' }
  ],
  csv: [
    'entidade;atributo;valor;fonte;data_do_fato;data_de_registro;evidencia;confiabilidade',
    'Loja Exemplo;horário de abertura;08:00;portal;2026-12-01;2026-12-01;página oficial da loja;alta',
    'Loja Exemplo;horário de abertura;09:00;app;2026-12-01;2026-12-02;tela do aplicativo de pedidos;media',
    'Loja Exemplo;entrega própria;sim;portal;2026-12-01;2026-12-01;configuração de entrega no portal;alta',
    'Loja Exemplo;entrega própria;ativo;atendimento;2026-12-02;2026-12-02;atendente confirmou por mensagem;media'
  ].join('\n')
};

const LABELS = {
  concordancia: 'Concordância',
  contradicao: 'Contradição',
  'contradicao-temporal': 'Contradição temporal',
  insuficiencia: 'Insuficiência de evidência'
};

let currentGroups = [];

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function setExample(name) {
  const data = EXAMPLES[name];
  document.getElementById('source').value =
    typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  analyze();
}

function analyze() {
  const errorBox = document.getElementById('error');
  errorBox.hidden = true;
  let raw;
  try {
    raw = window.Vertice.parseClaimsInput(document.getElementById('source').value);
  } catch (e) {
    errorBox.textContent = e.message;
    errorBox.hidden = false;
    return;
  }
  const result = window.Vertice.reconcile(raw);
  if (!result.ok) {
    errorBox.textContent = result.errors.join(' · ');
    errorBox.hidden = false;
    document.getElementById('summary').innerHTML = '';
    document.getElementById('results').innerHTML = '';
    currentGroups = [];
    return;
  }
  currentGroups = result.groups;
  renderSummary(result.summary);
  renderGroups();
}

function renderSummary(summary) {
  const chips = [
    ['Afirmações', summary.totalClaims],
    ['Grupos', summary.totalGroups],
    ['Concordância', summary.concordancia],
    ['Contradição', summary.contradicao],
    ['Temporal', summary['contradicao-temporal']],
    ['Insuficiência', summary.insuficiencia]
  ];
  document.getElementById('summary').innerHTML = chips
    .map(([label, n]) => '<div class="chip"><strong>' + esc(n) + '</strong><span>' + esc(label) + '</span></div>')
    .join('');
}

function renderGroups() {
  document.getElementById('results').innerHTML = currentGroups.map((group, gi) => {
    const claims = group.claims.map((c) =>
      '<li><strong>' + esc(c.value) + '</strong> — ' + esc(c.source) +
      ' · fato: ' + esc(c.factDate || 'sem data') +
      ' · registro: ' + esc(c.recordedDate || 'sem data') +
      (c.reliability !== null ? ' · confiabilidade ' + esc(Math.round(c.reliability * 100)) + '%' : '') +
      '<br><span class="evidence">' + esc(c.evidence || 'sem evidência anexada') + '</span></li>'
    ).join('');
    const support = group.support.map((s) =>
      '<li><strong>' + esc(s.displayValue) + '</strong>: ' + esc(s.independentSupport) +
      ' origem(ns) independente(s), ' + esc(s.sourceCount) + ' fonte(s)' +
      (s.copies ? ', ' + esc(s.copies) + ' cópia(s) que não corrobora(m)' : '') + '</li>'
    ).join('');
    const timeline = group.timeline.map((t) =>
      '<li>' + esc(t.factDate || 'sem data') + ' — <strong>' + esc(t.value) + '</strong> (' + esc(t.source) + ')</li>'
    ).join('');
    const missing = group.missing.length
      ? '<p><strong>O que falta:</strong> ' + group.missing.map(esc).join('; ') + '.</p>' : '';
    const next = group.nextSteps.map((n) => '<li>' + esc(n) + '</li>').join('');
    const suggestion = group.suggestion.suggestedValue
      ? '<p class="suggestion">Sugestão assistida: <strong>' + esc(group.suggestion.suggestedValue) + '</strong> — ' + esc(group.suggestion.basis) + '.</p>'
      : '<p class="suggestion">Sem sugestão de valor: ' + esc(group.suggestion.basis) + '.</p>';
    const decision = group.decision
      ? '<p class="decision">Decisão manual registrada: <strong>' + esc(group.decision.value) + '</strong> por ' +
        esc(group.decision.decidedBy) + ' em ' + esc(group.decision.decidedAt) +
        (group.decision.note ? ' — ' + esc(group.decision.note) : '') +
        '. Todas as ' + esc(group.decision.preservedClaimIds.length) + ' afirmações foram preservadas.</p>'
      : '<div class="decide"><label>Decisão manual ' +
        '<select id="decision-' + gi + '">' +
        group.support.map((s) => '<option value="' + esc(s.displayValue) + '">' + esc(s.displayValue) + '</option>').join('') +
        '</select></label>' +
        '<button type="button" data-decide="' + gi + '">Registrar decisão sem apagar afirmações</button></div>';

    return '<article class="group group-' + esc(group.classification) + '">' +
      '<div class="group-head"><h3>' + esc(group.entity) + ' · ' + esc(group.attribute) + '</h3>' +
      '<span class="badge">' + esc(LABELS[group.classification]) + '</span></div>' +
      '<p class="confidence">Confiança heurística: <strong>' + esc(Math.round(group.confidence * 100)) + '%</strong> ' +
      '<span>(' + esc(group.confidenceNote) + ')</span></p>' +
      '<p>' + group.reasons.map(esc).join('; ') + '.</p>' +
      suggestion +
      '<h4>Afirmações e evidências</h4><ul>' + claims + '</ul>' +
      '<h4>Suporte por valor</h4><ul>' + support + '</ul>' +
      '<h4>Linha do tempo (data do fato)</h4><ol class="timeline">' + timeline + '</ol>' +
      missing +
      '<h4>Próxima verificação</h4><ul>' + next + '</ul>' +
      decision +
      '</article>';
  }).join('');

  document.querySelectorAll('[data-decide]').forEach((button) => {
    button.addEventListener('click', () => {
      const gi = Number(button.getAttribute('data-decide'));
      const select = document.getElementById('decision-' + gi);
      try {
        currentGroups[gi] = window.Vertice.applyDecision(currentGroups[gi], {
          value: select.value,
          decidedBy: 'usuário',
          note: 'decisão registrada na interface do VÉRTICE'
        });
        renderGroups();
      } catch (e) {
        const errorBox = document.getElementById('error');
        errorBox.textContent = e.message;
        errorBox.hidden = false;
      }
    });
  });
}

document.getElementById('analyze').addEventListener('click', analyze);
document.querySelectorAll('[data-example]').forEach((button) => {
  button.addEventListener('click', () => setExample(button.getAttribute('data-example')));
});
setExample('loja');
