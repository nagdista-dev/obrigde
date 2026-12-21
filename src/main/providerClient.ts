import type { ModelInfo, ProviderRecord } from '../shared/types';

export function upstreamUrl(baseUrl: string, route: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${route.replace(/^\/+/, '')}`;
}

export function providerHeaders(
  provider: ProviderRecord,
  extra: Record<string, string> = {},
): Headers {
  const headers = new Headers(extra);
  if (provider.apiKey.trim()) {
    headers.set('Authorization', `Bearer ${provider.apiKey.trim()}`);
  }
  return headers;
}

export function providerErrorMessage(body: string, status: number): string {
  try {
    const parsed = JSON.parse(body) as {
      error?: { message?: unknown } | string;
      message?: unknown;
    };
    const errorValue = parsed.error;
    if (typeof errorValue === 'string' && errorValue.trim()) return errorValue;
    if (
      errorValue &&
      typeof errorValue === 'object' &&
      typeof errorValue.message === 'string' &&
      errorValue.message.trim()
    ) {
      return errorValue.message;
    }
    if (typeof parsed.message === 'string' && parsed.message.trim()) return parsed.message;
  } catch {
    // Fall through to a compact text excerpt.
  }
  const text = body.replace(/\s+/g, ' ').trim().slice(0, 240);
  return text ? `Provider returned HTTP ${status}: ${text}` : `Provider returned HTTP ${status}.`;
}

export async function fetchModels(provider: ProviderRecord): Promise<ModelInfo[]> {
  const response = await fetch(upstreamUrl(provider.baseUrl, '/models'), {
    method: 'GET',
    headers: providerHeaders(provider, { Accept: 'application/json' }),
    signal: AbortSignal.timeout(20_000),
  });

  const bodyText = await response.text();
  if (!response.ok) {
    throw new Error(providerErrorMessage(bodyText, response.status));
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    throw new Error('Provider models response was not valid JSON.');
  }

  const data = (parsed as { data?: unknown })?.data;
  if (!Array.isArray(data)) {
    throw new Error('Provider models response did not contain a models list.');
  }

  return data.flatMap((item) => {
    if (typeof item === 'string' && item.trim()) return [{ id: item.trim() }];
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as { id?: unknown }).id === 'string' &&
      ((item as { id: string }).id.trim())
    ) {
      return [{ id: (item as { id: string }).id.trim() }];
    }
    return [];
  });
}
