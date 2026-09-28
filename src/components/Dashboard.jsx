import React, { useState, useMemo, useCallback, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Github, FileText, ArrowRight } from 'lucide-react';
import SimpleContentRow from '@/components/SimpleContentRow';
import ProjectModal from '@/components/ProjectModal';
import PublicationBanner from '@/components/PublicationBanner';
import ThermalPhoto from '@/components/motion/ThermalPhoto';
import { THERMAL_RANGE } from '@/components/motion/thermal';
import { useHeroParallax } from '@/components/motion/useScrollMotion';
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

const Dashboard = () => {
  const { profile } = useParams();
  const [selectedItem, setSelectedItem] = useState(null);

  const isRecruiter = profile === 'recruiter';
  const heroRef = useRef(null);
  const mediaRef = useRef(null);
  const copyRef = useRef(null);
  const [thermalReady, setThermalReady] = useState(false);
  const [thermal, setThermal] = useState(false);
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
        The photo is a low-resolution portrait, too narrow to fill a wide hero
        without cropping and blurring it. From lg up it is a 3:4 panel on the
        right at close to its native size, feathered into a heavily blurred copy
        of itself that fills the frame. Below lg it takes the top of the hero
        and fades to black, so the name never sits on the face.
      */}
      {/*
        The photo doubles as a demo of the research: ThermalPhoto draws a
        synthetic thermal layer over it in WebGL (a scan on load, a lens under
        the cursor, and a full-frame view from the toggle). The <img> inside is
        always the real photo. The phone fade lives inside the photo's wrapper
        so the two move together under the parallax.
      */}
      <header
        ref={heroRef}
        className="relative flex min-h-[40rem] w-full items-end overflow-hidden pt-20 md:min-h-[70vh] lg:min-h-[80vh]"
      >
        <img
          src={PROFILE.bannerImage}
          alt=""
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 hidden h-full w-full scale-110 object-cover blur-3xl transition-opacity duration-700 lg:block ${
            thermal ? 'opacity-15' : 'opacity-70'
          }`}
        />
        <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-black from-20% via-black/60 via-55% to-transparent lg:block" />
        <div
          ref={mediaRef}
          className="hero-panel absolute inset-x-0 top-0 h-[62%] overflow-hidden will-change-transform lg:left-auto lg:z-[1] lg:h-full lg:w-auto lg:aspect-[3/4]"
        >
          <ThermalPhoto
            src={PROFILE.bannerImage}
            blobs={PROFILE.bannerHeat}
            hostRef={heroRef}
            full={thermal}
            onReady={setThermalReady}
            imgClassName="h-full w-full object-cover object-[50%_75%] lg:object-center"
          />
          <div className="absolute inset-x-0 -bottom-px h-[53%] bg-gradient-to-b from-transparent to-black lg:hidden" />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-28 bg-gradient-to-b from-black/90 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-32 bg-gradient-to-t from-black to-transparent" />

        {thermalReady && (
          <div className="absolute right-4 top-[4.75rem] z-20 flex flex-col items-end gap-2 lg:bottom-[6%] lg:right-[5%] lg:top-auto lg:flex-col-reverse">
            <button
              type="button"
              aria-pressed={thermal}
              onClick={() => setThermal((on) => !on)}
              className="rise-in flex items-center gap-2.5 rounded-full bg-black/50 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/85 ring-1 ring-white/15 backdrop-blur-md transition-colors hover:bg-black/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              style={{ animationDelay: '2.4s' }}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full transition-all duration-500 ${
                  thermal ? 'bg-orange-400 shadow-[0_0_10px_2px_rgba(251,146,60,0.75)]' : 'bg-white/50'
                }`}
              />
              Thermal view
              {/* Phones get the scale inside the chip; the caption panel would cover the face. */}
              <span
                aria-hidden="true"
                className={`ironbow-ramp h-1 rounded-full transition-all duration-500 lg:hidden ${
                  thermal ? 'w-12 opacity-100' : '-ml-2.5 w-0 opacity-0'
                }`}
              />
              <span className="sr-only">
                : a synthetic thermal rendering of this photo, illustrating the idea behind my first-author paper
              </span>
            </button>
            <div
              className={`hidden w-60 rounded-xl bg-black/55 p-3 text-right ring-1 ring-white/10 backdrop-blur-md transition-[opacity,transform,visibility] duration-500 ${
                thermal ? 'visible translate-y-0 opacity-100 lg:block' : 'invisible translate-y-1 opacity-0 lg:block'
              }`}
            >
              <div className="flex items-center gap-2 font-mono text-[10px] text-white/60" aria-hidden="true">
                <span>{THERMAL_RANGE[0]}°</span>
                <span className="ironbow-ramp h-1.5 flex-1 rounded-full" />
                <span>{THERMAL_RANGE[1]}°</span>
              </div>
              <a
                href="#publications-heading"
                className="mt-2 block text-[11px] leading-snug text-white/70 transition-colors hover:text-white"
              >
                Synthetic thermal from an ordinary photo: the idea behind my first-author paper ↓
              </a>
            </div>
          </div>
        )}

        <div ref={copyRef} className="relative z-10 w-full px-[4%] pb-10 md:px-[5%] md:pb-[6%]">
          <div className="max-w-xl lg:max-w-2xl">
          <p
            className="rise-in mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] text-red-500 sm:text-sm"
            style={{ animationDelay: '0.15s' }}
          >
            <span className="netflix-font text-lg text-red-600">N</span>
            {PROFILE.role}
          </p>
          <h1 className="mb-4 text-4xl font-extrabold leading-none drop-shadow-lg sm:text-5xl md:text-6xl lg:text-7xl">
            {PROFILE.name.split(' ').map((word, i) => (
              <span key={word} className="line-mask">
                <span className="line-rise" style={{ '--d': `${0.3 + i * 0.09}s` }}>
                  {word}
                </span>
              </span>
            ))}
          </h1>
          <p className="rise-in mb-2 text-sm text-white/60 sm:text-base" style={{ animationDelay: '0.75s' }}>
            {PROFILE.institution} &middot; {PROFILE.period}
          </p>
          <p
            className="rise-in mb-6 text-base text-white/90 drop-shadow-sm sm:text-lg md:text-xl"
            style={{ animationDelay: '0.85s' }}
          >
            {PROFILE.tagline}
          </p>

          <div className="rise-in flex flex-wrap gap-3" style={{ animationDelay: '0.95s' }}>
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
