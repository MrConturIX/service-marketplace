// HTTP-клиент на axios с автоматическим обновлением access-токена.
//
// Модель аутентификации:
//   - Access-токен (короткоживущий, 15 мин) хранится В ПАМЯТИ (не в localStorage),
//     что снижает риск XSS-кражи. Передаётся в заголовке Authorization.
//   - Refresh-токен хранится в httpOnly-cookie (недоступен из JS) на пути
//     /api/v1/auth и используется только эндпоинтом /auth/refresh.
//
// При ответе 401 интерцептор один раз пытается обновить access-токен и повторяет
// исходный запрос. Параллельные 401 ставятся в очередь, чтобы refresh выполнился
// единожды (защита от «штормa» обновлений).

import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  InternalAxiosRequestConfig,
} from 'axios';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

// access-токен живёт только в рантайме вкладки
let accessToken: string | null = null;
export const setAccessToken = (token: string | null) => {
  accessToken = token;
};
export const getAccessToken = () => accessToken;

export const api: AxiosInstance = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  withCredentials: true, // отправляем httpOnly refresh-cookie
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// --- единый refresh для параллельных 401 ---
let isRefreshing = false;
let pendingQueue: Array<(token: string | null) => void> = [];

const flushQueue = (token: string | null) => {
  pendingQueue.forEach((resolve) => resolve(token));
  pendingQueue = [];
};

async function refreshAccessToken(): Promise<string | null> {
  try {
    // refresh-cookie уйдёт автоматически благодаря withCredentials
    const { data } = await axios.post(
      `${API_BASE}/api/v1/auth/refresh`,
      {},
      { withCredentials: true },
    );
    const newToken: string = data.accessToken;
    setAccessToken(newToken);
    return newToken;
  } catch {
    setAccessToken(null);
    return null;
  }
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;

    if (!original || error.response?.status !== 401 || original._retry) {
      return Promise.reject(error);
    }

    // не пытаемся рефрешить сам refresh/login
    if (original.url?.includes('/auth/refresh') || original.url?.includes('/auth/login')) {
      return Promise.reject(error);
    }

    original._retry = true;

    if (isRefreshing) {
      // ждём, пока завершится текущий refresh
      return new Promise((resolve, reject) => {
        pendingQueue.push((token) => {
          if (!token) return reject(error);
          original.headers = original.headers ?? {};
          (original.headers as Record<string, string>).Authorization = `Bearer ${token}`;
          resolve(api(original));
        });
      });
    }

    isRefreshing = true;
    const token = await refreshAccessToken();
    isRefreshing = false;
    flushQueue(token);

    if (!token) {
      // refresh не удался — сессия истекла
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('auth:logout'));
      }
      return Promise.reject(error);
    }

    original.headers = original.headers ?? {};
    (original.headers as Record<string, string>).Authorization = `Bearer ${token}`;
    return api(original);
  },
);

// Тонкие обёртки для удобства в компонентах/хуках
export const apiGet = <T>(url: string, config?: AxiosRequestConfig) =>
  api.get<T>(url, config).then((r) => r.data);

export const apiPost = <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
  api.post<T>(url, body, config).then((r) => r.data);

export const apiPatch = <T>(url: string, body?: unknown, config?: AxiosRequestConfig) =>
  api.patch<T>(url, body, config).then((r) => r.data);

export const apiDelete = <T>(url: string, config?: AxiosRequestConfig) =>
  api.delete<T>(url, config).then((r) => r.data);
