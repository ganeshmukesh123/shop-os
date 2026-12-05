import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RENDERER_FOLDER = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../src/renderer",
);

/** A self-closing text box, from its tag name to the first "/>" (an arrow's "=>" does not end it). */
const TEXT_BOX = /<(?:TextField\.Root|TextArea)\b[\s\S]*?\/>/g;

function componentFilesIn(folder: string): string[] {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(folder, entry.name);
    if (entry.isDirectory()) return componentFilesIn(entryPath);
    return entry.name.endsWith(".tsx") && !entry.name.endsWith(".test.tsx") ? [entryPath] : [];
  });
}

const TEXT_BOXES = componentFilesIn(RENDERER_FOLDER).flatMap((file) =>
  (fs.readFileSync(file, "utf8").match(TEXT_BOX) ?? []).map((markup) => ({
    file: path.relative(RENDERER_FOLDER, file),
    markup,
  })),
);

describe("renderer text boxes", () => {
  it("finds the text boxes, so the check below is not empty", () => {
    expect(TEXT_BOXES.length).toBeGreaterThan(30);
  });

  it("each has a placeholder that says what to type", () => {
    const filesMissingOne = TEXT_BOXES.filter((box) => !/\bplaceholder=/.test(box.markup)).map(
      (box) => box.file,
    );

    expect(filesMissingOne).toEqual([]);
  });
});
