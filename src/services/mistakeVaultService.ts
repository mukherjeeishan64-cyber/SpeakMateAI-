import {MistakeVaultItem} from '../shared/speakmateTypes.ts';

const STORAGE_PREFIX = 'speakmate_mistake_vault_v1_';
const VAULT_EVENT = 'speakmate:mistake-vault-changed';

function storageKey(uid?: string | null): string {
  return `${STORAGE_PREFIX}${uid || 'guest'}`;
}

export function getMistakeVault(uid?: string | null): MistakeVaultItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 120);
  } catch {
    return [];
  }
}

function writeMistakeVault(uid: string | null | undefined, items: MistakeVaultItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKey(uid), JSON.stringify(items.slice(0, 120)));
    window.dispatchEvent(new CustomEvent(VAULT_EVENT));
  } catch {
    // ignore quota errors
  }
}

export function addMistakeToVault(
  uid: string | null | undefined,
  entry: Omit<MistakeVaultItem, 'id' | 'mastered' | 'createdAtMs'>,
): void {
  const original = entry.original.trim();
  const corrected = entry.corrected.trim();
  if (!original || !corrected) return;
  if (original.toLowerCase() === corrected.toLowerCase()) return;

  const existing = getMistakeVault(uid);
  const duplicate = existing.some(
    (x) =>
      x.original.toLowerCase() === original.toLowerCase() &&
      x.corrected.toLowerCase() === corrected.toLowerCase(),
  );
  if (duplicate) return;

  const nextItem: MistakeVaultItem = {
    id: `mv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    original: original.slice(0, 220),
    corrected: corrected.slice(0, 220),
    explanation: entry.explanation.trim().slice(0, 320),
    source: entry.source,
    mastered: false,
    createdAtMs: Date.now(),
  };
  writeMistakeVault(uid, [nextItem, ...existing].slice(0, 120));
}

export function toggleMistakeMastered(uid: string | null | undefined, id: string): MistakeVaultItem[] {
  const existing = getMistakeVault(uid);
  const next = existing.map((item) =>
    item.id === id ? {...item, mastered: !item.mastered} : item,
  );
  writeMistakeVault(uid, next);
  return next;
}

export function removeMistakeItem(uid: string | null | undefined, id: string): MistakeVaultItem[] {
  const existing = getMistakeVault(uid);
  const next = existing.filter((item) => item.id !== id);
  writeMistakeVault(uid, next);
  return next;
}

export function subscribeMistakeVault(
  uid: string | null | undefined,
  listener: (items: MistakeVaultItem[]) => void,
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = () => listener(getMistakeVault(uid));
  window.addEventListener(VAULT_EVENT, handler);
  return () => window.removeEventListener(VAULT_EVENT, handler);
}
