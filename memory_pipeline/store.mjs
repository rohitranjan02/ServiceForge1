import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const EMPTY_STORE = () => ({ schema_version: 1, memories: [], audits: [] });
const MAX_AUDIT_RECORDS = 2000;

export class FileMemoryStore {
  constructor(filePath, { lockTimeoutMs = 3000 } = {}) {
    this.filePath = path.resolve(filePath);
    this.lockPath = `${this.filePath}.lock`;
    this.lockTimeoutMs = lockTimeoutMs;
  }

  async read() {
    let text;
    try {
      text = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return EMPTY_STORE();
      throw error;
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      throw new Error(`Memory store is invalid JSON: ${error.message}`);
    }
    if (data?.schema_version !== 1 || !Array.isArray(data.memories) || !Array.isArray(data.audits)) {
      throw new Error('Memory store schema is invalid');
    }
    return data;
  }

  async mutate(mutator) {
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const release = await this.#acquireLock();
    try {
      const data = await this.read();
      const result = await mutator(data);
      await this.#writeAtomically(data);
      return result;
    } finally {
      await release();
    }
  }

  async #acquireLock() {
    const deadline = Date.now() + this.lockTimeoutMs;
    while (true) {
      try {
        await mkdir(this.lockPath);
        const owner = await open(path.join(this.lockPath, 'owner'), 'wx', 0o600);
        try {
          await owner.writeFile(`${process.pid}\n${new Date().toISOString()}\n`);
        } finally {
          await owner.close();
        }
        return async () => rm(this.lockPath, { recursive: true, force: true });
      } catch (error) {
        if (error.code !== 'EEXIST') {
          await rm(this.lockPath, { recursive: true, force: true }).catch(() => {});
          throw error;
        }
        if (Date.now() >= deadline) {
          let age = 'unknown';
          try {
            age = `${Math.round((Date.now() - (await stat(this.lockPath)).mtimeMs) / 1000)}s`;
          } catch {
            // The lock may have been released between the collision and stat.
          }
          throw new Error(`Timed out acquiring memory-store lock (${age}); inspect ${this.lockPath}`);
        }
        await new Promise(resolve => setTimeout(resolve, 15));
      }
    }
  }

  async #writeAtomically(data) {
    const temporaryPath = `${this.filePath}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => {});
      throw new Error(`Failed to persist memory store: ${error.message}`);
    }
  }
}

export function appendAudit(data, event) {
  data.audits.push({ ...event, timestamp: event.timestamp ?? new Date().toISOString() });
  if (data.audits.length > MAX_AUDIT_RECORDS) {
    data.audits.splice(0, data.audits.length - MAX_AUDIT_RECORDS);
  }
}
