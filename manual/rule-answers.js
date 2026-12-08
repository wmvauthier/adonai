// Vocabulary normalizes player wording. All playable text and citations come from the loaded manual.
const ignoredWords = new Set(('a o as os de do da dos das e em no na nos nas num numa ao aos um uma uns umas para com por que como qual quais quem quanto quantos quantas quando onde posso pode podem eu meu minha seu sua me se ser sao funciona funcionam faz faco durante pra acontece regra regras favor adonai').split(' '));
const wordFamilies = [
  'comprar compra compro compram compras comprada', 'jogar jogada jogadas usar uso utilizar',
  'bloquear bloqueia bloqueio bloqueios', 'despreparado despreparada virado virada deitado',
  'ativar ativada ativado ativacao', 'anexar anexado anexada anexa',
  'equipamento equipamentos equipavel equipaveis equipado equipada',
  'equipar equipo', 'efeito efeitos habilidade habilidades modificador modificadores bonus texto',
  'inicial iniciais comeco comecar abertura', 'baralho deck', 'profanar profano profanacao',
  'consagrar consagro consagracao', 'custo custos custa pagar pago pagamento', 'etapa etapas fase fases',
  'insuficiente vazio insuficientes', 'limite maximo maxima', 'personagem personagens'
];
const vocabulary = new Map(wordFamilies.flatMap(group => {
  const words = group.split(' ');
  return words.map(word => [word, words[0]]);
}));
function foldQuestion(text) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
function ruleWords(text) {
  const words = foldQuestion(text).match(/[a-z]+|\d+/g) || [];
  return new Set(words.filter(word => !ignoredWords.has(word)).map(word =>
    vocabulary.get(word) || word.replace(/coes$/, 'cao').replace(/([aeiou])s$/, '$1')));
}
function literalWords(text) {
  return foldQuestion(text).replace(/veis\b/g, 'vel').replace(/([aeiou])s\b/g, '$1').match(/[a-z]+/g) || [];
}

function createRuleAnswers(sections) {
  const entries = new Map();
  const glossary = new Map();
  const windows = [];
  const frequency = new Map();
  let chapter = new Set();
  for (const section of sections) {
    const rules = [];
    let entry;
    for (const line of section.lines) {
      const definition = line.match(/^\*\*([^*]+):\*\*\s+(.+)/);
      if (definition && /glossário/i.test(section.title)) {
        glossary.set(foldQuestion(definition[1]), { text: definition[2], section: section.id, term: definition[1] });
      }
      const match = line.match(/^(\d+(?:\.\d+)+)\.\s+(.+)/);
      if (match) {
        entry = { number: match[1], text: match[2], section: section.id };
        entries.set(entry.number, entry);
        rules.push(entry);
      } else if (entry && /^(?:[-*] |\([a-z]\) |\d+\) )/.test(line)) {
        entry.text += ' ' + line.replace(/^[-*] /, '');
      }
    }
    const title = ruleWords(section.title.replace(/^[\d.]+\s*/, ''));
    if (/^\d+\.\s/.test(section.title)) chapter = title;
    const tokens = rules.map(rule => ruleWords(rule.text));
    for (const words of tokens) {
      for (const word of words) frequency.set(word, (frequency.get(word) || 0) + 1);
    }
    // Neighbouring rules often describe different steps of one procedure.
    for (let i = 0; i < rules.length; i++) {
      const context = tokens.slice(i, i + 3);
      const literal = new Set(literalWords(rules.slice(i, i + 3).map(rule => rule.text).join(' ')));
      windows.push({ title, chapter, rules, start: i, context, literal, words: new Set(context.flatMap(set => [...set])) });
    }
  }
  // Learn type relations such as Equipamento → Artefato from glossary definitions.
  const subtypes = new Map();
  for (const item of glossary.values()) {
    const parent = foldQuestion(item.text).match(/\bsubtipo de (\w+)/);
    if (!parent) continue;
    for (const child of ruleWords(item.term)) {
      if (!subtypes.has(parent[1])) subtypes.set(parent[1], new Set());
      subtypes.get(parent[1]).add(child);
    }
  }

  return function answer(question) {
    const q = foldQuestion(question.trim());
    const reference = q.match(/^(?:regra\s+)?(\d+(?:\.\d+)+)[.?]?$/);
    if (reference) return { rules: entries.has(reference[1]) ? [entries.get(reference[1])] : [] };
    const term = q.replace(/^(?:(?:o )?que (?:e|sao|significa)|defina)\s+/, '')
      .replace(/^(?:um|uma|os|as|o|a)\s+/, '').replace(/[.!?]+$/, '').trim();
    const definition = glossary.get(term) || glossary.get(term.replace(/([aeiou])s$/, '$1'));
    if (definition) return { rules: [definition] };

    const normalized = q.replace(/de novo|novamente/g, 'reequipar').replace(/\b(?:eu |como )jogo\b/, 'jogar')
      .replace(/\b(?:comec\w*|inicio) (?:a|da) partida\b/g, 'inicial');
    const terms = [...ruleWords(normalized)];
    if (!terms.length) return { rules: [] };
    const literal = literalWords(term);
    const modifier = literal.length === 2 && literal.every(word => glossary.has(word)) ? literal[1] : null;
    let best;
    let bestScore = 0;
    for (const passage of windows) {
      let hits = 0;
      let score = 0;
      const lineScores = passage.context.map(() => 0);
      for (const word of terms) {
        const inBody = passage.words.has(word);
        const inTitle = passage.title.has(word);
        const viaSubtype = !inBody && !inTitle && terms.length > 1 &&
          [...(subtypes.get(word) || [])].some(type => passage.words.has(type));
        const inChapter = passage.chapter.has(word);
        if (!inBody && !inTitle && !viaSubtype && !inChapter) continue;
        hits++;
        const weight = Math.log(1 + entries.size / (1 + (frequency.get(word) || 0)));
        const density = passage.context.filter(set => set.has(word)).length / passage.context.length;
        score += weight * ((inTitle ? 1 : 0) + (inChapter ? 0.3 : 0) + (inBody ? 0.6 + density * 0.3 : 0) + (viaSubtype ? 0.6 : 0));
        passage.context.forEach((line, i) => {
          if (line.has(word)) lineScores[i] += weight;
          else if (subtypes.get(word) && [...subtypes.get(word)].some(type => line.has(type))) lineScores[i] += weight * 0.75;
        });
      }
      if (!lineScores.some(Boolean)) continue;
      score += Math.max(...lineScores) * 1.5 + lineScores[0] * 0.2;
      // Prefer the introduction to a section over exceptions for broad questions.
      score *= 1 + 0.28 / (1 + passage.start);
      if (literal.length <= 3) {
        score *= 1 + literal.filter(word => passage.literal.has(word)).length / literal.length;
      }
      if (modifier && passage.literal.has(modifier)) score *= 1.8;
      if (/\bquant(?:o|a)s?\b|\blimite\b/.test(q) && /\b\d+\b(?!\.)/.test(passage.rules[passage.start].text)) score *= 1.6;
      score *= (hits / terms.length) ** 3;
      if (hits / terms.length >= 0.65 && score > bestScore) {
        best = passage;
        bestScore = score;
      }
    }
    if (!best) return { rules: [] };
    const start = Math.max(0, Math.min(best.start, best.rules.length - 5));
    return { related: true, rules: best.rules.slice(start, best.start + 7) };
  };
}
