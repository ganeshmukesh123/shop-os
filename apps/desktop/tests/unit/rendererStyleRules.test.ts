import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RENDERER_FOLDER = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../src/renderer",
);

const INLINE_STYLE = /\bstyle\s*=\s*\{/;
const HARD_CODED_COLOUR = /(["'`(\s:])#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;
const PIXEL_FONT_SIZE = /font-size:\s*(?:\d+\.?\d*|\.\d+)px/;
const DIALOG_CONTENT = /<(?:Alert)?Dialog\.Content\b/g;
const DIALOG_FIXED_ENDS = /\bDIALOG_FIXED_ENDS_CLASS\b/g;
const DIALOG_SCROLL_BODY = /<DialogScrollBody\b/g;
/** A question and two buttons, with nothing between them to scroll. */
const DIALOGS_WITH_NO_BODY = ["DiscardChangesDialog.tsx"];

const countMatches = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

/** A dialog file complies only when every Dialog.Content pairs DIALOG_FIXED_ENDS_CLASS and <DialogScrollBody>. */
function hasFixedEndsScrollContract(source: string): boolean {
  const contents = countMatches(source, DIALOG_CONTENT);
  if (contents === 0) return true;
  // Exclude the import specifier from DIALOG_FIXED_ENDS_CLASS count so every Content tag uses it.
  const withoutImports = source.replace(/^import[\s\S]*?;\s*$/gm, "");
  return (
    countMatches(withoutImports, DIALOG_FIXED_ENDS) >= contents &&
    countMatches(withoutImports, DIALOG_SCROLL_BODY) >= contents
  );
}

function sourceFilesIn(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(folder, entry.name);
    return entry.isDirectory() ? sourceFilesIn(entryPath) : [entryPath];
  });
}

const RENDERER_FILES = sourceFilesIn(RENDERER_FOLDER).filter((file) => /\.(tsx?|css)$/.test(file));

/** The files that break a rule, as short paths, so a failure says where to look. */
function filesMatching(pattern: RegExp, fileFilter: (file: string) => boolean = () => true) {
  return RENDERER_FILES.filter(fileFilter)
    .filter((file) => pattern.test(fs.readFileSync(file, "utf8")))
    .map((file) => path.relative(RENDERER_FOLDER, file));
}

describe("renderer style rules (design guidelines section 8, constitution X)", () => {
  it("finds the renderer source, so the checks below are not empty", () => {
    expect(RENDERER_FILES.length).toBeGreaterThan(20);
    expect(RENDERER_FILES.some((file) => file.endsWith("app.css"))).toBe(true);
  });

  it("has no inline style anywhere: use Radix props, tokens or a class in app.css", () => {
    expect(filesMatching(INLINE_STYLE, (file) => file.endsWith(".tsx"))).toEqual([]);
  });

  it("has no hex, rgb or hsl colour: colours come from Radix tokens so both themes work", () => {
    expect(filesMatching(HARD_CODED_COLOUR)).toEqual([]);
  });

  it("has no pixel font size: sizes come from Radix size props", () => {
    expect(filesMatching(PIXEL_FONT_SIZE)).toEqual([]);
  });

  it("scrolls every dialog's body inside the dialog, with its title and buttons in place", () => {
    const isDialogWithBody = (file: string) =>
      /(?<!\.test)\.tsx$/.test(file) &&
      DIALOGS_WITH_NO_BODY.every((name) => file.endsWith(name) === false);
    const dialogs = filesMatching(DIALOG_CONTENT, isDialogWithBody);
    const broken = dialogs.filter((relativePath) => {
      const source = fs.readFileSync(path.join(RENDERER_FOLDER, relativePath), "utf8");
      return hasFixedEndsScrollContract(source) === false;
    });

    expect(dialogs.length).toBeGreaterThan(15);
    expect(broken).toEqual([]);
  });
});

describe("the style rule detectors", () => {
  it.each([
    "<div style={{ color: 1 }} />",
    "<div style = {{ color: 1 }} />",
    "<div style\n={{}} />",
  ])("catch an inline style written as %j", (source) => {
    expect(INLINE_STYLE.test(source)).toBe(true);
  });

  it.each(["font-size: 14px", "font-size: 14.5px", "font-size:.5px", "font-size: 0.5px"])(
    "catch the pixel font size %j",
    (source) => {
      expect(PIXEL_FONT_SIZE.test(source)).toBe(true);
    },
  );

  it.each(["font-size: var(--font-size-2)", "font-size: 1.5rem", "line-height: 14px"])(
    "let %j through",
    (source) => {
      expect(PIXEL_FONT_SIZE.test(source) || INLINE_STYLE.test(source)).toBe(false);
    },
  );

  it("catches a dialog missing DIALOG_FIXED_ENDS_CLASS or <DialogScrollBody>", () => {
    const importOnly =
      'import { DIALOG_FIXED_ENDS_CLASS, DialogScrollBody } from "./DialogScrollBody";\n<Dialog.Content><p>hi</p></Dialog.Content>';
    const bodyOnly = "<Dialog.Content><DialogScrollBody>hi</DialogScrollBody></Dialog.Content>";
    const valid =
      "<Dialog.Content className={DIALOG_FIXED_ENDS_CLASS}><DialogScrollBody>hi</DialogScrollBody></Dialog.Content>";

    expect(hasFixedEndsScrollContract(importOnly)).toBe(false);
    expect(hasFixedEndsScrollContract(bodyOnly)).toBe(false);
    expect(hasFixedEndsScrollContract(valid)).toBe(true);
  });
});
