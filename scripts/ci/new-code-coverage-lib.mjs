// Pure rules for the new-code coverage check (spec 017). No network or file access here: see
// check-new-code-coverage.mjs for the SonarQube Cloud calls.
//
// Why: SonarQube Cloud's free "Sonar way" gate fixes new-code coverage at 80% and cannot be edited.
// This check holds each pull request's new lines to the same threshold as config/coverage.ts (90%).

const PROJECT_KEY_PATTERN = /^sonar\.projectKey=(.+)$/m;
const CE_TASK_ID_PATTERN = /^ceTaskId=(.+)$/m;

/** A pull request measure keeps its value in periods[0]; some responses use a single `period`. */
export function readNewCodeMeasure(measures, metricName) {
  const measure = measures.find((candidate) => candidate.metric === metricName);
  const rawValue = measure?.periods?.[0]?.value ?? measure?.period?.value;
  return rawValue === undefined ? undefined : Number(rawValue);
}

/**
 * Example: 20 new lines at 85% against 90% fails; a docs-only PR (no lines to cover) passes.
 * New lines with no coverage figure fail, so a broken upload cannot pass silently.
 */
export function evaluateNewCodeCoverage({ newLinesToCover, newCoveragePercent, thresholdPercent }) {
  if (!newLinesToCover) {
    return { isPassing: true, message: "No new lines to cover in this pull request." };
  }
  if (newCoveragePercent === undefined) {
    return {
      isPassing: false,
      message: `${newLinesToCover} new lines to cover, but SonarQube Cloud returned no coverage figure.`,
    };
  }
  const summary = `New code coverage ${newCoveragePercent.toFixed(1)}% on ${newLinesToCover} new lines`;
  const isPassing = newCoveragePercent >= thresholdPercent;
  const verdict = isPassing ? `meets ${thresholdPercent}%.` : `is under ${thresholdPercent}%.`;
  return { isPassing, message: `${summary} ${verdict}` };
}

export function parseProjectKey(propertiesText) {
  const match = PROJECT_KEY_PATTERN.exec(propertiesText);
  if (!match) throw new Error("sonar-project.properties has no sonar.projectKey line.");
  return match[1].trim();
}

/** The scanner writes .scannerwork/report-task.txt; its ceTaskId names the server-side analysis. */
export function parseCeTaskId(reportTaskText) {
  const match = CE_TASK_ID_PATTERN.exec(reportTaskText);
  if (!match) throw new Error("report-task.txt has no ceTaskId line; did the scan run?");
  return match[1].trim();
}
