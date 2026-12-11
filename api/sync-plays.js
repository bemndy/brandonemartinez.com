import { setNoCacheHeaders } from './_spotify.js';
import { fetchRecentlyPlayed, hasPlayLog, recordPlays } from './_plays.js';

/**
 * Adds the latest 50 plays to the play log (see _plays.js) and nothing else.
 *
 * Called on a schedule by .github/workflows/sync-plays.yml so the log keeps
 * up even when nobody visits the music page: Spotify only remembers the last
 * 50 plays, so a gap longer than ~50 songs would otherwise be lost. Safe to
 * call any number of times, as plays already logged are not counted twice.
 */
export default async function handler(req, res) {
    setNoCacheHeaders(res);

    if (!hasPlayLog()) {
        return res.status(200).json({ ok: false, error: 'no play log configured' });
    }

    try {
        const { items, status } = await fetchRecentlyPlayed();
        if (status) {
            return res.status(200).json({ ok: false, error: `spotify recently-played failed: ${status}` });
        }
        await recordPlays(items);
        return res.status(200).json({ ok: true, synced: items.length });
    } catch (err) {
        console.error('sync-plays error:', err.message);
        return res.status(200).json({ ok: false, error: err.message });
    }
}
