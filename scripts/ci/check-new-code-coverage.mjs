// Fails a pull request whose new code is under the coverage threshold (spec 017).
//
// Usage (CI, after the SonarQube Cloud scan step):
//   SONAR_TOKEN=... PULL_REQUEST_NUMBER=279 node scripts/ci/check-new-code-coverage.mjs
//
// Steps: wait for SonarQube Cloud to finish the analysis the scan sent, read this pull request's
// new_coverage and new_lines_to_cover, compare with COVERAGE_THRESHOLD_PERCENT in config/coverage.ts.
import fs from "node:fs";
import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL, URLSearchParams } from "node:url";
import { parseCoverageSettings } from "./coverage-summary-lib.mjs";
import {
  evaluateNewCodeCoverage,
  parseCeTaskId,
  parseProjectKey,
  readNewCodeMeasure,
} from "./new-code-coverage-lib.mjs";

const SONAR_HOST_URL = "https://sonarcloud.io";
const REPORT_TASK_PATH = ".scannerwork/report-task.txt";
const POLL_INTERVAL_MILLISECONDS = 3000;
const MAX_POLL_ATTEMPTS = 60; // 3 minutes
const FINISHED_FAILURE_STATUSES = ["FAILED", "CANCELED"];

async function fetchSonarJson(apiPath, token) {
  const response = await globalThis.fetch(`${SONAR_HOST_URL}${apiPath}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error(`SonarQube Cloud ${apiPath} answered HTTP ${response.status}.`);
  return response.json();
}

async function waitForAnalysis(ceTaskId, token, attemptNumber = 1) {
  const { task } = await fetchSonarJson(`/api/ce/task?id=${encodeURIComponent(ceTaskId)}`, token);
  if (task.status === "SUCCESS") return;
  if (FINISHED_FAILURE_STATUSES.includes(task.status)) {
    throw new Error(`SonarQube Cloud analysis ${ceTaskId} ended ${task.status}.`);
  }
  if (attemptNumber >= MAX_POLL_ATTEMPTS) {
    throw new Error(`SonarQube Cloud analysis ${ceTaskId} did not finish within 3 minutes.`);
  }
  await sleep(POLL_INTERVAL_MILLISECONDS);
  return waitForAnalysis(ceTaskId, token, attemptNumber + 1);
}

async function readPullRequestMeasures(projectKey, pullRequestNumber, token) {
  const query = new URLSearchParams({
    component: projectKey,
    pullRequest: pullRequestNumber,
    metricKeys: "new_coverage,new_lines_to_cover",
  });
  const { component } = await fetchSonarJson(`/api/measures/component?${query}`, token);
  return {
    newCoveragePercent: readNewCodeMeasure(component.measures, "new_coverage"),
    newLinesToCover: readNewCodeMeasure(component.measures, "new_lines_to_cover"),
  };
}

function appendToJobSummary(message) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;
  fs.appendFileSync(summaryPath, `### New code coverage\n\n${message}\n`);
}

async function runFromCommandLine() {
  const { SONAR_TOKEN: token, PULL_REQUEST_NUMBER: pullRequestNumber } = process.env;
  if (!token || !pullRequestNumber) throw new Error("Set SONAR_TOKEN and PULL_REQUEST_NUMBER.");
  const projectKey = parseProjectKey(fs.readFileSync("sonar-project.properties", "utf8"));
  const { thresholdPercent } = parseCoverageSettings(fs.readFileSync("config/coverage.ts", "utf8"));
  await waitForAnalysis(parseCeTaskId(fs.readFileSync(REPORT_TASK_PATH, "utf8")), token);
  const measures = await readPullRequestMeasures(projectKey, pullRequestNumber, token);
  const { isPassing, message } = evaluateNewCodeCoverage({ ...measures, thresholdPercent });
  process.stdout.write(`${message}\n`);
  appendToJobSummary(message);
  process.exitCode = isPassing ? 0 : 1;
}

const isRunDirectly = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isRunDirectly) {
  runFromCommandLine().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
