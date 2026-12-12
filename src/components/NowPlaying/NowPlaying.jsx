import { useState, useEffect } from 'react';
import HalftoneImage from '../HalftoneImage/HalftoneImage';
import './NowPlaying.css';

function NowPlaying() {
    const [track, setTrack] = useState(null);
    const [loading, setLoading] = useState(true);
    /*
     * Whether this browser can read the pixels of Spotify's album art. It
     * either can for every track or for none — it is a CORS fact about the
     * image host, not a property of one cover — so once it says no the card
     * shows the artwork as a plain <img> for the rest of the visit.
     */
    const [canHalftoneArt, setCanHalftoneArt] = useState(true);

    const fetchNowPlaying = () => {
        fetch('/api/now-playing')
            .then(r => r.json())
            .then(data => {
                setTrack(data.isPlaying ? data : null);
                setLoading(false);
            })
            .catch(() => {
                setTrack(null);
                setLoading(false);
            });
    };

    useEffect(() => {
        fetchNowPlaying();
        let interval = setInterval(fetchNowPlaying, 30000);

        const handleVisibilityChange = () => {
            if (document.hidden) {
                clearInterval(interval);
            } else {
                fetchNowPlaying();
                interval = setInterval(fetchNowPlaying, 30000);
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, []);

    if (loading) return null;

    const SpotifyIcon = ({ className }) => (
        <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/>
        </svg>
    );

    if (!track) {
        return (
            <div className="now-playing now-playing--idle">
                <SpotifyIcon className="now-playing-spotify-icon now-playing-spotify-icon--idle" />
                <span className="now-playing-idle-text">Nothing playing right now</span>
            </div>
        );
    }

    return (
        <a
            className="now-playing now-playing--active"
            href={track.songUrl}
            target="_blank"
            rel="noopener noreferrer"
        >
            <SpotifyIcon className="now-playing-spotify-icon now-playing-spotify-icon--active" />
            {track.albumArt && (canHalftoneArt
                ? (
                    <HalftoneImage
                        className="now-playing-art now-playing-art--print"
                        src={track.albumArt}
                        alt={track.album}
                        /* Drawn in the card's own text colour, on the card's
                           own background — which of the two is the lighter
                           one changes with the theme. */
                        tone="--color-ground"
                        over="--color-ink"
                        cell={2}
                        onUnavailable={() => setCanHalftoneArt(false)}
                    />
                )
                : (
                    <img
                        className="now-playing-art"
                        src={track.albumArt}
                        alt={track.album}
                    />
                )
            )}
            <div className="now-playing-info">
                <span className="now-playing-title">{track.title}</span>
                <span className="now-playing-artist">{track.artist}</span>
            </div>
        </a>
    );
}

export default NowPlaying;
