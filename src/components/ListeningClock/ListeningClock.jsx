import './ListeningClock.css';

/**
 * The week's listening laid out over the hours of a day: 24 columns, one per
 * hour, each a short stack of dots standing for how many plays landed in that
 * hour.
 *
 * /api/recent-tracks already counts this histogram out of the same plays the
 * track list is built from, so the shape of a week costs no extra request and
 * can never disagree with the songs listed under it. Drawn as dots rather than
 * bars to sit with the halftone treatment the rest of the page uses, and kept
 * to one strip: it is a note on the section's heading, not a chart.
 *
 * Hours are the owner's local time (the API buckets them in America/New_York),
 * so "late" means late where the listening happened.
 */

/* Dots per column. Five is enough to tell a quiet hour from a loud one and
   short enough to sit beside a heading; every hour draws all five so the off
   dots leave a faint grid for the lit ones to read against. */
const DOT_ROWS = 5;

/* Hours that get a printed tick under the strip. */
const TICKS = [0, 6, 12, 18];

const hourLabel = (h) => `${String(h).padStart(2, '0')}:00`;

function ListeningClock({ hours, plays }) {
    if (!Array.isArray(hours) || hours.length !== 24) return null;

    const peakCount = Math.max(...hours);
    if (peakCount <= 0) return null;

    const peakHour = hours.indexOf(peakCount);

    return (
        <figure
            className="lclock"
            aria-label={`When this week's listening happened, by hour: most plays at ${hourLabel(peakHour)}.`}
        >
            <div className="lclock-grid" aria-hidden="true">
                {hours.map((count, hour) => {
                    // Any hour with a play keeps at least one dot, so a quiet
                    // hour still reads as different from a silent one.
                    const lit = count === 0
                        ? 0
                        : Math.max(1, Math.round((count / peakCount) * DOT_ROWS));
                    return (
                        <div className="lclock-col" key={hour}>
                            {Array.from({ length: DOT_ROWS }, (_, row) => (
                                <span
                                    className={`lclock-dot${row < lit ? ' is-lit' : ''}`}
                                    key={row}
                                />
                            ))}
                        </div>
                    );
                })}
            </div>
            <div className="lclock-axis" aria-hidden="true">
                {TICKS.map(hour => (
                    <span className="lclock-tick" style={{ gridColumn: hour + 1 }} key={hour}>
                        {String(hour).padStart(2, '0')}
                    </span>
                ))}
            </div>
            <figcaption className="lclock-note">
                peak {hourLabel(peakHour)}
                {plays > 0 && ` · ${plays} plays`}
            </figcaption>
        </figure>
    );
}

export default ListeningClock;
