/*
 * Content that does not change per language: names, dates, links, tools.
 * Every sentence lives in src/locales/*.json and is read with t('key').
 */

export const PROFILE = {
  name: 'George Ekramy',
  fullName: 'George Ekramy Lotfy Abdelmalak',
  email: 'georgedevv@gmail.com',
  phone: '+20 122 692 6420',
  phoneHref: '+201226926420',
  linkedin: 'https://www.linkedin.com/in/george-ekramy/',
  linkedinLabel: 'linkedin.com/in/george-ekramy',
  github: 'https://github.com/GeorgeEkramy',
  githubLabel: 'github.com/GeorgeEkramy',
  cv: '/George_Ekramy_CV.pdf',
}

export const SECTIONS = ['experience', 'education', 'projects', 'skills', 'credentials', 'contact']

export const EXPERIENCE = [
  {
    id: 'acud',
    org: 'Administrative Capital for Urban Development (ACUD)',
    place: 'place.cairo',
    start: '2026-07',
    end: null,
    featured: true,
    bullets: 2,
    stack: ['Python', 'Machine learning', 'Reinforcement learning'],
  },
  {
    id: 'qestit',
    org: 'Qestit Group',
    place: 'place.cairo',
    start: '2026-04',
    end: '2026-05',
    bullets: 2,
    stack: ['Playwright', 'Selenium', 'Appium', 'WebdriverIO', 'JMeter', 'Allure', 'Burp Suite', 'Page Object Model'],
  },
  {
    id: 'concentrix',
    org: 'Concentrix',
    place: 'place.giza',
    start: '2025-07',
    end: '2025-10',
    bullets: 3,
    stack: [],
  },
]

export const EDUCATION = [
  {
    id: 'bsc',
    degreeKey: 'edu.degree',
    school: 'University of London (EUE)',
    place: 'place.cairo',
    start: '2024-10',
    end: '2028-09',
    coursework: [
      'Programming I & II',
      'Data Structures',
      'Algorithms',
      'OOP',
      'Software Design',
    ],
  },
  {
    id: 'stem',
    degreeKey: 'edu.highschool',
    school: 'The Red Sea STEM School',
    place: 'place.hurghada',
    start: '2021-10',
    end: '2024-08',
    noteKey: 'edu.highschoolNote',
  },
]

export const PROJECTS = [
  {
    id: 'visualizer',
    kind: 'web',
    title: '3D Audio Visualiser',
    context: 'University of London · CM1010',
    start: '2026-04',
    end: '2026-09',
    featured: true,
    bullets: 2,
    stack: ['Web Audio API', 'WebGL', 'p5.js', 'ES6+'],
    demo: 'https://cm1010-music-visualizer.vercel.app',
    demoLabel: 'cm1010-music-visualizer.vercel.app',
  },
  {
    id: 'platformer',
    kind: 'web',
    title: 'Rick & Morty Platformer',
    context: 'University of London · CM1005',
    start: '2025-10',
    end: '2026-02',
    bullets: 2,
    stack: ['JavaScript', 'p5.js', 'OOP'],
    demo: 'https://cm-1005-game-project-rick-and-morty.vercel.app',
    demoLabel: 'cm-1005-game-project-rick-and-morty.vercel.app',
  },
  {
    id: 'hearing',
    kind: 'hardware',
    title: 'Assistive Hearing Device',
    context: 'Red Sea STEM',
    team: 3,
    start: '2023-10',
    end: '2023-12',
    bullets: 2,
    stack: ['ESP32', 'MAX4466', 'Bluetooth'],
  },
  {
    id: 'arduino',
    kind: 'hardware',
    title: 'Smart Irrigation System',
    context: 'Red Sea STEM',
    course: 'Arduino',
    start: '2023-02',
    end: '2023-05',
    bullets: 2,
    stack: ['Arduino Uno', 'Soil moisture sensor', 'LDR', 'Relay'],
  },
  {
    id: 'water',
    kind: 'science',
    title: 'Multi-Stage Water Filtration',
    context: 'Red Sea STEM',
    team: 4,
    start: '2022-09',
    end: '2022-12',
    bullets: 2,
    stack: ['Activated charcoal', 'Cation resin', 'pH control'],
  },
]

export const SKILL_GROUPS = [
  {
    id: 'ai',
    label: 'skills.ai',
    items: [
      { k: 'sk.supervised' },
      { k: 'sk.unsupervised' },
      { k: 'sk.neural' },
      { k: 'sk.rl' },
      { k: 'sk.recsys' },
      { k: 'sk.features' },
      { k: 'sk.preprocess' },
      { k: 'sk.selection' },
      { n: 'scikit-learn' },
      { n: 'TensorFlow' },
      { n: 'NumPy' },
    ],
  },
  {
    id: 'code',
    label: 'skills.code',
    items: [{ n: 'Python' }, { n: 'JavaScript' }, { n: 'TypeScript' }, { n: 'Java' }, { n: 'C++' }, { n: 'SQL' }, { n: 'HTML / CSS' }],
  },
  {
    id: 'web',
    label: 'skills.web',
    items: [{ n: 'Web Audio API' }, { n: 'WebGL' }, { n: 'p5.js' }, { n: 'Canvas 2D' }, { n: 'Node.js' }],
  },
  {
    id: 'tools',
    label: 'skills.tools',
    items: [
      { n: 'Git & GitHub' },
      { n: 'VS Code' },
      { n: 'IntelliJ IDEA' },
      { n: 'Android Studio' },
      { n: 'Arduino' },
      { n: 'ESP32' },
      { n: 'Playwright' },
      { n: 'Selenium' },
      { n: 'Appium' },
      { n: 'WebdriverIO' },
      { n: 'JMeter' },
      { n: 'Burp Suite' },
      { n: 'Allure' },
      { n: 'Page Object Model' },
    ],
  },
]

export const CERTIFICATIONS = [
  { name: 'HCIA-AI V4.0', issuer: 'Huawei', date: '2026-09', ai: true },
  { name: 'Machine Learning Specialization', issuer: 'Stanford Online / DeepLearning.AI', date: '2026-05', ai: true },
  { name: 'Claude Code in Action', issuer: 'Anthropic', date: '2026-03' },
  { name: 'SAP Dual Study Program', issuer: 'SAP', date: '2026-01' },
  { name: 'McKinsey Forward Program', issuer: 'McKinsey & Company', date: '2025-12' },
  { name: 'GitHub Foundations', issuer: 'DataCamp', date: '2025-11' },
  { name: '1 Million Prompters', issuer: 'Dubai Future Foundation', date: '2025-09', ai: true },
]

export const EXTRAS = [
  { id: 'ieee', org: 'IEEE HTI Student Branch', start: '2022-12', end: '2023-10' },
  { id: 'mars', org: 'Live In Mars, Red Sea STEM', start: '2022-08', end: '2023-08' },
  { id: 'tedx', org: 'TEDx Youth MC International School', start: '2022-03', end: '2022-06' },
]

export const SPOKEN = [
  { code: 'ar', level: 'langs.native' },
  { code: 'en', level: 'langs.professional' },
  { code: 'de', level: 'langs.basic' },
  { code: 'fr', level: 'langs.basic' },
]

