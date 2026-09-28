import React, { useState, useMemo, useCallback, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Github, FileText, ArrowRight } from 'lucide-react';
import SimpleContentRow from '@/components/SimpleContentRow';
import ProjectModal from '@/components/ProjectModal';
import PublicationBanner from '@/components/PublicationBanner';
import TapeMarquee from '@/components/motion/TapeMarquee';
import { useHeroParallax, useScrollReveal } from '@/components/motion/useScrollMotion';
import '@/components/motion/motion.css';
import { Button } from '@/components/ui/button';
import {
  CONTACT,
  PROFILE,
  PROJECTS,
  EXPERIENCE,
  EDUCATION,
  SKILL_CATEGORIES,
} from '@/data/portfolio';

// What the work is, then what it is built with. Both lines restate content
// that is on the page as real text, so the tapes can stay decorative.
const TAPE_LINES = [
  ['RAG systems', 'LLM agents', 'Time-series forecasting', 'Computer vision', 'Peer-reviewed research'],
  SKILL_CATEGORIES.flatMap((category) => category.skills.map((skill) => skill.name)),
];

/** The name, one letter at a time. Screen readers get the plain name. */
function SplitName({ text }) {
  const words = text.split(' ');
  const starts = words.map((_, w) => words.slice(0, w).join('').length);
  return (
    <span aria-hidden="true">
      {words.map((word, w) => (
        <React.Fragment key={w}>
          {w > 0 && ' '}
          <span className="split-word">
            {[...word].map((char, c) => (
              <span key={c} className="char-rise" style={{ '--i': starts[w] + c }}>
                {char}
              </span>
            ))}
          </span>
        </React.Fragment>
      ))}
    </span>
  );
}

const Dashboard = () => {
  const { profile } = useParams();
  const [selectedItem, setSelectedItem] = useState(null);

  const isRecruiter = profile === 'recruiter';
  const pageRef = useRef(null);
  const heroRef = useRef(null);
  const mediaRef = useRef(null);
  const copyRef = useRef(null);
  useScrollReveal(pageRef, isRecruiter);
  useHeroParallax(heroRef, mediaRef, copyRef, isRecruiter);

  const rows = useMemo(() => {
    if (!isRecruiter) return [];
    return [
      { title: 'Projects', items: PROJECTS },
      { title: 'Professional Experience', items: EXPERIENCE },
      { title: 'Technical Skills', items: SKILL_CATEGORIES, isSkills: true },
      { title: 'Education & Coursework', items: EDUCATION },
    ];
  }, [isRecruiter]);

  const openModal = useCallback((item) => {
    if (item?.description) setSelectedItem(item);
  }, []);

  const closeModal = useCallback(() => setSelectedItem(null), []);

  // Any profile that is not the recruiter reaches this component only via an
  // unknown /browse/:profile value. Show a real landing state rather than the
  // old placeholder, which rendered <img src={undefined}> against an empty page.
  if (!isRecruiter) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center text-white"
      >
        <h1 className="netflix-font text-4xl tracking-wide text-white sm:text-5xl">
          Nothing to stream here
        </h1>
        <p className="mt-4 max-w-md text-white/60">
          &ldquo;{profile}&rdquo; isn&apos;t one of the available profiles. Pick one
          from the profile picker to start browsing.
        </p>
        <Link
          to="/"
          className="mt-8 rounded-md bg-red-600 px-6 py-3 font-semibold transition-colors hover:bg-red-700"
        >
          Choose a profile
        </Link>
      </motion.div>
    );
  }

  return (
    <motion.div
      ref={pageRef}
      initial={false}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="page-fade min-h-screen bg-black text-white"
    >
      {/*
        Hero.

        The copy sits in normal flow inside a flex container rather than being
        absolutely positioned inside a fixed `h-[55vh]` box. On a phone that
        block is taller than 55vh, so it used to overflow upward and collide
        with the fixed navbar — on a Galaxy S23 the "AI ENGINEER" label landed
        on top of the logo. `min-h` lets the hero grow to fit instead, and the
        top padding keeps the first line clear of the navbar.
      */}
      {/*
        The photo is landscape with the subject on the right. On wide screens it
        fills the hero behind the copy; on phones it takes the top of the hero
        and fades to black, so the name never sits on the face.
      */}
      {/*
        Title sequence: the photo pushes in, a red light leak crosses the
        frame, the N powers on and the name rises letter by letter. On scroll
        the photo drifts slower than the page (useHeroParallax). The phone fade
        lives inside the photo's wrapper so the two move together.
      */}
      <header
        ref={heroRef}
        className="relative flex min-h-[40rem] w-full items-end overflow-hidden pt-20 md:min-h-[70vh] lg:min-h-[80vh]"
      >
        <div
          ref={mediaRef}
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[62%] overflow-hidden will-change-transform md:inset-0 md:h-full"
        >
          <img
            src={PROFILE.bannerImage}
            alt=""
            className="hero-push h-full w-full object-cover object-[80%_35%] md:object-[85%_center]"
          />
          <div className="absolute inset-x-0 -bottom-px h-[53%] bg-gradient-to-b from-transparent to-black md:hidden" />
        </div>
        <div className="absolute inset-0 hidden bg-gradient-to-r from-black via-black/75 to-transparent md:block" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/90 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black to-transparent" />
        <div className="hero-leak" aria-hidden="true" />

        <div ref={copyRef} className="relative z-10 w-full px-[4%] pb-10 md:px-[5%] md:pb-[6%]">
          <div className="max-w-xl lg:max-w-2xl">
          <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-red-500 sm:text-sm">
            <span className="n-flicker netflix-font text-lg text-red-600">N</span>
            <span className="kicker-track">{PROFILE.role}</span>
          </p>
          <h1
            aria-label={PROFILE.name}
            className="mb-4 text-4xl font-extrabold leading-none drop-shadow-lg sm:text-5xl md:text-6xl lg:text-7xl"
          >
            <SplitName text={PROFILE.name} />
          </h1>
          <p className="rise-in mb-2 text-sm text-white/60 sm:text-base" style={{ animationDelay: '0.7s' }}>
            {PROFILE.institution} &middot; {PROFILE.period}
          </p>
          <p
            className="rise-in mb-6 text-base text-white/90 drop-shadow-sm sm:text-lg md:text-xl"
            style={{ animationDelay: '0.8s' }}
          >
            {PROFILE.tagline}
          </p>

          <div className="rise-in flex flex-wrap gap-3" style={{ animationDelay: '0.92s' }}>
            <Button
              onClick={() => window.open(CONTACT.resume, '_blank', 'noopener,noreferrer')}
              className="flex items-center gap-2 rounded-md bg-white px-6 py-3 text-base font-semibold text-black transition-colors hover:bg-gray-200"
            >
              <FileText size={18} />
              Resume
            </Button>
            <Button
              onClick={() => window.open(CONTACT.github, '_blank', 'noopener,noreferrer')}
              className="flex items-center gap-2 rounded-md bg-white/10 px-6 py-3 text-base font-semibold text-white ring-1 ring-white/30 backdrop-blur-sm transition-colors hover:bg-white/20"
            >
              <Github size={18} />
              GitHub
            </Button>
            <Link
              to="/browse/recruiter/projects"
              className="flex items-center gap-2 rounded-md px-6 py-3 text-base font-semibold text-white/80 transition-colors hover:text-white"
            >
              All projects
              <ArrowRight size={18} />
            </Link>
          </div>
          </div>
        </div>
      </header>

      <TapeMarquee lines={TAPE_LINES} />

      <div className="px-[4%] pb-16 md:px-[5%]">
        <PublicationBanner />

        {rows.map((row) => (
          <SimpleContentRow
            key={row.title}
            title={row.title}
            items={row.items}
            isSkills={row.isSkills}
            onProjectClick={openModal}
          />
        ))}
      </div>

      <ProjectModal item={selectedItem} onClose={closeModal} />
    </motion.div>
  );
};

export default Dashboard;
