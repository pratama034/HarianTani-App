/**
 * Network Layer: REST Client Standar Menggunakan JavaScript fetch()
 * Sesuai Slide 4 & 7 (Pekan 4), Slide 8, 10, & 11 (Pekan 5: Token Auth),
 * dan Slide 2, 4, 6, 7, 8, 9, 10, 11 (Pekan 6: Error Handling, Timeout, Offline & Retry)
 *
 * Fitur Utama Pekan 6:
 * - Request Timeout dengan AbortController (Default 12 detik - Slide 6)
 * - Error Classification: OFFLINE, TIMEOUT, HTTP_ERROR, UNKNOWN (Slide 2 & 4)
 * - Status Code Mapping (2xx, 4xx, 5xx - Slide 4)
 * - Safe Fetch Wrapper dengan penanganan try-catch-finally terstruktur (Slide 8)
 */

import { DeviceTokenDTO, LahanDTO } from '../types/api';
import { devError, isDebugEnabled } from '../utils/logger';
import { releaseResource, trackResource } from '../utils/perfRegistry';

const SUPABASE_URL = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();

// Batas waktu tunggu request dalam milidetik (Slide 6)
export const DEFAULT_REQUEST_TIMEOUT_MS = 12000;

// Token JWT user aktif yang disematkan secara dinamis ke seluruh protected request (Interceptor)
let activeUserToken: string | null = null;

// Handler callback saat server merespons 401 Unauthorized (Auto Logout & Cleanup)
type UnauthorizedCallback = () => void;
let onUnauthorizedCallback: UnauthorizedCallback | null = null;

/**
 * Menyimpan / memperbarui access token aktif di memori untuk disematkan pada setiap request.
 */
export function setAuthToken(token: string | null): void {
  // Pastikan hanya menyematkan format JWT yang valid (header.payload.signature) ke Supabase
  // agar token sesi fallback lokal (UUID) tidak memicu error 401 JWTSError di PostgREST.
  if (token && token.split('.').length === 3) {
    activeUserToken = token;
  } else {
    activeUserToken = null;
  }
}

/**
 * Mengambil access token aktif saat ini.
 */
export function getAuthToken(): string | null {
  return activeUserToken;
}

/**
 * Memeriksa apakah terdapat token autentikasi user aktif.
 */
export function hasAuthToken(): boolean {
  return !!activeUserToken;
}

/**
 * Mendaftarkan callback untuk menangani respons HTTP 401 Unauthorized.
 */
export function setOnUnauthorized(callback: UnauthorizedCallback | null): void {
  onUnauthorizedCallback = callback;
}

/**
 * Tipe klasifikasi kegagalan request API sesuai Slide 2 Pekan 6
 */
export type ApiErrorType = 'HTTP_ERROR' | 'OFFLINE' | 'TIMEOUT' | 'UNKNOWN';

/**
 * Custom Error Class untuk merepresentasikan kegagalan HTTP & Jaringan secara terstruktur.
 * Sesuai Slide 2, 4, & 8 (Pekan 6)
 */
export class ApiError extends Error {
  status: number;
  data: unknown;
  errorType: ApiErrorType;

  constructor(
    message: string,
    status: number,
    data?: unknown,
    errorType: ApiErrorType = 'HTTP_ERROR'
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.errorType = errorType;
  }
}

/**
 * Memeriksa apakah kredensial Supabase di berkas .env telah diisi secara valid
 * dan bukan sekadar placeholder bawaan template.
 */
export function isSupabaseConfigured(): boolean {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return false;
  if (!/^https?:\/\/.+/i.test(SUPABASE_URL)) return false;
  if (SUPABASE_URL.includes('[YOUR_PROJECT_ID]')) return false;
  if (SUPABASE_ANON_KEY.includes('[YOUR_ANON_KEY]')) return false;
  return true;
}

/**
 * Mengekstrak hostname dari URL untuk keperluan pesan diagnostik jaringan yang jelas.
 */
function extractHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return SUPABASE_URL.replace(/^https?:\/\//i, '').split('/')[0] || 'server';
  }
}

/**
 * Membersihkan base URL dari trailing slash atau path '/rest/v1'.
 */
function getCleanBaseUrl(): string {
  let base = SUPABASE_URL.replace(/\/+$/, '');
  if (base.endsWith('/rest/v1')) {
    base = base.replace(/\/rest\/v1$/, '');
  }
  return base;
}

/**
 * Membentuk URL lengkap menuju PostgREST Supabase endpoint (/rest/v1/...).
 */
export function resolveApiUrl(endpoint: string): string {
  const base = getCleanBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const fullPath = cleanEndpoint.startsWith('/rest/v1')
    ? cleanEndpoint
    : `/rest/v1${cleanEndpoint}`;
  return `${base}${fullPath}`;
}

/**
 * Membentuk URL lengkap menuju Auth Supabase endpoint (/auth/v1/...).
 */
export function resolveAuthUrl(endpoint: string): string {
  const base = getCleanBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${base}${cleanEndpoint}`;
}

/**
 * Menghasilkan Header standar yang diwajibkan oleh Supabase PostgREST & Auth API.
 * Sesuai Slide 8 & 11 (Pekan 5): Otomatis menyematkan user access token (Bearer Token) jika tersedia.
 */
export function getStandardHeaders(
  customHeaders?: HeadersInit,
  includeJsonBodyHeaders: boolean = true
): HeadersInit {
  const bearerToken = activeUserToken || SUPABASE_ANON_KEY;
  const baseHeaders: Record<string, string> = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${bearerToken}`,
  };

  if (includeJsonBodyHeaders) {
    baseHeaders['Content-Type'] = 'application/json';
    baseHeaders.Prefer = 'return=representation';
  }

  if (customHeaders instanceof Headers) {
    customHeaders.forEach((value, key) => {
      baseHeaders[key] = value;
    });
    return baseHeaders;
  }

  if (Array.isArray(customHeaders)) {
    for (const [key, value] of customHeaders) {
      baseHeaders[key] = value;
    }
    return baseHeaders;
  }

  return {
    ...baseHeaders,
    ...(customHeaders as Record<string, string> | undefined),
  };
}

/**
 * Helper pembungkus fetch dengan batas waktu (Timeout AbortController)
 * dan deteksi otomatis kondisi offline jaringan / server Supabase tidak terjangkau.
 * Sesuai Slide 6 & 7 (Pekan 6)
 */
export async function fetchWithTimeout(
  url: string,
  options?: RequestInit,
  timeoutMs: number = DEFAULT_REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const reqResourceId = trackResource('request', 'fetch');
  const timerResourceId = trackResource('timer', 'fetch-timeout');
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  let externalAborted = false;
  let listenerAttached = false;
  const externalSignal = options?.signal;
  const onExternalAbort = () => {
    externalAborted = true;
    controller.abort();
  };

  try {
    if (externalSignal) {
      if (externalSignal.aborted) {
        externalAborted = true;
        controller.abort();
      } else if (typeof externalSignal.addEventListener === 'function') {
        // Hindari opsi { once: true } demi kompatibilitas polyfill AbortSignal di Hermes/RN;
        // listener selalu dilepas melalui removeEventListener di blok finally.
        externalSignal.addEventListener('abort', onExternalAbort);
        listenerAttached = true;
      }
    }

    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return response;
  } catch (err: any) {
    // Jika dibatalkan oleh signal eksternal (misal: component unmount / abort cleanup)
    if (externalAborted || externalSignal?.aborted) {
      const abortErr = new Error('Fetch request dibatalkan: Component unmounted');
      abortErr.name = 'AbortError';
      throw abortErr;
    }

    const rawMessage = String(err?.message || '');
    const causeCode = String(err?.cause?.code || '');
    const errMessage = `${rawMessage} ${causeCode}`.toLowerCase();
    const host = extractHost(url);
    const diagnosticData = {
      url,
      host,
      originalMessage: rawMessage || 'Unknown fetch error',
      causeCode: causeCode || undefined,
    };

    // 1. Tangani Timeout Error (Slide 6)
    if (err?.name === 'AbortError' || errMessage.includes('aborted')) {
      throw new ApiError(
        'Waktu permintaan habis (Request Timeout). Server atau jaringan membutuhkan waktu terlalu lama untuk merespons.',
        408,
        diagnosticData,
        'TIMEOUT'
      );
    }

    // 2. Tangani DNS / Host Supabase tidak ditemukan (mis. project Supabase Free Tier Paused atau URL .env salah)
    if (
      errMessage.includes('enotfound') ||
      errMessage.includes('getaddrinfo') ||
      errMessage.includes('dns') ||
      errMessage.includes('unable to resolve host')
    ) {
      throw new ApiError(
        `Server ${host} tidak ditemukan (DNS ENOTFOUND). Pastikan URL di .env benar dan project Supabase tidak dalam status Paused.`,
        0,
        diagnosticData,
        'OFFLINE'
      );
    }

    // 3. Tangani Offline / Network Error (Slide 7)
    if (
      errMessage.includes('network request failed') ||
      errMessage.includes('failed to fetch') ||
      errMessage.includes('fetch failed') ||
      errMessage.includes('networkerror') ||
      errMessage.includes('internet') ||
      errMessage.includes('connection refused')
    ) {
      throw new ApiError(
        `Tidak dapat terhubung ke server (${host}). Periksa koneksi data/Wi-Fi Anda atau pastikan project Supabase aktif (tidak Paused).`,
        0,
        diagnosticData,
        'OFFLINE'
      );
    }

    // 4. Error lainnya
    throw new ApiError(
      rawMessage || 'Terjadi gangguan jaringan saat menghubungi server.',
      0,
      diagnosticData,
      'UNKNOWN'
    );
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal && listenerAttached && typeof externalSignal.removeEventListener === 'function') {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
    releaseResource('timer', timerResourceId);
    releaseResource('request', reqResourceId);
  }
}

/**
 * Menangani respon HTTP standar, parsing JSON, dan deteksi status error HTTP (2xx, 4xx, 5xx).
 * Sesuai Slide 4 & 8 (Pekan 6)
 */
async function handleResponse<T>(response: Response): Promise<T> {
  // HTTP 204 No Content
  if (response.status === 204) {
    return null as T;
  }

  const contentType = response.headers.get('content-type') || '';
  let payload: any = null;

  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      if (response.ok) {
        throw new ApiError(
          'Data belum dapat ditampilkan. Format respons server tidak valid.',
          response.status,
          null,
          'UNKNOWN'
        );
      }
      payload = null;
    }
  } else {
    try {
      payload = await response.text();
    } catch {
      payload = null;
    }
  }

  // Tangani 401 Unauthorized (Token kadaluwarsa atau tidak valid)
  if (response.status === 401) {
    if (onUnauthorizedCallback) {
      try {
        onUnauthorizedCallback();
      } catch (err) {
        devError('[API Interceptor] Gagal memproses onUnauthorized callback:', err);
      }
    }

    const message =
      (payload && typeof payload === 'object' && (payload.msg || payload.message || payload.error_description)) ||
      'Sesi autentikasi telah berakhir atau token tidak valid (401 Unauthorized). Silakan masuk kembali.';
    throw new ApiError(message, 401, payload, 'HTTP_ERROR');
  }

  // Tangani kegagalan HTTP Non-2xx lainnya (Slide 4: 4xx Client Error & 5xx Server Error)
  if (!response.ok) {
    let friendlyMessage = `HTTP Error ${response.status}: ${response.statusText}`;

    // Pemetaan pesan kesalahan ramah pengguna berdasarkan rentang status code HTTP (Slide 4)
    if (response.status === 400) {
      friendlyMessage = 'Permintaan data tidak valid (400 Bad Request). Harap periksa input Anda.';
    } else if (response.status === 403) {
      friendlyMessage = 'Akses ditolak (403 Forbidden). Anda tidak memiliki izin untuk resource ini.';
    } else if (response.status === 404) {
      friendlyMessage = 'Data atau resource tidak ditemukan pada server (404 Not Found).';
    } else if (response.status === 408) {
      friendlyMessage = 'Waktu permintaan habis (408 Request Timeout). Silakan coba lagi.';
    } else if (response.status === 500) {
      friendlyMessage = 'Terjadi kesalahan pada server (500 Internal Server Error). Mohon tunggu beberapa saat.';
    } else if (response.status === 502 || response.status === 503 || response.status === 504) {
      friendlyMessage = 'Layanan server sedang mengalami pemeliharaan atau tidak dapat dijangkau (503 Service Unavailable).';
    }

    if (isDebugEnabled()) {
      if (payload && typeof payload === 'object') {
        const serverMsg =
          payload.msg ||
          payload.message ||
          payload.error_description ||
          payload.hint ||
          payload.details;
        if (serverMsg) {
          friendlyMessage = `${friendlyMessage} (${serverMsg})`;
        }
      } else if (typeof payload === 'string' && payload.trim().length > 0) {
        friendlyMessage = `${friendlyMessage} (${payload.trim()})`;
      }
    }

    throw new ApiError(friendlyMessage, response.status, payload, 'HTTP_ERROR');
  }

  return payload as T;
}

// ============================================================================
// 1. DATA RESTful API (GET, POST, PATCH, DELETE) dengan Timeout & Error Handling
// ============================================================================

/**
 * Konfigurasi parameter paginasi dan pengurutan data PostgREST Supabase
 */
export interface PaginationOptions {
  page?: number;
  limit?: number;
  offset?: number;
  orderBy?: string;
  ascending?: boolean;
}

/**
 * Membentuk parameter query string PostgREST untuk paginasi dan pengurutan data.
 * Default: order=created_at.desc&limit=20&offset=0
 */
export function buildPaginationQuery(options?: PaginationOptions): string {
  const limit = options?.limit ?? 20;
  const offset =
    options?.offset ??
    (options?.page && options.page > 1 ? (options.page - 1) * limit : 0);
  const orderCol = options?.orderBy ?? 'created_at';
  const orderDir = options?.ascending ? 'asc' : 'desc';
  return `order=${orderCol}.${orderDir}&limit=${limit}&offset=${offset}`;
}

/**
 * Query Builder sederhana bercorak Supabase untuk membentuk query PostgREST RESTful
 * Mendukung chaining: .order('created_at', { ascending: false }).limit(20)
 */
export class SupabaseQueryBuilder<T> {
  private endpoint: string;
  private selectClause: string = '*';
  private orderClause: string = 'created_at.desc';
  private limitCount: number = 20;
  private offsetCount: number = 0;

  constructor(table: string) {
    this.endpoint = `/rest/v1/${table}`;
  }

  select(columns: string = '*') {
    this.selectClause = columns;
    return this;
  }

  order(column: string, { ascending = false }: { ascending?: boolean } = {}) {
    this.orderClause = `${column}.${ascending ? 'asc' : 'desc'}`;
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  range(from: number, to: number) {
    this.offsetCount = from;
    this.limitCount = to - from + 1;
    return this;
  }

  offset(count: number) {
    this.offsetCount = count;
    return this;
  }

  async execute(options?: RequestInit, timeoutMs?: number): Promise<T[]> {
    const url = `${this.endpoint}?select=${this.selectClause}&order=${this.orderClause}&limit=${this.limitCount}&offset=${this.offsetCount}`;
    return apiGet<T[]>(url, options, timeoutMs);
  }
}

/**
 * Helper entrypoint Query Builder untuk tabel PostgREST
 */
export function fromTable<T>(table: string): SupabaseQueryBuilder<T> {
  return new SupabaseQueryBuilder<T>(table);
}

/**
 * GET data tabel jurnal_lapangan dengan paginasi dan pengurutan data terbaru
 * Mencegah over-fetching dengan membatasi batch data awal (limit 20, created_at desc)
 */
export async function getJurnalLapangan<T = unknown>(
  options?: PaginationOptions,
  requestOptions?: RequestInit
): Promise<T[]> {
  const query = buildPaginationQuery(options);
  return apiGet<T[]>(`/rest/v1/jurnal_lapangan?select=*&${query}`, requestOptions);
}

/**
 * GET data tabel laporan_panen dengan paginasi dan pengurutan data terbaru
 * Mencegah over-fetching dengan membatasi batch data awal (limit 20, created_at desc)
 */
export async function getLaporanPanen<T = unknown>(
  options?: PaginationOptions,
  requestOptions?: RequestInit
): Promise<T[]> {
  const query = buildPaginationQuery(options);
  return apiGet<T[]>(`/rest/v1/laporan_panen?select=*&${query}`, requestOptions);
}

/**
 * Menyimpan data lahan baru ke tabel 'lahan' Supabase (POST /rest/v1/lahan)
 * Menerima payload nama, luas, tanaman, tanggal_tanam, latitude (numeric), longitude (numeric), dan address (text)
 */
export async function createLahan(
  lahanData: LahanDTO,
  requestOptions?: RequestInit,
  timeoutMs?: number
): Promise<LahanDTO[] | LahanDTO> {
  return apiPost<LahanDTO[] | LahanDTO, LahanDTO>(
    '/rest/v1/lahan',
    lahanData,
    requestOptions,
    timeoutMs
  );
}

/**
 * HTTP GET Request ke Protected Endpoint dengan Timeout
 */
export async function apiGet<T>(
  endpoint: string,
  options?: RequestInit,
  timeoutMs?: number
): Promise<T> {
  const url = resolveApiUrl(endpoint);
  const response = await fetchWithTimeout(
    url,
    {
      ...options,
      method: 'GET',
      headers: getStandardHeaders(options?.headers, false),
    },
    timeoutMs
  );
  return handleResponse<T>(response);
}

/**
 * HTTP POST Request ke Protected Endpoint dengan Timeout
 */
export async function apiPost<T, B = unknown>(
  endpoint: string,
  body: B,
  options?: RequestInit,
  timeoutMs?: number
): Promise<T> {
  const url = resolveApiUrl(endpoint);
  const response = await fetchWithTimeout(
    url,
    {
      ...options,
      method: 'POST',
      headers: getStandardHeaders(options?.headers),
      body: JSON.stringify(body),
    },
    timeoutMs
  );
  return handleResponse<T>(response);
}

/**
 * HTTP PATCH Request ke Protected Endpoint dengan Timeout
 */
export async function apiPatch<T, B = unknown>(
  endpoint: string,
  body: B,
  options?: RequestInit,
  timeoutMs?: number
): Promise<T> {
  const url = resolveApiUrl(endpoint);
  const response = await fetchWithTimeout(
    url,
    {
      ...options,
      method: 'PATCH',
      headers: getStandardHeaders(options?.headers),
      body: JSON.stringify(body),
    },
    timeoutMs
  );
  return handleResponse<T>(response);
}

/**
 * HTTP DELETE Request ke Protected Endpoint dengan Timeout
 */
export async function apiDelete<T = void>(
  endpoint: string,
  options?: RequestInit,
  timeoutMs?: number
): Promise<T> {
  const url = resolveApiUrl(endpoint);
  const response = await fetchWithTimeout(
    url,
    {
      ...options,
      method: 'DELETE',
      headers: getStandardHeaders(options?.headers, false),
    },
    timeoutMs
  );
  return handleResponse<T>(response);
}

// ============================================================================
// 2. AUTHENTICATION REST API (Login, Register, Logout)
// ============================================================================

export interface AuthApiResponse {
  access_token: string;
  token_type: string;
  expires_in?: number;
  refresh_token?: string;
  user: {
    id: string;
    email: string;
    user_metadata?: {
      name?: string;
    };
    created_at?: string;
  };
}

/**
 * Login melalui API menggunakan kredensial email & password
 */
export async function apiLogin(
  email: string,
  password: string,
  timeoutMs?: number
): Promise<AuthApiResponse> {
  const url = resolveAuthUrl('/auth/v1/token?grant_type=password');
  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    },
    timeoutMs
  );
  return handleResponse<AuthApiResponse>(response);
}

/**
 * Registrasi akun baru melalui API
 */
export async function apiRegister(
  name: string,
  email: string,
  password: string,
  timeoutMs?: number
): Promise<AuthApiResponse> {
  const url = resolveAuthUrl('/auth/v1/signup');
  const response = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        password,
        data: { name },
      }),
    },
    timeoutMs
  );
  return handleResponse<AuthApiResponse>(response);
}

/**
 * Membersihkan cache token dan kredensial API aktif dari memori saat logout atau reset
 */
export function clearApiCache(): void {
  activeUserToken = null;
}

/**
 * Logout dari API
 */
export async function apiLogout(token?: string): Promise<void> {
  try {
    const url = resolveAuthUrl('/auth/v1/logout');
    const bearerToken = token || activeUserToken || SUPABASE_ANON_KEY;
    await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${bearerToken}`,
          'Content-Type': 'application/json',
        },
      },
      6000 // Timeout 6 detik saat logout
    );
  } catch {
    // Abaikan kegagalan jaringan saat logout agar pembersihan lokal tetap berhasil
  } finally {
    clearApiCache();
  }
}

// ============================================================================
// 3. PUSH NOTIFICATION DEVICE TOKENS REST API (Week 11)
// ============================================================================

/**
 * Melakukan Upsert (POST dengan merge-duplicates, serta fallback PATCH -> POST)
 * ke tabel 'device_tokens' di Supabase dengan payload { user_id, expo_push_token, platform }.
 */
export async function upsertDeviceToken(
  payload: Pick<DeviceTokenDTO, 'user_id' | 'expo_push_token' | 'platform'>,
  timeoutMs?: number
): Promise<DeviceTokenDTO[] | DeviceTokenDTO | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const body = {
    user_id: payload.user_id,
    expo_push_token: payload.expo_push_token,
    platform: payload.platform,
  };

  try {
    // 1. Jalur Utama: Native PostgREST Upsert (POST + Prefer: resolution=merge-duplicates)
    return await apiPost<DeviceTokenDTO[] | DeviceTokenDTO, typeof body>(
      '/rest/v1/device_tokens?on_conflict=expo_push_token',
      body,
      {
        headers: getStandardHeaders({
          Prefer: 'resolution=merge-duplicates,return=representation',
        }),
      },
      timeoutMs
    );
  } catch (err: any) {
    // 2. Fallback PATCH -> POST jika constraint UNIQUE pada kolom expo_push_token belum disetel di database
    const errMsg = String(err?.message || '').toLowerCase();
    const shouldFallbackPatchPost =
      err?.status === 400 ||
      err?.status === 409 ||
      errMsg.includes('42p10') ||
      errMsg.includes('on conflict') ||
      errMsg.includes('constraint');

    if (!shouldFallbackPatchPost) {
      throw err;
    }

    const encodedToken = encodeURIComponent(body.expo_push_token);
    const patched = await apiPatch<DeviceTokenDTO[], typeof body>(
      `/rest/v1/device_tokens?expo_push_token=eq.${encodedToken}`,
      body,
      undefined,
      timeoutMs
    );

    if (Array.isArray(patched) && patched.length > 0) {
      return patched;
    }

    return apiPost<DeviceTokenDTO[] | DeviceTokenDTO, typeof body>(
      '/rest/v1/device_tokens',
      body,
      undefined,
      timeoutMs
    );
  }
}
