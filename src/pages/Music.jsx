import { useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import NowPlaying from '../components/NowPlaying/NowPlaying';
import SectionMark from '../components/SectionMark/SectionMark';
import MiniPiano from '../components/MiniPiano/MiniPiano';
import { Divider, EarbudsDoodle } from '../components/Scribble/Scribble';
import HalftoneImage from '../components/HalftoneImage/HalftoneImage';
import AsciiEqualizer from '../components/AsciiEqualizer/AsciiEqualizer';
import './Music.css'

gsap.registerPlugin(ScrollTrigger)

/*
 * How many of the week's tracks the section shows before it is asked for the
 * rest.
 *
 * /api/recent-tracks returns up to ten, and listing all ten made the page's
 * second section longer than the three sections under it put together — the
 * page is meant to read as a handful of short sections, not as one chart with
 * some notes attached. Five is a short read and still enough to see a week's
 * shape; the rest are a click away rather than cut, since the API already
 * counted them and the fold says how many there are.
 */
const WEEK_TRACKS_SHOWN = 5;

// The Tapes section, and the piano divider that introduces it. Hidden for
// now; flip to true to bring both back.
const SHOW_TAPES = false;

function SongEntry({ title, artist, songUrl, plays, rank, days }) {
    return (
        <div className="project-row">
            <span className="project-row-index">{String(rank).padStart(2, '0')}</span>
            {songUrl
                ? <a className="project-row-name" href={songUrl} target="_blank" rel="noopener noreferrer">{title}</a>
                : <span className="project-row-name">{title}</span>}
            <span className="project-row-cat">
                {artist}
                {plays != null && (
                    <span className="song-plays" title={`${plays} play${plays === 1 ? '' : 's'} in the past ${days} days`}> ×{plays}</span>
                )}
            </span>
        </div>
    );
}

/**
 * The line that ends a folded list: the count in the index column, the action
 * in the name column, so it sits on the same two columns as the tracks above
 * it rather than as a button bolted under them. A real <button> — it changes
 * what is on the page, it is not a destination.
 */
function TrackFold({ hidden, expanded, onToggle }) {
    return (
        <button
            type="button"
            className="project-row track-fold"
            onClick={onToggle}
            aria-expanded={expanded}
        >
            <span className="project-row-index" aria-hidden="true">{expanded ? '\u2212' : '+'}</span>
            <span className="project-row-name">
                {expanded ? 'show fewer' : `${hidden} more`}
            </span>
        </button>
    );
}

function Music() {
    const [week, setWeek] = useState({ tracks: [], stats: null, range: 'week', windowDays: 7 });
    const [allTracks, setAllTracks] = useState(false);

    // One request feeds both the track list and the analysis, so they always
    // describe the same plays.
    useEffect(() => {
        fetch('/api/recent-tracks')
            .then(r => r.json())
            .then(data => setWeek({
                tracks: data.tracks ?? [],
                stats: data.stats ?? null,
                range: data.range ?? 'week',
                windowDays: data.windowDays ?? 7,
            }))
            .catch(() => {});
    }, []);

    useEffect(() => {
        gsap.fromTo(".music-logo",
            { opacity: 1, y: 0 },
            {
                opacity: 0,
                y: -40,
                ease: "none",
                scrollTrigger: {
                    trigger: ".music-logo",
                    start: "top top",
                    end: "bottom 50%",
                    scrub: 0.6,
                }
            }
        );

        gsap.fromTo(".section-block",
            { opacity: 0, y: 30 },
            {
                opacity: 1,
                y: 0,
                duration: 0.5,
                stagger: 0.08,
                ease: "power1.out",
                scrollTrigger: {
                    trigger: ".sections-wrapper",
                    start: "top 92%",
                    toggleActions: "play none none reverse",
                }
            }
        );

        gsap.utils.toArray(".section-block").forEach(block => {
            const rows = block.querySelectorAll(".project-row");
            if (!rows.length) return;
            gsap.fromTo(rows,
                { opacity: 0, x: -25 },
                {
                    opacity: 1,
                    x: 0,
                    duration: 0.35,
                    stagger: 0.05,
                    ease: "power1.out",
                    // Drop the inline opacity/transform once the rows are in:
                    // left behind, inline opacity: 1 beats the stylesheet and
                    // kills the hover dim (.section-list:hover ... opacity).
                    clearProps: "opacity,transform",
                    scrollTrigger: {
                        trigger: block,
                        start: "top 92%",
                        toggleActions: "play none none reverse",
                    }
                }
            );
        });
    }, []);

    const visibleTracks = allTracks ? week.tracks : week.tracks.slice(0, WEEK_TRACKS_SHOWN);
    const hiddenTracks = week.tracks.length - visibleTracks.length;

    return (
        <div className="music-wrapper">
            <div className="music-container">
                <div className="page-fold">
                    <HalftoneImage src="/images/vinyl2.png" alt="a record player, printed as a halftone" className="music-logo" />
                </div>
                <div className="sections-wrapper">
                    {/* Each section's art lives in the divider above it, so
                        the headings below are plain text. */}
                    <Divider at={0.5}>
                        <AsciiEqualizer />
                    </Divider>
                    <div className="section-block">
                        <SectionMark title="Currently listening to" caption="Currently Listening To" />
                        <NowPlaying />
                    </div>
                    <Divider at={0.38}>
                        <EarbudsDoodle />
                    </Divider>
                    <div className="section-block">
                        <SectionMark title="Most played this week" caption="On Repeat" />
                        <div className="section-list">
                            {visibleTracks.map((s, i) => (
                                <SongEntry key={s.id ?? i} {...s} rank={i + 1} days={week.windowDays} />
                            ))}
                            {(hiddenTracks > 0 || allTracks) && (
                                <TrackFold
                                    hidden={hiddenTracks}
                                    expanded={allTracks}
                                    onToggle={() => setAllTracks(v => !v)}
                                />
                            )}
                        </div>
                    </div>
                    {SHOW_TAPES && (
                        <>
                            <Divider at={0.62}>
                                <MiniPiano />
                            </Divider>
                            <div className="section-block">
                                <SectionMark title="Tapes" caption="Tapes" />
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}

export default Music
