/**
 * 지역 통계 대조 1회 안에서만 원천 조회 결과를 공유한다. 시 합계와 그 아래 구의
 * 기준 시점이 달라지지 않게 하고, 상위 pool 안에서 여러 시를 동시에 구로 펼쳐도
 * 심평원에는 최대 3개 코드만 보낸다. 장애 때는 백오프 중인 작업도 자리를 유지한다.
 */
export function createHiraAuditLookup<T>(load: (sido: string, gu?: string) => Promise<T>) {
  const results = new Map<string, Promise<T>>();
  const waiting: Array<() => void> = [];
  let active = 0;

  async function run(sido: string, gu?: string) {
    if (active >= 3) await new Promise<void>((resolve) => waiting.push(resolve));
    else active++;
    try {
      return await load(sido, gu);
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  }

  return (sido: string, gu?: string) => {
    const key = `${sido}/${gu ?? ""}`;
    const existing = results.get(key);
    if (existing) return existing;
    const result = run(sido, gu).catch((error) => {
      results.delete(key);
      throw error;
    });
    results.set(key, result);
    return result;
  };
}
