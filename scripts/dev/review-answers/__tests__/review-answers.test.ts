import { describe, expect, it } from 'vitest';
import {
  answerKind,
  countAnswers,
  MIN_JUDGED,
  pullRequestsSince,
} from '../review-answers.mjs';

const now = Date.parse('2026-12-30T00:00:00Z');

const comment = (
  login: string,
  body: string,
  createdAt = '2026-12-20T00:00:00Z',
  typename = 'User'
) => ({ createdAt, body, author: { __typename: typename, login } });

const thread = (
  reviewer: string,
  answers: string[],
  createdAt = '2026-12-20T00:00:00Z'
) => ({
  comments: {
    nodes: [
      comment(reviewer, 'This can crash.', createdAt, 'Bot'),
      ...answers.map((body) => comment('owner', body)),
    ],
  },
});

const pullRequest = (number: number, threads: ReturnType<typeof thread>[]) => ({
  number,
  reviewThreads: { nodes: threads },
});

const many = (count: number, reviewer: string, answer: string) =>
  Array.from({ length: count }, () => thread(reviewer, [answer]));

describe('answerKind', () => {
  it.each([
    ['Fixed in 0a7821f.', 'fixed'],
    ['  fixed in 0a7821f, with a test.', 'fixed'],
    ['Not changing: the handler filters by user.', 'notChanging'],
    ['Pre-existing: KAL-12.', 'preExisting'],
    ['Eval case: pr430/2, judged on the arena.', 'evalCase'],
    ['Keeping the strict contract in this change.', 'other'],
    ['Fixedly not.', 'other'],
  ])('reads %s as %s', (body, kind) => {
    expect(answerKind(body)).toBe(kind);
  });

  it('reads a missing body as other', () => {
    expect(answerKind(null)).toBe('other');
  });
});

describe('countAnswers', () => {
  it('sorts each bot thread by the first answer from someone else', () => {
    const result = countAnswers(
      [
        pullRequest(10, [
          thread('gemini-code-assist', ['Fixed in abc1234.']),
          thread('gemini-code-assist', ['Not changing: unreachable.']),
          thread('gemini-code-assist', []),
        ]),
        pullRequest(11, [
          thread('gemini-code-assist', [
            'Not changing: unreachable.',
            'Fixed in abc1234.',
          ]),
          thread('github-actions', ['Pre-existing: KAL-12.']),
        ]),
      ],
      now
    );
    expect(result).toEqual({
      windowDays: 14,
      reviewers: [
        {
          reviewer: 'gemini-code-assist',
          threads: 4,
          fixed: 1,
          notChanging: 2,
          preExisting: 0,
          evalCase: 0,
          other: 0,
          unanswered: 1,
          notChangingIn: [10, 11],
          overLimit: false,
        },
        {
          reviewer: 'github-actions',
          threads: 1,
          fixed: 0,
          notChanging: 0,
          preExisting: 1,
          evalCase: 0,
          other: 0,
          unanswered: 0,
          notChangingIn: [],
          overLimit: false,
        },
      ],
      overLimit: false,
    });
  });

  it('does not take the reviewer’s own follow-up as the answer', () => {
    const own = thread('gemini-code-assist', []);
    own.comments.nodes.push(
      comment('gemini-code-assist', 'Fixed in my suggestion.', undefined, 'Bot')
    );
    const result = countAnswers([pullRequest(10, [own])], now);
    expect(result.reviewers[0]).toMatchObject({ fixed: 0, unanswered: 1 });
  });

  it('skips threads a person opened and threads older than the window', () => {
    const fromPerson = {
      comments: { nodes: [comment('owner', 'Why this?')] },
    };
    const old = thread(
      'gemini-code-assist',
      ['Not changing: unreachable.'],
      '2026-12-15T23:59:59Z'
    );
    expect(countAnswers([pullRequest(10, [fromPerson, old])], now)).toEqual({
      windowDays: 14,
      reviewers: [],
      overLimit: false,
    });
  });

  it('names one pull request once however many threads it turned down', () => {
    const result = countAnswers(
      [pullRequest(10, many(3, 'coderabbitai', 'Not changing: style.'))],
      now
    );
    expect(result.reviewers[0].notChangingIn).toEqual([10]);
  });

  it('is over the limit when a reviewer is turned down more often than acted on', () => {
    const result = countAnswers(
      [
        pullRequest(10, [
          ...many(4, 'gemini-code-assist', 'Fixed in abc1234.'),
          ...many(MIN_JUDGED - 4, 'gemini-code-assist', 'Not changing: no.'),
          ...many(5, 'github-actions', 'Fixed in abc1234.'),
          ...many(5, 'github-actions', 'Not changing: no.'),
        ]),
      ],
      now
    );
    expect(
      result.reviewers.map(({ reviewer, overLimit }) => [reviewer, overLimit])
    ).toEqual([
      ['gemini-code-assist', true],
      ['github-actions', false],
    ]);
    expect(result.overLimit).toBe(true);
  });

  it('stays under the limit with fewer than ten judged threads', () => {
    const result = countAnswers(
      [
        pullRequest(10, [
          ...many(1, 'coderabbitai', 'Fixed in abc1234.'),
          ...many(MIN_JUDGED - 2, 'coderabbitai', 'Not changing: no.'),
          ...many(6, 'coderabbitai', 'Keeping this as it is.'),
        ]),
      ],
      now
    );
    expect(result.reviewers[0]).toMatchObject({ other: 6, overLimit: false });
  });
});

describe('pullRequestsSince', () => {
  const since = Date.parse('2026-12-16T00:00:00Z');
  const page = (updatedAts: string[], endCursor?: string) => ({
    pageInfo: { hasNextPage: endCursor !== undefined, endCursor },
    nodes: updatedAts.map((updatedAt, index) => ({ number: index, updatedAt })),
  });
  const walk = (pages: Record<string, ReturnType<typeof page>>) => {
    const asked: (string | undefined)[] = [];
    const found = pullRequestsSince((cursor?: string) => {
      asked.push(cursor);
      return pages[cursor ?? 'first'];
    }, since);
    return {
      asked,
      updatedAts: found.map((each: { updatedAt: string }) => each.updatedAt),
    };
  };

  it('asks for the next page while the oldest pull request is in the window', () => {
    expect(
      walk({
        first: page(['2026-12-29T00:00:00Z', '2026-12-16T00:00:00Z'], 'two'),
        two: page(['2026-12-15T23:59:59Z', '2026-12-01T00:00:00Z'], 'three'),
      })
    ).toEqual({
      asked: [undefined, 'two'],
      updatedAts: [
        '2026-12-29T00:00:00Z',
        '2026-12-16T00:00:00Z',
        '2026-12-15T23:59:59Z',
        '2026-12-01T00:00:00Z',
      ],
    });
  });

  it('stops at the last page', () => {
    expect(walk({ first: page(['2026-12-29T00:00:00Z']) }).asked).toEqual([
      undefined,
    ]);
  });

  it('stops at an empty page', () => {
    expect(walk({ first: page([], 'two') }).asked).toEqual([undefined]);
  });
});
