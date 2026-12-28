import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RENDERER_FOLDER = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../src/renderer",
);

/** `.replace("{item}", ...)` or `.replace(/\{item\}/g, ...)`: reads `$&` as a command and fills only one slot. */
const PLACEHOLDER_REPLACE = /\.replace(?:All)?\(\s*(?:["'`]\{\w+\}["'`]|\/\\?\{\w+\\?\}\/[a-z]*)/;

function sourceFilesIn(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(folder, entry.name);
    return entry.isDirectory() ? sourceFilesIn(entryPath) : [entryPath];
  });
}

const SOURCE_FILES = sourceFilesIn(RENDERER_FOLDER).filter(
  (file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file),
);

describe("renderer screen texts (issue 269)", () => {
  it("finds the renderer source, so the check below is not empty", () => {
    expect(SOURCE_FILES.length).toBeGreaterThan(100);
  });

  it("fills {placeholders} with fillText, never with String.replace", () => {
    const offendingFiles = SOURCE_FILES.filter((file) =>
      PLACEHOLDER_REPLACE.test(fs.readFileSync(file, "utf8")),
    ).map((file) => path.relative(RENDERER_FOLDER, file));

    expect(offendingFiles).toEqual([]);
  });
});

describe("the placeholder replace detector", () => {
  it.each([
    'text.title.replace("{item}", item.name)',
    'text.moves.replaceAll("{unit}", unit)',
    'text.lastBilled.replace(\n  "{date}",\n  date,\n)',
    "text.moves.replace(/\\{unit\\}/g, unit)",
    "text.title.replace(/{item}/, item.name)",
  ])("catches %j", (source) => {
    expect(PLACEHOLDER_REPLACE.test(source)).toBe(true);
  });

  it.each(["fillText(text.title, { item })", 'savedAt.replace("T", " ")'])(
    "lets %j through",
    (source) => {
      expect(PLACEHOLDER_REPLACE.test(source)).toBe(false);
    },
  );
});
