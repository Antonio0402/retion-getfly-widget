import { describe, expect, it } from 'vitest';
import {
  ApiClientError,
  queryKeys,
  shouldRetryQuery,
} from '@/lib/query-keys';

describe('query-keys', () => {
  it('builds stable query key tuples for all domains', () => {
    expect(queryKeys.health).toEqual(['health']);
    expect(queryKeys.metadata).toEqual(['getfly', 'metadata']);
    expect(queryKeys.locations.provinces('1')).toEqual([
      'getfly',
      'locations',
      'provinces',
      '1',
    ]);
    expect(queryKeys.locations.districts('24')).toEqual([
      'getfly',
      'locations',
      'districts',
      '24',
    ]);
    expect(queryKeys.accounts.search('0383406591', 1, 8)).toEqual([
      'getfly',
      'accounts',
      'search',
      '0383406591',
      1,
      8,
    ]);
    expect(queryKeys.accounts.detail('13', 'ngay_hen_neu_co')).toEqual([
      'getfly',
      'accounts',
      'detail',
      '13',
      'ngay_hen_neu_co',
    ]);
    expect(queryKeys.campaigns.list('nâng mũi', 1, 8)).toEqual([
      'getfly',
      'campaigns',
      'nâng mũi',
      1,
      8,
    ]);
    expect(queryKeys.users.list('sương', 1, 8)).toEqual([
      'getfly',
      'users',
      'sương',
      1,
      8,
    ]);
    expect(queryKeys.retion.resolve('p|a|c||')).toEqual([
      'retion',
      'resolve',
      'p|a|c||',
    ]);
  });

  it('skips retries for 4xx, 503, and after 1 failure', () => {
    expect(shouldRetryQuery(0, new ApiClientError('Bad request', 400))).toBe(
      false
    );
    expect(shouldRetryQuery(0, new ApiClientError('Unauthorized', 401))).toBe(
      false
    );
    expect(shouldRetryQuery(0, new ApiClientError('Unconfigured', 503))).toBe(
      false
    );
    expect(shouldRetryQuery(1, new ApiClientError('Server error', 500))).toBe(
      false
    );
  });

  it('allows one retry for transient 500/network errors', () => {
    expect(shouldRetryQuery(0, new ApiClientError('Server error', 500))).toBe(
      true
    );
    expect(shouldRetryQuery(0, new Error('Network error'))).toBe(true);
  });
});
