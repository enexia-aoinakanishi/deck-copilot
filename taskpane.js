"use strict";
var PptCopilot = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/taskpane/main.ts
  var main_exports = {};
  __export(main_exports, {
    boot: () => boot,
    initTaskpane: () => initTaskpane
  });

  // src/deck/operations.ts
  var HINT_NAMES = {
    title: [/^title slide$/i, /^title$/i, /タイトル スライド/, /タイトルスライド/],
    titleAndContent: [
      /^title and content$/i,
      /^title and body$/i,
      /タイトルとコンテンツ/,
      /title.?content/i
    ],
    section: [/^section header$/i, /^section$/i, /セクション/],
    blank: [/^blank$/i, /空白/]
  };
  function inferLayoutHint(slide2, index) {
    if (slide2.layout) return slide2.layout;
    if (index === 0) return "title";
    if (/section|part\b/i.test(slide2.title)) return "section";
    return "titleAndContent";
  }
  function resolveLayout(masters, hint) {
    const master = masters[0];
    if (!master) return {};
    const patterns = HINT_NAMES[hint];
    const match = master.layouts.find((l) => patterns.some((re) => re.test(l.name)));
    const layout = match ?? master.layouts.find((l) => /content|body/i.test(l.name)) ?? master.layouts[0];
    if (!layout) return { slideMasterId: master.id };
    return { slideMasterId: master.id, layoutId: layout.id, layoutName: layout.name };
  }
  function specToOperations(spec, deck, mode = "append") {
    const ops = spec.slides.map((slide2, index) => {
      const hint = inferLayoutHint(slide2, index);
      const layout = resolveLayout(deck.masters, hint);
      return {
        type: "addSlide",
        slide: { title: slide2.title, body: slide2.body, layout: hint },
        ...layout
      };
    });
    if (mode === "replace") {
      return ops;
    }
    return ops;
  }
  function insertOperation(deck, afterIndex, slide2) {
    const hint = inferLayoutHint(slide2, afterIndex + 1);
    return {
      type: "insertSlide",
      afterIndex,
      slide: { ...slide2, layout: hint },
      ...resolveLayout(deck.masters, hint)
    };
  }
  function updateOperation(index, slide2) {
    return { type: "updateSlide", index, title: slide2.title, body: slide2.body };
  }

  // src/deck/apply.ts
  var seq = 1;
  function nextId() {
    return `slide-${seq++}`;
  }
  function reindex(slides) {
    return slides.map((s, index) => ({ ...s, index }));
  }
  function instantiate(slide2, extra) {
    return {
      id: extra?.id ?? nextId(),
      index: extra?.index ?? 0,
      title: slide2.title,
      body: slide2.body,
      layout: slide2.layout,
      layoutName: extra?.layoutName,
      masterName: extra?.masterName,
      layoutId: extra?.layoutId,
      slideMasterId: extra?.slideMasterId
    };
  }
  function applyOperations(deck, ops) {
    let slides = deck.slides.map((s) => ({ ...s }));
    for (const op of ops) {
      if (op.type === "addSlide") {
        slides.push(
          instantiate(op.slide, {
            layoutId: op.layoutId,
            slideMasterId: op.slideMasterId,
            layoutName: op.layoutName
          })
        );
      } else if (op.type === "insertSlide") {
        const at = Math.min(Math.max(op.afterIndex + 1, 0), slides.length);
        slides.splice(
          at,
          0,
          instantiate(op.slide, {
            layoutId: op.layoutId,
            slideMasterId: op.slideMasterId,
            layoutName: op.layoutName
          })
        );
      } else if (op.type === "updateSlide") {
        const target = slides[op.index];
        if (!target) throw new Error(`No slide at index ${op.index}`);
        slides[op.index] = {
          ...target,
          title: op.title ?? target.title,
          body: op.body ?? target.body
        };
      }
    }
    return {
      slides: reindex(slides),
      selectedSlideIndexes: deck.selectedSlideIndexes.filter((i) => i < slides.length),
      masters: deck.masters
    };
  }
  function createDeckFromSpec(template, spec) {
    const operations = specToOperations(spec, template, "replace");
    const deck = applyOperations({ ...template, slides: [] }, operations);
    return { deck, operations };
  }
  var FILLER = /\b(basically|actually|really|very|just|sort of|kind of|in order to|it is important to note that|please note that)\b/gi;
  function bulletize(text) {
    return text.split(/\n+|(?<=[.!?])\s+/).map((l) => l.replace(FILLER, "").replace(/\s+/g, " ").trim()).map((l) => l.replace(/^[-*•]\s*/, "")).filter((l) => l.length > 1);
  }
  function tightenSlide(slide2) {
    const bullets2 = bulletize(slide2.body).slice(0, 5);
    const body = bullets2.map((b) => `\u2022 ${b.replace(/\.$/, "")}`).join("\n");
    const takeaway = bullets2[0] || slide2.title;
    const title = /:$/.test(slide2.title) || /—|–/.test(slide2.title) ? slide2.title : takeaway.slice(0, 80);
    const next = {
      title: title === slide2.title ? `${title} \u2014 takeaway` : title,
      body: body || `\u2022 ${slide2.title}`,
      layout: slide2.layout ?? "titleAndContent"
    };
    if (next.title === slide2.title && next.body === slide2.body) {
      next.body = `${next.body}
\u2022 Tightened for executives`;
    }
    return next;
  }
  function rewriteSlide(slide2, instruction) {
    const inst = instruction.toLowerCase();
    if (/tighten|exec|concise|short|polish|hierarch/i.test(inst)) {
      return tightenSlide(slide2);
    }
    const bullets2 = bulletize(slide2.body);
    let title = slide2.title;
    if (/conclusion|takeaway|so what/i.test(inst) && bullets2[0]) {
      title = bullets2[0].replace(/\.$/, "");
    } else if (!/takeaway|—/.test(title)) {
      title = `${title}: rewrite`;
    }
    const body = bullets2.map((b) => {
      if (/active|direct/i.test(inst)) return `\u2022 ${b.replace(/\b(is|are|was|were)\b/, "").replace(/\s+/g, " ").trim()}`;
      return `\u2022 ${b}`;
    }).join("\n");
    const next = {
      title,
      body: body || `\u2022 ${slide2.title}`,
      layout: slide2.layout ?? "titleAndContent"
    };
    if (next.title === slide2.title && next.body === slide2.body) {
      next.title = `${slide2.title} \u2014 rewritten`;
    }
    return next;
  }
  function applyEditIntent(deck, intent) {
    if (intent.kind === "create") {
      return createDeckFromSpec(deck, intent.spec);
    }
    if (intent.kind === "ask") {
      return { deck, operations: [] };
    }
    if (intent.kind === "rewrite") {
      const current = deck.slides[intent.slideIndex];
      if (!current) throw new Error(`No slide at index ${intent.slideIndex}`);
      const next = intent.mode === "tighten" || intent.mode === "polish" ? tightenSlide(current) : rewriteSlide(current, intent.instruction);
      const operations2 = [updateOperation(intent.slideIndex, next)];
      return { deck: applyOperations(deck, operations2), operations: operations2 };
    }
    const operations = [insertOperation(deck, intent.afterIndex, intent.slide)];
    return { deck: applyOperations(deck, operations), operations };
  }

  // src/deck/prompt-to-spec.ts
  var FILLER_PREFIX = /^\s*(please\s+)?((create|make|generate|build|draft|turn|convert|write)\s+)?((a|an|the)\s+)?/i;
  function requestedSlideCount(prompt) {
    const en = prompt.match(/(\d+)\s*[-–]?\s*slides?\b/i);
    if (en) return clampCount(Number(en[1]));
    const jp = prompt.match(/(\d+)\s*枚/);
    if (jp) return clampCount(Number(jp[1]));
    return null;
  }
  function clampCount(n) {
    if (!Number.isFinite(n) || n < 1) return 1;
    return Math.min(20, Math.floor(n));
  }
  function extractSourceText(input) {
    const pasted = input.sourceText?.trim() ?? "";
    if (pasted) return pasted;
    const prompt = input.prompt;
    const notes = prompt.split(
      /(?:from these notes|from this source|source text|pasted(?: source)?|notes|本文|ソース|以下)[:：]\s*/i
    );
    if (notes.length >= 2) return notes.slice(1).join("\n").trim();
    return prompt.replace(FILLER_PREFIX, "").trim();
  }
  function parseSourceSections(text) {
    const lines = text.split(/\r?\n/);
    const hasMd = lines.some((l) => /^#{1,3}\s+\S/.test(l));
    if (hasMd) {
      const sections = [];
      let heading = "";
      let buf = [];
      const flush = () => {
        const body = buf.join("\n").trim();
        if (heading || body) sections.push({ heading: heading || firstSentence(body), body: body || heading });
        heading = "";
        buf = [];
      };
      for (const line of lines) {
        const m = /^(#{1,3})\s+(.+?)\s*$/.exec(line);
        if (m) {
          flush();
          heading = m[2].trim();
        } else {
          buf.push(line);
        }
      }
      flush();
      return sections.filter((s) => s.heading || s.body);
    }
    return [];
  }
  function splitFacts(text) {
    const facts = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || /^#{1,3}\s/.test(line)) continue;
      const cleaned = line.replace(/^[-*•–—]\s+/, "").replace(/^\d+[.)]\s+/, "");
      for (const part of cleaned.split(/;\s+/)) {
        const p = part.trim().replace(/^[-*•]\s+/, "");
        if (p.length > 1) facts.push(p);
      }
    }
    if (facts.length === 0) {
      const compact = text.replace(/\s+/g, " ").trim();
      if (compact) facts.push(compact);
    }
    return dedupe(facts);
  }
  function dedupe(items) {
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const item of items) {
      const key = item.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }
  function firstSentence(text) {
    const t = text.replace(/^[-*•]\s+/, "").trim();
    const m = t.match(/^(.{8,80}?)([.!?]|:|$)/);
    return (m ? m[1] : t.slice(0, 80)).trim() || "Slide";
  }
  function titleFromFact(fact) {
    const labeled = /^([^:]{2,48}):\s*(.+)$/.exec(fact);
    if (labeled) return labeled[1].trim();
    const words = fact.replace(/^[-*•]\s+/, "").split(/\s+/);
    if (words.length <= 6) return fact.replace(/\.$/, "");
    return words.slice(0, 6).join(" ").replace(/[.,;:]+$/, "");
  }
  function bodyFromFact(fact) {
    const labeled = /^([^:]{2,48}):\s*(.+)$/.exec(fact);
    const rest = labeled ? labeled[2].trim() : fact;
    return rest.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean).map((s) => s.startsWith("\u2022") ? s : `\u2022 ${s}`).join("\n");
  }
  function inferLayout(index, total, title) {
    if (index === 0) return "title";
    if (/agenda|overview|agenda|目次/i.test(title)) return "titleAndContent";
    if (/section|part\b/i.test(title) && total > 6) return "section";
    return "titleAndContent";
  }
  function slide(title, body, layout) {
    const t = title.replace(/\s+/g, " ").trim() || "Slide";
    const b = body.trim() || `\u2022 ${t}`;
    return { title: t, body: b, layout };
  }
  function topicFromPrompt(prompt, source) {
    const afterCount = prompt.replace(/^\s*\d+\s*[-–]?\s*slides?\s*/i, "").replace(/^\s*\d+\s*枚の?/i, "").replace(/\bfrom these notes:.*$/is, "").replace(/\bfrom this source:.*$/is, "").replace(FILLER_PREFIX, "").trim();
    if (afterCount && afterCount.length < 80 && !/notes|source/i.test(afterCount)) {
      return afterCount.replace(/\s+/g, " ");
    }
    if (/\bboard update\b/i.test(prompt) || /ボード/.test(prompt)) {
      const q = source.match(/\bQ[1-4]\b/i);
      return q ? `Board update \u2014 ${q[0].toUpperCase()}` : "Board update";
    }
    const firstHead = parseSourceSections(source)[0]?.heading;
    if (firstHead) return firstHead;
    return firstSentence(source);
  }
  function isBoardish(prompt) {
    return /board update|exec(?:utive)? (?:update|brief)|ステアリング|ボード/.test(prompt);
  }
  function pickFactsMatching(facts, re) {
    return facts.filter((f) => re.test(f));
  }
  function bullets(lines) {
    return lines.map((l) => l.trim()).filter(Boolean).map((l) => l.startsWith("\u2022") ? l : `\u2022 ${l.replace(/^[-*]\s+/, "")}`).join("\n");
  }
  function expandToCount(slides, count, facts, topic) {
    const target = clampCount(count);
    let out = slides.map((s) => ({ ...s }));
    if (out.length === 0) {
      out = [slide(topic, bullets(facts.slice(0, 4)))];
    }
    while (out.length < target) {
      const n = out.length;
      if (n === 1 && facts.length) {
        out.splice(1, 0, slide("Agenda", bullets(facts.map(titleFromFact))));
        continue;
      }
      const unused = facts.filter((f) => !out.some((s) => s.body.includes(f) || s.title.includes(titleFromFact(f))));
      if (unused.length) {
        const fact = unused[0];
        out.push(slide(titleFromFact(fact), bodyFromFact(fact)));
        continue;
      }
      if (!out.some((s) => /takeaway|key points|まとめ/i.test(s.title))) {
        out.push(
          slide(
            "Key takeaways",
            bullets(facts.slice(0, 6).map((f) => firstSentence(f)))
          )
        );
        continue;
      }
      const longest = [...out].sort((a, b) => b.body.length - a.body.length)[0];
      const parts = longest.body.split("\n").map((l) => l.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const [first, ...rest] = parts;
        longest.body = first;
        out.push(slide(`${longest.title} \u2014 detail`, rest.join("\n"), "titleAndContent"));
        continue;
      }
      out.push(
        slide(
          `${topic}: discussion`,
          bullets([`Implications of ${facts[0] || topic}`, ...facts.slice(1, 3)])
        )
      );
    }
    if (out.length > target) out = out.slice(0, target);
    return out.map((s, i) => ({ ...s, layout: s.layout ?? inferLayout(i, out.length, s.title) }));
  }
  function sectionsToSlides(sections) {
    return sections.map((sec, i) => {
      const title = sec.heading || firstSentence(sec.body);
      const bodyLines = sec.body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.replace(/^[-*]\s+/, "\u2022 "));
      const body = bodyLines.length ? bodyLines.map((l) => l.startsWith("\u2022") ? l : `\u2022 ${l}`).join("\n") : `\u2022 ${title}`;
      return slide(title, body, inferLayout(i, sections.length, title));
    });
  }
  function boardSlides(topic, facts) {
    const revenue = pickFactsMatching(facts, /revenue|arr|gmv|sales|売上|\$|円|\d+%/i);
    const people = pickFactsMatching(facts, /hir(?:e|ing)|headcount|engineer|people|採用|人員/i);
    const risk = pickFactsMatching(facts, /risk|blocker|latency|gap|懸念|リスク/i);
    const next = pickFactsMatching(facts, /next|launch|plan|october|eu region|次|予定/i);
    const churn = pickFactsMatching(facts, /churn|retention|nps|churn/i);
    const used = /* @__PURE__ */ new Set([...revenue, ...people, ...risk, ...next, ...churn]);
    const rest = facts.filter((f) => !used.has(f));
    const slides = [
      slide(topic, bullets(facts.slice(0, 3)), "title"),
      slide(
        "Agenda",
        bullets(
          [
            revenue[0] ? titleFromFact(revenue[0]) : "",
            churn[0] ? titleFromFact(churn[0]) : "",
            people[0] ? titleFromFact(people[0]) : "",
            risk[0] ? "Risks" : "",
            next[0] ? "Next steps" : "",
            rest[0] ? titleFromFact(rest[0]) : ""
          ].filter(Boolean)
        )
      )
    ];
    const pushGroup = (title, group) => {
      if (!group.length) return;
      slides.push(slide(title, bullets(group.map((g) => g.startsWith("\u2022") ? g.slice(1).trim() : g))));
    };
    pushGroup(revenue[0] ? titleFromFact(revenue[0]) : "Performance", revenue);
    pushGroup(churn[0] ? titleFromFact(churn[0]) : "Customers", churn);
    pushGroup(people[0] ? titleFromFact(people[0]) : "Team", people);
    for (const f of rest) slides.push(slide(titleFromFact(f), bodyFromFact(f)));
    pushGroup(risk[0] ? titleFromFact(risk[0]) : "Risks", risk);
    pushGroup(next[0] ? titleFromFact(next[0]) : "Next steps", next);
    slides.push(slide("Key takeaways", bullets(facts.map((f) => firstSentence(f)))));
    return slides;
  }
  function promptToSlideSpec(input) {
    const prompt = (input.prompt ?? "").trim();
    const source = extractSourceText(input);
    const topic = topicFromPrompt(prompt, source);
    const sections = parseSourceSections(source);
    const facts = splitFacts(source);
    const count = requestedSlideCount(prompt);
    const pasted = Boolean(input.sourceText?.trim()) || Boolean(parseSourceSections(source).length);
    let slides;
    if (sections.length >= 2) {
      const preamble = sections[0].heading ? [] : sections.slice(0, 1);
      const rest = sections[0].heading ? sections : sections.slice(1);
      const titleBody = preamble[0]?.body || facts.slice(0, 3).join("\n");
      slides = [slide(topic, titleBody ? bullets(titleBody.split(/\n/).filter(Boolean)) : bullets(facts.slice(0, 3)), "title"), ...sectionsToSlides(rest.length ? rest : sections)];
      if (slides.length > 1 && slides[1].title.toLowerCase() === topic.toLowerCase()) {
        slides = [slides[0], ...slides.slice(2)];
      }
    } else if (isBoardish(prompt)) {
      slides = boardSlides(topic, facts);
    } else {
      slides = [
        slide(topic, bullets(facts.slice(0, 4)), "title"),
        ...facts.map((f) => slide(titleFromFact(f), bodyFromFact(f)))
      ];
    }
    const target = count ?? Math.max(sections.length || 0, Math.min(10, Math.max(3, facts.length + (isBoardish(prompt) ? 3 : 1))));
    slides = expandToCount(slides, target, facts, topic);
    return {
      slides,
      source: pasted ? "pasted" : "prompt",
      topic
    };
  }
  function extractJsonObject(raw) {
    const trimmed = raw.trim();
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1].trim() : trimmed;
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("LiteLLM response did not contain a JSON object");
    return JSON.parse(candidate.slice(start, end + 1));
  }
  function asBody(value) {
    if (Array.isArray(value)) {
      return value.map((v) => String(v).trim()).filter(Boolean).map((v) => v.startsWith("\u2022") ? v : `\u2022 ${v}`).join("\n");
    }
    return String(value ?? "").trim();
  }
  function asLayout(value) {
    const s = String(value ?? "").trim();
    if (s === "title" || s === "titleAndContent" || s === "section" || s === "blank") return s;
    if (/title slide|title only/i.test(s)) return "title";
    if (/section/i.test(s)) return "section";
    if (/blank/i.test(s)) return "blank";
    if (/content|body|title and/i.test(s)) return "titleAndContent";
    return void 0;
  }
  function parseSlideSpecFromLlm(raw) {
    const json = extractJsonObject(raw);
    const rawSlides = json.slides;
    if (!Array.isArray(rawSlides) || rawSlides.length === 0) {
      throw new Error("LiteLLM JSON is missing a non-empty slides array");
    }
    const slides = rawSlides.map((item, i) => {
      const rec = item ?? {};
      const title = String(rec.title ?? "").trim();
      const body = asBody(rec.body);
      if (!title) throw new Error(`Slide ${i + 1} is missing a title`);
      if (!body) throw new Error(`Slide ${i + 1} is missing body text`);
      return slide(title, body, asLayout(rec.layout) ?? inferLayout(i, rawSlides.length, title));
    });
    return {
      slides,
      source: "llm",
      topic: json.topic ? String(json.topic) : slides[0]?.title
    };
  }

  // src/deck/intent.ts
  var REWRITE_RE = /(?:tighten\/rewrite|tighten|rewrite|polish)\s+(?:slide\s+(\d+)|(this|the selected)(?:\s+slide)?)/i;
  var INSERT_RE = /add\s+(?:an?\s+)?(.+?)\s+slide\s+after\s+slide\s+(\d+)/i;
  var ASK_RE = /what is the story|story of this deck|narrative|gaps?|what(?:'s| is) missing|このデッキ|ストーリー/i;
  var CREATE_RE = /\b(\d+)\s*[-–]?\s*slides?\b|\d+\s*枚|create|generate|make a deck|board update|turn (this|these|the notes) into|スライドを/i;
  function oneBasedToIndex(n, slideCount) {
    const i = Number(n) - 1;
    if (!Number.isFinite(i) || i < 0) return 0;
    return Math.min(i, Math.max(0, slideCount - 1));
  }
  function selectedIndex(snapshot) {
    if (snapshot.selectedSlideIndexes.length) return snapshot.selectedSlideIndexes[0];
    return 0;
  }
  function topicFromInsert(raw) {
    return raw.replace(/^(an?\s+)/i, "").replace(/\s+slide$/i, "").trim();
  }
  function slideFromInsertPrompt(prompt, deck) {
    const m = INSERT_RE.exec(prompt);
    const topic = topicFromInsert(m?.[1] || "New");
    const topicRe = new RegExp(topic.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const related = deck.slides.flatMap((s) => [s.title, ...s.body.split("\n")]).filter((line) => {
      const t = line.replace(/^•\s*/, "");
      return topicRe.test(t) || /risk|blocker|latency|gap|next|ask/i.test(t);
    });
    const title = topic.charAt(0).toUpperCase() + topic.slice(1);
    const body = related.length ? related.map((l) => l.replace(/^•\s*/, "").trim()).filter(Boolean).slice(0, 6).map((l) => `\u2022 ${l}`).join("\n") : `\u2022 ${title} drawn from the open deck`;
    return { title, body, layout: "titleAndContent" };
  }
  function parseEditIntent(prompt, snapshot, sourceText) {
    const text = prompt.trim();
    const rewrite = REWRITE_RE.exec(text);
    if (rewrite && snapshot.slides.length) {
      const slideIndex = rewrite[1] ? oneBasedToIndex(rewrite[1], snapshot.slides.length) : selectedIndex(snapshot);
      const mode = /tighten/i.test(text) ? "tighten" : /polish/i.test(text) ? "polish" : "rewrite";
      return { kind: "rewrite", slideIndex, instruction: text, mode };
    }
    const insert = INSERT_RE.exec(text);
    if (insert && snapshot.slides.length) {
      const afterIndex = oneBasedToIndex(insert[2], snapshot.slides.length);
      return {
        kind: "insertAfter",
        afterIndex,
        slide: slideFromInsertPrompt(text, snapshot)
      };
    }
    if (ASK_RE.test(text) && snapshot.slides.length) {
      return { kind: "ask", question: text };
    }
    if (CREATE_RE.test(text) || snapshot.slides.length === 0 || sourceText?.trim()) {
      return {
        kind: "create",
        spec: promptToSlideSpec({ prompt: text, sourceText })
      };
    }
    if (snapshot.slides.length) {
      return {
        kind: "rewrite",
        slideIndex: selectedIndex(snapshot),
        instruction: text,
        mode: /tighten|exec/i.test(text) ? "tighten" : "rewrite"
      };
    }
    return { kind: "create", spec: promptToSlideSpec({ prompt: text, sourceText }) };
  }

  // src/deck/snapshot.ts
  var TYPICAL_SECTIONS = [
    { key: "risk", label: "risks" },
    { key: "next", label: "next steps" },
    { key: "ask", label: "the ask / decision" },
    { key: "timeline", label: "timeline" },
    { key: "metric", label: "metrics" }
  ];
  function haystack(snapshot) {
    return snapshot.slides.map((s) => `${s.title}
${s.body}`).join("\n").toLowerCase();
  }
  function titlesList(snapshot) {
    return snapshot.slides.map((s, i) => `${i + 1}. ${s.title}`).join("; ");
  }
  function factsPreview(snapshot, limit = 12) {
    const facts = [];
    for (const slide2 of snapshot.slides) {
      for (const line of slide2.body.split("\n")) {
        const t = line.replace(/^•\s*/, "").trim();
        if (t) facts.push(`${slide2.title}: ${t}`);
        if (facts.length >= limit) return facts;
      }
    }
    return facts;
  }
  function answerNarrativeQuestion(snapshot, question) {
    if (!snapshot.slides.length) {
      return "The open deck has no slides yet. Create a first draft from notes or pasted source.";
    }
    const q = question.toLowerCase();
    const titles = titlesList(snapshot);
    const facts = factsPreview(snapshot);
    const blob = haystack(snapshot);
    if (/gap|missing|lack|足り|欠け/.test(q)) {
      const missing = TYPICAL_SECTIONS.filter((s) => !blob.includes(s.key)).map((s) => s.label);
      const gapText = missing.length ? `Potential gaps: ${missing.join(", ")}.` : "Typical board sections (risks, next steps, metrics) are already present.";
      return `The deck currently runs: ${titles}. ${gapText} Facts in the snapshot: ${facts.join(" | ")}`;
    }
    const arc = snapshot.slides.map((s) => {
      const first = s.body.split("\n").map((l) => l.replace(/^•\s*/, "").trim()).find(Boolean) || "";
      return first ? `${s.title} (${first})` : s.title;
    }).join(" \u2192 ");
    return `Story of this deck: ${arc}. Slide titles: ${titles}.`;
  }
  function formatSnapshotForLlm(snapshot) {
    const selected = snapshot.selectedSlideIndexes.map((i) => i + 1).join(", ") || "none";
    const masters = snapshot.masters.map((m) => `${m.name} [${m.layouts.map((l) => l.name).join(", ")}]`).join("; ");
    const slides = snapshot.slides.map((s) => {
      const mark = snapshot.selectedSlideIndexes.includes(s.index) ? " [selected]" : "";
      return `Slide ${s.index + 1}${mark} (layout=${s.layoutName ?? s.layout ?? "unknown"}): ${s.title}
${s.body}`;
    }).join("\n\n");
    return `Open deck snapshot.
Selected slides (1-based): ${selected}
Masters/layouts: ${masters || "none captured"}

${slides || "(empty deck)"}`;
  }

  // src/llm/client.ts
  var DEFAULT_LITELLM_BASE_URL = "https://hinoki.enexia.co.jp/v1";
  var DEFAULT_LITELLM_MODEL = "claude-haiku-4-5";
  var CLAUDE_CLASS_MODELS = ["claude-opus-5", "claude-haiku-4-5"];
  var GPT_CLASS_MODELS = ["gpt-4.1", "gpt-4o"];
  var OTHER_MODELS = ["gemini-2.5-pro", "gemini-2.5-flash", "smart", "fast"];
  var SELECTABLE_MODELS = [
    ...CLAUDE_CLASS_MODELS,
    ...GPT_CLASS_MODELS,
    ...OTHER_MODELS
  ];
  function normalizeBaseUrl(baseUrl) {
    return baseUrl.trim().replace(/\/+$/, "");
  }
  function chatCompletionsUrl(gateway2) {
    const base = normalizeBaseUrl(gateway2.baseUrl);
    if (base.endsWith("/chat/completions")) return base;
    if (base.endsWith("/v1")) return `${base}/chat/completions`;
    return `${base}/v1/chat/completions`;
  }
  function gatewayAuthHeaders(gateway2) {
    return {
      Authorization: `Bearer ${gateway2.apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json"
    };
  }
  function isForbiddenVendorUrl(url) {
    return /api\.openai\.com|api\.anthropic\.com|claude\.ai/i.test(url);
  }
  function buildChatCompletionsRequest(opts) {
    const messages = opts.messages.map((m) => ({ ...m }));
    const instructions = opts.instructions?.trim();
    if (instructions) {
      const existing = messages.find((m) => m.role === "system");
      if (existing) existing.content = `${instructions}

${existing.content}`;
      else messages.unshift({ role: "system", content: instructions });
    }
    const payload = {
      model: opts.gateway.model,
      messages,
      stream: opts.stream ?? false
    };
    if (opts.maxTokens != null) payload.max_tokens = opts.maxTokens;
    const url = chatCompletionsUrl(opts.gateway);
    return {
      url,
      method: "POST",
      headers: gatewayAuthHeaders(opts.gateway),
      body: JSON.stringify(payload)
    };
  }
  async function completeChat(opts) {
    const req = buildChatCompletionsRequest(opts);
    if (isForbiddenVendorUrl(req.url)) {
      throw new Error(`Refusing vendor URL ${req.url}; LiteLLM gateway required`);
    }
    const url = req.url;
    const fetchImpl = opts.fetchImpl ?? fetch;
    const res = await fetchImpl(url, {
      method: req.method,
      headers: req.headers,
      body: req.body
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`LiteLLM ${res.status}: ${text.slice(0, 400)}`);
    }
    const json = await res.json();
    const content = json.choices?.[0]?.message?.content;
    if (!content || !String(content).trim()) {
      throw new Error("LiteLLM returned an empty assistant message");
    }
    return String(content);
  }
  async function probeLiteLLM(gateway2, fetchImpl) {
    try {
      const content = await completeChat({
        gateway: gateway2,
        messages: [{ role: "user", content: "Reply with the single word PONG and nothing else." }],
        instructions: "You are a connectivity probe.",
        maxTokens: 16,
        fetchImpl
      });
      return { ok: true, detail: content.trim().slice(0, 120) };
    } catch (err) {
      return { ok: false, detail: String(err) };
    }
  }

  // src/chat/prompts.ts
  var COPILOT_SYSTEM_PROMPT = `You are Deck Copilot, a PowerPoint copilot that creates, rewrites, and explains native editable slides.

When the user wants slides created or edited, respond with ONLY JSON (no markdown fences unless needed):
{
  "intent": "create_deck" | "rewrite_slide" | "insert_slide" | "ask",
  "slides": [{"title":"...", "body":"bullet 1\\nbullet 2", "layout":"titleAndContent"}],
  "targetSlide": 1,
  "afterSlide": 2,
  "answer": "..."
}

Rules:
- targetSlide and afterSlide are 1-based indexes into the open deck snapshot.
- body is newline-separated bullets, not markdown headings.
- layout is one of: title, titleAndContent, section, blank.
- Prefer the open deck's existing master/layouts (Claude-style template awareness).
- Titles should read like conclusions, not labels, when rewriting.
- Native editable text only \u2014 never describe an image slide or screenshot.
- For narrative questions, intent=ask and put the story in answer, citing slide titles and facts from the snapshot.
- Use facts from the prompt, pasted source, and snapshot. Do not invent metrics.`;

  // src/chat/orchestrator.ts
  function formatSpec(spec) {
    return spec.slides.map((s, i) => `${i + 1}. ${s.title}
${s.body}`).join("\n\n");
  }
  function parseLlmIntent(raw, fallback, snapshot) {
    let parsed;
    try {
      parsed = extractJsonObject(raw);
    } catch {
      if (fallback.kind === "ask") return { kind: "ask", question: raw };
      return fallback;
    }
    const kind = String(parsed.intent ?? "");
    if (kind === "ask" || !kind && typeof parsed.answer === "string" && !parsed.slides) {
      return { kind: "ask", question: String(parsed.answer ?? raw) };
    }
    if ((kind === "rewrite_slide" || kind === "rewrite") && snapshot.slides.length) {
      const idx = Math.max(0, Number(parsed.targetSlide ?? 1) - 1);
      const instruction = typeof parsed.answer === "string" && parsed.answer.trim() ? parsed.answer : fallback.kind === "rewrite" ? fallback.instruction : "rewrite";
      return {
        kind: "rewrite",
        slideIndex: Math.min(idx, snapshot.slides.length - 1),
        instruction,
        mode: /tighten/i.test(instruction) ? "tighten" : "rewrite"
      };
    }
    if ((kind === "insert_slide" || kind === "insert") && Array.isArray(parsed.slides) && parsed.slides[0]) {
      try {
        const spec = parseSlideSpecFromLlm(JSON.stringify({ slides: parsed.slides }));
        const after = Math.max(0, Number(parsed.afterSlide ?? snapshot.slides.length) - 1);
        return { kind: "insertAfter", afterIndex: after, slide: spec.slides[0] };
      } catch {
        return fallback;
      }
    }
    if (Array.isArray(parsed.slides) && parsed.slides.length) {
      try {
        return { kind: "create", spec: parseSlideSpecFromLlm(JSON.stringify({ slides: parsed.slides })) };
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
  function describe(intent, deck) {
    if (intent.kind === "create") {
      return `Created ${intent.spec.slides.length} native slides from your ${intent.spec.source === "pasted" ? "source text" : "prompt"}:

${formatSpec(intent.spec)}`;
    }
    if (intent.kind === "rewrite") {
      return `Rewrote slide ${intent.slideIndex + 1} (${deck.slides[intent.slideIndex]?.title ?? ""}).`;
    }
    if (intent.kind === "insertAfter") {
      return `Inserted \u201C${intent.slide.title}\u201D after slide ${intent.afterIndex + 1}.`;
    }
    return answerNarrativeQuestion(deck, intent.question);
  }
  function localTurn(input) {
    const intent = parseEditIntent(input.prompt, input.snapshot, input.sourceText);
    if (intent.kind === "ask") {
      return {
        assistantMessage: answerNarrativeQuestion(input.snapshot, intent.question),
        intent,
        deck: input.snapshot,
        operations: [],
        usedLlm: false
      };
    }
    const applied = applyEditIntent(input.snapshot, intent);
    return {
      assistantMessage: describe(intent, applied.deck),
      intent,
      deck: applied.deck,
      operations: applied.operations,
      usedLlm: false
    };
  }
  async function handleUserTurn(input) {
    const local = localTurn(input);
    const complete = input.complete ? input.complete : input.gateway ? (messages) => completeChat({
      gateway: input.gateway,
      messages,
      instructions: input.instructions
    }) : null;
    if (!complete) return local;
    const userBlock = [
      formatSnapshotForLlm(input.snapshot),
      input.sourceText?.trim() ? `Pasted source:
${input.sourceText.trim()}` : "",
      `User: ${input.prompt}`
    ].filter(Boolean).join("\n\n");
    try {
      const raw = await complete([
        { role: "system", content: COPILOT_SYSTEM_PROMPT },
        { role: "user", content: userBlock }
      ]);
      if (local.intent.kind === "ask") {
        try {
          const parsed = extractJsonObject(raw);
          const answer = String(parsed.answer ?? raw).trim();
          return { ...local, assistantMessage: answer || local.assistantMessage, usedLlm: true };
        } catch {
          return { ...local, assistantMessage: raw.trim() || local.assistantMessage, usedLlm: true };
        }
      }
      const intent = parseLlmIntent(raw, local.intent, input.snapshot);
      if (intent.kind === "ask") {
        return {
          assistantMessage: intent.question,
          intent,
          deck: input.snapshot,
          operations: [],
          usedLlm: true
        };
      }
      const applied = applyEditIntent(input.snapshot, intent);
      return {
        assistantMessage: describe(intent, applied.deck),
        intent,
        deck: applied.deck,
        operations: applied.operations,
        usedLlm: true
      };
    } catch {
      return local;
    }
  }

  // src/deck/types.ts
  var DEFAULT_MASTERS = [
    {
      id: "master-office-theme",
      name: "Office Theme",
      layouts: [
        { id: "layout-title", name: "Title Slide" },
        { id: "layout-title-and-content", name: "Title and Content" },
        { id: "layout-section", name: "Section Header" },
        { id: "layout-blank", name: "Blank" }
      ]
    }
  ];
  function emptyDeck(masters = DEFAULT_MASTERS) {
    return { slides: [], selectedSlideIndexes: [], masters };
  }
  function toSnapshot(deck) {
    return {
      slides: deck.slides.map((s) => ({ ...s })),
      selectedSlideIndexes: [...deck.selectedSlideIndexes],
      masters: deck.masters.map((m) => ({
        ...m,
        layouts: m.layouts.map((l) => ({ ...l }))
      }))
    };
  }

  // src/llm/settings.ts
  var STORAGE_KEY = "deck-copilot-settings";
  var DEFAULT_INSTRUCTIONS = [
    "You are Deck Copilot, a PowerPoint copilot.",
    "Produce native editable slides: conclusion-style titles and concise body bullets.",
    "Use the open deck snapshot (titles, bodies, selection, masters/layouts).",
    "Never emit screenshot/image slides. Prefer the deck\u2019s existing slide master/layouts."
  ].join(" ");
  function defaultSettings() {
    return {
      baseUrl: DEFAULT_LITELLM_BASE_URL,
      apiKey: "",
      model: DEFAULT_LITELLM_MODEL,
      instructions: DEFAULT_INSTRUCTIONS
    };
  }
  function settingsFromForm(form) {
    const custom = form.customModel.trim();
    const selected = form.modelSelect.trim();
    const model = selected === "__custom__" || custom && selected === custom ? custom || DEFAULT_LITELLM_MODEL : selected || custom || DEFAULT_LITELLM_MODEL;
    return {
      baseUrl: form.baseUrl.trim() || DEFAULT_LITELLM_BASE_URL,
      apiKey: form.apiKey.trim(),
      model,
      instructions: form.instructions.trim() || DEFAULT_INSTRUCTIONS
    };
  }
  function formValuesFromSettings(settings2) {
    const known = SELECTABLE_MODELS;
    const inList = known.includes(settings2.model);
    return {
      baseUrl: settings2.baseUrl,
      apiKey: settings2.apiKey,
      modelSelect: inList ? settings2.model : "__custom__",
      customModel: inList ? "" : settings2.model,
      instructions: settings2.instructions
    };
  }
  function isLiteLlmConfigured(settings2) {
    return Boolean(settings2.baseUrl.trim() && settings2.apiKey.trim() && settings2.model.trim());
  }
  function storage() {
    try {
      const office = globalThis.Office;
      const roam = office?.context?.roamingSettings;
      if (roam) {
        return {
          getItem: (k) => {
            const v = roam.get(k);
            return typeof v === "string" ? v : v ? JSON.stringify(v) : null;
          },
          setItem: (k, v) => {
            roam.set(k, v);
            roam.saveAsync?.(() => void 0);
          }
        };
      }
    } catch {
    }
    try {
      if (typeof localStorage !== "undefined") return localStorage;
    } catch {
    }
    return null;
  }
  function loadSettings() {
    const defaults = defaultSettings();
    try {
      const raw = storage()?.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const saved = JSON.parse(raw);
      return {
        baseUrl: saved.baseUrl?.trim() || defaults.baseUrl,
        apiKey: typeof saved.apiKey === "string" ? saved.apiKey.trim() : "",
        model: saved.model?.trim() || defaults.model,
        instructions: typeof saved.instructions === "string" && saved.instructions.trim() ? saved.instructions : defaults.instructions
      };
    } catch {
      return defaults;
    }
  }
  function saveSettings(settings2) {
    try {
      storage()?.setItem(STORAGE_KEY, JSON.stringify(settings2));
    } catch {
    }
  }
  function gatewayFromSettings(settings2) {
    if (!isLiteLlmConfigured(settings2)) return null;
    return {
      baseUrl: settings2.baseUrl.trim(),
      apiKey: settings2.apiKey.trim(),
      model: settings2.model.trim()
    };
  }

  // src/office/adapter.ts
  function isPowerPointHost() {
    const g = globalThis;
    return Boolean(g.PowerPoint) && g.Office?.context?.host === "PowerPoint";
  }
  function titleAndBodyFromShapes(shapes) {
    const withText = shapes.filter((s) => s.text.trim());
    if (!withText.length) return { title: "", body: "" };
    const byNameTitle = withText.find((s) => /title/i.test(s.name) || /placeholder/i.test(s.type) && /title/i.test(s.name));
    const sorted = [...withText].sort((a, b) => a.top - b.top);
    const titleShape = byNameTitle ?? sorted[0];
    const title = titleShape.text.replace(/\s+/g, " ").trim();
    const body = withText.filter((s) => s !== titleShape).map((s) => s.text.trim()).filter(Boolean).join("\n");
    return { title, body };
  }
  async function readShapeTexts(slide2, context) {
    const shapes = slide2.shapes;
    shapes.load("items/id, items/name, items/type, items/top");
    await context.sync();
    const items = shapes.items;
    const frames = [];
    for (const shape of items) {
      try {
        const tf = shape.getTextFrameOrNullObject ? shape.getTextFrameOrNullObject() : shape.textFrame;
        if (!tf) continue;
        tf.load("hasText");
      } catch {
        continue;
      }
    }
    await context.sync();
    for (const shape of items) {
      try {
        const tf = shape.getTextFrameOrNullObject ? shape.getTextFrameOrNullObject() : shape.textFrame;
        if (!tf || tf.isNullObject) continue;
        if (tf.hasText === false) continue;
        tf.textRange.load("text");
      } catch {
        continue;
      }
    }
    await context.sync();
    for (const shape of items) {
      try {
        const tf = shape.getTextFrameOrNullObject ? shape.getTextFrameOrNullObject() : shape.textFrame;
        if (!tf || tf.isNullObject) continue;
        const text = tf.textRange?.text ?? "";
        frames.push({ name: shape.name, type: String(shape.type), top: Number(shape.top) || 0, text });
      } catch {
        continue;
      }
    }
    return frames;
  }
  async function captureOfficeSnapshot() {
    const PowerPoint = globalThis.PowerPoint;
    const snapshot = emptyDeck([]);
    await PowerPoint.run(async (context) => {
      const ctx = context;
      const masters = ctx.presentation.slideMasters;
      masters.load("items/id, items/name");
      await ctx.sync();
      for (const master of masters.items) master.layouts.load("items/id, items/name");
      await ctx.sync();
      snapshot.masters = masters.items.map((m) => ({
        id: m.id,
        name: m.name,
        layouts: m.layouts.items.map((l) => ({ id: l.id, name: l.name }))
      }));
      const slides = ctx.presentation.slides;
      slides.load("items/id, items/index");
      await ctx.sync();
      for (const sl of slides.items) {
        sl.layout.load("id, name");
        sl.slideMaster.load("id, name");
      }
      await ctx.sync();
      const selected = ctx.presentation.getSelectedSlides();
      selected.load("items/id");
      await ctx.sync();
      const selectedIds = new Set(selected.items.map((s) => s.id));
      const instances = [];
      for (let i = 0; i < slides.items.length; i++) {
        const sl = slides.items[i];
        const texts = await readShapeTexts(sl, ctx);
        const { title, body } = titleAndBodyFromShapes(texts);
        instances.push({
          id: sl.id,
          index: typeof sl.index === "number" ? sl.index : i,
          title: title || `Slide ${i + 1}`,
          body,
          layoutName: sl.layout.name,
          masterName: sl.slideMaster.name,
          layoutId: sl.layout.id,
          slideMasterId: sl.slideMaster.id
        });
      }
      snapshot.slides = instances;
      snapshot.selectedSlideIndexes = instances.map((s, i) => selectedIds.has(s.id) ? i : -1).filter((i) => i >= 0);
    });
    return snapshot;
  }
  async function fillSlideText(slide2, title, body, context) {
    const shapes = slide2.shapes;
    shapes.load("items/id, items/name, items/type, items/top");
    await context.sync();
    const items = shapes.items;
    const titleShape = items.find((s) => /title/i.test(s.name)) || [...items].sort((a, b) => a.top - b.top)[0];
    const bodyShape = items.find((s) => s !== titleShape && (/content|body|placeholder/i.test(s.name) || /Placeholder/i.test(String(s.type)))) || items.find((s) => s !== titleShape);
    const write = (shape, text) => {
      if (!shape || !text) return false;
      try {
        shape.textFrame.textRange.text = text;
        return true;
      } catch {
        return false;
      }
    };
    const wroteTitle = write(titleShape, title);
    const wroteBody = write(bodyShape, body);
    if (!wroteTitle) {
      slide2.shapes.addTextBox(title, { left: 36, top: 24, width: 648, height: 64 });
    }
    if (!wroteBody && body) {
      slide2.shapes.addTextBox(body, { left: 36, top: 110, width: 648, height: 360 });
    }
    await context.sync();
  }
  async function executeOperations(ops) {
    if (!ops.length) return;
    const PowerPoint = globalThis.PowerPoint;
    await PowerPoint.run(async (context) => {
      const ctx = context;
      for (const op of ops) {
        if (op.type === "addSlide" || op.type === "insertSlide") {
          const opts = {};
          if (op.slideMasterId && op.layoutId) {
            opts.slideMasterId = op.slideMasterId;
            opts.layoutId = op.layoutId;
          } else if (op.layoutId) {
            opts.layoutId = op.layoutId;
          }
          ctx.presentation.slides.add(Object.keys(opts).length ? opts : void 0);
          ctx.presentation.slides.load("items/id");
          await ctx.sync();
          const lastIndex = ctx.presentation.slides.items.length - 1;
          const last = ctx.presentation.slides.getItemAt(lastIndex);
          await fillSlideText(last, op.slide.title, op.slide.body, ctx);
          if (op.type === "insertSlide") {
            ctx.presentation.slides.load("items/id");
            await ctx.sync();
            const created = ctx.presentation.slides.items[ctx.presentation.slides.items.length - 1];
            const dest = Math.min(op.afterIndex + 1, ctx.presentation.slides.items.length - 1);
            created.moveTo(dest);
            await ctx.sync();
          }
        } else if (op.type === "updateSlide") {
          const slide2 = ctx.presentation.slides.getItemAt(op.index);
          await fillSlideText(slide2, op.title ?? "", op.body ?? "", ctx);
        }
      }
    });
  }

  // src/taskpane/main.ts
  var memoryDeck = emptyDeck();
  var settings = loadSettings();
  var sending = false;
  function el(id) {
    try {
      if (typeof document === "undefined" || typeof document.getElementById !== "function") return null;
      return document.getElementById(id);
    } catch {
      return null;
    }
  }
  function detectFileProtocol() {
    if (typeof location === "undefined") return;
    if (location.protocol !== "file:") return;
    el("file-protocol-banner")?.classList.add("visible");
  }
  function readForm() {
    return settingsFromForm({
      baseUrl: el("base-url-input")?.value ?? "",
      apiKey: el("api-key-input")?.value ?? "",
      modelSelect: el("model-select")?.value ?? DEFAULT_LITELLM_MODEL,
      customModel: el("model-custom-input")?.value ?? "",
      instructions: el("instructions-input")?.value ?? ""
    });
  }
  function persistSettingsFromDom() {
    settings = readForm();
    saveSettings(settings);
    updateStatusChrome();
    return settings;
  }
  function setSettingsStatus(text, kind) {
    const node = el("settings-status");
    if (!node) return;
    node.textContent = text;
    node.dataset.kind = kind;
  }
  function updateStatusChrome() {
    const ready = isLiteLlmConfigured(settings);
    el("llm-status")?.classList.toggle("off", !ready);
    const chip = el("config-chip");
    if (chip) {
      chip.textContent = ready ? `LiteLLM \u8A2D\u5B9A\u6E08\u307F \xB7 ${settings.model}` : "\u672A\u8A2D\u5B9A \u2014 \u8A2D\u5B9A\u306B URL \u3068\u4EEE\u60F3\u30AD\u30FC\u3092\u4FDD\u5B58\u3057\u3066\u304F\u3060\u3055\u3044\uFF08\u30B5\u30FC\u30D0\u30FC\u8D77\u52D5\u306F\u4E0D\u8981\uFF09";
    }
  }
  function applySettingsToDom() {
    const form = formValuesFromSettings(settings);
    const select = el("model-select");
    if (select) {
      const known = SELECTABLE_MODELS;
      if (settings.model && !known.includes(settings.model) && !select.querySelector('option[value="__custom__"]')) {
      }
      select.value = form.modelSelect;
    }
    const custom = el("model-custom-input");
    if (custom) custom.value = form.customModel;
    const inst = el("instructions-input");
    if (inst) inst.value = form.instructions;
    const base = el("base-url-input");
    if (base) base.value = form.baseUrl;
    const key = el("api-key-input");
    if (key) key.value = form.apiKey;
    updateStatusChrome();
  }
  function openSettings(open = true) {
    const panel = el("settings-panel");
    if (!panel) return;
    panel.classList.toggle("open", open);
    el("settings-toggle")?.setAttribute("aria-expanded", String(open));
  }
  function appendBubble(role, text) {
    const log = el("chat-transcript");
    if (!log) return;
    const div = document.createElement("div");
    div.className = `bubble ${role}`;
    div.textContent = text;
    log.appendChild(div);
    log.scrollTop = log.scrollHeight;
  }
  function setContextChip(deck) {
    const chip = el("context-chip");
    if (!chip) return;
    const sel = deck.selectedSlideIndexes.map((i) => i + 1).join(", ") || "\u306A\u3057";
    const host = isPowerPointHost() ? "PowerPoint" : "\u4E0B\u66F8\u304D";
    chip.textContent = `${deck.slides.length} \u679A \xB7 \u9078\u629E ${sel} \xB7 ${host}`;
  }
  async function currentSnapshot() {
    if (isPowerPointHost()) {
      try {
        memoryDeck = await captureOfficeSnapshot();
      } catch (err) {
        appendBubble("system", `\u958B\u3044\u3066\u3044\u308B\u30C7\u30C3\u30AD\u3092\u8AAD\u3081\u307E\u305B\u3093\u3067\u3057\u305F\uFF08${String(err)}\uFF09\u3002\u4E0B\u66F8\u304D\u3067\u7D9A\u884C\u3057\u307E\u3059\u3002`);
      }
    }
    return toSnapshot(memoryDeck);
  }
  function gateway() {
    return gatewayFromSettings(settings);
  }
  async function sendPrompt(raw) {
    if (sending) return;
    const input = el("prompt-input");
    const source = el("source-input");
    const prompt = (raw ?? input?.value ?? "").trim();
    if (!prompt) return;
    persistSettingsFromDom();
    if (input) input.value = "";
    sending = true;
    const sendBtn = el("send-button");
    if (sendBtn) sendBtn.disabled = true;
    appendBubble("user", prompt);
    try {
      const snapshot = await currentSnapshot();
      setContextChip(snapshot);
      const result = await handleUserTurn({
        prompt,
        sourceText: source?.value,
        snapshot,
        instructions: settings.instructions,
        gateway: gateway()
      });
      memoryDeck = result.deck;
      setContextChip(memoryDeck);
      if (result.operations.length && isPowerPointHost()) {
        try {
          await executeOperations(result.operations);
        } catch (err) {
          appendBubble("system", `\u30B9\u30E9\u30A4\u30C9\u3078\u306E\u53CD\u6620\u306B\u5931\u6557\u3057\u307E\u3057\u305F: ${String(err)}`);
        }
      }
      const via = result.usedLlm ? "LiteLLM" : "\u30ED\u30FC\u30AB\u30EB\u751F\u6210\uFF08\u30AD\u30FC\u672A\u8A2D\u5B9A\u3067\u3082\u52D5\u4F5C\uFF09";
      appendBubble("assistant", `${result.assistantMessage}

\u2014 ${via}`);
    } catch (err) {
      appendBubble("assistant", `\u51E6\u7406\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F: ${String(err)}`);
    } finally {
      sending = false;
      if (sendBtn) sendBtn.disabled = false;
    }
  }
  async function testConnection() {
    persistSettingsFromDom();
    const gw = gateway();
    if (!gw) {
      setSettingsStatus("URL \u3068\u4EEE\u60F3\u30AD\u30FC\u3092\u5165\u529B\u3057\u3066\u304B\u3089\u30C6\u30B9\u30C8\u3057\u3066\u304F\u3060\u3055\u3044\u3002", "warn");
      return;
    }
    setSettingsStatus("\u63A5\u7D9A\u3057\u3066\u3044\u307E\u3059\u2026", "");
    const result = await probeLiteLLM(gw);
    if (result.ok) {
      setSettingsStatus(`\u63A5\u7D9A\u3067\u304D\u307E\u3057\u305F\uFF08${gw.model}\uFF09\u3002Docker \u3084\u30ED\u30FC\u30AB\u30EB\u30B5\u30FC\u30D0\u30FC\u306F\u4F7F\u3063\u3066\u3044\u307E\u305B\u3093\u3002`, "ok");
    } else {
      setSettingsStatus(`\u63A5\u7D9A\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F: ${result.detail}`, "err");
    }
  }
  function initTaskpane() {
    detectFileProtocol();
    const root = el("chat-transcript");
    if (!root) return;
    applySettingsToDom();
    setContextChip(memoryDeck);
    if (!isLiteLlmConfigured(settings)) openSettings(true);
    el("settings-toggle")?.addEventListener("click", () => {
      const panel = el("settings-panel");
      openSettings(!panel?.classList.contains("open"));
    });
    el("settings-save")?.addEventListener("click", () => {
      persistSettingsFromDom();
      setSettingsStatus(
        isLiteLlmConfigured(settings) ? `\u4FDD\u5B58\u3057\u307E\u3057\u305F\uFF08${settings.model}\uFF09\u3002\u3053\u306E PowerPoint \u306B\u3060\u3051\u4FDD\u6301\u3055\u308C\u307E\u3059\u3002` : "\u4FDD\u5B58\u3057\u307E\u3057\u305F\u3002\u4EEE\u60F3\u30AD\u30FC\u3092\u5165\u308C\u308B\u3068 LiteLLM \u304C\u4F7F\u3048\u307E\u3059\u3002\u30AD\u30FC\u306A\u3057\u3067\u3082\u30B9\u30E9\u30A4\u30C9\u4E0B\u66F8\u304D\u306F\u4F5C\u308C\u307E\u3059\u3002",
        isLiteLlmConfigured(settings) ? "ok" : "warn"
      );
    });
    el("settings-test")?.addEventListener("click", () => {
      void testConnection();
    });
    ["model-select", "instructions-input", "base-url-input", "api-key-input", "model-custom-input"].forEach((id) => {
      el(id)?.addEventListener("change", persistSettingsFromDom);
    });
    el("composer")?.addEventListener("submit", (ev) => {
      ev.preventDefault();
      void sendPrompt();
    });
    el("prompt-input")?.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.shiftKey) {
        ev.preventDefault();
        void sendPrompt();
      }
    });
    root.querySelectorAll("[data-fill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const fill = btn.getAttribute("data-fill") || "";
        const input = el("prompt-input");
        if (input) input.value = fill;
        input?.focus();
      });
    });
  }
  function boot() {
    try {
      const g = globalThis;
      if (g.Office?.onReady) g.Office.onReady(() => initTaskpane());
      else initTaskpane();
    } catch {
    }
  }
  boot();
  return __toCommonJS(main_exports);
})();
