// Each shortcut points to the current rule text, including exceptions in adjacent rules.
const ruleTopics = [
  [[/mulligan|trocar.*mao|trocar.*iniciais/], ['5.5.2', '5.5.3']],
  [[/primeir[oa]|quem comeca/, /compr/], ['5.6.1', '5.6.2']],
  [[/compr/, /por turno|cada turno|etapa de compra/], ['15.4.1', '15.4.3', '15.4.4']],
  [[/cartas?|mao/, /inici(al|ais)|comec(o|ar|amos)|inicio da partida|abertura/], ['5.4.1']],
  [[/mao/, /limit|maxim|ficar|manter|descar|acumular|quantas cartas posso ter/], ['15.9.1', '15.9.2']],
  [[/baralho|deck/, /quant|tamanho|minim|maxim/], ['4.2.1', '5.3.3']],
  [[/copias?|repetid/, /deck|carta|baralho/], ['4.2.3']],
  [[/pecado/, /morr|perd|letal|resistencia|derrota/], ['8.5.4', '8.5.5']],
  [[/pecado/, /pag|cust|essencia/], ['9.4.1', '9.4.2']],
  [[/etapas|fases/, /turno/], ['15.1.1']],
  [[/consagr/, /profan/, /mesm|junt|tambem/], ['10.2.6']],
  [[/profan/, /como|significa|o que e/], ['10.6.4', '10.6.5']],
  [[/bloqu/, /despreparad|virad|deitad/], ['17.4.3']],
  [[/atac/, /prontidao/], ['21.9.1', '21.9.3']],
  [[/bloqueador/, /quant|varios|dois|multipl/], ['17.4.5', '17.4.6']],
  [[/baralho|deck/, /vazio|acabar|acaba|sem cartas/, /compr/], ['8.6.1']],
  [[/cura/, /resistencia/], ['8.4.1', '8.4.3']],
  [[/prioridade/, /depois|apos|seguida/, /jog|ativ/], ['12.6.3', '12.6.4']],
  [[/venc|ganh|vitoria/, /partida|jogo/], ['1.3.1', '1.3.4', '1.3.10']]
];

const foldQuestion = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const filler = new Set('como quando onde qual quais quem que quanto quantos quantas posso pode podem funciona funcionam uma um uns umas com sem dos das para por pra meu minha seus suas sao ser tem tenho carta cartas personagem personagens jogo jogar regra regras acontece adonai'.split(' '));
function keywords(text) {
  return new Set((foldQuestion(text).match(/[a-z0-9]+/g) || [])
    .filter(word => word.length > 2 && !filler.has(word))
    .map(word => word.replace(/s$/, '')));
}

function createRuleAnswers(sections) {
  const entries = new Map();
  const glossary = new Map();
  const frequency = new Map();
  for (const section of sections) {
    let entry;
    for (const line of section.lines) {
      const definition = line.match(/^\*\*([^*]+):\*\*\s+(.+)/);
      if (definition && /^24\. Glossário/.test(section.title)) {
        glossary.set(foldQuestion(definition[1]), { text: definition[2], section: section.id, term: definition[1] });
      }
      const match = line.match(/^(\d+(?:\.\d+)+)\.\s+(.+)/);
      if (match) {
        entry = { number: match[1], text: match[2], section: section.id };
        entries.set(entry.number, entry);
      } else if (entry && /^(?:[-*] |\([a-z]\) |\d+\) )/.test(line)) {
        entry.text += ' ' + line.replace(/^[-*] /, '');
      }
    }
  }
  for (const entry of entries.values()) {
    entry.words = keywords(entry.text);
    for (const word of entry.words) frequency.set(word, (frequency.get(word) || 0) + 1);
  }
  return function answer(question) {
    const q = foldQuestion(question.trim());
    const term = q.replace(/^(?:(?:o )?que (?:e|sao|significa)|o que quer dizer|defina)\s+/, '')
      .replace(/^(?:um|uma|o|a)\s+/, '').replace(/[?.!]+$/, '').trim();
    if (glossary.has(term)) return { rules: [glossary.get(term)] };
    const reference = q.match(/^(?:regra\s+)?(\d+(?:\.\d+)+)[.?]?$/);
    if (reference) return { rules: entries.has(reference[1]) ? [entries.get(reference[1])] : [] };
    const topic = ruleTopics.find(([patterns]) => patterns.every(pattern => pattern.test(q)));
    if (topic && topic[1].every(id => entries.has(id))) return { rules: topic[1].map(id => entries.get(id)) };

    const terms = [...keywords(q)];
    const candidates = [];
    for (const entry of entries.values()) {
      const hits = terms.filter(word => entry.words.has(word));
      if (!hits.length || hits.length / terms.length < 0.7) continue;
      const score = hits.reduce((sum, word) => sum + Math.log(entries.size / frequency.get(word)), 0)
        / Math.sqrt(8 + entry.words.size);
      candidates.push({ entry, score });
    }
    candidates.sort((a, b) => b.score - a.score);
    return { related: true, rules: candidates.slice(0, 2).map(item => item.entry) };
  };
}
