// 名札の線画（手札・山札・チェックポイントの旗）。対戦の画面の名札と、デバッグのページ「状態」で同じ絵を使う（game#135）。
// 見た目（大きさ・線・塗り）は使う側の CSS（match-screen.module.css の pileIcon・checkpoint 等）で決める

// 手札: 扇に開いたカード
export function HandIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 18" aria-hidden>
      <rect
        x="2.5"
        y="3"
        width="8"
        height="12"
        rx="1.2"
        transform="rotate(-15 6.5 15)"
      />
      <rect x="4" y="2.5" width="8" height="12" rx="1.2" />
      <rect
        x="5.5"
        y="3"
        width="8"
        height="12"
        rx="1.2"
        transform="rotate(15 9.5 15)"
      />
    </svg>
  );
}

// 山札: まっすぐ積んだカード（手前に伏せ札の印のひし形）
export function DeckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 18" aria-hidden>
      <rect x="5" y="1.5" width="9" height="13" rx="1.2" />
      <rect x="2.5" y="3.5" width="9" height="13" rx="1.2" />
      <path d="M7 6.5 9.5 10 7 13.5 4.5 10z" />
    </svg>
  );
}

// チェックポイントの旗（通ったものは data-passed で塗る）
export function CheckpointFlagIcon({
  className,
  poleClassName,
  flagClassName,
  passed,
  just,
}: {
  className?: string;
  poleClassName?: string;
  flagClassName?: string;
  passed: boolean;
  just?: boolean;
}) {
  return (
    <svg
      className={className}
      data-passed={passed || undefined}
      data-just={just || undefined}
      viewBox="0 0 12 14"
      aria-hidden
    >
      <path className={poleClassName} d="M2 1v12" />
      <path className={flagClassName} d="M2.5 1.5h8l-2 3 2 3h-8z" />
    </svg>
  );
}
