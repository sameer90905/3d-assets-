import fs from 'node:fs';
import path from 'node:path';

export const CHAR_PROJECTS_DIR = path.resolve('D:\\ANANDARA_ENGINE\\character-studio\\projects');
const ALLOWED_IMG_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

export function sanitizeId(name) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || `char-${Date.now()}`
  );
}

export function listCharProjects() {
  if (!fs.existsSync(CHAR_PROJECTS_DIR)) return [];
  const dirs = fs.readdirSync(CHAR_PROJECTS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
  return dirs
    .map((d) => {
      const pFile = path.join(CHAR_PROJECTS_DIR, d.name, 'project.json');
      if (!fs.existsSync(pFile)) return null;
      return JSON.parse(fs.readFileSync(pFile, 'utf-8'));
    })
    .filter(Boolean);
}

export function createCharProject({ name, description, artStyle, targetHeightMm, engine, instructions }) {
  const baseId = sanitizeId(name);
  let id = baseId;
  let n = 1;
  while (fs.existsSync(path.join(CHAR_PROJECTS_DIR, id))) {
    id = `${baseId}-${n++}`;
  }
  const root = path.join(CHAR_PROJECTS_DIR, id);
  for (const sub of ['references', 'analysis', 'decomposition/versions', 'feedback']) {
    fs.mkdirSync(path.join(root, sub), { recursive: true });
  }
  const project = {
    id,
    name,
    description: description || '',
    artStyle: artStyle || 'Anime Stylized',
    targetHeightMm: Number(targetHeightMm) || 1780,
    engine: engine || 'UE5.5',
    instructions: instructions || '',
    createdAt: new Date().toISOString(),
    references: [],
    analysis: null,
    decomposition: {
      version: 0,
      status: 'draft',
      readyForDesign: false,
      components: [],
      history: [],
    },
    feedback: [],
  };
  fs.writeFileSync(path.join(root, 'project.json'), JSON.stringify(project, null, 2), 'utf-8');
  return project;
}

export function saveReferenceImage(projectId, filename, base64Data, angle = 'front') {
  const ext = path.extname(filename).toLowerCase();
  if (!ALLOWED_IMG_EXTS.has(ext)) {
    throw new Error(`Unsupported image format '${ext}'. Allowed: PNG, JPG, JPEG, WebP`);
  }
  const root = path.join(CHAR_PROJECTS_DIR, projectId);
  const pFile = path.join(root, 'project.json');
  if (!fs.existsSync(pFile)) throw new Error('Project not found');
  const safeName = `${Date.now()}_${path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const dest = path.join(root, 'references', safeName);
  const buf = Buffer.from(base64Data.replace(/^data:image\/\w+;base64,/, ''), 'base64');
  if (buf.length === 0) throw new Error('Empty image payload');
  if (buf.length > 25 * 1024 * 1024) throw new Error('Image exceeds 25 MB limit');
  fs.writeFileSync(dest, buf);

  const project = JSON.parse(fs.readFileSync(pFile, 'utf-8'));
  const refEntry = {
    id: `ref-${Date.now()}`,
    filename: safeName,
    originalName: filename,
    angle,
    sizeBytes: buf.length,
    uploadedAt: new Date().toISOString(),
  };
  project.references.push(refEntry);
  fs.writeFileSync(pFile, JSON.stringify(project, null, 2), 'utf-8');
  return { project, refEntry };
}

export function saveAnalysisAndDecomposition(projectId, analysis, components) {
  const root = path.join(CHAR_PROJECTS_DIR, projectId);
  const pFile = path.join(root, 'project.json');
  const project = JSON.parse(fs.readFileSync(pFile, 'utf-8'));

  fs.writeFileSync(path.join(root, 'analysis', 'character_analysis.json'), JSON.stringify(analysis, null, 2));
  const md = `# Character Analysis Report — ${project.name}\n\n- **Art Style:** ${project.artStyle}\n- **Target Height:** ${project.targetHeightMm} mm\n- **Engine:** ${project.engine}\n\n## Visible\n${(analysis.visible || []).map((x) => `- ${x}`).join('\n')}\n\n## Inferred\n${(analysis.inferred || []).map((x) => `- ${x}`).join('\n')}\n\n## Unknown / Hidden\n${(analysis.unknown || []).map((x) => `- ${x}`).join('\n')}\n`;
  fs.writeFileSync(path.join(root, 'analysis', 'CHARACTER_ANALYSIS_REPORT.md'), md);

  const nextVer = (project.decomposition.version || 0) + 1;
  project.analysis = analysis;
  project.decomposition.version = nextVer;
  project.decomposition.status = 'draft';
  project.decomposition.readyForDesign = false;
  project.decomposition.components = components;
  project.decomposition.history.push({ version: nextVer, timestamp: new Date().toISOString(), status: 'draft' });

  fs.writeFileSync(
    path.join(root, 'decomposition', 'versions', `v${nextVer}.json`),
    JSON.stringify(project.decomposition, null, 2)
  );
  fs.writeFileSync(pFile, JSON.stringify(project, null, 2));
  return project;
}
