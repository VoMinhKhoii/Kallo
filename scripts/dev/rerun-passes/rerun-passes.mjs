#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

export const WINDOW_DAYS = 14;
export const LIMIT = 2;
const DAY_MS = 86_400_000;
const MAX_LINES = 3;
const AGGREGATE_JOBS = new Set(['CI passed']);
const RUNS_JQ =
  '.workflow_runs[] | select(.run_attempt > 1) | {id, name, head_branch, run_attempt, created_at, html_url}';

export function failedSteps(workflow, jobs) {
  return jobs
    .filter(
      (job) => job.conclusion === 'failure' && !AGGREGATE_JOBS.has(job.name)
    )
    .map((job) => {
      const failed = (job.steps ?? []).find(
        (step) => step.conclusion === 'failure'
      );
      return {
        jobId: job.id,
        step: [workflow, job.name, failed?.name ?? 'no step reported']
          .join(' / ')
          .replace(/\d+\/\d+/g, 'N/M'),
      };
    });
}

function cleanLine(line) {
  return stripVTControlCharacters(line)
    .replace(/^\S+Z /, '')
    .replace(/^##\[group\]/, '')
    .replace(/\/home\/runner\/work\/[^/]+\/[^/]+\//, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function failedLines(log) {
  const lines = log.split('\n').map(cleanLine).filter(Boolean);
  const tests = lines.filter((line) => /^(?:❌|FAIL\b|\(fail\))/.test(line));
  if (tests.length > 0) return [...new Set(tests)].slice(0, MAX_LINES);
  const at = lines.findIndex((line) => line.startsWith('##[error]'));
  if (at === -1) return [];
  const error = lines[at].slice('##[error]'.length);
  if (error.startsWith('Process completed with exit code') && at > 0) {
    return lines.slice(Math.max(0, at - 2), at);
  }
  return [error];
}

export function countRerunPasses(reruns) {
  const byStep = new Map();
  for (const { failures, ...run } of reruns) {
    const linesByStep = new Map();
    for (const { step, lines } of failures) {
      linesByStep.set(step, [...(linesByStep.get(step) ?? []), ...lines]);
    }
    for (const [step, lines] of linesByStep) {
      byStep.set(step, [...(byStep.get(step) ?? []), { ...run, lines }]);
    }
  }
  const steps = [...byStep]
    .map(([step, runs]) => ({ step, count: runs.length, runs }))
    .sort((a, b) => b.count - a.count || a.step.localeCompare(b.step));
  const repeated = steps
    .filter((entry) => entry.count >= LIMIT)
    .map((entry) => entry.step);
  return {
    windowDays: WINDOW_DAYS,
    limit: LIMIT,
    reruns: reruns.filter((rerun) => rerun.failures.length > 0).length,
    repeated,
    overLimit: repeated.length > 0,
    steps,
  };
}

function gh(args, stdio) {
  return execFileSync('gh', ['api', ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio,
  });
}

function runsThatPassedOnRerun(now) {
  return Array.from({ length: WINDOW_DAYS }, (_, daysAgo) =>
    new Date(now - daysAgo * DAY_MS).toISOString().slice(0, 10)
  ).flatMap((day) =>
    gh([
      '-X',
      'GET',
      'repos/{owner}/{repo}/actions/runs',
      '-f',
      'status=success',
      '-f',
      `created=${day}`,
      '-f',
      'per_page=100',
      '--paginate',
      '--jq',
      RUNS_JQ,
    ])
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
  );
}

function jobLog(jobId) {
  const path = `repos/{owner}/{repo}/actions/jobs/${jobId}/logs`;
  let reason = '';
  for (const flags of [['--allow-escape-sequences'], []]) {
    try {
      return gh([path, ...flags], ['ignore', 'pipe', 'pipe']);
    } catch (error) {
      reason = error.stderr || error.message;
    }
  }
  console.error(`No log for job ${jobId}: ${reason.trim()}`);
  return '';
}

function failuresBeforeThePass(run) {
  const { jobs } = JSON.parse(
    gh([
      `repos/{owner}/{repo}/actions/runs/${run.id}/attempts/${run.run_attempt - 1}/jobs?per_page=100`,
    ])
  );
  return failedSteps(run.name, jobs).map(({ jobId, step }) => ({
    step,
    lines: failedLines(jobLog(jobId)),
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const reruns = runsThatPassedOnRerun(Date.now()).map((run) => ({
    url: run.html_url,
    branch: run.head_branch,
    date: run.created_at.slice(0, 10),
    failures: failuresBeforeThePass(run),
  }));
  const result = countRerunPasses(reruns);
  console.log(JSON.stringify(result, null, 2));
  if (result.overLimit) {
    console.error(
      `Failed, then passed on a rerun ${LIMIT} or more times in ${WINDOW_DAYS} days: ${result.repeated.join('; ')}. See "Reruns that pass" in docs/REVIEW_TIERS.md.`
    );
    process.exitCode = 1;
  }
}
