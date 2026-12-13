export type ApprovalStatus =
  | 'pending_review'
  | 'approved'
  | 'changes_requested'
  | 'rejected';

export interface FileRef {
  path: string;
  label: string;
  exists?: boolean;
  sizeBytes?: number | null;
}

export interface QaMetrics {
  vertices: number | null;
  faces: number | null;
  triangles: number | null;
  watertight: boolean | null;
  normalsOk: boolean | null;
  boundaryEdges: number | null;
  uvStretchMax: number | null;
  uvInversions: number | null;
  fileSizeBytes: number | null;
  reportFile?: string;
}

export interface CharacterComponent {
  id: string;
  name: string;
  version: string;
  stage: string;
  inputFile: FileRef | null;
  outputFile: FileRef | null;
  previewImage: FileRef | null;
  blenderFile: FileRef | null;
  status: ApprovalStatus;
  notes: string;
  qa: QaMetrics;
}

export interface ImageComparisonPair {
  id: string;
  label: string;
  before: FileRef;
  after: FileRef;
}

export interface CharacterAsset {
  id: string;
  name: string;
  targetHeightMm: number;
  headRatio: number;
  currentStage: string;
  referenceImages: FileRef[];
  inputModel: FileRef | null;
  outputModel: FileRef | null;
  comparisons: ImageComparisonPair[];
  components: CharacterComponent[];
}

export interface StudioProject {
  id: string;
  name: string;
  workspaceRoot: string;
  characters: CharacterAsset[];
}
