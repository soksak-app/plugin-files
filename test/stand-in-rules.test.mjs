// The stand-in rule of the tests (core docs/operations/examples.md#test-kinds): a test judges code only with real inputs, so a test source
// does not replace a module or a global function, does not fake a clock or timers, does not write program text and run it, does not put a
// tool on PATH, and does not name a stand-in. The check reads each test source as text and fails on a line of these kinds.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const testRoot = path.dirname(fileURLToPath(import.meta.url));
const SELF = "stand-in-rules.test.mjs";
// Words that name a stand-in in an identifier or a record of a test source. The camel-case and digit boundaries split an identifier.
const STAND_IN_PARTS = new Set(["fake", "fakes", "faked", "faking", "stub", "stubs", "stubbed", "stubbing", "mock", "mocks", "mocked", "mocking"]);
const GLOBAL_OBJECTS = "globalThis|global|window|self|document|process|console|Date|performance|Math|JSON|Reflect|Intl|crypto|fetch|structuredClone|setTimeout|setInterval|setImmediate|clearTimeout|clearInterval|queueMicrotask";
const MODULE_REPLACEMENT = /\bmock\.module\b/;
const TIMER_REPLACEMENT = /\bmock\.timers\b|\buseFakeTimers\b|\binstallFakeTimers\b/;
const GLOBAL_REPLACEMENT = new RegExp(String.raw`\bmock\.method\(\s*(?:${GLOBAL_OBJECTS})\b`);
// An assignment to a member of the global object or of the window, which replaces the platform or a global the page reads.
const GLOBAL_ASSIGNMENT = /\b(?:window|globalThis)(?:\.[A-Za-z_$][\w$]*|\[[^\]]+\])\s*=(?!=)/;
// A file write whose data is a literal (program text), in a file that also makes a file executable.
const LITERAL_WRITE = /\b(?:writeFileSync|writeFile)\(\s*[^,]+,\s*["'`]/;
const EXECUTABLE_CREATION = /\bchmodSync\b|\bchmod\b|\b0o?7[0-7]{2}\b/;
// A write of PATH that prepends a directory to it, in a file that creates an executable.
const PATH_WRITE = /\bprocess\.env\.PATH\s*=(?!=)|\bPATH\s*=(?!=)/;
const PATH_PREPEND = /\bdelimiter\b|\+|\bjoin\(|\$\{?PATH\b/;
// The one test source whose global assignments replace the platform for the page under test: the frame and resize observation,
// the visual viewport and the sheets of the document. jsdom provides none of them with a layout, so the page's own observation is
// tested by the end-to-end tier. Each assignment in that file is listed here until the observation moves out of the unit tier.
const GLOBAL_ASSIGNMENT_ALLOWED = new Map([["test/fixtures/page.mjs", "page replacement of the platform (frames, resize observation, viewport)"]]);

/** The test sources under test/, as paths relative to the repository root, excluding this check. */
function testSources(directory = testRoot) {
  const found = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) found.push(...testSources(full));
    else if (entry.name.endsWith(".mjs") && entry.name !== SELF) found.push(path.relative(path.dirname(testRoot), full).split(path.sep).join("/"));
  }
  return found.sort();
}

/** The word parts of the identifiers of a line, split at digits and camel-case boundaries. */
function standInParts(line) {
  return [...line.matchAll(/[A-Za-z][A-Za-z0-9]*/g)]
    .flatMap(([word]) => word.split(/[0-9]+|(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/))
    .filter((part) => STAND_IN_PARTS.has(part.toLowerCase()));
}

/** The stand-in findings of one test source, as `file:line kind`. */
export function findStandIns(file, text) {
  const lines = text.split("\n");
  const executable = EXECUTABLE_CREATION.test(text);
  const findings = [];
  lines.forEach((line, index) => {
    const at = `${file}:${index + 1}`;
    if (standInParts(line).length) findings.push(`${at} stand-in-name`);
    if (MODULE_REPLACEMENT.test(line)) findings.push(`${at} module-replacement`);
    if (TIMER_REPLACEMENT.test(line)) findings.push(`${at} timer-replacement`);
    if (GLOBAL_REPLACEMENT.test(line)) findings.push(`${at} global-replacement`);
    if (GLOBAL_ASSIGNMENT.test(line) && !GLOBAL_ASSIGNMENT_ALLOWED.has(file)) findings.push(`${at} global-assignment`);
    if (LITERAL_WRITE.test(line) && executable) findings.push(`${at} inline-program`);
    if (PATH_WRITE.test(line) && PATH_PREPEND.test(line) && executable) findings.push(`${at} path-tool`);
  });
  return findings;
}

test("no test source names a stand-in, replaces a module, a timer or a global, writes a program inline, or puts a tool on PATH", () => {
  const findings = testSources().flatMap((file) => findStandIns(file, readFileSync(path.join(testRoot, "..", file), "utf8")));
  assert.deepEqual(findings, [], "stand-ins in test sources (core docs/operations/examples.md#test-kinds)");
});

test("the stand-in check finds each kind on its line and names no finding in a line without one", () => {
  // The word `mock` of a replacement call is also an identifier part, so the replacement line has both findings.
  assert.deepEqual(findStandIns("test/a.test.mjs", "function fakeRuntime() {}\nconst x = 1;\nmock.module('m', {});\n"), [
    "test/a.test.mjs:1 stand-in-name",
    "test/a.test.mjs:3 stand-in-name",
    "test/a.test.mjs:3 module-replacement",
  ]);
  assert.deepEqual(findStandIns("test/b.test.mjs", "mock.timers.enable();\nglobalThis.fetch = () => {};\n"), [
    "test/b.test.mjs:1 stand-in-name",
    "test/b.test.mjs:1 timer-replacement",
    "test/b.test.mjs:2 global-assignment",
  ]);
  assert.deepEqual(findStandIns("test/fixtures/page.mjs", "window.ResizeObserver = class {};\n"), []);
  assert.deepEqual(findStandIns("test/c.test.mjs", "const double = 2;\nconst doubleClick = 1;\n"), []);
});
