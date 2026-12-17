import { addDaysISO, dayParts, todayISO } from '../lib/format';

/** Horizontally scrollable list of upcoming dates, plus a native picker for anything further out. */
export default function DateStrip({ value, onChange, days = 14, maxDays = 30 }) {
  const today = todayISO();
  const dates = Array.from({ length: days }, (_, i) => addDaysISO(today, i));
  const max = addDaysISO(today, maxDays);

  return (
    <div className="date-strip">
      <div className="date-strip__scroll" role="listbox" aria-label="Choose a date">
        {dates.map((d, i) => {
          const p = dayParts(d);
          return (
            <button
              key={d}
              type="button"
              role="option"
              aria-selected={d === value}
              className={`date-pill ${d === value ? 'is-active' : ''}`}
              onClick={() => onChange(d)}
            >
              <span className="date-pill__wd">{i === 0 ? 'Today' : p.weekday}</span>
              <span className="date-pill__day">{p.day}</span>
              <span className="date-pill__mo">{p.month}</span>
            </button>
          );
        })}
      </div>
      <label className="date-strip__picker">
        <span className="sr-only">Pick another date</span>
        <input
          type="date"
          min={today}
          max={max}
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
        />
      </label>
    </div>
  );
}
