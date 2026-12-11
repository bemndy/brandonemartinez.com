import { clearCachedAccessToken, setCacheHeaders, setNoCacheHeaders } from './_spotify.js';
import { fetchRecentlyPlayed, hasPlayLog, oldestPlay, readPlays, recordPlays, toTrack } from './_plays.js';

/**
 * The most played songs of the past week, with how many times each was
 * played.
 *
 * Spotify's top-tracks endpoint has no one-week range (short_term is roughly
 * four weeks) and carries no play counts, so the week is counted from play
 * history instead: every play in the last WINDOW_DAYS, grouped by track and
 * ranked by play count. Spotify only hands back the last 50 plays, so the
 * history comes from the play log in Redis (see _plays.js), which every call
 * here tops up first. Without a log configured it falls back to counting
 * those 50 alone.
 *
 * The same plays feed the listening analysis (hour-of-day histogram, repeat
 * and variety rates), so the page makes one request for both.
 *
 * Needs the user-read-recently-played scope. A refresh token minted before
 * that scope was added gets a 401/403 here; rather than an empty section, the
 * route falls back to short_term top tracks and says so with `range`.
 */
const CACHE_MAX_AGE_S = 10 * 60;
const CACHE_SWR_S = 60 * 60;

/** The window counted, in days. Anything up to 30 works (the log keeps 30). */
const WINDOW_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_TRACKS = 10;

// Hours are bucketed in the owner's local time, not the server's (UTC) or the
// visitor's — "listens late at night" should mean late in Philadelphia.
const OWNER_TZ = 'America/New_York';
const hourFormat = new Intl.DateTimeFormat('en-US', { timeZone: OWNER_TZ, hour: 'numeric', hourCycle: 'h23' });

/** plays: [{ at (ms), track: { id, title, artist, songUrl, lead } }] */
function summarize(plays) {
    const byTrack = new Map();
    const artistPlays = new Map();
    const hours = new Array(24).fill(0);

    for (const { at, track } of plays) {
        const entry = byTrack.get(track.id) ?? { ...track, plays: 0, lastPlayed: 0 };
        entry.plays += 1;
        entry.lastPlayed = Math.max(entry.lastPlayed, at);
        byTrack.set(track.id, entry);

        if (track.lead) {
            const a = artistPlays.get(track.lead.id) ?? { name: track.lead.name, plays: 0 };
            a.plays += 1;
            artistPlays.set(track.lead.id, a);
        }

        hours[Number(hourFormat.format(new Date(at))) % 24] += 1;
    }

    // Most plays first; a tie goes to the song played more recently.
    const tracks = [...byTrack.values()]
        .sort((a, b) => b.plays - a.plays || b.lastPlayed - a.lastPlayed)
        .slice(0, MAX_TRACKS)
        .map(({ id, title, artist, songUrl, plays: count }) => ({ id, title, artist, songUrl, plays: count }));

    const topArtist = [...artistPlays.values()].sort((a, b) => b.plays - a.plays)[0] ?? null;
    const night = [22, 23, 0, 1, 2, 3, 4].reduce((sum, h) => sum + hours[h], 0);

    return {
        tracks,
        stats: plays.length === 0 ? null : {
            plays: plays.length,
            distinctTracks: byTrack.size,
            distinctArtists: artistPlays.size,
            topArtist,
            // Share of plays that were a track already played this window.
            repeatRate: (plays.length - byTrack.size) / plays.length,
            nightRate: night / plays.length,
            hours,
        },
    };
}

async function topTracksFallback(accessToken) {
    const response = await fetch(
        `https://api.spotify.com/v1/me/top/tracks?time_range=short_term&limit=${MAX_TRACKS}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!response.ok) return null;
    const data = await response.json();
    return (data.items ?? []).map(track => {
        const { id, title, artist, songUrl } = toTrack(track);
        return { id, title, artist, songUrl, plays: null };
    });
}

/**
 * The window's plays: from the log when there is one, after adding the
 * latest 50 to it; otherwise just the latest 50.
 */
async function windowPlays(items, now) {
    const since = now - WINDOW_DAYS * DAY_MS;
    const recent = items
        .map(({ played_at, track }) => ({ at: Date.parse(played_at), track: toTrack(track) }))
        .filter(p => p.at >= since);

    if (!hasPlayLog()) return { plays: recent, since: recent[recent.length - 1]?.at ?? null };

    try {
        await recordPlays(items, now);
        const [logged, first] = await Promise.all([readPlays(since), oldestPlay()]);
        return { plays: logged, since: Math.max(since, first ?? since) };
    } catch (err) {
        // A Redis outage shouldn't empty the section: count what Spotify gave.
        console.error('play log unavailable:', err.message);
        return { plays: recent, since: recent[recent.length - 1]?.at ?? null };
    }
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');

    try {
        const { items, status, accessToken } = await fetchRecentlyPlayed();

        if (status === 401 || status === 403) {
            // 403 is almost always the missing scope rather than a bad token,
            // so try the scope we do have before giving up on the token.
            const fallback = await topTracksFallback(accessToken);
            if (fallback) {
                setCacheHeaders(res, { maxAge: CACHE_MAX_AGE_S, staleWhileRevalidate: CACHE_SWR_S });
                return res.status(200).json({ found: fallback.length > 0, range: 'short_term', tracks: fallback, stats: null });
            }
            clearCachedAccessToken();
            setNoCacheHeaders(res);
            return res.status(200).json({ found: false, error: `spotify recently-played failed: ${status}` });
        }

        if (status) {
            setNoCacheHeaders(res);
            return res.status(200).json({ found: false, error: `spotify recently-played failed: ${status}` });
        }

        const now = Date.now();
        const { plays, since } = await windowPlays(items, now);
        const { tracks, stats } = summarize(plays);

        if (tracks.length === 0) {
            setNoCacheHeaders(res);
            return res.status(200).json({ found: false, range: 'week', windowDays: WINDOW_DAYS, tracks: [], stats: null });
        }

        setCacheHeaders(res, { maxAge: CACHE_MAX_AGE_S, staleWhileRevalidate: CACHE_SWR_S });
        // `since` is when counting actually starts: the window's start, or
        // later while the log is younger than the window.
        return res.status(200).json({ found: true, range: 'week', windowDays: WINDOW_DAYS, since, tracks, stats });
    } catch (err) {
        console.error('recent-tracks error:', err.message);
        setNoCacheHeaders(res);
        return res.status(200).json({ found: false, error: err.message });
    }
}
