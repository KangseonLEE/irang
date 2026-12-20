import s from "./settlement-miniature.module.css";

/** 랜딩 카드와 시작 페이지에서 유형별로 같은 장면을 보여 준다. */
export function SettlementMiniature({ lane, className }: { lane: string; className: string }) {
  return <span data-settlement-art={lane} className={`${s.art} ${className}`} aria-hidden="true" />;
}
