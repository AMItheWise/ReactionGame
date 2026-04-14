export interface UtmParams {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  utmId?: string;
  gclid?: string;
  fbclid?: string;
}

export interface DeviceInfo {
  userAgent: string;
  platform: string;
  language: string;
  viewport: string;
}

export interface AttemptRecord {
  attemptId: string;
  startedAt: string;
  goAt: string | null;
  reactedAt: string | null;
  reactionMs: number | null;
  falseStart: boolean;
  submittedEmail: string | null;
  utmParams: UtmParams;
  deviceInfo: DeviceInfo;
}

export interface LeadSubmissionRequest {
  email: string;
  attemptId: string;
  reactionMs: number | null;
  falseStart: boolean;
  utmParams: UtmParams;
  bestLocalScore: number | null;
}

export interface LeadSubmissionResponse {
  ok: true;
  unlockToken: string;
  submittedAt: string;
  message: string;
}

export interface ExtendedResultsRequest {
  attemptId: string;
  reactionMs: number | null;
  falseStart: boolean;
  unlockToken: string;
}

export interface ExtendedResultsResponse {
  percentile: number;
  mockRank: number;
  prizeEntry: true;
  statusLabel: string;
  shortMessage: string;
}

export interface ApiErrorResponse {
  message: string;
}
