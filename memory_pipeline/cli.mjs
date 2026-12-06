import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { currentNamespace, parseNamespace } from './namespace.mjs';
import { MemoryPipeline } from './memory-pipeline.mjs';
import { FileMemoryStore } from './store.mjs';

const directory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(directory, '..');
const policy = JSON.parse(await readFile(path.join(directory, 'policy.json'), 'utf8'));
const storePath = path.resolve(process.env.MEMORY_STORE_PATH ?? path.join(repositoryRoot, 'memory_store.json'));
const pipeline = new MemoryPipeline({
  store: new FileMemoryStore(storePath),
  policy,
});

function options(args) {
  const result = {};
  for (let index = 0; index < args.length; index += 1) {
    const item = args[index];
    if (!item.startsWith('--')) throw new Error(`Unexpected argument: ${item}`);
    const [key, inlineValue] = item.slice(2).split('=', 2);
    const value = inlineValue ?? args[++index];
    if (value === undefined) throw new Error(`Missing value for --${key}`);
    result[key.replaceAll('-', '_')] = value;
  }
  return result;
}

async function inputJson(filePath) {
  const text = filePath ? await readFile(path.resolve(filePath), 'utf8') : await readFile(0, 'utf8');
  return JSON.parse(text);
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  const opts = options(args);
  const namespace = opts.namespace
    ? parseNamespace(opts.namespace).namespace
    : currentNamespace({ cwd: repositoryRoot });

  switch (command) {
    case 'seed-feature1': {
      const results = await pipeline.extractFeature1DecisionLog(
        path.join(repositoryRoot, 'pipeline', 'decisions', 'feature-1-decisions.md'),
        { namespace },
      );
      process.stdout.write(`${JSON.stringify({ namespace, results }, null, 2)}\n`);
      break;
    }
    case 'retrieve': {
      const result = await pipeline.retrieve({
        namespace,
        feature: opts.feature,
        query_text: opts.query,
        max_tokens: opts.max_tokens ? Number(opts.max_tokens) : policy.maxTokenBudget,
        max_episodes: opts.max_episodes ? Number(opts.max_episodes) : policy.maxEpisodes,
      });
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      break;
    }
    case 'write': {
      const candidate = await inputJson(opts.input);
      const result = await pipeline.writeCandidate(candidate, { namespace });
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      break;
    }
    case 'after-turn': {
      const event = await inputJson(opts.input);
      const receipt = pipeline.enqueuePostTurn(event, { namespace });
      process.stdout.write(`${JSON.stringify(receipt)}\n`);
      await pipeline.waitForPostTurns();
      break;
    }
    case 'detail': {
      const record = await pipeline.retrieveDetails(opts.id, namespace);
      process.stdout.write(`${JSON.stringify(record, null, 2)}\n`);
      break;
    }
    case 'discard': {
      const result = await pipeline.discard(opts.id, namespace, opts.reason);
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      break;
    }
    case 'delete': {
      const result = await pipeline.delete(opts.id, namespace);
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      break;
    }
    default:
      throw new Error(
        'Usage: node memory_pipeline/cli.mjs seed-feature1|retrieve|write|after-turn|detail|discard|delete [options]',
      );
  }
}

main().catch(error => {
  process.stderr.write(`Memory pipeline failed: ${error.message}\n`);
  process.exitCode = 1;
});
