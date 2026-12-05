import { useEffect, useState } from 'react';

/*
 * What Spotify is playing right now, shared by everything on the page that
 * needs it.
 *
 * Two components care: the card that names the track, and the ASCII equalizer
 * drawn above it. They have to agree — an equalizer bouncing over "Nothing
 * playing right now" is worse than no equalizer at all — and a component each
 * polling on its own 30s offset cannot guarantee that, since the two answers
 * land up to half a cycle apart.
 *
 * So the poll lives here, at module scope, with a set of subscribers: the
 * first component to mount starts it, the last to unmount stops it, and every
 * subscriber is handed the same snapshot. One request either way, where the
 * card used to make it alone.
 */
const POLL_MS = 30000;

let snapshot = { loading: true, track: null };
const subscribers = new Set();
let timer = null;
let listeningToVisibility = false;

function publish(next) {
    snapshot = next;
    subscribers.forEach(notify => notify(snapshot));
}

function poll() {
    return fetch('/api/now-playing')
        .then(r => r.json())
        // The endpoint answers { isPlaying: false } for paused, idle and its
        // own failures alike, so anything but a live track is "nothing".
        .then(data => publish({ loading: false, track: data.isPlaying ? data : null }))
        .catch(() => publish({ loading: false, track: null }));
}

function stop() {
    clearInterval(timer);
    timer = null;
}

function start() {
    // Already running, or the tab is in the background and should not be
    // asking: either way there is nothing to start.
    if (timer || document.hidden) return;
    poll();
    timer = setInterval(poll, POLL_MS);
}

function onVisibilityChange() {
    if (document.hidden) stop();
    else if (subscribers.size) start();
}

export function useNowPlaying() {
    const [state, setState] = useState(snapshot);

    useEffect(() => {
        subscribers.add(setState);
        // A poll may have landed between this component's first render and
        // this effect, so take the current snapshot rather than waiting for
        // the next one.
        setState(snapshot);

        if (!listeningToVisibility) {
            document.addEventListener('visibilitychange', onVisibilityChange);
            listeningToVisibility = true;
        }
        start();

        return () => {
            subscribers.delete(setState);
            if (!subscribers.size) stop();
        };
    }, []);

    return state;
}

export default useNowPlaying;
