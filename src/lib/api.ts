import { randomUUID } from 'expo-crypto';
import { isServerReply, trackRequest } from './server-wake';

/**
 * Set EXPO_PUBLIC_API_URL in .env, for example http://192.168.1.20:4000/api/v1 when testing
 * on a phone. The Android emulator reaches your computer at 10.0.2.2.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1').replace(
  /\/$/,
  '',
);

export type FieldIssue = { path: string; message: string };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: FieldIssue[] = [],
    readonly requestId?: string,
  ) {
    super(message);
  }

  /** The message for one field, matched on the last part of its path. */
  field(name: string): string | undefined {
    return this.details.find((d) => d.path === name || d.path.endsWith(`.${name}`))?.message;
  }
}

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setApiToken = (value: string | null) => {
  token = value;
};
export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  onUnauthorized = handler;
};

type Query = Record<string, string | number | boolean | undefined | null>;

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Query;
  /** Required by the API for writes that move money. Reuse the same key on retries. */
  idempotencyKey?: string;
  signal?: AbortSignal;
  /** Multipart upload instead of a JSON body. The boundary header is set by fetch. */
  form?: FormData;
};

function buildUrl(path: string, query?: Query) {
  const url = `${API_URL}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return params.length ? `${url}?${params.join('&')}` : url;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined && !options.form) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;

  const requestDone = trackRequest();
  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body: options.form ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      signal: options.signal,
    });
  } catch (error) {
    requestDone(false);
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError(0, 'NETWORK_ERROR', "Can't reach Ledgerly. Check your connection and try again.");
  }

  requestDone(isServerReply(response.status));

  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Empty or non-JSON body
  }

  if (!response.ok) {
    const err = (payload as { error?: { code?: string; message?: string; details?: FieldIssue[]; requestId?: string } })
      ?.error;
    if (response.status === 401 && token) onUnauthorized?.();
    throw new ApiError(
      response.status,
      err?.code ?? 'HTTP_ERROR',
      friendlyMessage(response.status, err?.message),
      Array.isArray(err?.details) ? err.details : [],
      err?.requestId,
    );
  }

  return (payload as { data: T }).data;
}

/** A local file (from a picker) as a multipart part. React Native's fetch reads it from the uri. */
export function filePart(uri: string, name: string, type: string) {
  return { uri, name, type } as unknown as Blob;
}

function friendlyMessage(status: number, message?: string) {
  if (status === 401) return message && message !== 'Unauthorized' ? message : 'Please sign in again.';
  if (status === 403) return message && message !== 'Forbidden' ? message : "You don't have access to this.";
  if (status === 413) return 'That file is too large.';
  if (status === 415) return message || "That file type isn't supported.";
  if (status === 429) return 'Too many attempts. Wait a minute and try again.';
  if (status >= 500) return 'Something went wrong on our side. Try again shortly.';
  return message || 'Something went wrong.';
}

export const newIdempotencyKey = () => randomUUID();

export const errorMessage = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : error instanceof Error
      ? error.message
      : 'Something went wrong.';
