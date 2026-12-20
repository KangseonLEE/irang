import s from "./loading.module.css";

export default function ProgramsLoading() {
  return (
    <div className={s.container}>
      <p className={s.title} role="status">지원사업을 불러오는 중이에요</p>
      <div className={s.filterSkeleton} aria-hidden="true">
        <div className={s.skeletonSearch} />
        <div className={s.filterRow}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={s.skeletonPill} />
          ))}
        </div>
        <div className={s.skeletonSmall} />
      </div>

      {/* Skeleton Cards */}
      <div className={s.grid}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={s.card}>
            <div className={s.filterRow}>
              <div className={s.skeletonBadge} />
              <div className={s.skeletonBadge} />
            </div>
            <div className={s.skeletonTitle} />
            <div className={s.skeletonMeta} />
            <div className={s.skeletonBlock} />
            <div className={s.skeletonSmall} />
          </div>
        ))}
      </div>
    </div>
  );
}
