import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { SHOW_PROJECT_PAGES } from '../pageMeta';
import NowPlaying from '../components/NowPlaying/NowPlaying';
import SectionMark from '../components/SectionMark/SectionMark';
import { Scribble, Marked, Divider } from '../components/Scribble/Scribble';
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import './Hero.css'

gsap.registerPlugin(ScrollTrigger)

// The "Currently Listening To" section (Spotify now-playing). Hidden for
// now; flip to true to bring it back.
const SHOW_LISTENING = false;

// Current roles first, then newest to oldest.
const workExperience = [
  {
    year: "Present",
    title: "Autonomous Navigation Research",
    company: "Domer Rover",
    url: "https://sites.nd.edu/domerrover-club/"
  },
  {
    year: "Present",
    title: "Undergraduate Teaching Assistant",
    company: "ND CSE Dept.",
    url: "https://cse.nd.edu/"
  },
  {
    year: "Present",
    title: "Undergraduate Research Assistant",
    company: "ND CRC Dept.",
    url: "https://crc.nd.edu/"
  },
  {
    year: "2026",
    title: "Software Engineering",
    company: "Bank of America",
    url: "https://www.bankofamerica.com/"
  },
  {
    year: "2025",
    title: "IT and Technology",
    company: "Coaction",
    url: "https://www.coactionspecialty.com/"
  },
]

// A project with its own page on this site links there. Otherwise its name
// links out to the first of these that exists: the live host, the repo, or
// the slides.
const PRIMARY_ORDER = ['demo', 'repo', 'slides']
const primaryHref = (links) => PRIMARY_ORDER.map(k => links[k]).find(Boolean) ?? null

// Ranked by significance, not date: flagship and hardest work first.
const projects = [
  {
    title: "TSMC Chip Tapeout",
    date: "Dec 2025",
    links: {
      slides: "https://docs.google.com/presentation/d/1S66h4YWMyOw442n0hhI9IMdLJCmVEA_f/preview",
    },
  },
  {
    title: "Gerbil Autonomous Robot",
    date: "Nov 2025",
    page: "/work/gerbil",
    links: { repo: "https://github.com/Domer-Rover/gerbil-software" },
  },
  {
    title: "CozyCubes",
    date: "Jan 2026",
    links: {
      repo: "https://github.com/bemndy/cozycubes",
      demo: "https://cozy1.1.brandonemartinez.com/",
    },
  },
  {
    title: "worNDly",
    // Rows title-case their text; this name's casing is the point (ND).
    keepCase: true,
    date: "Apr 2026",
    links: { repo: "https://github.com/bemndy/worNDly" },
  },
  {
    title: "Sentiment Analysis",
    date: "Dec 2024",
    page: "/work/sentiment",
    links: { repo: "https://github.com/bemndy/pg-sentiment-analysis" },
  },
]

function Hero () {
    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        gsap.fromTo(".intro-container",
            { opacity: 1, y: 0 },
            {
                opacity: 0,
                y: -40,
                ease: "none",
                scrollTrigger: {
                    trigger: ".intro-container",
                    start: "top top",
                    end: "bottom 50%",
                    scrub: 0.6,
                }
            }
        );
    }, []);

    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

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
            const rows = block.querySelectorAll(".work-entry, .project-row");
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
    return (
      <div className='hero-wrapper'>
          <div className="page-fold">
          <div className="intro-container">
            <div className="intro-headline">
              <h1 className="greeting-header">
                <Marked kind="underline" delay={0.4}>brandon e martinez</Marked>
              </h1>
              <p className="greeting-header">
                cs @<Marked kind="circle" delay={0.9}>notredame</Marked>
              </p>
              <p className="greeting-header">based in philadelphia</p>
              <p className="greeting-header greeting-sign">
                bem&copy;2026 <Scribble kind="sparkle" delay={1.4} className="greeting-sparkle" />
              </p>
            </div>
            <div className="about-bio">
              <p>
                I'm a software engineer who builds end to end, from backend
                services and data pipelines to the interfaces people actually
                use. I like working close to the hardware, in systems and
                robotics code, and I care just as much about how the finished
                thing looks and feels.
              </p>
            </div>
          </div>
          <a
            className="fold-cue"
            href="#work"
            aria-label="Skip to work experience"
            onClick={(e) => {
              // Scroll without touching the URL, so the router never sees a
              // hash change.
              e.preventDefault()
              const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
              document.getElementById('work')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })
            }}
          >
            <span className="fold-cue-label">the work</span>
            <Scribble kind="arrow" delay={1.8} className="fold-cue-arrow" />
          </a>
          </div>
          <div className="sections-wrapper" id="work">

            <div className="section-block">
              <SectionMark title="Work experience" caption="Experience" />
              <div className="section-list">
                {workExperience.map((item, i) => (
                  <div className="work-entry" key={i}>
                    <span className="work-year">{item.year}</span>
                    <span className="work-role">{item.title}</span>
                    {item.url
                      ? <a className="work-company" href={item.url} target="_blank" rel="noopener noreferrer">{item.company}</a>
                      : <span className="work-company">{item.company}</span>
                    }
                  </div>
                ))}
              </div>
            </div>

            <Divider at={0.72} />

            <div className="section-block">
              <SectionMark title="Selected works" caption="Selected Works" />
              <div className="section-list">
                {projects.map((project, i) => {
                  const href = primaryHref(project.links)
                  const nameClass = 'project-row-name' + (project.keepCase ? ' keep-case' : '')
                  return (
                  <div className="project-row" key={i}>
                    {SHOW_PROJECT_PAGES && project.page
                      ? <Link className={nameClass} to={project.page}>{project.title}</Link>
                      : href
                        ? <a className={nameClass} href={href} target="_blank" rel="noopener noreferrer">{project.title}</a>
                        : <span className={nameClass}>{project.title}</span>}
                    <span className="project-row-date">{project.date}</span>
                  </div>
                  )
                })}
              </div>
            </div>

            {SHOW_LISTENING && (
              <>
                <Divider at={0.28} />

                <div className="section-block">
                  <SectionMark title="Currently listening to" caption="Currently Listening To" />
                  <NowPlaying />
                </div>
              </>
            )}

          </div>
      </div>
    )
};
export default Hero