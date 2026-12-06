import { execFileSync } from 'node:child_process';

const SEGMENT_PATTERN = /^[a-z0-9][a-z0-9._-]{0,62}$/;

export function normalizeSegment(value, label) {
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!SEGMENT_PATTERN.test(normalized)) {
    throw new Error(`Invalid ${label} namespace segment`);
  }
  return normalized;
}

export function parseNamespace(value) {
  const parts = String(value ?? '').split(':');
  if (parts.length !== 3) {
    throw new Error('Namespace must use repo:branch:env format');
  }
  const [repository, branch, environment] = parts.map((part, index) =>
    normalizeSegment(part, ['repository', 'branch', 'environment'][index]));
  return {
    repository,
    branch,
    environment,
    namespace: `${repository}:${branch}:${environment}`,
  };
}

export function currentNamespace({
  repository = process.env.MEMORY_REPOSITORY ?? 'serviceforge',
  branch = process.env.MEMORY_BRANCH,
  environment = process.env.MEMORY_ENV ?? 'development',
  cwd = process.cwd(),
} = {}) {
  let detectedBranch = branch;
  if (!detectedBranch) {
    try {
      detectedBranch = execFileSync('git', ['branch', '--show-current'], {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      throw new Error('Cannot determine branch; set MEMORY_BRANCH or provide --namespace');
    }
  }
  return parseNamespace(`${repository}:${detectedBranch}:${environment}`).namespace;
}
