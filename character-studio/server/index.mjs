import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const WORKSPACE_ROOT = path.resolve('D:\\ANANDARA_ENGINE');
const MODELS_ROOT = path.resolve('D:\\a1 models');
const PORT = Number(process.env.PORT || 3001);

const ALLOWED_EXTS = new Set(['.glb', '.gltf', '.png', '.jpg', '.jpeg', '.webp', '.md', '.json']);
const MIME_TYPES = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function isWithinRoot(target, root) {
  const normRoot = root.toLowerCase();
  const normTarget = target.toLowerCase();
  return normTarget.startsWith(normRoot + path.sep) || normTarget === normRoot;
}

function safeResolveWorkspacePath(relOrAbs) {
  if (!relOrAbs || typeof relOrAbs !== 'string') return null;
  const ext = path.extname(relOrAbs).toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) return null;

  if (path.isAbsolute(relOrAbs)) {
    const resolved = path.resolve(relOrAbs);
    if (isWithinRoot(resolved, MODELS_ROOT) || isWithinRoot(resolved, WORKSPACE_ROOT)) {
      return resolved;
    }
    return null;
  }

  const fromModels = path.resolve(MODELS_ROOT, relOrAbs);
  if (isWithinRoot(fromModels, MODELS_ROOT) && fs.existsSync(fromModels)) {
    return fromModels;
  }
  const fromWorkspace = path.resolve(WORKSPACE_ROOT, relOrAbs);
  if (isWithinRoot(fromWorkspace, WORKSPACE_ROOT)) {
    return fromWorkspace;
  }
  return null;
}

function classifyStage(name) {
  const lower = name.toLowerCase();
  if (lower.includes('hair')) return 'Hair & Components';
  if (lower.includes('stage3_2')) return 'Geometry Refinement';
  if (lower.includes('stage3_1') || lower.includes('stage3')) return '3D Geometry';
  if (lower.includes('stage2')) return '3D Geometry';
  if (lower.includes('katana') || lower.includes('sword')) return 'Props & Weapons';
  if (lower.endsWith('.md')) return 'Reports & QA';
  return 'Other Outputs';
}

function classifyType(ext) {
  if (ext === '.glb' || ext === '.gltf') return 'model';
  if (ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp') return 'image';
  return 'report';
}

function discoverOutputs() {
  const manifestPath = path.join(WORKSPACE_ROOT, 'artifact_manifest.json');
  if (fs.existsSync(manifestPath)) {
    try {
      const m = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      if (Array.isArray(m.artifacts)) {
        return {
          source: 'manifest',
          project_name: m.project_name || 'ANANDARA',
          artifacts: m.artifacts.map((a) => {
            const full = safeResolveWorkspacePath(a.file);
            let sizeBytes = null;
            let mtime = null;
            let exists = false;
            if (full && fs.existsSync(full)) {
              const st = fs.statSync(full);
              exists = st.isFile();
              sizeBytes = st.size;
              mtime = st.mtime.toISOString();
            }
            return { ...a, exists, sizeBytes, mtime };
          }),
        };
      }
    } catch {
      // Fallback to directory scan
    }
  }

  const artifacts = [];
  function scanDir(dir, baseRoot, recursive) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (recursive) scanDir(full, baseRoot, true);
        continue;
      }
      if (!ent.isFile()) continue;
      const ext = path.extname(ent.name).toLowerCase();
      if (!ALLOWED_EXTS.has(ext)) continue;
      const st = fs.statSync(full);
      const rel = path.relative(baseRoot, full).replace(/\\/g, '/');
      artifacts.push({
        id: rel,
        name: ent.name,
        type: classifyType(ext),
        file: rel,
        stage: classifyStage(rel),
        exists: true,
        sizeBytes: st.size,
        mtime: st.mtime.toISOString(),
      });
    }
  }

  scanDir(MODELS_ROOT, MODELS_ROOT, true);
  scanDir(WORKSPACE_ROOT, WORKSPACE_ROOT, false);
  return { source: 'directory_scan', project_name: 'ANANDARA Engine Workspace', artifacts };
}

function sendJson(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, mode: 'read-only', workspaceRoot: WORKSPACE_ROOT });
  }

  if (req.method === 'GET' && url.pathname === '/api/outputs') {
    return sendJson(res, 200, discoverOutputs());
  }

  if (req.method === 'GET' && url.pathname === '/api/asset') {
    const fileParam = url.searchParams.get('path') || '';
    const resolved = safeResolveWorkspacePath(fileParam);
    if (!resolved) return sendJson(res, 403, { error: 'Access denied or unsupported file type' });
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      return sendJson(res, 404, { error: 'File not found', path: fileParam });
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    fs.createReadStream(resolved).pipe(res);
    return;
  }

  sendJson(res, 405, { error: 'Read-only server: only GET requests are permitted' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`ANANDARA Read-Only Output Viewer API listening on http://127.0.0.1:${PORT}`);
});
