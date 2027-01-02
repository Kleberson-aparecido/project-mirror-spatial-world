/*
 * VÉRTICE — motor de reconciliação de afirmações contraditórias.
 * Lógica pura, sem DOM: roda no navegador e no Node (testes).
 * Não descobre "a verdade": preserva conflito, evidência e incerteza.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Vertice = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RELIABILITY_LABELS = { alta: 0.9, media: 0.6, baixa: 0.3 };
  const BOOLEAN_WORDS = {
    sim: 'true', true: 'true', verdadeiro: 'true', aberto: 'true', ativa: 'true', ativo: 'true',
    nao: 'false', false: 'false', falso: 'false', fechado: 'false', inativa: 'false', inativo: 'false'
  };

  function stripAccents(s) {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function normalizeText(value) {
    return stripAccents(String(value == null ? '' : value).trim().toLowerCase())
      .replace(/\s+/g, ' ')
      .replace(/[.;:]+$/g, '');
  }

  // Normaliza um valor afirmado para comparação: número (vírgula decimal),
  // booleano por sinônimos comuns, data ISO ou texto sem acento/caixa.
  function normalizeValue(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
    const raw = String(value).trim();
    if (!raw) return '';
    const text = normalizeText(raw);
    if (Object.prototype.hasOwnProperty.call(BOOLEAN_WORDS, text)) return BOOLEAN_WORDS[text];
    const numeric = raw.replace(/\s/g, '').replace(/^R\$/i, '');
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(numeric)) {
      return String(parseFloat(numeric.replace(/\./g, '').replace(',', '.')));
    }
    if (/^-?\d+(,\d+)?$/.test(numeric)) return String(parseFloat(numeric.replace(',', '.')));
    if (/^-?\d+\.\d+$/.test(numeric)) return String(parseFloat(numeric));
    const date = parseDate(raw);
    if (date) return date;
    return text;
  }

  // Aceita AAAA-MM-DD ou DD/MM/AAAA. Retorna ISO ou null.
  function parseDate(value) {
    if (!value) return null;
    const s = String(value).trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return validIso(+m[1], +m[2], +m[3]);
    m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return validIso(+m[3], +m[2], +m[1]);
    return null;
  }

  function validIso(y, mo, d) {
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return dt.toISOString().slice(0, 10);
  }

  function parseReliability(value) {
    if (value === null || value === undefined || value === '') return null;
    if (typeof value === 'number') return value >= 0 && value <= 1 ? value : null;
    const text = normalizeText(value);
    if (Object.prototype.hasOwnProperty.call(RELIABILITY_LABELS, text)) return RELIABILITY_LABELS[text];
    const n = parseFloat(String(value).replace(',', '.'));
    if (Number.isFinite(n) && n >= 0 && n <= 1) return n;
    if (Number.isFinite(n) && n > 1 && n <= 100) return n / 100;
    return null;
  }

  function validateClaim(raw, index) {
    const errors = [];
    const at = 'afirmação ' + (index + 1);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { claim: null, errors: [at + ': precisa ser um objeto'] };
    }
    const entity = String(raw.entity ?? raw.entidade ?? '').trim();
    const attribute = String(raw.attribute ?? raw.atributo ?? '').trim();
    const value = raw.value ?? raw.valor;
    const source = String(raw.source ?? raw.fonte ?? '').trim();
    if (!entity) errors.push(at + ': entidade é obrigatória');
    if (!attribute) errors.push(at + ': atributo é obrigatório');
    if (value === undefined || value === null || String(value).trim() === '') {
      errors.push(at + ': valor é obrigatório');
    }
    if (!source) errors.push(at + ': fonte é obrigatória');
    const factRaw = raw.factDate ?? raw.dataFato ?? raw.data_do_fato ?? '';
    const recordedRaw = raw.recordedDate ?? raw.dataRegistro ?? raw.data_de_registro ?? '';
    const factDate = factRaw ? parseDate(factRaw) : null;
    const recordedDate = recordedRaw ? parseDate(recordedRaw) : null;
    if (factRaw && !factDate) errors.push(at + ': data do fato inválida (' + factRaw + ')');
    if (recordedRaw && !recordedDate) errors.push(at + ': data de registro inválida (' + recordedRaw + ')');
    const reliabilityRaw = raw.reliability ?? raw.confiabilidade;
    const reliability = parseReliability(reliabilityRaw);
    if (reliabilityRaw !== undefined && reliabilityRaw !== '' && reliability === null) {
      errors.push(at + ': confiabilidade inválida (use alta, media, baixa ou 0 a 1)');
    }
    if (errors.length) return { claim: null, errors };
    return {
      claim: {
        id: String(raw.id || 'a' + (index + 1)),
        entity,
        attribute,
        value: String(value).trim(),
        normalizedValue: normalizeValue(value),
        source,
        factDate,
        recordedDate,
        evidence: String(raw.evidence ?? raw.evidencia ?? '').trim(),
        reliability
      },
      errors
    };
  }

  function validateClaims(rawClaims) {
    if (!Array.isArray(rawClaims)) {
      return { claims: [], errors: ['a entrada precisa ser uma lista de afirmações'] };
    }
    if (!rawClaims.length) return { claims: [], errors: ['nenhuma afirmação informada'] };
    const claims = [];
    const errors = [];
    rawClaims.forEach((raw, i) => {
      const r = validateClaim(raw, i);
      errors.push(...r.errors);
      if (r.claim) claims.push(r.claim);
    });
    return { claims, errors };
  }

  // Agrupa cópias: mesma evidência textual (provável republicação da mesma
  // origem) ou mesma fonte+valor+data do fato não contam como corroboração
  // independente.
  function copyClusterKey(claim) {
    const ev = normalizeText(claim.evidence);
    if (ev.length >= 12) return 'evidencia:' + ev;
    return 'fonte:' + normalizeText(claim.source) + '|' + claim.normalizedValue + '|' + (claim.factDate || 'sem-data');
  }

  function supportByValue(claims) {
    const byValue = new Map();
    for (const claim of claims) {
      if (!byValue.has(claim.normalizedValue)) {
        byValue.set(claim.normalizedValue, {
          normalizedValue: claim.normalizedValue,
          displayValues: new Set(),
          claims: [],
          clusters: new Set(),
          sources: new Set()
        });
      }
      const entry = byValue.get(claim.normalizedValue);
      entry.displayValues.add(claim.value);
      entry.claims.push(claim);
      entry.clusters.add(copyClusterKey(claim));
      entry.sources.add(normalizeText(claim.source));
    }
    return [...byValue.values()].map((e) => ({
      normalizedValue: e.normalizedValue,
      displayValue: [...e.displayValues][0],
      claimIds: e.claims.map((c) => c.id),
      independentSupport: e.clusters.size,
      sourceCount: e.sources.size,
      copies: e.claims.length - e.clusters.size
    })).sort((a, b) => b.independentSupport - a.independentSupport);
  }

  function classifyGroup(claims, support) {
    const distinctValues = support.length;
    const totalClusters = new Set(claims.map(copyClusterKey)).size;
    const dated = claims.filter((c) => c.factDate);
    const reasons = [];

    if (distinctValues === 1) {
      if (totalClusters >= 2) {
        reasons.push(support[0].independentSupport + ' origens independentes concordam no mesmo valor');
        return { classification: 'concordancia', reasons };
      }
      reasons.push(claims.length > 1
        ? 'várias afirmações, mas todas da mesma origem/cópia: cópia não é corroboração'
        : 'apenas uma afirmação: não há com o que confrontar');
      return { classification: 'insuficiencia', reasons };
    }

    // Valores diferentes: conflito na mesma data do fato (ou sem data) é
    // contradição direta; valores em datas distintas podem ser mudança
    // ao longo do tempo (contradição temporal a verificar).
    const valuesByDate = new Map();
    let undatedConflict = false;
    for (const claim of claims) {
      if (!claim.factDate) { undatedConflict = true; continue; }
      if (!valuesByDate.has(claim.factDate)) valuesByDate.set(claim.factDate, new Set());
      valuesByDate.get(claim.factDate).add(claim.normalizedValue);
    }
    const sameDateConflict = [...valuesByDate.values()].some((v) => v.size > 1);
    if (sameDateConflict) {
      reasons.push('valores diferentes afirmados para a mesma data do fato');
      return { classification: 'contradicao', reasons };
    }
    if (undatedConflict && dated.length < claims.length) {
      reasons.push('valores diferentes e pelo menos uma afirmação sem data do fato: não dá para separar mudança no tempo de contradição');
      return { classification: 'contradicao', reasons };
    }
    reasons.push('valores diferentes em datas do fato distintas: pode ser mudança ao longo do tempo, não necessariamente erro');
    return { classification: 'contradicao-temporal', reasons };
  }

  function heuristicConfidence(claims, support, classification) {
    const lead = support[0];
    const leadClaims = claims.filter((c) => c.normalizedValue === lead.normalizedValue);
    const reliabilities = leadClaims.map((c) => c.reliability).filter((r) => r !== null);
    const avgReliability = reliabilities.length
      ? reliabilities.reduce((a, b) => a + b, 0) / reliabilities.length
      : 0.5;
    const withEvidence = leadClaims.filter((c) => c.evidence).length / leadClaims.length;
    let score = 0.25
      + Math.min(lead.independentSupport, 4) * 0.13
      + avgReliability * 0.18
      + withEvidence * 0.1;
    if (classification === 'contradicao') score -= 0.3;
    if (classification === 'contradicao-temporal') score -= 0.12;
    if (classification === 'insuficiencia') score -= 0.18;
    score = Math.max(0.05, Math.min(0.95, score));
    return Math.round(score * 100) / 100;
  }

  function missingAndNextSteps(claims, support, classification) {
    const missing = [];
    const next = [];
    if (claims.some((c) => !c.factDate)) {
      missing.push('data do fato em pelo menos uma afirmação');
      next.push('confirmar a partir de quando cada valor vale (validade temporal)');
    }
    if (claims.some((c) => !c.evidence)) {
      missing.push('evidência anexada em pelo menos uma afirmação');
      next.push('pedir a evidência primária (documento, registro, foto, log) de cada fonte');
    }
    if (support.some((s) => s.copies > 0)) {
      missing.push('origem primária das cópias/republicações');
      next.push('rastrear quem publicou primeiro; cópias não aumentam a confiança');
    }
    if (classification === 'contradicao') {
      next.push('confrontar as fontes em conflito e registrar qual evidência decide');
      next.push('buscar uma terceira origem independente, sem relação com as duas');
    }
    if (classification === 'contradicao-temporal') {
      next.push('confirmar a data exata da mudança e se o valor antigo foi encerrado');
    }
    if (classification === 'insuficiencia') {
      next.push('buscar uma segunda origem independente antes de decidir');
    }
    if (classification === 'concordancia' && !next.length) {
      next.push('nenhuma verificação urgente; revisar se surgir fonte nova');
    }
    return { missing, nextSteps: [...new Set(next)] };
  }

  function assistedSuggestion(claims, support, classification) {
    if (classification === 'concordancia') {
      return {
        suggestedValue: support[0].displayValue,
        basis: 'origens independentes concordam; ainda assim, decisão final é humana'
      };
    }
    if (classification === 'contradicao-temporal') {
      const dated = claims.filter((c) => c.factDate)
        .sort((a, b) => a.factDate.localeCompare(b.factDate));
      const latest = dated[dated.length - 1];
      return {
        suggestedValue: latest ? latest.value : null,
        basis: latest
          ? 'valor com data do fato mais recente (' + latest.factDate + '); confirme se a mudança é real'
          : 'sem datas suficientes para sugerir'
      };
    }
    return {
      suggestedValue: null,
      basis: classification === 'contradicao'
        ? 'conflito aberto: o VÉRTICE não escolhe um lado sem evidência nova'
        : 'evidência insuficiente para sugerir um valor'
    };
  }

  function reconcileGroup(entity, attribute, claims) {
    const support = supportByValue(claims);
    const { classification, reasons } = classifyGroup(claims, support);
    const { missing, nextSteps } = missingAndNextSteps(claims, support, classification);
    const timeline = [...claims].sort((a, b) => {
      const fa = a.factDate || '9999-12-31';
      const fb = b.factDate || '9999-12-31';
      if (fa !== fb) return fa.localeCompare(fb);
      return (a.recordedDate || '').localeCompare(b.recordedDate || '');
    }).map((c) => ({
      claimId: c.id,
      factDate: c.factDate,
      recordedDate: c.recordedDate,
      value: c.value,
      source: c.source
    }));
    return {
      entity,
      attribute,
      classification,
      reasons,
      confidence: heuristicConfidence(claims, support, classification),
      confidenceNote: 'confiança heurística declarada (origens independentes, confiabilidade informada e evidência), não probabilidade calibrada',
      claims,
      support,
      timeline,
      missing,
      nextSteps,
      suggestion: assistedSuggestion(claims, support, classification),
      decision: null
    };
  }

  function reconcile(rawClaims) {
    const { claims, errors } = validateClaims(rawClaims);
    if (errors.length) return { ok: false, errors, groups: [], summary: null };
    const grouped = new Map();
    for (const claim of claims) {
      const key = normalizeText(claim.entity) + '||' + normalizeText(claim.attribute);
      if (!grouped.has(key)) grouped.set(key, { entity: claim.entity, attribute: claim.attribute, claims: [] });
      grouped.get(key).claims.push(claim);
    }
    const groups = [...grouped.values()]
      .map((g) => reconcileGroup(g.entity, g.attribute, g.claims))
      .sort((a, b) => (a.entity + a.attribute).localeCompare(b.entity + b.attribute));
    const summary = { totalClaims: claims.length, totalGroups: groups.length };
    for (const name of ['concordancia', 'contradicao', 'contradicao-temporal', 'insuficiencia']) {
      summary[name] = groups.filter((g) => g.classification === name).length;
    }
    return { ok: true, errors: [], groups, summary };
  }

  // Decisão manual: registra a escolha sem apagar nenhuma afirmação.
  function applyDecision(group, decision) {
    if (!group || !Array.isArray(group.claims)) throw new Error('grupo inválido');
    const value = String((decision && decision.value) || '').trim();
    if (!value) throw new Error('decisão precisa de um valor escolhido');
    const known = group.claims.some((c) => c.normalizedValue === normalizeValue(value));
    if (!known) throw new Error('valor decidido não está entre os valores afirmados: ' + value);
    return {
      ...group,
      decision: {
        value,
        decidedBy: String(decision.decidedBy || 'usuário').trim() || 'usuário',
        note: String(decision.note || '').trim(),
        decidedAt: decision.decidedAt || new Date().toISOString().slice(0, 10),
        preservedClaimIds: group.claims.map((c) => c.id)
      }
    };
  }

  // Importação local: JSON (lista) ou CSV com cabeçalho ( ; ou , ).
  function parseClaimsInput(text) {
    const source = String(text || '').trim();
    if (!source) throw new Error('entrada vazia');
    if (source.startsWith('[') || source.startsWith('{')) {
      let parsed;
      try { parsed = JSON.parse(source); } catch (e) { throw new Error('JSON inválido: ' + e.message); }
      const list = Array.isArray(parsed) ? parsed : parsed.afirmacoes || parsed.claims;
      if (!Array.isArray(list)) throw new Error('JSON precisa ser uma lista de afirmações');
      return list;
    }
    const lines = source.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) throw new Error('CSV precisa de cabeçalho e pelo menos uma linha');
    const delimiter = lines[0].includes(';') ? ';' : ',';
    const headers = splitCsvLine(lines[0], delimiter).map((h) => normalizeText(h).replace(/\s+/g, '_'));
    const aliases = {
      entidade: 'entity', entity: 'entity',
      atributo: 'attribute', attribute: 'attribute',
      valor: 'value', value: 'value',
      fonte: 'source', source: 'source',
      data_do_fato: 'factDate', data_fato: 'factDate', factdate: 'factDate',
      data_de_registro: 'recordedDate', data_registro: 'recordedDate', recordeddate: 'recordedDate',
      evidencia: 'evidence', evidence: 'evidence',
      confiabilidade: 'reliability', reliability: 'reliability'
    };
    return lines.slice(1).map((line) => {
      const cells = splitCsvLine(line, delimiter);
      const obj = {};
      headers.forEach((h, i) => {
        const key = aliases[h];
        if (key) obj[key] = (cells[i] || '').trim();
      });
      return obj;
    });
  }

  function splitCsvLine(line, delimiter) {
    const cells = [];
    let current = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
        else if (ch === '"') quoted = false;
        else current += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === delimiter) { cells.push(current); current = ''; }
      else current += ch;
    }
    cells.push(current);
    return cells;
  }

  return {
    normalizeText,
    normalizeValue,
    parseDate,
    parseReliability,
    validateClaims,
    reconcile,
    applyDecision,
    parseClaimsInput
  };
});
