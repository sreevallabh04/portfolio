/**
 * Single source of truth for portfolio content.
 *
 * Previously the project list was duplicated between Dashboard and
 * RecruiterProjectsPage, and the two copies had drifted apart — GitAlong was
 * described as a React/WebSockets web app in one and a Flutter mobile app in
 * the other. Everything now reads from here.
 *
 * Images are served from `public/` rather than hotlinked from postimg/ibb so
 * they survive those hosts expiring a link, load over the site's own CDN, and
 * can be cached with the rest of the static assets.
 */

export const CONTACT = {
  email: 'srivallabhkakarala@gmail.com',
  linkedin: 'https://linkedin.com/in/sreevallabh-kakarala-52ab8a248',
  github: 'https://github.com/sreevallabh04',
  location: 'Chennai, India',
  phone: '+91 9381704258',
  resume:
    'https://drive.google.com/file/d/1lXStWJ3DbsI9IbEGMqfsETsPfgB_y3eQ/view?usp=sharing',
};

export const PROFILE = {
  name: 'Sreevallabh Kakarala',
  role: 'AI Engineer',
  institution: 'Vellore Institute of Technology, Chennai',
  period: 'Sep. 2022 - June 2027',
  tagline:
    'AI Engineer building RAG systems, time-series forecasting models and LLM agents in production',
  // A 3:4 portrait; the recruiter hero lays it out as one (see Dashboard).
  bannerImage: '/hero-sree-night.jpg',
  // Body-heat regions for the hero's synthetic thermal view, hand-placed for
  // this photo in image coordinates (0..1). Replace them with the photo.
  // base/gain: heat = base + luminance * gain, so skin runs hotter than hair
  // and the white T-shirt (bright, low gain) stays cooler than the face.
  bannerHeat: [
    { x: 0.531, y: 0.49, rx: 0.068, ry: 0.08, base: 0.44, gain: 0.9 }, // head
    { x: 0.53, y: 0.435, rx: 0.06, ry: 0.03, base: 0.5, gain: 0.5 }, // hair
    { x: 0.532, y: 0.502, rx: 0.046, ry: 0.048, base: 0.54, gain: 0.9 }, // face
    { x: 0.53, y: 0.557, rx: 0.03, ry: 0.022, base: 0.56, gain: 0.8 }, // neck
    { x: 0.54, y: 0.7, rx: 0.17, ry: 0.16, base: 0.46, gain: 0.25 }, // torso
    { x: 0.377, y: 0.805, rx: 0.03, ry: 0.03, base: 0.56, gain: 0.8 }, // right hand
    { x: 0.65, y: 0.8, rx: 0.025, ry: 0.03, base: 0.52, gain: 0.6 }, // left hand
    { x: 0.48, y: 0.92, rx: 0.11, ry: 0.07, base: 0.36, gain: 0.3 }, // legs
  ],
};

/**
 * Peer-reviewed output. Surfaced as its own banner on the dashboard rather than
 * only inside the experience modal, because for an AI engineering role it is
 * the single strongest item on the page.
 */
export const PUBLICATIONS = [
  {
    title:
      'Cross-modal knowledge transfer for cost-effective mango disease detection using synthetic thermal imaging',
    venue: 'Frontiers in Agronomy',
    date: 'June 2026',
    doi: '10.3389/fagro.2026.1798543',
    url: 'https://www.frontiersin.org/journals/agronomy/articles/10.3389/fagro.2026.1798543/full',
    authors: [
      'Kakarala Sreevallabh',
      'Kothapalli Anusha',
      'Ayesha Shaik',
      'Ananthakrishnan Balasundaram',
    ],
    firstAuthor: true,
    summary:
      'Generates synthetic thermal imagery from ordinary RGB photographs so a disease-detection model can use thermal signal without a thermal camera at inference time — removing the hardware cost that keeps this class of model out of the field.',
    tags: ['Computer Vision', 'Cross-modal Transfer', 'Agriculture AI', 'Deep Learning'],
  },
];

export const PROJECTS = [
  {
    title: 'GitAlong',
    period: '2024 - Present',
    duration: 'Ongoing',
    description:
      'GitAlong connects developers with open source projects through a swipe-based matching interface. Find projects that fit your skills, interests and availability.\n\nFeatures:\n• Email, Google and GitHub OAuth sign-in\n• Profile setup with avatar upload\n• AI-assisted swiping and matching\n• Real-time messaging between contributors and maintainers\n• Maintainer dashboard for triaging interest\n\nTechnical architecture:\n• State management with Flutter Riverpod\n• Local storage via Hive\n• Responsive layouts with Flutter ScreenUtil\n• Firebase Auth, Firestore and Storage on the backend\n• FastAPI service for the matching model',
    techStack:
      'Flutter, Riverpod, GoRouter, Firebase Auth, Firestore, GitHub OAuth, FastAPI',
    imageUrl: '/GitAlong.jpg',
    link: 'https://gitalong.app',
    github: 'https://github.com/sreevallabh04/GitAlong',
    category: 'Mobile Apps',
    featured: true,
  },
  {
    title: 'Quiznetic',
    period: '2024',
    duration: '3 months',
    description:
      'Educational platform for Telangana State Board students with interactive quizzes and map-based exercises.\n\nBuilt to make state-syllabus revision feel less like a textbook: students drill topics through timed quizzes and place locations on an interactive map of Telangana.',
    techStack: 'React, TypeScript, Tailwind CSS, Framer Motion, Leaflet',
    imageUrl: '/telangana2.jpeg',
    link: 'https://quiznetic.vercel.app/',
    github: 'https://github.com/sreevallabh04/Quiznetic',
    category: 'Web Development',
  },
  {
    title: 'Sarah - AI-Driven Virtual Assistant',
    period: '2024',
    duration: '4 months',
    description:
      'Open-source, AI-powered virtual assistant with speech recognition, natural language understanding and desktop automation.\n\nHandles spoken commands end to end: wake-word detection, transcription, intent parsing, then execution against local applications and web APIs.',
    techStack: 'Python, Machine Learning, NLP, Speech Recognition',
    imageUrl: '/Sarah_AI_agent.jpeg',
    link: 'https://github.com/sreevallabh04/AIzara',
    github: 'https://github.com/sreevallabh04/AIzara',
    category: 'AI/ML',
  },
  {
    title: 'Metic Synergy Website',
    period: 'Dec 2024 - Apr 2025',
    duration: '5 months',
    description:
      'Responsive corporate website built with NextJS, Firebase and Tailwind CSS.\n\nDelivered for a freelance client: a custom CMS for their team to publish without a developer, SEO work that lifted organic traffic, and a mobile-first build scoring 95+ on PageSpeed.',
    techStack: 'NextJS, Firebase, Tailwind CSS, SEO, CMS',
    imageUrl: '/logo.png',
    link: 'https://meticsynergy.com',
    category: 'Web Development',
  },
  {
    title: 'VHTOP - Hostel Management Suite',
    period: 'March 2024',
    duration: '2 months',
    description:
      'Management suite for hostel students, integrating carpooling, complaint tracking and day-to-day utilities into one place.',
    techStack: 'NextJS, Firebase, React',
    imageUrl: '/vitlogo.png',
    link: 'https://vhtop-six.vercel.app/',
    category: 'Web Development',
  },
  {
    title: 'AI-Integrated Blockchain Voting System',
    period: '2024',
    duration: '4 months',
    description:
      'Voting platform combining an on-chain ballot with AI-assisted verification for secure, auditable elections.\n\nUses zero-knowledge proofs so a vote can be verified without revealing who cast it, and an LLM layer for anomaly detection across the audit log.',
    techStack: 'Blockchain, Solidity, ZKP, Groq LLM, Python',
    imageUrl: '/AIinBlockchain.png',
    link: 'https://github.com/sreevallabh04/AI-Integrated-Advanced-Blockchain-Voting-system',
    github:
      'https://github.com/sreevallabh04/AI-Integrated-Advanced-Blockchain-Voting-system',
    category: 'Blockchain',
  },
  {
    title: 'AI Palmistry Reader',
    period: '2024',
    duration: '2 months',
    description:
      'A web app that analyses a photo of your palm, detects the major palm lines, and generates a palmistry report from traditional rules.\n\nFeatures:\n• Palm line detection for the Life, Head, Heart and Fate lines\n• AI-generated reading based on the detected lines\n• Annotated result image, downloadable alongside the report\n• Mobile-friendly capture via QR code\n• Images are processed in-session and not stored',
    techStack: 'Python, OpenCV, NumPy, SciPy, scikit-image, Streamlit, Groq API',
    imageUrl: null,
    link: 'https://onlypalms.streamlit.app/',
    category: 'AI/ML',
  },
  {
    title: 'One Direction Fan Game',
    period: '2025',
    duration: '1 month',
    description:
      'An interactive fan game for One Direction enthusiasts.\n\nFeatures:\n• Quizzes and trivia rounds\n• Mini-games and challenges\n• Score tracking and leaderboards\n• Community-submitted questions',
    techStack: 'Next.js, TypeScript, Tailwind CSS, Radix UI',
    imageUrl: null,
    link: 'https://onedirection-ai.vercel.app/',
    github: 'https://github.com/sreevallabh04/onedirectionfangame',
    category: 'Games',
  },
];

export const PROJECT_CATEGORIES = [
  'All',
  ...Array.from(new Set(PROJECTS.map((project) => project.category))),
];

export const EXPERIENCE = [
  {
    title: 'AI Intern',
    subtitle: 'WellDoc',
    period: 'Present',
    description:
      'Applied AI work across forecasting, agents and conversational systems in a regulated digital-health setting.\n\n• Finetuned a time-series forecasting model for CGM and weight prediction, achieving state-of-the-art results\n• Built a de-identified patient engagement insights agent using OpenClaw\n• Worked on the conversational chatbot, including retrieval and response quality',
    techStack: 'Python, Time Series Forecasting, OpenClaw, LLMs, RAG, PyTorch',
    imageUrl: '/welldoc.png',
    category: 'AI/ML',
  },
  {
    title: 'Research Intern',
    subtitle: 'Agriculture Domain Research - VIT Chennai',
    period: 'Jan. 2025 - Present',
    description:
      'Deep learning for mango disease detection, published in Frontiers in Agronomy as first author.\n\nKey responsibilities:\n• Cross-modal knowledge transfer from RGB to synthetic thermal imagery, removing the need for a thermal camera at inference time\n• CNN models for fruit disease and spongy tissue disorder detection\n• Data preprocessing, augmentation and synthetic thermal generation\n• Model optimisation and performance analysis\n• Research paper preparation and documentation',
    techStack: 'Python, TensorFlow, OpenCV, NumPy, Pandas, Matplotlib',
    imageUrl: '/vitlogo.png',
    category: 'Research & AI/ML',
    link: 'https://www.frontiersin.org/journals/agronomy/articles/10.3389/fagro.2026.1798543/full',
    publication: {
      title:
        'Cross-modal knowledge transfer for cost-effective mango disease detection using synthetic thermal imaging',
      venue: 'Frontiers in Agronomy',
      date: 'June 2026',
      authors:
        'Kakarala Sreevallabh, Kothapalli Anusha, Ayesha Shaik, Ananthakrishnan Balasundaram',
      url: 'https://www.frontiersin.org/journals/agronomy/articles/10.3389/fagro.2026.1798543/full',
    },
  },
  {
    title: 'Freelance Web Developer',
    subtitle: 'Metic Synergy',
    period: 'Dec. 2024 - Apr. 2025',
    description:
      'Developed an interactive corporate website with a custom CMS and SEO improvements.\n\nKey achievements:\n• Built the responsive corporate site from scratch\n• Implemented a custom CMS for non-technical content management\n• SEO work resulting in a 40% traffic increase\n• Integrated Firebase for real-time data\n• Mobile-first design scoring 95+ on PageSpeed',
    techStack: 'NextJS, Firebase, Tailwind CSS, SEO, CMS',
    imageUrl: '/logo.png',
    category: 'Web Development',
    link: 'https://meticsynergy.com',
  },
];

export const EDUCATION = [
  {
    title: 'VIT Chennai',
    subtitle: 'Vellore Institute of Technology, Chennai',
    period: 'Sep. 2022 - June 2027',
    description:
      'Integrated M.Tech in Software Engineering.\n\nRelevant coursework:\n• Data Structures and Algorithms\n• Machine Learning and AI\n• Operating Systems\n• Computer Networks\n• Software Engineering\n• Cloud Computing\n• Database Management Systems\n• DevOps and Deployment',
    techStack: 'DSA, ML, OS, CN, SE, Cloud Computing, DBMS, DevOps',
    imageUrl: '/images/education/vit.png',
    category: 'Integrated Master’s',
    link: 'https://chennai.vit.ac.in/',
  },
  {
    title: 'Excellencia Junior College',
    subtitle: 'Shamirpet, Hyderabad',
    period: 'June 2020 - March 2022',
    description:
      'MPC stream, focused on engineering entrance exams.\n\nKey achievements:\n• Specialised in Mathematics, Physics and Chemistry\n• JEE Main and Advanced preparation\n• Secured admission to VIT Chennai through the entrance examination',
    techStack: 'Advanced Mathematics, Physics, Chemistry',
    imageUrl: '/images/education/excellencia.png',
    category: 'Higher Secondary Education',
  },
  {
    title: 'Delhi Public School',
    subtitle: 'Nacharam, Hyderabad',
    period: 'June 2016 - March 2020',
    description:
      'Secondary education with a focus on Science and Mathematics.\n\nKey highlights:\n• Strong foundation in Mathematics and Science\n• Active participation in coding competitions\n• Leadership roles in the school tech club',
    techStack: 'Mathematics, Physics, Chemistry, Computer Science',
    imageUrl: '/images/education/dps.png',
    category: 'Secondary Education',
  },
];

/**
 * Skills are scoped to an AI engineer's stack rather than a general full-stack
 * list.
 *
 * Every icon is an SVG in /public/skills. The brand marks come from the
 * devicon set (MIT); the AI-tooling glyphs that devicon does not carry
 * (LangChain, RAG, OpenClaw, prompts, Groq, Hugging Face, FAISS, ChromaDB) are
 * drawn for this project in the same weight. SVG rather than the previous mix
 * of JPEG and PNG, which were low-resolution and shipped white backgrounds that
 * showed as pale boxes on the dark page.
 */
export const SKILL_CATEGORIES = [
  {
    title: 'Languages',
    skills: [
      { name: 'Python', logo: '/skills/python.svg' },
      { name: 'SQL', logo: '/skills/sql.svg' },
      { name: 'Bash', logo: '/skills/bash.svg' },
      { name: 'JavaScript', logo: '/skills/javascript.svg' },
    ],
  },
  {
    title: 'ML & Deep Learning',
    skills: [
      { name: 'PyTorch', logo: '/skills/pytorch.svg' },
      { name: 'TensorFlow', logo: '/skills/tensorflow.svg' },
      { name: 'Scikit-learn', logo: '/skills/scikit-learn.svg' },
      { name: 'NumPy', logo: '/skills/numpy.svg' },
      { name: 'Pandas', logo: '/skills/pandas.svg' },
      { name: 'OpenCV', logo: '/skills/opencv.svg' },
    ],
  },
  {
    title: 'LLMs & Agents',
    skills: [
      { name: 'LangChain', logo: '/skills/langchain.svg' },
      { name: 'RAG', logo: '/skills/rag.svg' },
      { name: 'OpenClaw', logo: '/skills/openclaw.svg' },
      { name: 'Prompt Engineering', logo: '/skills/prompt.svg' },
      { name: 'Groq', logo: '/skills/groq.svg' },
      { name: 'Hugging Face', logo: '/skills/huggingface.svg' },
    ],
  },
  {
    title: 'Vector & Data Stores',
    skills: [
      { name: 'FAISS', logo: '/skills/faiss.svg' },
      { name: 'ChromaDB', logo: '/skills/chromadb.svg' },
      { name: 'PostgreSQL', logo: '/skills/postgresql.svg' },
      { name: 'MySQL', logo: '/skills/mysql.svg' },
    ],
  },
  {
    title: 'MLOps & Infra',
    skills: [
      { name: 'Docker', logo: '/skills/docker.svg' },
      { name: 'AWS', logo: '/skills/aws.svg' },
      { name: 'Google Cloud', logo: '/skills/gcp.svg' },
      { name: 'Git', logo: '/skills/git.svg' },
      { name: 'Linux', logo: '/skills/linux.svg' },
    ],
  },
];
