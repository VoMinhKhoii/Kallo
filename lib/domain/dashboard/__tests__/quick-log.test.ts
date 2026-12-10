import { describe, expect, it } from 'vitest';
import {
  attemptIdForSubmit,
  INITIAL_QUICK_LOG,
  type QuickLog,
  type QuickLogEvent,
  stepQuickLog,
} from '../quick-log';

const SENT = new Date('2026-12-10T08:00:00.000Z');
const RESENT = new Date('2026-12-10T08:01:00.000Z');

const analyzing: QuickLog = {
  phase: 'analyzing',
  text: 'two eggs',
  attemptId: 'attempt-1',
  sentAt: SENT,
};
const saving: QuickLog = {
  phase: 'saving',
  text: 'two eggs',
  attemptId: 'attempt-1',
  sentAt: SENT,
  analysisId: 'analysis-1',
};
const failed: QuickLog = {
  phase: 'failed',
  text: 'two eggs',
  attemptId: 'attempt-1',
  message: 'Timed out',
};
const handedBack: QuickLog = {
  phase: 'idle',
  restoredDraft: { text: 'two eggs' },
};
const interrupted: QuickLog = {
  phase: 'idle',
  restoredDraft: { text: 'two eggs', attemptId: 'attempt-1' },
};

const EVENTS: QuickLogEvent[] = [
  { type: 'submitted', text: 'two eggs', attemptId: 'attempt-1', sentAt: SENT },
  { type: 'retried', sentAt: RESENT },
  { type: 'dismissed' },
  { type: 'staged', analysisId: 'analysis-1' },
  { type: 'analysisFailed', message: 'Timed out' },
  { type: 'consentDeclined' },
  { type: 'locked' },
  { type: 'saved' },
  { type: 'saveFailed', message: 'Could not save' },
  { type: 'interrupted' },
];

function eventOf(type: QuickLogEvent['type']): QuickLogEvent {
  const event = EVENTS.find((candidate) => candidate.type === type);
  if (!event) throw new Error(`no fixture for ${type}`);
  return event;
}

describe('stepQuickLog transitions', () => {
  it.each<[string, QuickLog, QuickLogEvent['type'], QuickLog]>([
    ['idle submitted', INITIAL_QUICK_LOG, 'submitted', analyzing],
    ['analyzing staged', analyzing, 'staged', saving],
    [
      'analyzing analysisFailed',
      analyzing,
      'analysisFailed',
      { ...failed, message: 'Timed out' },
    ],
    ['analyzing consentDeclined', analyzing, 'consentDeclined', handedBack],
    ['analyzing locked', analyzing, 'locked', handedBack],
    ['analyzing interrupted', analyzing, 'interrupted', interrupted],
    ['interrupted submitted', interrupted, 'submitted', analyzing],
    ['saving saved', saving, 'saved', INITIAL_QUICK_LOG],
    [
      'saving saveFailed',
      saving,
      'saveFailed',
      { ...failed, message: 'Could not save' },
    ],
    ['failed retried', failed, 'retried', { ...analyzing, sentAt: RESENT }],
    ['failed dismissed', failed, 'dismissed', handedBack],
  ])('%s', (_name, from, type, to) => {
    expect(stepQuickLog(from, eventOf(type))).toEqual(to);
  });

  it.each<[string, QuickLog, QuickLogEvent['type']]>([
    ['idle ignores saved', INITIAL_QUICK_LOG, 'saved'],
    ['idle ignores retried', INITIAL_QUICK_LOG, 'retried'],
    ['analyzing ignores submitted', analyzing, 'submitted'],
    ['analyzing ignores saved', analyzing, 'saved'],
    ['saving ignores staged', saving, 'staged'],
    ['saving ignores locked', saving, 'locked'],
    ['idle ignores interrupted', INITIAL_QUICK_LOG, 'interrupted'],
    ['saving ignores interrupted', saving, 'interrupted'],
    ['failed ignores interrupted', failed, 'interrupted'],
    ['failed ignores submitted', failed, 'submitted'],
    ['failed ignores saved', failed, 'saved'],
  ])('%s', (_name, from, type) => {
    expect(stepQuickLog(from, eventOf(type))).toBe(from);
  });

  it('hands back a new draft object on every restore', () => {
    const first = stepQuickLog(analyzing, eventOf('consentDeclined'));
    const second = stepQuickLog(analyzing, eventOf('consentDeclined'));
    expect(first.phase === 'idle' && first.restoredDraft).not.toBe(
      second.phase === 'idle' && second.restoredDraft
    );
  });
});

describe('attemptIdForSubmit', () => {
  it.each<[string, QuickLog, string, string]>([
    [
      'reuses an interrupted id for the same text',
      interrupted,
      'two eggs',
      'attempt-1',
    ],
    [
      'mints a new id for edited text',
      interrupted,
      'two eggs and toast',
      'fresh',
    ],
    [
      'mints a new id for a draft without an id',
      handedBack,
      'two eggs',
      'fresh',
    ],
    [
      'mints a new id from a clean idle',
      INITIAL_QUICK_LOG,
      'two eggs',
      'fresh',
    ],
    ['mints a new id outside idle', analyzing, 'two eggs', 'fresh'],
  ])('%s', (_name, state, text, expected) => {
    expect(attemptIdForSubmit(state, text, 'fresh')).toBe(expected);
  });
});

interface Edge {
  from: QuickLog;
  event: QuickLogEvent;
  to: QuickLog;
}

function walk(): { states: QuickLog[]; edges: Edge[] } {
  const seen = new Map<string, QuickLog>([
    [JSON.stringify(INITIAL_QUICK_LOG), INITIAL_QUICK_LOG],
  ]);
  const queue: QuickLog[] = [INITIAL_QUICK_LOG];
  const edges: Edge[] = [];
  while (queue.length > 0) {
    const from = queue.shift() as QuickLog;
    for (const event of EVENTS) {
      const to = stepQuickLog(from, event);
      if (to === from) continue;
      edges.push({ from, event, to });
      const key = JSON.stringify(to);
      if (!seen.has(key)) {
        seen.set(key, to);
        queue.push(to);
      }
    }
  }
  return { states: [...seen.values()], edges };
}

function label(state: QuickLog): string {
  if (state.phase !== 'idle') return state.phase;
  if (state.restoredDraft?.attemptId) return 'idle_interrupted';
  return state.restoredDraft ? 'idle_draft' : 'idle';
}

function mermaid(edges: Edge[]): string {
  const lines = new Set(
    edges.map((e) => `  ${label(e.from)} --> ${label(e.to)}: ${e.event.type}`)
  );
  return ['stateDiagram-v2', '  [*] --> idle', ...lines].join('\n');
}

describe('stepQuickLog walk', () => {
  const { states, edges } = walk();

  it('reaches every phase from the initial state', () => {
    console.log(
      `quick-log walk: ${states.length} states, ${edges.length} edges\n${mermaid(edges)}`
    );
    expect(new Set(states.map(label))).toEqual(
      new Set([
        'idle',
        'idle_draft',
        'idle_interrupted',
        'analyzing',
        'saving',
        'failed',
      ])
    );
  });

  it('never loses the typed text', () => {
    for (const state of states) {
      if (state.phase === 'idle') continue;
      expect(state.text).toBe('two eggs');
    }
    for (const { from, event, to } of edges) {
      if (from.phase === 'idle') continue;
      if (to.phase !== 'idle') {
        expect(to.text).toBe(from.text);
      } else if (event.type === 'saved') {
        expect(to.restoredDraft).toBeNull();
      } else {
        expect(to.restoredDraft?.text).toBe(from.text);
      }
    }
  });

  it('keeps the attempt id on retry', () => {
    const retries = edges.filter((e) => e.event.type === 'retried');
    expect(retries.length).toBeGreaterThan(0);
    for (const { from, to } of retries) {
      expect(from.phase).toBe('failed');
      expect(to.phase === 'analyzing' && to.attemptId).toBe(
        from.phase === 'failed' && from.attemptId
      );
    }
  });

  it('resubmits an interrupted, unedited text under its attempt id', () => {
    const interruptions = edges.filter((e) => e.event.type === 'interrupted');
    expect(interruptions.length).toBeGreaterThan(0);
    for (const { from, to } of interruptions) {
      if (from.phase !== 'analyzing') throw new Error(from.phase);
      expect(attemptIdForSubmit(to, from.text, 'fresh')).toBe(from.attemptId);
      expect(attemptIdForSubmit(to, `${from.text} and toast`, 'fresh')).toBe(
        'fresh'
      );
    }
  });

  it('mints a fresh id for every other submit', () => {
    for (const { event, to } of edges) {
      if (event.type === 'interrupted') continue;
      expect(attemptIdForSubmit(to, 'two eggs', 'fresh')).toBe('fresh');
    }
  });

  it('saves only from saving, so nothing is saved twice', () => {
    const saves = edges.filter((e) => e.event.type === 'saved');
    expect(saves.length).toBeGreaterThan(0);
    for (const { from } of saves) expect(from.phase).toBe('saving');
    const stagings = edges.filter((e) => e.event.type === 'staged');
    for (const { from } of stagings) expect(from.phase).toBe('analyzing');
  });
});
