export const MAX_COMPARE_REGIONS = 3;

/** 시·도와 시·군·구는 각자 별도 후보다. 지정한 자리만 교체하고 중복은 허용하지 않는다. */
export function selectRegion(ids: string[], id: string, replaceId?: string | null): string[] {
  if (ids.includes(id)) return ids;
  if (replaceId == null) return ids.length < MAX_COMPARE_REGIONS ? [...ids, id] : ids;
  if (!ids.includes(replaceId)) return ids;
  return ids.map((current) => current === replaceId ? id : current);
}
