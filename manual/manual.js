const RULES_URL = "../data/rules/comprehensive_rules.md";

const els = {
  header: document.getElementById("siteHeader"),
  primaryNav: document.getElementById("primaryNav"),
  mobileToggle: document.getElementById("mobileToggle"),
  langButtons: document.querySelectorAll(".lang-btn"),
  toc: document.getElementById("manualToc"),
  content: document.getElementById("manualContent"),
  askRules: document.getElementById("askRules"),
  question: document.getElementById("ruleQuestion"),
  questionForm: document.getElementById("ruleQuestionForm"),
  assistantResults: document.getElementById("assistantResults"),
  manualChapterCount: document.getElementById("manualChapterCount"),
  manualSectionCount: document.getElementById("manualSectionCount"),
  manualLineCount: document.getElementById("manualLineCount"),
  tocPanel: document.querySelector(".manual-toc"),
  tocToggle: document.getElementById("tocToggle")
};

const copy = {
  pt: {
    assistantTitle: "Resposta do manual",
    related: "Trechos que podem ajudar",
    rule: "Regra",
    assistantEmpty: "Não encontrei uma regra que responda com segurança. Tente mencionar a ação e a etapa da partida."
  },
  en: {
    assistantTitle: "Rulebook answer",
    related: "Possibly relevant passages",
    rule: "Rule",
    assistantEmpty: "I did not find a strong enough section for that question. Try more specific terms."
  }
};

let currentLang = "pt";
let sections = [];
let findAnswer;

function t(key) {
  return copy[currentLang][key] || copy.pt[key] || key;
}

function updateTocToggleLabel() {
  if (!els.tocToggle) return;
  const expanded = els.tocToggle.getAttribute("aria-expanded") === "true";
  const label = currentLang === "en"
    ? expanded ? "Close contents" : "Open contents"
    : expanded ? "Fechar índice" : "Abrir índice";
  els.tocToggle.textContent = label;
}

function updateManualStats(markdown) {
  if (els.manualChapterCount) {
    els.manualChapterCount.textContent = String(sections.filter((section) => section.level === 1).length);
  }
  if (els.manualSectionCount) els.manualSectionCount.textContent = String(sections.length);
  if (els.manualLineCount) {
    els.manualLineCount.textContent = String(markdown.split(/\r?\n/).filter((line) => line.trim()).length);
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function normalizeSearch(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function slugify(value, fallback) {
  const slug = normalizeSearch(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}

function formatInline(value) {
  return escapeHtml(value)
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\{([^}]+)\}/g, "<strong>{$1}</strong>");
}

function parseMarkdown(markdown) {
  const lines = markdown.split(/\r?\n/);
  const parsed = [];
  let current = null;
  let currentChapter = "";

  lines.forEach((line) => {
    const heading = line.match(/^(#{1,3})\s+(.+)$/);

    if (heading) {
      const level = heading[1].length;
      const title = heading[2].trim();
      if (level === 1) currentChapter = title;

      if (current) parsed.push(current);
      current = {
        id: slugify(title, `section-${parsed.length + 1}`),
        level,
        title,
        chapter: level === 1 ? title : currentChapter,
        lines: []
      };
      return;
    }

    if (!current) {
      current = {
        id: "intro",
        level: 1,
        title: "Comprehensive Rules",
        chapter: "Comprehensive Rules",
        lines: []
      };
    }

    current.lines.push(line);
  });

  if (current) parsed.push(current);
  return parsed.map((section, index) => ({
    ...section,
    id: `${index + 1}-${section.id}`,
    text: [section.title, ...section.lines].join(" ")
  }));
}

function renderLines(lines) {
  const chunks = [];
  let listItems = [];

  const flushList = () => {
    if (!listItems.length) return;
    chunks.push(`<ul>${listItems.map(item => `<li>${formatInline(item)}</li>`).join("")}</ul>`);
    listItems = [];
  };

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed === "---") {
      flushList();
      return;
    }
    if (trimmed.startsWith("- ")) {
      listItems.push(trimmed.slice(2));
      return;
    }
    flushList();
    const number = trimmed.match(/^(\d+(?:\.\d+)+)\.\s/)?.[1];
    chunks.push(`<p${number ? ` id="rule-${number}"` : ""}>${formatInline(trimmed)}</p>`);
  });

  flushList();
  return chunks.join("");
}

function renderToc() {
  const items = sections
    .filter((section) => section.level <= 2)
    .map((section) => `
      <a class="toc-link ${section.level === 1 ? "toc-link--chapter" : "toc-link--section"}"
        data-toc-section="${escapeHtml(section.id)}"
        href="#${escapeHtml(section.id)}">${escapeHtml(section.title)}</a>
    `)
    .join("");

  els.toc.innerHTML = items;
}

function setActiveToc(sectionId) {
  document.querySelectorAll(".toc-link.is-active").forEach((link) => link.classList.remove("is-active"));
  const link = [...document.querySelectorAll(".toc-link")].find((item) => item.dataset.tocSection === sectionId);
  if (!link) return;
  link.classList.add("is-active");
  link.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function bindSectionHover() {
  document.querySelectorAll(".rule-section").forEach((section) => {
    section.addEventListener("mouseenter", () => setActiveToc(section.dataset.sectionId));
    section.addEventListener("focusin", () => setActiveToc(section.dataset.sectionId));
  });
}

function renderManual() {
  els.content.innerHTML = sections.map((section) => `
    <article class="rule-section ${section.level <= 1 ? "rule-section--chapter" : ""}" id="${escapeHtml(section.id)}" data-section-id="${escapeHtml(section.id)}" tabindex="0">
      ${section.level <= 1
        ? `<h2>${formatInline(section.title)}</h2>`
        : `<h3>${formatInline(section.title)}</h3>`}
      ${renderLines(section.lines)}
    </article>
  `).join("");
  bindSectionHover();
}

function setupQuestionSuggestions() {
  const questions = [
    "Com quantas cartas começo a partida?",
    "Como funciona o mulligan?",
    "Como pago um Pecado?",
    "Posso bloquear com um personagem despreparado?",
    "Qual é o limite de cartas na mão?",
    "Quais são as etapas do turno?",
    "Posso consagrar e profanar na mesma etapa?",
    "O que é PRONTIDÃO?",
    "Quantas cartas compro por turno?",
    "O que acontece se eu comprar com o baralho vazio?"
  ];
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }

  const examples = els.questionForm.querySelector(".question-examples");
  for (const question of questions.slice(0, 3)) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = question;
    button.addEventListener("click", () => {
      els.question.value = question;
      refresh();
      els.questionForm.requestSubmit();
    });
    examples.append(button);
  }

  const input = els.question;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let index = 3;
  let length;
  let erasing;
  let timer;

  function tick() {
    length += erasing ? -1 : 1;
    input.placeholder = questions[index].slice(0, length);
    if (length === 0) {
      index = (index + 1) % questions.length;
      erasing = false;
    } else if (length === questions[index].length) {
      erasing = true;
      timer = setTimeout(tick, 3000);
      return;
    }
    timer = setTimeout(tick, erasing ? 32 : 65);
  }

  function refresh() {
    clearTimeout(timer);
    input.placeholder = questions[index];
    if (input.value || document.activeElement === input || document.hidden || reducedMotion.matches) return;
    length = questions[index].length;
    erasing = true;
    timer = setTimeout(tick, 3000);
  }
  for (const event of ["focus", "blur", "input"]) input.addEventListener(event, refresh);
  reducedMotion.addEventListener("change", refresh);
  document.addEventListener("visibilitychange", refresh);
  refresh();
}

function answerQuestion() {
  if (!findAnswer || !els.question.value.trim()) return;
  const { rules, related } = findAnswer(els.question.value);
  els.assistantResults.hidden = false;
  if (!rules.length) {
    els.assistantResults.textContent = t("assistantEmpty");
    return;
  }
  const heading = related ? t("related") : t("assistantTitle");
  const passages = rules.map(rule => {
    const target = rule.term ? rule.section : `rule-${rule.number}`;
    const label = rule.term
      ? `${rule.term} · ${currentLang === "pt" ? "Glossário" : "Glossary"}`
      : `${t("rule")} ${rule.number}`;
    return `<p>${formatInline(rule.text)} <a href="#${escapeHtml(target)}">${escapeHtml(label)}</a></p>`;
  });
  const body = passages.slice(0, 3).join("") + (passages.length > 3
    ? `<details><summary>${currentLang === "pt" ? "Ler mais desta seção" : "Read more from this section"}</summary>${passages.slice(3).join("")}</details>` : "");
  els.assistantResults.innerHTML = `<h2>${heading}</h2>${body}`;
}

function applyLanguage(lang) {
  currentLang = lang;
  document.documentElement.lang = lang === "pt" ? "pt-BR" : "en";
  document.querySelectorAll("[data-pt][data-en]").forEach((node) => {
    const value = node.dataset[lang];
    if (typeof value !== "undefined") {
      if (node.matches("input")) node.placeholder = value;
      else node.textContent = value;
    }
  });
  els.langButtons.forEach((button) => button.classList.toggle("is-active", button.dataset.lang === lang));
  els.langButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.lang === lang)));
  els.mobileToggle?.setAttribute("aria-label", lang === "pt" ? "Alternar menu" : "Toggle menu");
  updateTocToggleLabel();
  if (!els.assistantResults.hidden) answerQuestion();
  document.dispatchEvent(new CustomEvent("home:language", { detail: lang }));
}

function handleHeader() {
  els.header?.classList.toggle("is-scrolled", window.scrollY > 20);
}

function handleReveal() {
  const trigger = window.innerHeight * 0.9;
  document.querySelectorAll(".reveal").forEach((element) => {
    if (element.getBoundingClientRect().top < trigger) {
      element.classList.add("is-visible");
    }
  });
}

async function init() {
  try {
    const response = await fetch(RULES_URL);
    if (!response.ok) throw new Error(`Could not load ${RULES_URL}`);
    const markdown = await response.text();
    sections = parseMarkdown(markdown);
    updateManualStats(markdown);
    renderToc();

    findAnswer = createRuleAnswers(sections);
    els.askRules.disabled = false;
    renderManual();
    const savedQuery = new URLSearchParams(window.location.search).get("q");
    if (savedQuery && !els.question.value) {
      els.question.value = savedQuery;
      answerQuestion();
    }
    setupQuestionSuggestions();
  } catch (error) {
    console.error(error);
    els.content.innerHTML = `
      <article class="rule-empty">
        <h2>Manual indisponível</h2>
        <p>Confira se a página está sendo servida por um servidor local e se o arquivo de regras existe em data.</p>
      </article>
    `;
  }
}

els.questionForm.addEventListener("submit", event => {
  event.preventDefault();
  answerQuestion();
});
els.question.addEventListener("input", () => { els.assistantResults.hidden = true; });
els.tocToggle?.addEventListener("click", () => {
  const expanded = els.tocToggle.getAttribute("aria-expanded") === "true";
  els.tocToggle.setAttribute("aria-expanded", String(!expanded));
  els.tocPanel?.classList.toggle("is-open", !expanded);
  updateTocToggleLabel();
});
els.toc?.addEventListener("click", (event) => {
  if (!event.target.closest(".toc-link")) return;
  els.tocPanel?.classList.remove("is-open");
  els.tocToggle?.setAttribute("aria-expanded", "false");
  updateTocToggleLabel();
});
els.mobileToggle?.addEventListener("click", () => {
  const isOpen = els.primaryNav.classList.toggle("is-open");
  els.mobileToggle.setAttribute("aria-expanded", String(isOpen));
});
els.primaryNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    els.primaryNav.classList.remove("is-open");
    els.mobileToggle?.setAttribute("aria-expanded", "false");
  });
});
els.langButtons.forEach((button) => {
  button.addEventListener("click", () => applyLanguage(button.dataset.lang));
});

window.addEventListener("scroll", () => {
  handleHeader();
  handleReveal();
});
window.addEventListener("load", () => {
  handleHeader();
  handleReveal();
});

init();
