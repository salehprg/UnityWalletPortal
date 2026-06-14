"use client";

import { normalizeError } from "@/lib/errors";
import { portalStore, type LoadingKey } from "@/lib/store";

export async function runPortalAction<T>(
  loadingKey: LoadingKey,
  action: () => Promise<T>,
): Promise<T> {
  portalStore.setLoading(loadingKey, true);
  portalStore.clearError();

  try {
    return await action();
  } catch (error) {
    portalStore.setError(normalizeError(error));
    throw error;
  } finally {
    portalStore.clearLoading(loadingKey);
  }
}
