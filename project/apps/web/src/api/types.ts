export type Language = "ENGLISH" | "JAPANESE" | "CHINESE";

export interface Job {
  id: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "CANCELLED" | "FAILED";
  fileName: string;
  fileSize: number;
  uploadMetadata?: {
    capturedAt: string | null;
    username: string | null;
    gid: string | null;
    baseId: string | null;
    baseCode: string | null;
    sourceSha256: string | null;
    originalArtifactName: string | null;
    translatedArtifactName: string | null;
  };
  progress: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  elapsedMs?: number;
  error?: string;
  textCount?: number;
  inputCharacters?: number | null;
  outputCharacters?: number | null;
  inputTokensEstimate?: number | null;
  outputTokensEstimate?: number | null;
  selectedSheets: string[];
  availableSheets: string[];
  sourceLanguage: Language;
  targetLanguage: Language;
  vocabularyGroupId: string | null;
}

export interface VocabularyEntry {
  id: string;
  groupId: string;
  source: string;
  target: string;
  createdAt: string;
  updatedAt: string;
}

export interface VocabularyGroup {
  canEdit?: boolean;
  id: string;
  name: string;
  description: string | null;
  sourceLanguage: Language;
  targetLanguage: Language;
  createdAt: string;
  updatedAt: string;
  entries: VocabularyEntry[];
}

export interface JobNotification {
  id: string;
  jobId: string | null;
  type: string;
  eventKey?: string | null;
  eventFileName?: string | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPage {
  data: JobNotification[];
  nextCursor: string | null;
  total: number;
}

export interface HistoryPage {
  data: Job[];
  nextCursor: string | null;
  total: number;
  page: number;
  pageSize: number;
}

export interface WorkbookPreview {
  fileName: string;
  version: "source" | "translated";
  sheets: { name: string; rows: string[][] }[];
}

export interface AccessCapabilities {
  createJobs: boolean;
  jobs: boolean;
  vocabularyRead: boolean;
  vocabularyCreate: boolean;
  vocabularyEdit: boolean;
  systemAdmin: boolean;
  systemSettings: boolean;
  profile: boolean;
  notices: boolean;
}

export interface UserProfile {
  accessLevel?: "ADMINISTRATOR" | "MODERATOR" | "GENERAL";
  accessPolicy?: {
    role: "ADMINISTRATOR" | "MODERATOR" | "GENERAL";
    capabilities: AccessCapabilities;
    vocabularySharingAcrossBases: boolean;
  };
  canChangePassword?: boolean;
  id: string;
  gid?: string | null;
  username: string;
  email: string | null;
  fullName: string | null;
  createdAt: string;
  isAdmin: boolean;
  identityProviders?: string[];
  hasLocalPassword?: boolean;
}

export type AuthenticationMode = "LOCAL" | "OIDC" | "HYBRID";

export interface OidcPublicConfig {
  setupRequired?: boolean;
  mode: AuthenticationMode;
  enabled: boolean;
  url: string;
  realm: string;
  clientId: string;
}

export interface OidcAdminSettings extends Omit<OidcPublicConfig, "url"> {
  keycloakUrl: string;
  issuerUrl: string;
  requiredGroup: string;
}

export interface ChangelogEntry {
  id: string;
  title: string;
  details: string;
  publishedAt: string;
}

export interface ChangelogPage {
  data: ChangelogEntry[];
  nextCursor: string | null;
}

export interface SystemInfo {
  year: number;
  maxUploadSizeMb: number;
}
