import supabase, { fetchResources } from "../supabaseClient";
import type { Resource } from "./catalog";

// Results are cached in memory and in sessionStorage so switching tabs,
// opening a paper and coming back is instant.
const TTL_MS = 10 * 60 * 1000;
const memory = new Map<string, { at: number; data: Resource[] }>();

export interface ResourceQuery {
  type: string; // resource_type column value
  year: string;
  degree?: string | null;
  specialisation?: string | null;
  subject?: string | null;
}

const keyOf = (q: ResourceQuery) =>
  `acehive:res:${[q.type, q.year, q.degree ?? "", q.specialisation ?? "", q.subject ?? ""].join("|")}`;

const readCache = (key: string): Resource[] | null => {
  const hit = memory.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; data: Resource[] };
    if (Date.now() - parsed.at < TTL_MS) {
      memory.set(key, parsed);
      return parsed.data;
    }
  } catch {
    /* ignore corrupt / unavailable storage */
  }
  return null;
};

const writeCache = (key: string, data: Resource[]) => {
  const entry = { at: Date.now(), data };
  memory.set(key, entry);
  try {
    sessionStorage.setItem(key, JSON.stringify(entry));
  } catch {
    /* storage full or disabled: memory cache is enough */
  }
};

export const peekResources = (q: ResourceQuery) => readCache(keyOf(q));

/** Every resource of one type for one year (and branch, for later years). */
export const loadResources = async (q: ResourceQuery): Promise<Resource[]> => {
  const key = keyOf(q);
  const cached = readCache(key);
  if (cached) return cached;

  const filters: Record<string, string> = { year: q.year };
  if (q.degree) filters.degree = q.degree;
  if (q.specialisation) filters.specialisation = q.specialisation;
  if (q.subject) filters.subject = q.subject;

  const data = (await fetchResources(filters, q.type, 3, true)) as Resource[];
  writeCache(key, data);
  return data;
};

export const loadResourceById = async (id: string): Promise<Resource | null> => {
  for (const { data } of memory.values()) {
    const hit = data.find((r) => String(r.id) === id);
    if (hit) return hit;
  }
  const { data, error } = await supabase.from("resources").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return (data as Resource) ?? null;
};
