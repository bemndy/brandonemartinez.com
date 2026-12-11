import { Redis } from '@upstash/redis';
import { getAccessToken } from './_spotify.js';

/**
 * A running log of plays, kept in Redis.
 *
 * Spotify's recently-played endpoint only ever returns the last 50 plays, so
 * a week counted from it alone is really "the last few hours of a heavy day",
 * and the ranking ends up following whatever was played most recently. To
 * count a real week, every sync appends those 50 to a log here (a play is
 * keyed by its timestamp and track, so overlapping syncs never double count),
 * and the week is read back from the log.
 *
 * Syncs happen on every uncached /api/recent-tracks request and on a schedule
 * (/api/sync-plays, see .github/workflows/sync-plays.yml), often enough that
 * 50 plays never go by between two of them.
 *
 *   spotify:plays   sorted set, score = played_at (ms), member = "<played_at>|<track id>"
 *   spotify:tracks  hash, track id -> { title, artist, songUrl, lead: { id, name } }
 */
const PLAYS_KEY = 'spotify:plays';
const TRACKS_KEY = 'spotify:tracks';

/** How long plays are kept: room to widen the window up to a month. */
const RETAIN_MS = 30 * 24 * 60 * 60 * 1000;

const kv = process.env.STORAGE_KV_REST_API_URL && process.env.STORAGE_KV_REST_API_TOKEN
    ? new Redis({ url: process.env.STORAGE_KV_REST_API_URL, token: process.env.STORAGE_KV_REST_API_TOKEN })
    : null;

export const hasPlayLog = () => kv !== null;

export const toTrack = (track) => ({
    id: track.id,
    title: track.name,
    artist: track.artists.map(a => a.name).join(', '),
    songUrl: track.external_urls.spotify,
    lead: track.artists[0] ? { id: track.artists[0].id, name: track.artists[0].name } : null,
});

/**
 * The last 50 plays from Spotify. Returns { items } or { status } on failure,
 * so callers can tell a missing scope (401/403) from anything else.
 */
export async function fetchRecentlyPlayed() {
    const accessToken = await getAccessToken();
    const response = await fetch(
        'https://api.spotify.com/v1/me/player/recently-played?limit=50',
        { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!response.ok) return { status: response.status, accessToken };
    const data = await response.json();
    // Local files and some podcasts come through without an id; they can't
    // be linked or counted reliably, so they're left out.
    return { items: (data.items ?? []).filter(item => item.track?.id), accessToken };
}

/** Append plays to the log and drop anything past the retention window. */
export async function recordPlays(items, now = Date.now()) {
    if (!kv || items.length === 0) return;
    const pipe = kv.pipeline();
    pipe.zadd(PLAYS_KEY, ...items.map(({ played_at, track }) => {
        const at = Date.parse(played_at);
        return { score: at, member: `${at}|${track.id}` };
    }));
    pipe.hset(TRACKS_KEY, Object.fromEntries(items.map(({ track }) => [track.id, toTrack(track)])));
    pipe.zremrangebyscore(PLAYS_KEY, 0, now - RETAIN_MS);
    await pipe.exec();
}

/**
 * Every play since `since` (ms), oldest first, as { at, track }. Returns null
 * when there is no log to read from.
 */
export async function readPlays(since) {
    if (!kv) return null;
    const members = await kv.zrange(PLAYS_KEY, since, '+inf', { byScore: true });
    if (members.length === 0) return [];

    const plays = members.map(m => {
        const [at, id] = String(m).split('|');
        return { at: Number(at), id };
    });
    const ids = [...new Set(plays.map(p => p.id))];
    const meta = (await kv.hmget(TRACKS_KEY, ...ids)) ?? {};

    return plays
        .filter(p => meta[p.id])
        .map(p => ({ at: p.at, track: meta[p.id] }));
}

/** When the log starts, in ms, or null if it is empty. */
export async function oldestPlay() {
    if (!kv) return null;
    const first = await kv.zrange(PLAYS_KEY, 0, 0, { withScores: true });
    return first.length >= 2 ? Number(first[1]) : null;
}
