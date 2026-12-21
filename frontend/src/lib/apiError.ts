import axios from 'axios';

interface ApiErrorResponse {
  message?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message || fallback;
  }
  if (isRecord(error) && isRecord(error.response) && isRecord(error.response.data)) {
    const message = error.response.data.message;
    if (typeof message === 'string') return message;
  }
  return error instanceof Error ? error.message : fallback;
}
