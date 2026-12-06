import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { FileMemoryStore } from '../store.mjs';
import { MemoryPipeline, estimateTokens } from '../memory-pipeline.mjs';

const policy = {
  repository: 'serviceforge',
  maxTokenBudget: 500,
  maxEpisodes: 3,
  featureDependencies: { 'feature-1': [], 'feature-2': ['feature-1'] },
  rankingWeights: { vector: 0.35, keyword: 0.25, recency: 0.15, type: 0.1, verification: 0.15 },
  typePreferences: { 'feature-2': { feature_dependency: 1, architectural_decision: 0.8 } },
};
const namespace = 'serviceforge:assignment1:development';

async function fixture(t, options = {}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'serviceforge-memory-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const store = options.store ?? new FileMemoryStore(path.join(directory, 'memory_store.json'));
  const messages = [];
  const pipeline = new MemoryPipeline({
    store,
    policy,
    logger: { error: message => messages.push(message) },
    clock: () => new Date('2026-12-06T00:00:00.000Z'),
  });
  return { directory, store, pipeline, messages };
}

function candidate(overrides = {}) {
  return {
    retention_decision: 'retain',
    reusable: true,
    source_task: 'feature-1-overlap-booking',
    source_reference: 'pipeline/decisions/feature-1-decisions.md',
    feature: 'feature-1',
    type_tag: 'architectural_decision',
    summary: 'The booked slot is protected and technician scheduling uses a 45 minute travel buffer.',
    details: 'Verified scheduling decision for downstream feature work.',
    root_cause: 'Not applicable: architectural decision.',
    resolution: 'Preserve the existing booked slot and buffer.',
    outcome: 'The decision is recorded in the source decision log.',
    verification_status: 'verified',
    confidence: 0.95,
    tags: ['booking', 'scheduling'],
    ...overrides,
  };
}

test('post-turn hook schedules processing without awaiting the persistence work', async t => {
  let release;
  const blocking = new Promise(resolve => { release = resolve; });
  const base = await fixture(t);
  const original = base.store.mutate.bind(base.store);
  base.store.mutate = async mutator => {
    await blocking;
    return original(mutator);
  };
  const result = base.pipeline.enqueuePostTurn({
    task_id: 'turn-1',
    candidates: [candidate()],
  }, { namespace });
  assert.equal(result.queued, true);
  assert.equal(result.task_id, 'turn-1');
  release();
  await base.pipeline.waitForPostTurns();
  assert.equal((await base.store.read()).memories.length, 1);
});

test('post-turn hook logs write failures without throwing into the completed task', async t => {
  const { pipeline, messages } = await fixture(t, {
    store: { mutate: async () => { throw new Error('disk unavailable'); } },
  });
  const result = pipeline.enqueuePostTurn({ task_id: 'turn-fail', candidates: [candidate()] }, { namespace });
  assert.equal(result.queued, true);
  await pipeline.waitForPostTurns();
  assert.equal(messages.length, 1);
  assert.match(messages[0], /disk unavailable/);
});

test('retains a reusable architectural decision with required provenance', async t => {
  const { pipeline, store } = await fixture(t);
  const result = await pipeline.writeCandidate(candidate(), { namespace });
  assert.equal(result.decision, 'retain');
  const [saved] = (await store.read()).memories;
  assert.ok(saved.memory_id);
  assert.equal(saved.source_task, 'feature-1-overlap-booking');
  assert.equal(saved.type_tag, 'architectural_decision');
  assert.equal(saved.status, 'retained');
  assert.equal(saved.namespace, namespace);
  assert.equal(saved.timestamp, '2026-12-06T00:00:00.000Z');
});

test('discards temporary noise and audits the decision without retaining its content', async t => {
  const { pipeline, store } = await fixture(t);
  const result = await pipeline.writeCandidate(candidate({
    retention_decision: 'discard',
    discard_reason: 'temporary debugging information',
    summary: 'Temporary console output with no future execution value.',
  }), { namespace });
  const data = await store.read();
  assert.equal(result.decision, 'discard');
  assert.equal(data.memories.length, 0);
  assert.equal(data.audits[0].action, 'discard');
  assert.equal(data.audits[0].reason, 'temporary debugging information');
});

test('persists then retrieves provenance without losing metadata', async t => {
  const { pipeline, store } = await fixture(t);
  const saved = await pipeline.writeCandidate(candidate(), { namespace });
  const loaded = await pipeline.retrieveDetails(saved.memory.memory_id, namespace);
  assert.equal(loaded.source_task, saved.memory.source_task);
  assert.equal(loaded.type_tag, saved.memory.type_tag);
  assert.equal(loaded.status, 'retained');
  assert.equal(loaded.timestamp, saved.memory.timestamp);
});

test('retrieves a Feature 1 memory for Feature 2 and applies hybrid ranking', async t => {
  const { pipeline } = await fixture(t);
  await pipeline.writeCandidate(candidate(), { namespace });
  const result = await pipeline.retrieve({
    namespace,
    feature: 'feature-2',
    query_text: 'parts reservation requires an existing booked job slot with the 45 minute travel buffer',
  });
  assert.equal(result.memories.length, 1);
  assert.equal(result.memories[0].type_tag, 'architectural_decision');
  assert.ok(result.memories[0].score > 0);
  assert.ok(result.memories[0].semantic_score > 0);
  assert.ok(result.memories[0].keyword_score > 0);
  assert.ok(result.memories[0].recency_score > 0);
  assert.match(result.ranking.method, /lexical-vector cosine/);
});

test('recent relevant memory ranks ahead of older relevant memory', async t => {
  const { pipeline } = await fixture(t);
  await pipeline.writeCandidate(candidate({
    summary: 'Booking overlap is rejected when technician time windows conflict.',
    timestamp: '2020-01-01T00:00:00.000Z',
    type_tag: 'bug_resolution',
    source_reference: 'pipeline/features/feature-1-technician-availability.md',
    verification_status: 'verified',
  }), { namespace });
  await pipeline.writeCandidate(candidate({
    summary: 'Booking overlap is rejected when technician time windows conflict, preserving the existing booked slot.',
    timestamp: '2026-12-01T00:00:00.000Z',
    type_tag: 'bug_resolution',
    source_reference: 'backend/src/main/java/com/serviceforge/service/TechnicianAvailabilityService.java',
    verification_status: 'verified',
  }), { namespace });
  const result = await pipeline.retrieve({
    namespace,
    feature: 'feature-2',
    query_text: 'technician booking overlap conflict',
  });
  assert.equal(result.memories.length, 2);
  assert.ok(result.memories[0].recency_score > result.memories[1].recency_score);
});

test('retrieval enforces the hard 500 token ceiling and audits exclusions', async t => {
  const { pipeline, store } = await fixture(t);
  await pipeline.writeCandidate(candidate({ summary: `Scheduling decision. ${'Preserve booked slots and travel buffer. '.repeat(30)}` }), { namespace });
  const result = await pipeline.retrieve({
    namespace,
    feature: 'feature-2',
    query_text: 'booked slot travel buffer',
    max_tokens: 500,
  });
  assert.ok(result.token_usage <= 500);
  assert.ok(result.token_usage >= estimateTokens(result.payload));
  const lastAudit = (await store.read()).audits.at(-1);
  assert.equal(lastAudit.action, 'retrieval');
  assert.ok(lastAudit.token_usage <= lastAudit.token_budget);
});

test('progressive disclosure returns summaries and loads details only on request', async t => {
  const { pipeline } = await fixture(t);
  const written = await pipeline.writeCandidate(candidate({ details: 'Detailed source text not included in the compact prompt.' }), { namespace });
  const result = await pipeline.retrieve({
    namespace,
    feature: 'feature-2',
    query_text: 'booked slot travel buffer',
  });
  assert.doesNotMatch(result.payload, /Detailed source text/);
  assert.match((await pipeline.retrieveDetails(written.memory.memory_id, namespace)).details, /Detailed source text/);
});

test('Feature 2 reads allowed Feature 1 dependencies but not unrelated features', async t => {
  const { pipeline } = await fixture(t);
  await pipeline.writeCandidate(candidate(), { namespace });
  await pipeline.writeCandidate(candidate({
    feature: 'feature-2',
    source_task: 'feature-2-planning',
    source_reference: 'architecture-adr.md',
    type_tag: 'feature_dependency',
    summary: 'Parts reservation is linked to an existing booked job.',
  }), { namespace });
  const result = await pipeline.retrieve({
    namespace,
    feature: 'feature-2',
    query_text: 'booked job slot reservation',
  });
  assert.deepEqual(new Set(result.memories.map(memory => memory.type_tag)), new Set(['architectural_decision', 'feature_dependency']));
});

test('rejects records from another repository, branch, or environment', async t => {
  const { pipeline } = await fixture(t);
  await pipeline.writeCandidate(candidate(), { namespace });
  for (const otherNamespace of [
    'other-repo:assignment1:development',
    'serviceforge:another-branch:development',
    'serviceforge:assignment1:test',
  ]) {
    const result = await pipeline.retrieve({
      namespace: otherNamespace,
      feature: 'feature-2',
      query_text: 'booked slot travel buffer',
    }).catch(error => ({ error }));
    assert.ok(result.error || result.memories.length === 0);
  }
});

test('prevents duplicate memory writes for the same source fact', async t => {
  const { pipeline, store } = await fixture(t);
  const first = await pipeline.writeCandidate(candidate(), { namespace });
  const second = await pipeline.writeCandidate(candidate(), { namespace });
  assert.equal(first.decision, 'retain');
  assert.equal(second.decision, 'duplicate');
  assert.equal((await store.read()).memories.length, 1);
});

test('surfaces storage failures explicitly', async t => {
  const { pipeline } = await fixture(t, {
    store: { mutate: async () => { throw new Error('disk unavailable'); } },
  });
  await assert.rejects(() => pipeline.writeCandidate(candidate(), { namespace }), /disk unavailable/);
});

test('updates, discards, and deletes only records in their exact namespace', async t => {
  const { pipeline, store } = await fixture(t);
  const saved = await pipeline.writeCandidate(candidate(), { namespace });
  assert.equal((await pipeline.update(saved.memory.memory_id, namespace, { summary: 'Updated and still useful project booking decision.' })).updated, true);
  assert.equal((await pipeline.discard(saved.memory.memory_id, namespace)).discarded, true);
  assert.equal((await pipeline.retrieve({
    namespace,
    feature: 'feature-2',
    query_text: 'booking decision',
  })).memories.length, 0);
  assert.equal((await pipeline.delete(saved.memory.memory_id, 'serviceforge:other:development')).deleted, false);
  assert.equal((await pipeline.delete(saved.memory.memory_id, namespace)).deleted, true);
  assert.equal((await store.read()).memories.length, 0);
});

test('does not inject beyond the requested memory token allowance', async t => {
  const { pipeline } = await fixture(t);
  await pipeline.writeCandidate(candidate(), { namespace });
  const result = await pipeline.retrieve({
    namespace,
    feature: 'feature-2',
    query_text: 'booked slot travel buffer',
    max_tokens: 60,
  });
  assert.ok(result.token_usage <= 60);
  assert.ok(result.token_usage <= 500);
});

test('rejects invalid namespace formats and does not widen scope', async t => {
  const { pipeline } = await fixture(t);
  await assert.rejects(() => pipeline.writeCandidate(candidate(), { namespace: 'serviceforge:global' }), /repo:branch:env/);
  await assert.rejects(() => pipeline.retrieve({
    namespace: '*:*:*',
    feature: 'feature-2',
    query_text: 'booking',
  }), /Invalid/);
});

test('end-to-end extracts Feature 1 decision log, persists, and retrieves it for Feature 2', async t => {
  const { directory, pipeline, store } = await fixture(t);
  const decisionLog = path.resolve('pipeline/decisions/feature-1-decisions.md');
  const from = await pipeline.extractFeature1DecisionLog(decisionLog, { namespace });
  assert.ok(from.length >= 2);
  assert.ok(from.every(result => ['retain', 'duplicate'].includes(result.decision)));

  const stored = await store.read();
  assert.ok(stored.memories.some(memory =>
    memory.feature === 'feature-1'
      && memory.type_tag === 'architectural_decision'
      && memory.source_reference === 'pipeline/decisions/feature-1-decisions.md'));

  const result = await pipeline.retrieve({
    namespace,
    feature: 'feature-2',
    query_text: 'Parts reservation must respect the booked slot and 45 minute technician travel buffer',
  });
  assert.ok(result.memories.length > 0);
  assert.ok(result.memories.some(memory => memory.type_tag === 'feature_dependency'));
  assert.match(result.payload, /travel buffer|booked slot/i);
  assert.ok(result.token_usage <= 500);
  const persisted = JSON.parse(await readFile(path.join(directory, 'memory_store.json'), 'utf8'));
  assert.ok(persisted.audits.some(entry => entry.action === 'retrieval' && entry.feature === 'feature-2'));
});
