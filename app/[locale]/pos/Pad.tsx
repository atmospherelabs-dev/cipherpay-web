/** The number pad shared by the PIN and custom amount screens. */
export function Pad({ keys, onKey, onBack, backLabel, disabled }: {
  keys: string[]; onKey: (key: string) => void; onBack: () => void; backLabel: string; disabled?: boolean;
}) {
  return (
    <div className="pos-pad" dir="ltr">
      {keys.map((k, i) => k
        ? <button key={k} type="button" onClick={() => onKey(k)} disabled={disabled}>{k}</button>
        : <span key={i} />)}
      <button type="button" onClick={onBack} disabled={disabled} aria-label={backLabel}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM18 9l-6 6M12 9l6 6" />
        </svg>
      </button>
    </div>
  );
}
