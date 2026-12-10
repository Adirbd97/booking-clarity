// Tests for i18n.js: the translation file is checked like code,
// so a missing or broken translation is caught before it reaches the website.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { LANGUAGES, STRINGS, BOARD_KEYS, boardKey, createTranslator, placeholders } = require("../i18n.js");

const languages = Object.keys(LANGUAGES);
const englishKeys = Object.keys(STRINGS.en).sort();

test("every language has exactly the same keys as English", () => {
  for (const lang of languages) {
    assert.deepEqual(Object.keys(STRINGS[lang]).sort(), englishKeys, lang);
  }
});

test("no translation is empty", () => {
  for (const lang of languages) {
    for (const [key, text] of Object.entries(STRINGS[lang])) {
      const forms = typeof text === "object" ? Object.values(text) : [text];
      for (const form of forms) assert.ok(form.trim().length > 0, lang + " " + key);
    }
  }
});

test("every translation keeps the same {placeholders} as English", () => {
  for (const lang of languages) {
    for (const key of englishKeys) {
      // A plural form may spell the number as a word ("one city"), so {count} is optional there.
      const expected = placeholders(STRINGS.en[key]).filter(p => p !== "{count}" || typeof STRINGS.en[key] !== "object");
      const actual = placeholders(STRINGS[lang][key]).filter(p => p !== "{count}" || typeof STRINGS[lang][key] !== "object");
      assert.deepEqual(actual, expected, lang + " " + key);
    }
  }
});

test("plural texts have an 'other' form in every language", () => {
  for (const lang of languages) {
    for (const [key, text] of Object.entries(STRINGS[lang])) {
      if (typeof text === "object") assert.ok(text.other, lang + " " + key);
    }
  }
});

test("Hebrew texts are really translated (no English words left by mistake)", () => {
  // Brand and product names may stay in English.
  const allowed = /LiteAPI|sandbox/g;
  for (const [key, text] of Object.entries(STRINGS.he)) {
    const forms = typeof text === "object" ? Object.values(text) : [text];
    for (const form of forms) {
      const leftover = form.replace(/\{\w+\}/g, "").replace(allowed, "");
      assert.doesNotMatch(leftover, /[A-Za-z]{2,}/, key);
    }
  }
});

test("placeholders are filled in", () => {
  const t = createTranslator("en");
  assert.equal(t("verdict.cheaper", { amount: "$12" }), "Flexible is $12 cheaper");
  assert.equal(createTranslator("he")("verdict.extra", { amount: "‏12 ‏$" }), "הגמישות עולה ‏12 ‏$ יותר");
});

test("plural forms follow each language's rules", () => {
  const en = createTranslator("en");
  assert.equal(en("results.offerCount", { count: 1 }), "1 offer compared");
  assert.equal(en("results.offerCount", { count: 2 }), "2 offers compared");
  const he = createTranslator("he");
  assert.equal(he("results.offerCount", { count: 1 }), "הושוותה הצעה אחת");
  assert.equal(he("results.offerCount", { count: 2 }), "הושוו 2 הצעות");
  assert.equal(he("results.offerCount", { count: 17 }), "הושוו 17 הצעות");
});

test("a missing key falls back to English, then to the key itself", () => {
  const t = createTranslator("xx");
  assert.equal(t("search.button"), "Compare hotels");
  assert.equal(t("no.such.key"), "no.such.key");
});

test("every data-i18n key used in index.html exists", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const used = [...html.matchAll(/data-i18n(?:-placeholder|-aria-label)?="([^"]+)"/g)].map(m => m[1]);
  assert.ok(used.length > 10);
  for (const key of used) assert.ok(key in STRINGS.en, key);
});

test("every t(\"...\") key used in app.js exists", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const used = [...app.matchAll(/\bt(?:Html)?\("([a-zA-Z.]+)"\s*[,)]/g)].map(m => m[1]);
  assert.ok(used.length > 10);
  for (const key of used) assert.ok(key in STRINGS.en, key);
  // Keys built from a value: "level." + one of the labels from fees.js.
  for (const level of ["free", "partial", "full", "unknown"]) assert.ok("level." + level in STRINGS.en, level);
});

test("common board names are translated; unknown ones are kept as they are", () => {
  assert.equal(boardKey("Room Only"), "board.roomOnly");
  assert.equal(boardKey("  breakfast   INCLUDED "), "board.breakfast");
  assert.equal(boardKey("Breakfast for 2 on weekends"), null);
  for (const key of Object.values(BOARD_KEYS)) assert.ok(key in STRINGS.en, key);
  assert.equal(createTranslator("he")(boardKey("All Inclusive")), "הכול כלול");
});
