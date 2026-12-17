import { formatTime } from '../lib/format';

const LABEL = { booked: 'Booked', unavailable: 'Unavailable' };

export default function SlotGrid({ slots, selectedId, onSelect }) {
  return (
    <div className="slot-grid" role="radiogroup" aria-label="Available slots">
      {slots.map((s) => {
        const disabled = s.status !== 'available';
        const selected = s.id === selectedId;
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            className={`slot slot--${s.status} ${selected ? 'is-selected' : ''}`}
            onClick={() => onSelect(s)}
          >
            <span className="slot__time">{formatTime(s.startTime)}</span>
            <span className="slot__sub">{disabled ? LABEL[s.status] : `to ${formatTime(s.endTime)}`}</span>
          </button>
        );
      })}
    </div>
  );
}
