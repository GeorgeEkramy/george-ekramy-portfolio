/*
 * The extra layer: the CV text itself.
 *
 * The page is a summary; the PDF a recruiter downloads carries the detail that never made
 * it onto the page - the file-upload vulnerability at Qestit, the handling-time numbers at
 * Concentrix, the audio signal chain, the Codeforces practice. The assistant quotes those
 * passages instead of paraphrasing them, because a paraphrase could drift from the document
 * it claims to describe.
 *
 * Rules for this file:
 *   - Text is quoted as written in public/George_Ekramy_CV.pdf (bullets unjoined, no edits).
 *     The source is English, so a quoted passage stays English and the panel labels it.
 *   - Chunks are one claim each: retrieval over short chunks beats retrieval over a page.
 *   - sections/entities are lowercase ids used by entities.js to narrow a search.
 *   - tests/assistant.test.js asserts the numbers and findings still appear here, so an
 *     edited CV cannot silently leave a stale quote behind.
 */

export const CV_PAGES = 2

export const CV_CHUNKS = [
  {
    id: 'summary',
    tags: ['summary', 'overview', 'profile', 'about', 'bio', 'career', 'objective'],
    page: 1,
    section: 'summary',
    entities: [],
    text: 'Computer and Artificial Intelligence undergraduate at the University of London (graduating 2028). Completed the Stanford / DeepLearning.AI Machine Learning Specialization, applied machine learning during an AI internship at ACUD, and uncovered a critical file upload vulnerability in a live application during a software testing internship at Qestit Group. Engineered a real-time 3D audio visualiser with a custom Web Audio engine in pure JavaScript and WebGL. Targeting technology internships in AI, machine learning and software engineering.',
  },
  {
    id: 'acud-training',
    tags: ['machine learning', 'data', 'preprocessing', 'features', 'training', 'smart city', 'models', 'ai'],
    page: 1,
    section: 'experience',
    entities: ['acud'],
    text: 'Completed machine learning training inside the AI team that builds smart-city solutions for projects in Egypt and abroad. Applied machine learning workflows end to end: preprocessed and analyzed raw data, then selected features and targets for model training.',
  },
  {
    id: 'acud-robot',
    tags: ['robot', 'reinforcement learning', 'rl', 'tour guide', 'dialects', 'arabic', 'routes', 'production'],
    page: 1,
    section: 'experience',
    entities: ['acud'],
    text: 'Examined a reinforcement learning system in production: a multilingual tour-guide robot, the only one of its kind in Egypt, that speaks several dialects including Egyptian Arabic and learns internal routes and measurements.',
  },
  {
    id: 'qestit-testing',
    tags: ['testing', 'qa', 'playwright', 'selenium', 'appium', 'webdriverio', 'jmeter', 'allure', 'automation', 'load', 'stress', 'endurance', 'android'],
    page: 1,
    section: 'experience',
    entities: ['qestit'],
    text: 'Designed and executed manual test scenarios and test cases for a live test management platform. Built end-to-end automation suites in Playwright (JavaScript/TypeScript) and Selenium (Java) with the Page Object Model, and integrated Allure reporting. Automated Android tests with Appium and WebdriverIO, and extracted UI elements with Appium Inspector. Ran load, stress and endurance tests with JMeter.',
  },
  {
    id: 'qestit-security',
    tags: ['security', 'vulnerability', 'vulnerabilities', 'xss', 'injection', 'burp', 'pentest', 'penetration', 'upload', 'audit', 'owasp', 'exploit'],
    page: 1,
    section: 'experience',
    entities: ['qestit'],
    text: 'Reviewed source code and tested with Burp Suite; identified XSS and code injection vectors and a critical file upload vulnerability with zero input validation in a live application.',
  },
  {
    id: 'concentrix-kpi',
    tags: ['kpi', 'kpis', 'metrics', 'aht', 'average handling time', 'performance', 'target', 'customer service', 'ranking'],
    page: 1,
    section: 'experience',
    entities: ['concentrix'],
    text: 'Ranked #1 in KPIs in the first month and held top performance through every following month. Cut Average Handling Time from about 600 s to 500 s within three months, against a 750 s team target.',
  },
  {
    id: 'concentrix-process',
    tags: ['bottleneck', 'process', 'workflow', 'resolution', 'communication', 'improvement', 'teams'],
    page: 1,
    section: 'experience',
    entities: ['concentrix'],
    text: 'Traced a cross-team workflow bottleneck and introduced a communication fix that shortened inquiry resolution from several months to a few days.',
  },
  {
    id: 'visualizer-engine',
    tags: ['visualizer', 'audio', 'equalizer', 'equaliser', 'eq', 'filter', 'biquad', 'gain', 'volume', 'signal chain', 'dsp', 'faders', 'drive'],
    page: 1,
    section: 'projects',
    entities: ['visualizer'],
    text: 'Assembled a full signal chain: input gain, high and low pass biquad filters, an eight-band graphic equalizer with Q and gain values from the Audio EQ Cookbook, drive and master volume; mapped faders exponentially so octaves spread evenly.',
  },
  {
    id: 'visualizer-scenes',
    tags: ['visualizations', 'visualisations', 'shaders', 'webgl', 'perlin', 'noise', 'spectrogram', 'joyplot', 'ridgeline', 'scenes', 'graphics', 'sphere'],
    page: 1,
    section: 'projects',
    entities: ['visualizer'],
    text: 'Built ten interactive visualizations, including an audio-reactive Perlin noise terrain mesh, a noise-deformed sphere, ridgeline joyplots and spectrograms. No external visualizer libraries were used: JavaScript ES6+, p5.js, native WebGL and the Web Audio API.',
  },
  {
    id: 'visualizer-audio',
    tags: ['beat', 'detection', 'microphone', 'recording', 'wav', 'export', 'particles', 'performance', 'optimization', 'drag', 'drop'],
    page: 1,
    section: 'projects',
    entities: ['visualizer'],
    text: 'Implemented statistical beat detection with a rolling one-second energy buffer and a variance-adjusted threshold, triggering Fibonacci-sphere particle explosions with velocity clamping. Optimized for low-spec hardware with lazy WebGL context creation and direct depth buffer control; added drag and drop loading, live microphone recording with client-side WAV export, and canvas-drawn transport and equalizer panels.',
  },
  {
    id: 'platformer-physics',
    tags: ['game', 'physics', 'gravity', 'collision', 'jump', 'enemy', 'oop', 'architecture', 'procedural', 'assets'],
    page: 1,
    section: 'projects',
    entities: ['platformer'],
    text: 'Developed a playable browser platformer in JavaScript and p5.js with every visual rendered programmatically and zero image assets. Implemented a custom physics engine with gravity, velocity-based movement, jump arcs and collision detection. Structured the code as a modular multi-file OOP architecture covering player logic, enemy AI, platform generation and game state.',
  },
  {
    id: 'hearing-firmware',
    tags: ['esp32', 'microphone', 'bluetooth', 'frequency', 'noise cancellation', 'hardware', 'team', 'leadership', 'capstone'],
    page: 1,
    section: 'projects',
    entities: ['hearing'],
    text: 'Led a 3-member team that identified a hearing-access problem for semi-deaf individuals and solved it with an ESP32 microcontroller and MAX4466 microphone streaming amplified sound to Bluetooth headphones. Applied frequency gating to isolate human voice frequencies, achieving passive noise cancellation within hardware constraints. Settled design disagreements by laying out the pros and cons of every option.',
  },
  {
    id: 'water-chemistry',
    tags: ['water', 'filtration', 'charcoal', 'resin', 'ph', 'chemistry', 'research', 'team', 'capstone'],
    page: 2,
    section: 'projects',
    entities: ['water'],
    text: 'Coordinated a 4-member team to build a multi-stage filtration system (filter paper, cation resin, pH agents, activated charcoal) that produces household-safe water. Resolved technical disagreements by comparing the pros and cons of each design option before committing to a decision.',
  },
  {
    id: 'ieee-codeforces',
    tags: ['ieee', 'codeforces', 'competitive programming', 'algorithms', 'c++', 'committee', 'practice'],
    page: 2,
    section: 'extras',
    entities: ['ieee'],
    text: 'Ranked top performer in the Computer Science Committee of the IEEE HTI Student Branch through competitive programming practice on Codeforces (C++).',
  },
  {
    id: 'mars-entry',
    tags: ['mars', 'event', 'entry', 'tickets', 'system', 'leadership', 'mentoring', 'it'],
    page: 2,
    section: 'extras',
    entities: ['mars'],
    text: 'Head of IT Committee at Live In Mars: designed an event entry management system that protected ticket integrity, and mentored team members through the implementation.',
  },
  {
    id: 'tedx-event',
    tags: ['tedx', 'event', 'registration', 'support', 'enigma'],
    page: 2,
    section: 'extras',
    entities: ['tedx'],
    text: 'Technical Support Member at TEDx Youth MC International School: resolved on-site registration and laptop issues at the "Behind the Enigma" event.',
  },
  {
    id: 'skills-ml',
    tags: ['machine learning', 'supervised', 'unsupervised', 'kmeans', 'anomaly', 'recommender', 'scikit-learn', 'tensorflow', 'numpy', 'regression', 'neural'],
    page: 2,
    section: 'skills',
    entities: [],
    text: 'AI and Machine Learning: supervised learning (linear and logistic regression, neural networks, decision trees), unsupervised learning (K-Means, anomaly detection), recommender systems, reinforcement learning, data preprocessing, feature selection, NumPy, scikit-learn, TensorFlow.',
  },
  {
    id: 'cert-ml',
    tags: ['certificate', 'certification', 'stanford', 'deeplearning', 'andrew ng', 'huawei', 'hcia', 'specialization'],
    page: 2,
    section: 'credentials',
    entities: ['huawei', 'ml-specialization'],
    text: 'Machine Learning Specialization (3 courses), Stanford Online / DeepLearning.AI, taught by Andrew Ng, May 2026. HCIA-AI V4.0, Huawei, Sep 2026.',
  },
]
