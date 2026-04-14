import type { LeadSubmissionRequest, LeadSubmissionResponse } from '../api/types.ts';
import { postJson } from './http.ts';

export function submitLead(payload: LeadSubmissionRequest): Promise<LeadSubmissionResponse> {
  return postJson<LeadSubmissionResponse>('/api/lead', payload);
}
