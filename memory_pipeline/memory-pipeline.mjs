import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseNamespace } from './namespace.mjs';
import { appendAudit } from './store.mjs';

const TYPE_TAGS = new Set([
  'architectural_decision',
  'domain_fact',
  'feature_dependency',
  'implementation_decision',
  'execution_outcome',
  'bug_resolution',
]);
const VERIFICATION_STATUSES = new Set(['verified', 'human-approved', 'unverified', 'superseded', 'rejected']);
const SECRET_PATTERNS = [
  /\b(?:api[_ -]?key|access[_ -]?token|password|client[_ -]?secret)\s*[:=]\s*[A-Za-z0-9_./+-]{8,}/i,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /\b(?:\+?\d[\d ().-]{8,}\d)\b/,
];
const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'in', 'is', 'it', 'of',
  'on', 'or', 'that', 'the', 'this', 'to', 'with', 'must', 'should', 'when', 'which',
]);

export function createMemoryId(record) {
  const identity = [
    record.namespace,
    record.source_task,
    record.source_reference,
    record.feature,
    normalizeText(record.summary),
  ].join('\n');
  return createHash('sha256').update(identity).digest('hex');
}

export function estimateTokens(text) {
  return Buffer.byteLength(text, 'utf8') + 16;
}

export function evaluateCandidate(candidate) {
  const decision = candidate?.retention_decision;
  if (!['retain', 'discard'].includes(decision)) {
    return { decision: 'discard', reason: 'An explicit retain/discard decision is required' };
  }
  if (decision === 'discard') {
    return { decision: 'discard', reason: candidate.discard_reason || 'Candidate was explicitly discarded' };
  }
  if (candidate.reusable !== true) {
    return { decision: 'discard', reason: 'Candidate is not marked reusable' };
  }
  if (!TYPE_TAGS.has(candidate.type_tag)) {
    return { decision: 'discard', reason: 'Memory type is not an allowed durable category' };
  }
  if (!candidate.summary || typeof candidate.summary !== 'string' || candidate.summary.trim().length < 20) {
    return { decision: 'discard', reason: 'Summary is missing or too short to be reusable' };
  }
  if (!candidate.source_task || !candidate.source_reference) {
    return { decision: 'discard', reason: 'Task provenance and source reference are required' };
  }
  if (!VERIFICATION_STATUSES.has(candidate.verification_status)) {
    return { decision: 'discard', reason: 'A valid verification status is required' };
  }
  const searchable = [
    candidate.summary,
    candidate.details,
    candidate.root_cause,
    candidate.resolution,
    candidate.outcome,
  ].filter(Boolean).join('\n');
  if (SECRET_PATTERNS.some(pattern => pattern.test(searchable))) {
    return { decision: 'discard', reason: 'Candidate appears to contain sensitive data' };
  }
  return { decision: 'retain', reason: 'Candidate passed retention checks' };
}

export class MemoryPipeline {
  constructor({ store, policy, logger = console, clock = () => new Date() }) {
    this.store = store;
    this.policy = policy;
    this.logger = logger;
    this.clock = clock;
    this.pendingPostTurns = new Set();
  }

  async writeCandidate(candidate, { namespace }) {
    const parsedNamespace = parseNamespace(namespace);
    const evaluation = evaluateCandidate(candidate);
    const auditBase = {
      action: evaluation.decision,
      source_task: candidate?.source_task ?? 'unknown',
      namespace: parsedNamespace.namespace,
      reason: evaluation.reason,
    };
    if (evaluation.decision === 'discard') {
      await this.store.mutate(data => appendAudit(data, auditBase));
      return { decision: 'discard', reason: evaluation.reason };
    }

    const record = this.#makeRecord(candidate, parsedNamespace.namespace, parsedNamespace);
    return this.store.mutate(data => {
      const duplicate = data.memories.find(item => item.memory_id === record.memory_id);
      if (duplicate) {
        appendAudit(data, {
          ...auditBase,
          action: 'duplicate',
          memory_id: duplicate.memory_id,
          reason: 'Equivalent memory already exists',
        });
        return { decision: 'duplicate', memory: duplicate };
      }
      data.memories.push(record);
      appendAudit(data, {
        ...auditBase,
        action: 'retained',
        memory_id: record.memory_id,
        type_tag: record.type_tag,
      });
      return { decision: 'retain', memory: record };
    });
  }

  enqueuePostTurn(event, { namespace }) {
    const taskId = event?.task_id ?? createHash('sha256')
      .update(`${event?.source_task ?? 'unknown'}:${JSON.stringify(event?.candidates ?? [])}`)
      .digest('hex').slice(0, 16);
    let task;
    task = new Promise(resolve => setImmediate(resolve))
      .then(() => this.processPostTurn(event, { namespace, taskId }))
      .catch(error => {
        this.logger.error?.(`Post-turn memory processing failed for ${taskId}: ${error.message}`);
      })
      .finally(() => this.pendingPostTurns.delete(task));
    this.pendingPostTurns.add(task);
    return { queued: true, task_id: taskId };
  }

  async waitForPostTurns() {
    while (this.pendingPostTurns.size) {
      await Promise.all([...this.pendingPostTurns]);
    }
  }

  async processPostTurn(event, { namespace, taskId = event?.task_id ?? 'unknown' }) {
    if (!Array.isArray(event?.candidates)) {
      throw new Error('Post-turn event must contain a candidates array');
    }
    const results = [];
    for (const candidate of event.candidates) {
      results.push(await this.writeCandidate(candidate, { namespace }));
    }
    await this.store.mutate(data => appendAudit(data, {
      action: 'post_turn_complete',
      task_id: taskId,
      namespace: parseNamespace(namespace).namespace,
      candidate_count: event.candidates.length,
      retained_count: results.filter(result => result.decision === 'retain').length,
    }));
    return results;
  }

  async retrieve({
    namespace,
    feature,
    query_text,
    max_tokens = this.policy.maxTokenBudget,
    max_episodes = this.policy.maxEpisodes,
    type_tags = [],
  }) {
    const parsedNamespace = parseNamespace(namespace);
    if (!this.policy.featureDependencies || !(feature in this.policy.featureDependencies)) {
      throw new Error(`Unknown feature scope: ${feature}`);
    }
    if (parsedNamespace.repository !== this.policy.repository) {
      throw new Error('Namespace repository does not match configured repository');
    }
    if (typeof query_text !== 'string' || !query_text.trim()) {
      throw new Error('A non-empty retrieval query is required');
    }
    const budget = Math.min(Number(max_tokens), Number(this.policy.maxTokenBudget), 500);
    if (!Number.isFinite(budget) || budget < 1) throw new Error('Token budget must be between 1 and 500');
    const limit = Math.max(1, Math.min(Number(max_episodes) || 1, Number(this.policy.maxEpisodes), 3));
    const allowedFeatures = new Set([feature, ...this.policy.featureDependencies[feature]]);
    const data = await this.store.read();
    const eligible = data.memories.filter(record =>
      record.namespace === parsedNamespace.namespace
      && record.repository === parsedNamespace.repository
      && record.branch === parsedNamespace.branch
      && record.environment === parsedNamespace.environment
      && allowedFeatures.has(record.feature)
      && record.status === 'retained'
      && record.retention_decision === 'retain'
      && !['superseded', 'rejected'].includes(record.verification_status)
      && (!type_tags.length || type_tags.includes(record.type_tag)));
    const ranked = eligible.map(record => ({
      record,
      ...rankRecord(
        record,
        query_text,
        type_tags,
        this.clock(),
        this.policy.rankingWeights,
        this.policy.typePreferences?.[feature],
      ),
    }))
      .filter(item => item.semantic_score > 0 || item.keyword_score > 0)
      .sort((left, right) => right.score - left.score || left.record.memory_id.localeCompare(right.record.memory_id))
      .slice(0, limit);

    const included = [];
    const excludedIds = [];
    let payload = `Relevant project memories for ${feature}:\n`;
    let usedTokens = estimateTokens(payload);
    for (const item of ranked) {
      const summary = concise(item.record.summary, Math.max(50, Math.min(240, budget - 80)));
      const line = `- [${item.record.type_tag}; ${item.record.verification_status}; ${item.record.source_reference}] ${summary}\n`;
      const cost = estimateTokens(line);
      if (usedTokens + cost > budget) {
        excludedIds.push(item.record.memory_id);
        continue;
      }
      payload += line;
      usedTokens += cost;
      included.push({
        memory_id: item.record.memory_id,
        type_tag: item.record.type_tag,
        status: item.record.status,
        verification_status: item.record.verification_status,
        source_reference: item.record.source_reference,
        summary,
        score: Number(item.score.toFixed(5)),
        semantic_score: Number(item.semantic_score.toFixed(5)),
        keyword_score: Number(item.keyword_score.toFixed(5)),
        recency_score: Number(item.recency_score.toFixed(5)),
        estimated_tokens: cost,
      });
    }
    if (!included.length) {
      payload = '';
      usedTokens = 0;
    }
    const result = {
      feature,
      namespace: parsedNamespace.namespace,
      payload,
      memories: included,
      token_usage: usedTokens,
      excluded_memory_ids: excludedIds,
      ranking: {
        method: 'hashed lexical-vector cosine + keyword overlap + recency + type + verification',
        weights: this.policy.rankingWeights,
        recency_half_life_days: 90,
      },
    };
    await this.store.mutate(storeData => appendAudit(storeData, {
      action: 'retrieval',
      namespace: parsedNamespace.namespace,
      feature,
      query_hash: createHash('sha256').update(query_text).digest('hex'),
      included_memory_ids: included.map(item => item.memory_id),
      excluded_memory_ids: excludedIds,
      token_usage: usedTokens,
      token_budget: budget,
    }));
    return result;
  }

  async retrieveDetails(memoryId, namespace) {
    const parsedNamespace = parseNamespace(namespace);
    const data = await this.store.read();
    const record = data.memories.find(item =>
      item.memory_id === memoryId && item.namespace === parsedNamespace.namespace);
    if (!record || record.status !== 'retained') return null;
    await this.store.mutate(storeData => appendAudit(storeData, {
      action: 'detail_read',
      namespace: parsedNamespace.namespace,
      memory_id: memoryId,
    }));
    return record;
  }

  async update(memoryId, namespace, patch) {
    const parsedNamespace = parseNamespace(namespace);
    return this.store.mutate(data => {
      const record = data.memories.find(item =>
        item.memory_id === memoryId && item.namespace === parsedNamespace.namespace);
      if (!record) return { updated: false };
      const allowed = ['summary', 'details', 'root_cause', 'resolution', 'outcome', 'verification_status', 'tags'];
      for (const key of allowed) {
        if (Object.hasOwn(patch, key)) record[key] = patch[key];
      }
      if (!VERIFICATION_STATUSES.has(record.verification_status)) {
        throw new Error('Invalid verification status');
      }
      appendAudit(data, {
        action: 'updated',
        namespace: parsedNamespace.namespace,
        memory_id: memoryId,
        fields: Object.keys(patch).filter(key => allowed.includes(key)),
      });
      return { updated: true, memory: record };
    });
  }

  async discard(memoryId, namespace, reason = 'discarded') {
    const parsedNamespace = parseNamespace(namespace);
    return this.store.mutate(data => {
      const record = data.memories.find(item =>
        item.memory_id === memoryId && item.namespace === parsedNamespace.namespace);
      if (!record) return { discarded: false };
      record.status = 'discarded';
      record.retention_decision = 'discard';
      appendAudit(data, {
        action: 'discarded',
        namespace: parsedNamespace.namespace,
        memory_id: memoryId,
        reason,
      });
      return { discarded: true, memory_id: memoryId };
    });
  }

  async delete(memoryId, namespace) {
    const parsedNamespace = parseNamespace(namespace);
    return this.store.mutate(data => {
      const index = data.memories.findIndex(item =>
        item.memory_id === memoryId && item.namespace === parsedNamespace.namespace);
      if (index < 0) return { deleted: false };
      data.memories.splice(index, 1);
      appendAudit(data, {
        action: 'deleted',
        namespace: parsedNamespace.namespace,
        memory_id: memoryId,
      });
      return { deleted: true, memory_id: memoryId };
    });
  }

  async extractFeature1DecisionLog(sourcePath, { namespace }) {
    const sourceReference = path.relative(process.cwd(), path.resolve(sourcePath)).replaceAll(path.sep, '/');
    if (sourceReference.startsWith('../') || path.isAbsolute(sourceReference)) {
      throw new Error('Feature 1 source must be inside the repository');
    }
    const content = await readFile(sourcePath, 'utf8');
    const headings = [...content.matchAll(/^##\s+(.+)\r?$/gm)];
    if (!headings.length) throw new Error('No decision sections found in Feature 1 decision log');
    const results = [];
    for (let index = 0; index < headings.length; index += 1) {
      const heading = headings[index];
      const nextHeading = headings[index + 1];
      const title = heading[1];
      const body = content.slice(heading.index + heading[0].length, nextHeading?.index ?? content.length);
      const normalizedTitle = title.trim();
      const paragraphs = body.trim().split(/\r?\n\s*\r?\n/).filter(Boolean);
      for (const paragraph of paragraphs) {
        const label = paragraph.match(/^\*\*(.+?):\*\*/)?.[1] ?? normalizedTitle;
        const typeTag = feature1TypeFor(label, normalizedTitle);
        if (!typeTag) continue;
        const isHistoricalBug = /historical defect/i.test(normalizedTitle);
        const candidate = {
          retention_decision: 'retain',
          reusable: true,
          source_task: 'feature-1-overlap-booking',
          source_reference: sourceReference,
          feature: 'feature-1',
          type_tag: typeTag,
          summary: paragraph.trim(),
          details: paragraph.trim(),
          root_cause: label === 'Original behavior' ? paragraph.trim() : '',
          resolution: label === 'Resolution' ? paragraph.trim() : '',
          outcome: paragraph.trim(),
          verification_status: isHistoricalBug ? 'unverified' : 'verified',
          confidence: isHistoricalBug ? 0.7 : 0.95,
          confidence_rationale: 'Extracted directly from the Feature 1 decision log; see its source reference.',
          tags: deriveTags(`${normalizedTitle}\n${paragraph}`),
        };
        results.push(await this.writeCandidate(candidate, { namespace }));
      }
    }
    return results;
  }

  #makeRecord(candidate, namespace, parsedNamespace) {
    const sourceReference = String(candidate.source_reference).replaceAll('\\', '/');
    if (sourceReference.startsWith('/') || sourceReference.split('/').includes('..')) {
      throw new Error('Source reference must be repository-relative');
    }
    const record = {
      memory_id: '',
      namespace,
      repository: parsedNamespace.repository,
      branch: parsedNamespace.branch,
      environment: parsedNamespace.environment,
      feature: candidate.feature,
      source_task: candidate.source_task,
      timestamp: candidate.timestamp ?? this.clock().toISOString(),
      type_tag: candidate.type_tag,
      status: 'retained',
      retention_decision: 'retain',
      verification_status: candidate.verification_status,
      confidence: candidate.confidence ?? null,
      confidence_rationale: candidate.confidence_rationale ?? '',
      source_reference: sourceReference,
      summary: candidate.summary.trim(),
      details: candidate.details ?? '',
      root_cause: candidate.root_cause ?? '',
      resolution: candidate.resolution ?? '',
      outcome: candidate.outcome ?? '',
      tags: Array.isArray(candidate.tags) ? [...new Set(candidate.tags)] : [],
    };
    if (!Number.isFinite(Date.parse(record.timestamp))) throw new Error('Memory timestamp must be ISO-compatible');
    if (record.feature !== 'feature-1' && record.feature !== 'feature-2') {
      throw new Error('Memory feature must be an explicitly known feature');
    }
    record.memory_id = createMemoryId(record);
    return record;
  }
}

function feature1TypeFor(label, sectionTitle) {
  if (/historical defect/i.test(sectionTitle)) {
    if (label === 'Original behavior') return 'bug_resolution';
    if (label === 'Resolution') return 'implementation_decision';
    if (label === 'Regression scenario') return 'execution_outcome';
    return null;
  }
  if (label === 'What was decided') return 'architectural_decision';
  if (label === 'Why it matters beyond Feature 1') return 'feature_dependency';
  if (label === 'Where it lives in code') return 'domain_fact';
  return null;
}

function deriveTags(text) {
  const words = new Set(tokenize(text));
  return ['booking', 'overlap', 'scheduling', 'travel-buffer', 'parts-reservation', 'concurrency']
    .filter(tag => tag.split('-').some(word => words.has(word)));
}

function normalizeText(text) {
  return String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function tokenize(text) {
  return normalizeText(text).match(/[a-z0-9]+/g)
    ?.map(word => word.endsWith('ies') && word.length > 5
      ? `${word.slice(0, -3)}y`
      : word.endsWith('s') && word.length > 4 && !word.endsWith('ss')
        ? word.slice(0, -1)
        : word)
    .filter(word => !STOP_WORDS.has(word)) ?? [];
}

function vectorize(text) {
  const vector = new Map();
  for (const token of tokenize(text)) {
    const hash = createHash('sha1').update(token).digest().readUInt32BE(0) % 512;
    vector.set(hash, (vector.get(hash) ?? 0) + 1);
  }
  return vector;
}

function cosine(left, right) {
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (const [key, value] of left) {
    dot += value * (right.get(key) ?? 0);
    leftNorm += value * value;
  }
  for (const value of right.values()) rightNorm += value * value;
  return leftNorm && rightNorm ? dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm)) : 0;
}

function rankRecord(record, query, requestedTypes, now, configuredWeights, typePreferences) {
  const content = [record.summary, record.root_cause, record.resolution, record.tags.join(' ')].join(' ');
  const queryTerms = new Set(tokenize(query));
  const documentTerms = new Set(tokenize(content));
  const overlap = [...queryTerms].filter(term => documentTerms.has(term)).length;
  const semanticScore = cosine(vectorize(query), vectorize(content));
  const keywordScore = queryTerms.size ? overlap / queryTerms.size : 0;
  const ageDays = Math.max(0, (now.getTime() - Date.parse(record.timestamp)) / 86400000);
  const recencyScore = Math.exp(-Math.LN2 * ageDays / 90);
  const typeScore = requestedTypes.length
    ? (requestedTypes.includes(record.type_tag) ? 1 : 0)
    : (typePreferences?.[record.type_tag] ?? 0.5);
  const verificationScore = record.verification_status === 'verified'
    || record.verification_status === 'human-approved' ? 1 : 0.35;
  const weights = {
    vector: 0.35,
    keyword: 0.25,
    recency: 0.15,
    type: 0.1,
    verification: 0.15,
    ...configuredWeights,
  };
  const score = weights.vector * semanticScore
    + weights.keyword * keywordScore
    + weights.recency * recencyScore
    + weights.type * typeScore
    + weights.verification * verificationScore;
  return { semantic_score: semanticScore, keyword_score: keywordScore, recency_score: recencyScore, score };
}

function concise(text, maxCharacters) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= maxCharacters) return clean;
  return `${clean.slice(0, Math.max(0, maxCharacters - 1)).trimEnd()}…`;
}
