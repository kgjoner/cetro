import { invoke as tauriInvoke, isTauri } from '@tauri-apps/api/core';

export async function invoke<T = unknown>(command: string, args: Record<string, unknown> = {}): Promise<T> {
  // Playwright installs a Tauri bridge before the application loads.
  if (!import.meta.env.DEV || isTauri() || '__TAURI_INTERNALS__' in window) {
    return tauriInvoke<T>(command, args);
  }
  const response = await fetch('/__dev_data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command, args }),
  });
  const result = await response.json() as { value: T; error?: string };
  if (!response.ok) throw new Error(result.error ?? 'Development request failed.');
  return result.value;
}
