import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  evaluateNewCodeCoverage,
  parseCeTaskId,
  parseProjectKey,
  readNewCodeMeasure,
} from "./new-code-coverage-lib.mjs";

// The shape SonarQube Cloud's api/measures/component returns for a pull request (PR #280).
const PROBE_PR_MEASURES = [
  { metric: "new_coverage", periods: [{ index: 1, value: "0.0" }] },
  { metric: "new_lines_to_cover", periods: [{ index: 1, value: "4" }] },
];

describe("readNewCodeMeasure", () => {
  it("reads a pull request measure from its first period", () => {
    assert.equal(readNewCodeMeasure(PROBE_PR_MEASURES, "new_lines_to_cover"), 4);
    assert.equal(readNewCodeMeasure(PROBE_PR_MEASURES, "new_coverage"), 0);
  });

  it("reads the single-period form as well", () => {
    const measures = [{ metric: "new_coverage", period: { value: "92.5" } }];
    assert.equal(readNewCodeMeasure(measures, "new_coverage"), 92.5);
  });

  it("returns undefined when the metric is missing (a PR with no code lines)", () => {
    assert.equal(readNewCodeMeasure([], "new_coverage"), undefined);
  });
});

describe("evaluateNewCodeCoverage", () => {
  it("passes a pull request that adds no lines to cover, like a docs-only change", () => {
    const result = evaluateNewCodeCoverage({ thresholdPercent: 90 });
    assert.equal(result.isPassing, true);
    assert.match(result.message, /no new lines/i);
  });

  it("passes 95% on 20 new lines (19 tested) against 90%", () => {
    const result = evaluateNewCodeCoverage({
      newLinesToCover: 20,
      newCoveragePercent: 95,
      thresholdPercent: 90,
    });
    assert.equal(result.isPassing, true);
  });

  it("passes exactly at the threshold", () => {
    const result = evaluateNewCodeCoverage({
      newLinesToCover: 10,
      newCoveragePercent: 90,
      thresholdPercent: 90,
    });
    assert.equal(result.isPassing, true);
  });

  it("fails 85% on 20 new lines, which Sonar way's 80% would let through", () => {
    const result = evaluateNewCodeCoverage({
      newLinesToCover: 20,
      newCoveragePercent: 85,
      thresholdPercent: 90,
    });
    assert.equal(result.isPassing, false);
    assert.match(result.message, /85(\.0)?% .*under 90%/);
    assert.match(result.message, /20 new lines/);
  });

  it("fails when there are new lines but no coverage figure, instead of passing silently", () => {
    const result = evaluateNewCodeCoverage({ newLinesToCover: 4, thresholdPercent: 90 });
    assert.equal(result.isPassing, false);
    assert.match(result.message, /no coverage figure/i);
  });
});

describe("parseProjectKey", () => {
  it("reads sonar.projectKey from sonar-project.properties", () => {
    const text =
      "# comment\nsonar.organization=ganeshmukesh123\nsonar.projectKey=ganeshmukesh123_shop-os\n";
    assert.equal(parseProjectKey(text), "ganeshmukesh123_shop-os");
  });

  it("throws when the key is missing", () => {
    assert.throws(() => parseProjectKey("sonar.organization=ganeshmukesh123\n"), /projectKey/);
  });
});

describe("parseCeTaskId", () => {
  it("reads ceTaskId from the scanner's report-task.txt", () => {
    const text = "projectKey=ganeshmukesh123_shop-os\nceTaskId=AZ-task-123\nceTaskUrl=https://x\n";
    assert.equal(parseCeTaskId(text), "AZ-task-123");
  });

  it("throws when the scanner wrote no task id", () => {
    assert.throws(() => parseCeTaskId("projectKey=ganeshmukesh123_shop-os\n"), /ceTaskId/);
  });
});
