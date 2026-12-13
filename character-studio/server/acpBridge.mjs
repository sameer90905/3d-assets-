import { spawn } from 'node:child_process';
import fs from 'node:fs';
import readline from 'node:readline';

export const AGY_BIN = 'C:\\Users\\SAMEER\\AppData\\Local\\agy\\bin\\agy.exe';
const WORKSPACE_CWD = 'D:\\ANANDARA_ENGINE';

export function isAgyAvailable() {
  return fs.existsSync(AGY_BIN);
}

export class AcpSessionManager {
  constructor() {
    this.sessions = new Map();
  }

  async createSession() {
    if (!isAgyAvailable()) {
      throw new Error(`agy.exe not found at ${AGY_BIN}`);
    }
    const proc = spawn(AGY_BIN, ['acp', '--process-per-session'], {
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: WORKSPACE_CWD,
    });

    let nextId = 1;
    const pending = new Map();
    const listeners = new Set();
    const pendingPermissions = new Map();

    const rl = readline.createInterface({ input: proc.stdout });
    rl.on('line', (line) => {
      if (!line.trim()) return;
      try {
        const msg = JSON.parse(line);
        if (msg.id !== undefined && pending.has(msg.id)) {
          const { resolve, reject } = pending.get(msg.id);
          pending.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else resolve(msg.result);
        } else if (msg.method === 'session/request_permission') {
          pendingPermissions.set(msg.id, msg.params);
          for (const fn of listeners) fn({ type: 'permission_request', id: msg.id, params: msg.params });
        } else if (msg.method === 'session/update') {
          for (const fn of listeners) fn({ type: 'update', params: msg.params });
        }
      } catch {
        // Ignore non-JSON lines
      }
    });

    const rpc = (method, params) =>
      new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
      });

    await rpc('initialize', { protocolVersion: 1, clientCapabilities: {} });
    const sessionRes = await rpc('session/new', {
      cwd: WORKSPACE_CWD,
      mcpServers: [],
    });

    const sessionId = sessionRes.sessionId;
    const entry = {
      sessionId,
      proc,
      rpc,
      listeners,
      pendingPermissions,
      models: sessionRes.models,
      modes: sessionRes.modes,
    };
    this.sessions.set(sessionId, entry);

    proc.on('exit', () => {
      for (const fn of listeners) fn({ type: 'exit' });
      this.sessions.delete(sessionId);
    });

    return {
      sessionId,
      models: sessionRes.models,
      modes: sessionRes.modes,
    };
  }

  get(sessionId) {
    return this.sessions.get(sessionId);
  }

  respondPermission(sessionId, permId, allow) {
    const s = this.sessions.get(sessionId);
    if (!s || !s.pendingPermissions.has(permId)) return false;
    s.pendingPermissions.delete(permId);
    s.proc.stdin.write(
      JSON.stringify({
        jsonrpc: '2.0',
        id: permId,
        result: { outcome: { outcome: allow ? 'selected' : 'cancelled', optionId: allow ? 'allow_once' : 'reject_once' } },
      }) + '\n'
    );
    return true;
  }
}
