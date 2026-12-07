import { useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import NowPlaying from '../components/NowPlaying/NowPlaying';
import SectionMark from '../components/SectionMark/SectionMark';
import MiniPiano from '../components/MiniPiano/MiniPiano';
import { Divider, BoomboxDoodle } from '../components/Scribble/Scribble';
import HalftoneImage from '../components/HalftoneImage/HalftoneImage';
import AsciiEqualizer from '../components/AsciiEqualizer/AsciiEqualizer';
import './Music.css'

gsap.registerPlugin(ScrollTrigger)

/*
 * Section art. Kept as constants so the box-drawing alignment survives
 * formatting: every line in a piece is the same width.
 *
 * One tile per section: the same seven-wide frame every time, with only the
 * payload inside it changing, so the three marks read as one set rather than
 * as three unrelated drawings. The payload is plain ASCII on purpose - a
 * speaker, a cassette window, a chart - so nothing depends on a mono font
 * carrying a particular geometric glyph at 11px.
 */
const MARK_NOW_PLAYING = `┌───────┐
│  o))  │
└───────┘`;

const MARK_TAPES = `┌───────┐
│ [o o] │
└───────┘`;

const MARK_ON_REPEAT = `┌───────┐
│ 1 2 3 │
└───────┘`;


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

function SongEntry({ title, artist, songUrl, plays, rank }) {
    return (
        <div className="project-row">
            <span className="project-row-index">{String(rank).padStart(2, '0')}</span>
            {songUrl
                ? <a className="project-row-name" href={songUrl} target="_blank" rel="noopener noreferrer">{title}</a>
                : <span className="project-row-name">{title}</span>}
            <span className="project-row-cat">
                {artist}
                {plays > 1 && <span className="song-plays" title={`${plays} plays this week`}> ×{plays}</span>}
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
    const [week, setWeek] = useState({ tracks: [], stats: null, range: 'week' });
    const [allTracks, setAllTracks] = useState(false);

    // One request feeds both the track list and the analysis, so they always
    // describe the same plays.
    useEffect(() => {
        fetch('/api/recent-tracks')
            .then(r => r.json())
            .then(data => setWeek({ tracks: data.tracks ?? [], stats: data.stats ?? null, range: data.range ?? 'week' }))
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
                    {/* Two pieces of art per section, doing different jobs:
                        the divider above it carries the large centrepiece,
                        the heading carries a small tile that names the
                        section. */}
                    <Divider at={0.5}>
                        <AsciiEqualizer />
                    </Divider>
                    <div className="section-block">
                        <SectionMark title="Currently listening to" art={MARK_NOW_PLAYING} caption="Currently Listening To" />
                        <NowPlaying />
                    </div>
                    <Divider at={0.62}>
                        <MiniPiano />
                    </Divider>
                    <div className="section-block">
                        <SectionMark title="Tapes" art={MARK_TAPES} caption="Tapes" />
                    </div>
                    <Divider at={0.38}>
                        <BoomboxDoodle />
                    </Divider>
                    <div className="section-block">
                        <SectionMark title="Tracks this week" art={MARK_ON_REPEAT} caption="On Repeat" />
                        <div className="section-list">
                            {visibleTracks.map((s, i) => (
                                <SongEntry key={s.id ?? i} {...s} rank={i + 1} />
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
                </div>
            </div>
        </div>
    )
}

export default Music
