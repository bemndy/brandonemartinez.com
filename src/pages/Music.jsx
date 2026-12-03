import { useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import NowPlaying from '../components/NowPlaying/NowPlaying';
import WeekInSound from '../components/WeekInSound/WeekInSound';
import SectionMark from '../components/SectionMark/SectionMark';
import MiniPiano from '../components/MiniPiano/MiniPiano';
import './Music.css'

gsap.registerPlugin(ScrollTrigger)

/* Section art. Kept as constants so the box-drawing alignment survives
   formatting: every line in a piece is the same width. */
const CASSETTE_ART = [
    '╭────────────────╮',
    '│ ◉ ┄┄┄┄┄┄┄┄┄┄ ◉ │',
    '╰──╱──────────╲──╯',
].join('\n');

const EQ_ART = [
    '   ▖ ▗   ▖ ',
    ' ▗ ▌ █ ▖ ▌ ',
    ' █ █ █ █ █▖',
].join('\n');

const READ_ART = [
    '  ·  ✦    · ',
    ' ✧   ·  ✦   ',
    '   ·    ✧  ·',
].join('\n');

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

/*
 * Piano recordings.
 *
 * Empty until there is audio to point at. Three invented titles used to sit
 * here behind a `[ recording pending ]` marker, which spent a quarter of the
 * page on rows that did nothing: the playable keyboard in this section's mark
 * is the part of it that works, and a list of recordings that aren't there yet
 * only stands in front of it.
 *
 * Still a data array rather than markup, so a real recording stays one line
 * — `{ title: 'Late night voicings', href: '/audio/late-night.mp3', duration: '2:14' }`
 * — and the list below renders only once something is in it. Every entry
 * carries its own href and duration: no invented links, no invented
 * durations, and no slots standing in for them.
 */
const pianoRecordings = [];

function PianoEntry({ title, href, duration, rank }) {
    return (
        <div className="project-row">
            <span className="project-row-index">{String(rank).padStart(2, '0')}</span>
            <a className="project-row-name" href={href} target="_blank" rel="noopener noreferrer">{title}</a>
            <span className="project-row-cat">{duration}</span>
        </div>
    );
}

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
                    start: "top 65%",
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
                        start: "top 65%",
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
                    <img src="/images/vinyl2.png" alt="a vinyl record" className="music-logo"/>
                </div>
                <div className="sections-wrapper">
                    <div className="section-block">
                        <SectionMark
                            title="Listening now"
                            art={EQ_ART}
                            caption="listening"
                            sub="right now"
                        />
                        <NowPlaying />
                    </div>
                    <div className="section-block">
                        <SectionMark
                            title="Tracks this week"
                            art={CASSETTE_ART}
                            caption="on repeat"
                            sub={week.range === 'week' ? 'the past 7 days' : 'the past 4 weeks'}
                        />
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
                    <div className="section-block">
                        <SectionMark
                            title="What this week says"
                            art={READ_ART}
                            caption="the read"
                            sub="patterns in the week"
                        />
                        <WeekInSound stats={week.stats} />
                    </div>
                    <div className="section-block">
                        <SectionMark title="Piano" caption="at the keys" sub="press a key, or tab in and type">
                            <MiniPiano />
                        </SectionMark>
                        {pianoRecordings.length > 0 && (
                            <div className="section-list">
                                {pianoRecordings.map((entry, i) => (
                                    <PianoEntry key={entry.title} {...entry} rank={i + 1} />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default Music
