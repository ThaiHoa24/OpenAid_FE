import type { ChatHistoryPage, ChatMessage } from "@/types/chatbot";

const LIST_PREFIX = "openaid_chatbot_list_v1:";
const DETAIL_PREFIX = "openaid_chatbot_conv_v1:";
const TTL_MS = 24 * 60 * 60 * 1000;
const MAX_DETAILS_PER_ACCOUNT = 8;
const MAX_DETAIL_CHARS = 120_000;
const MAX_MEMORY_ENTRIES = 32;

export const CHAT_HISTORY_PAGE_SIZE = 20;

interface CacheEntry<T> {
  userId: string;
  savedAt: number;
  value: T;
}

interface CachedMessages {
  updatedAt: string;
  messages: ChatMessage[];
}

const memory = new Map<string, CacheEntry<unknown>>();
let generation = 0;

function read<T>(key: string, userId: string): T | null {
  try {
    const stored = memory.get(key) ?? JSON.parse(window.localStorage.getItem(key) ?? "null");
    const entry = stored as CacheEntry<T> | null;
    if (
      entry?.userId !== userId ||
      !Number.isFinite(entry.savedAt) ||
      Date.now() - entry.savedAt >= TTL_MS
    ) {
      remove(key);
      return null;
    }
    remember(key, entry);
    return entry.value;
  } catch {
    return null;
  }
}

function remember(key: string, entry: CacheEntry<unknown>) {
  memory.delete(key);
  memory.set(key, entry);
  if (memory.size > MAX_MEMORY_ENTRIES) {
    const oldest = memory.keys().next().value;
    if (oldest) memory.delete(oldest);
  }
}

function remove(key: string) {
  memory.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Storage may be disabled.
  }
}

function storageKeys(prefix: string): string[] {
  try {
    const storage = window.localStorage;
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(prefix)) keys.push(key);
    }
    return keys;
  } catch {
    return [];
  }
}

function write<T>(key: string, userId: string, value: T) {
  const entry = { userId, savedAt: Date.now(), value };
  const raw = JSON.stringify(entry);
  if (key.startsWith(DETAIL_PREFIX) && raw.length > MAX_DETAIL_CHARS) {
    remove(key);
    return;
  }
  remember(key, entry);
  try {
    window.localStorage.setItem(key, raw);
  } catch {
    // The in-memory entry is still available.
  }
}

export function getChatbotCacheGeneration() {
  return generation;
}

export function readChatHistory(userId: string) {
  const page = read<ChatHistoryPage>(`${LIST_PREFIX}${userId}`, userId);
  if (
    !Array.isArray(page?.items) ||
    page.items.some((item) =>
      !item || typeof item.id !== "string" || typeof item.title !== "string" || typeof item.updatedAt !== "string"
    )
  ) return null;
  return page;
}

export function writeChatHistory(userId: string, page: ChatHistoryPage, version: number) {
  if (version !== generation) return;
  const items = page.items.slice(0, CHAT_HISTORY_PAGE_SIZE);
  const hasMore = page.hasMore || items.length < page.items.length;
  write(`${LIST_PREFIX}${userId}`, userId, {
    items,
    hasMore,
    nextSkip: hasMore ? items.length : null,
  });
}

export function readChatMessages(userId: string, conversationId: string) {
  const detail = read<CachedMessages>(`${DETAIL_PREFIX}${userId}:${conversationId}`, userId);
  return Array.isArray(detail?.messages) && typeof detail.updatedAt === "string" ? detail : null;
}

export function writeChatMessages(
  userId: string,
  conversationId: string,
  value: CachedMessages,
  version: number,
) {
  if (version !== generation) return;
  const prefix = `${DETAIL_PREFIX}${userId}:`;
  const key = `${prefix}${conversationId}`;
  const otherKeys = [...new Set([
    ...storageKeys(prefix),
    ...Array.from(memory.keys()).filter((entry) => entry.startsWith(prefix)),
  ])].filter((entry) => entry !== key);
  const excess = otherKeys.length - MAX_DETAILS_PER_ACCOUNT + 1;
  otherKeys.slice(0, Math.max(0, excess)).forEach(remove);
  write(key, userId, value);
}

export function removeChatMessages(userId: string, conversationId: string) {
  remove(`${DETAIL_PREFIX}${userId}:${conversationId}`);
}

export function clearChatbotCache() {
  generation += 1;
  memory.clear();
  [...storageKeys(LIST_PREFIX), ...storageKeys(DETAIL_PREFIX)].forEach(remove);
}
