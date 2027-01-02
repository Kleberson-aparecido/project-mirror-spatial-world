# VÉRTICE — Sistema de Reconciliação de Realidades Contraditórias

> **KLEBER DIGITAL — Future Systems Lab**
> Segundo projeto da reconstrução dos 10 repositórios (substitui localmente o antigo PROJECT MIRROR).

## O problema

Sistemas reais recebem o mesmo fato de várias fontes — portal, aplicativo, planilha, atendimento, site parceiro — e as fontes discordam: horário de fechamento diferente, taxa de entrega antiga, telefone republicado de cadastro velho. A saída comum é escolher um valor e apagar os outros. Isso destrói a evidência, esconde a incerteza e faz cópia parecer corroboração.

O VÉRTICE trata cada informação como uma **afirmação** — entidade, atributo, valor, fonte, data do fato, data de registro, evidência e confiabilidade — e reconcilia o conjunto **sem apagar o conflito**.

## O mecanismo

1. **Normalização** — texto sem acento/caixa, números com vírgula decimal e `R$`, datas `AAAA-MM-DD` ou `DD/MM/AAAA`, sinônimos booleanos (`sim`/`aberto`/`ativo`).
2. **Agrupamento** por entidade + atributo normalizados.
3. **Origens independentes vs. cópias** — mesma evidência textual republicada, ou mesma fonte+valor+data, conta como **uma origem só**. Cópia não corrobora.
4. **Classificação de cada grupo**:
   - **Concordância** — origens independentes afirmam o mesmo valor;
   - **Contradição** — valores diferentes para a mesma data do fato (ou sem data para separar);
   - **Contradição temporal** — valores diferentes em datas distintas: pode ser mudança real ao longo do tempo;
   - **Insuficiência de evidência** — afirmação única ou só cópias da mesma origem.
5. **Confiança heurística declarada** — combina origens independentes, confiabilidade informada e presença de evidência, com penalidade por conflito. Não é probabilidade calibrada e a interface diz isso.
6. **Resultado auditável** — afirmações, fontes, evidências, suporte por valor, linha do tempo, o que falta para decidir e a próxima verificação sugerida.
7. **Decisão assistida e manual** — o sistema só sugere valor em concordância ou no valor temporal mais recente; em contradição aberta ele se recusa a escolher um lado. A decisão manual fica registrada **sem deletar nenhuma afirmação**.

## Projetos parecidos e a diferença honesta

Investigação preliminar de anterioridade (não é busca patentária exaustiva e não afirmamos que isto “nunca foi criado no mundo”):

- **Splink** (e ferramentas de record linkage) associa registros que provavelmente são da mesma entidade. O VÉRTICE parte da entidade já agrupada e reconcilia **afirmações contraditórias sobre o mesmo atributo**, preservando conflito e incerteza.
- **DataHub / OpenLineage** registram linhagem e dependências de dados. O VÉRTICE não mapeia pipeline: ele confronta valores afirmados por fontes diferentes.
- **XTDB** e bancos bitemporais guardam histórico temporal. O VÉRTICE usa as datas para **classificar** o conflito (direto vs. temporal) e indicar o que verificar, não apenas armazenar versões.

A originalidade buscada está no mecanismo específico: afirmações com evidência + separação cópia/independente + classificação do conflito + decisão que preserva o histórico.

## Arquitetura

```
index.html          página (pt-BR, responsiva, tema azul/roxo)
styles.css          visual
src/engine.js       motor puro, sem DOM (navegador e Node)
src/app.js          interface, separada da lógica, com escape de HTML
tests/vertice.test.js  testes automatizados (node:test, zero dependências)
package.json        scripts test/start
```

Entrada editável na página em **JSON** ou **CSV** (cabeçalho com `;` ou `,`), com exemplos prontos de loja/delivery, cadastro de empresa e CSV. Tudo roda localmente; nenhum dado sai do navegador.

## Como rodar e testar

```bash
npm test     # 11 testes automatizados
npm start    # http://localhost:8000
```

Ou abra `index.html` direto no navegador (`file://` funciona).

Os testes cobrem: concordância, contradição direta, contradição temporal, insuficiência, cópia que não corrobora, normalização (acento, vírgula decimal, sinônimo booleano, data brasileira), entrada inválida, decisão manual preservando histórico, importação JSON/CSV, conflito sem data e resumo por classificação.

## Limites honestos

- Não descobre sozinho qual fonte mente ou está errada; ele organiza o conflito e aponta a próxima verificação.
- Entrada estruturada: não lê documentos, imagens nem texto livre.
- Detecção de cópia é por evidência textual idêntica ou mesma fonte+valor+data; cópias reescritas podem passar como independentes.
- Confiança é heurística declarada para revisão humana, não probabilidade calibrada nem autorização de decisão automática.
- Sem backend, login ou persistência neste protótipo.

## Segurança e privacidade

- Sem dados reais, segredos, chaves ou APIs pagas; exemplos são fictícios.
- Escape de HTML em tudo que a interface renderiza a partir da entrada.
- Validação de entrada com erros claros antes de qualquer reconciliação.
- Nenhuma afirmação é deletada pela decisão manual: o histórico completo permanece auditável.

## Roadmap

1. Persistência local (IndexedDB) e exportação do relatório de reconciliação.
2. Detecção de cópia por similaridade de evidência, não só igualdade textual.
3. Validade temporal com intervalos (valor válido de/até) e sobreposição de períodos.
4. Importação de CSVs grandes com Web Worker e agrupamento assistido de entidades parecidas.
5. Trilha de decisão com múltiplos revisores e justificativa obrigatória em contradição.

## Valor para o portfólio

Demonstra engenharia de dados aplicada a um problema real de operação (fontes que discordam), com algoritmo implementado, testes reproduzíveis, limites declarados e nenhuma IA fictícia: o sistema sabe dizer “não dá para decidir ainda” — e mostra exatamente o que falta.
