import type { ExtendedResultsRequest, ExtendedResultsResponse } from '../api/types.ts';
import { postJson } from './http.ts';

export function fetchExtendedResults(payload: ExtendedResultsRequest): Promise<ExtendedResultsResponse> {
  return postJson<ExtendedResultsResponse>('/api/results', payload);
}
