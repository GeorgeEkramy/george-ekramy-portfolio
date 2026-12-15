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
 *   - Text is quoted as written in the CV (bullets unjoined, no edits). The source is
 *     English, so a quoted passage stays English and the panel labels it.
 *   - `doc: 'long'` marks what the two-page CV leaves out but the long edition says: the
 *     beam, the hydrogen experiment, the video work, the soft skills, the interests. Those
 *     passages are never shown on the page and never part of an overview; they surface only
 *     when a question actually asks for them.
 *   - Chunks are one claim each: retrieval over short chunks beats retrieval over a page.
 *   - sections/entities are lowercase ids used by entities.js to narrow a search.
 *   - tests/chat.test.js and tests/coverage.test.js assert these quotes are still reachable,
 *     so an edited CV cannot silently leave a stale quote behind.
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

  /* ---------------------- the full CV, not the two-page one ---------------------- */
  /* Hidden by default: none of these are rendered on the page. They answer a specific
     question and are labelled "CV · detail" instead of a page number, because they come
     from the long edition rather than the PDF the page links to. */

  {
    id: 'profile-motivation',
    doc: 'long',
    tags: [],
    section: 'summary',
    entities: [],
    text: 'A dedicated and enthusiastic student with a profound love for learning, particularly in the realms of electronics and programming. Driven by a passion for technology, I aspire to become a successful programmer, using my skills to effect positive change within both my community and the world at large.',
  },
  {
    id: 'stem-school',
    doc: 'long',
    tags: [],
    section: 'education',
    entities: ['stem'],
    text: 'As a student at the Red Sea STEM school, I delved into the realms of science, technology, engineering, and mathematics, immersing myself in a rich educational environment. This unique institution brought together students from various regions across Egypt, each with distinct mindsets and cultural backgrounds stemming from the diverse locations such as from Alexandria to Luxor. Additionally, navigating this diverse environment also improved my leadership skills.',
  },
  {
    id: 'concentrix-service',
    doc: 'long',
    tags: [],
    section: 'experience',
    entities: ['concentrix'],
    text: 'During my time at Concentrix, I provided customer service support for a leading international brand, where I learned how to handle customers with empathy, professionalism, and patience—especially during challenging interactions. This experience taught me the importance of clear communication, problem-solving under pressure, and teamwork. It helped me understand how much words can influence people and how choosing them wisely can make a real difference in resolving issues and ensuring customer satisfaction.',
  },
  {
    id: 'climate-olympiad',
    doc: 'long',
    tags: [],
    section: 'extras',
    entities: [],
    text: 'Engaged in the Climate Science Olympiad driven by an eager dedication to safeguarding our planet from the dangers of global warming. Motivated by a profound love for the environment and an enthusiastic desire to secure a better future for all, I actively participated in this initiative.',
  },
  {
    id: 'experimental-digital',
    doc: 'long',
    label: 'Experimental Digital Summer Program',
    tags: [],
    section: 'extras',
    entities: [],
    text: 'This experience not only provided exposure to diverse cultures and individuals but also served as a valuable opportunity to enhance English language skills, particularly in speaking and listening. Building on the cultural adaptability instilled at STEM, this program further enriched my ability to accept and embrace various cultures and religions.',
  },
  {
    id: 'brooks-brainery',
    doc: 'long',
    label: 'Brooks Brainery',
    tags: [],
    section: 'extras',
    entities: [],
    text: 'I enrolled in courses such as Art of Graphing, Engineering Design 2, Intro to Java, Intro to Python 2, and Kinematics.',
  },
  {
    id: 'math-olympiad',
    doc: 'long',
    tags: [],
    section: 'extras',
    entities: [],
    text: 'Participated in Math Olympiads out of a genuine passion for mathematics and a desire to continually enhance my skills, recognizing its significance in my aspiration to pursue computer science at university and excel as a programmer with strong problem-solving abilities.',
  },
  {
    id: 'beam',
    doc: 'long',
    label: 'Beam · Egypt Grand Challenge',
    tags: [],
    section: 'projects',
    entities: [],
    text: 'We were instructed to construct a beam under specific conditions: using small pieces no larger than 3x3cm, avoiding materials like cement, concrete, and steel, and incorporating organic elements for environmental sustainability and recycling. To meet these criteria, we opted for wood, using its strength and versatility in small segments. Employing a hollow square structure, we assembled the pieces using yellow wood glue and reinforced the beam with a 3mm epoxy resin layer for added strength. Ultimately, our completed beam successfully resisted a weight of 500 KG before reaching its breaking point.',
  },
  {
    id: 'make-energy',
    doc: 'long',
    label: 'Make Energy',
    tags: [],
    section: 'projects',
    entities: [],
    text: 'In a semester project focused on expanding energy sources through recycling, we devised a method to generate power using recycled materials. Our approach involved utilizing plastic with a catalyst, which was subjected to microwave treatment to extract hydrogen—a useful fuel source.',
  },
  {
    id: 'water-stages',
    doc: 'long',
    tags: [],
    section: 'projects',
    entities: ['water'],
    text: 'Through meticulous filtration steps, such as employing filter paper for particle removal, utilizing cation resin for water softening, adjusting pH levels with natural agents like lemon, and employing sand and activated charcoal for odor and toxin removal, we successfully achieved our goal of generating water suitable for household chores and personal hygiene.',
  },
  {
    id: 'arduino-sensors',
    doc: 'long',
    tags: [],
    section: 'projects',
    entities: ['arduino'],
    text: 'Equipped with soil moisture and LDR sensors, water pumps, mineral solutions, UV lights (represented by red and blue lights), and an Arduino Uno, we developed a system that responded to environmental cues. When soil moisture levels fell below 70%, the system activated the water pump to irrigate the plants with mineral-enriched water. Additionally, utilizing the LDR sensor, the system detected decreasing sunlight and triggered the UV lights to simulate sunlight during periods of low natural light, thereby enhancing the photosynthesis process and promoting plant growth.',
  },
  {
    id: 'hearing-tradeoff',
    doc: 'long',
    tags: [],
    section: 'projects',
    entities: ['hearing'],
    text: 'Although a Raspberry Pi could have enhanced our project, budgetary constraints dictated our choice to stick with ESP32. Despite limitations, our project represented a significant step towards addressing public health issues and assisting individuals with disabilities in our community.',
  },
  {
    id: 'coralangian',
    doc: 'long',
    label: 'Giant Coralangian',
    tags: [],
    section: 'projects',
    entities: [],
    text: 'I led and completed an extensive video editing project for my choir\'s show, aligning with a perfect marketing strategy. This effort included capturing videos, performing as a choir member, and overseeing the entire post-production process. I managed tasks ranging from video editing to motion graphics, ensuring a polished and visually convincing final product. The success of our marketing strategy was clear, with the high demand for tickets, leading to sold-out show tickets as eager audiences took tickets that were quickly sold out.',
  },
  {
    id: 'relativity-video',
    doc: 'long',
    tags: [],
    section: 'projects',
    entities: [],
    text: 'I was tasked with video editing a complex concept related to time relativity theory, aiming to present it in the clearest possible manner. The process involved meticulous work in video editing, motion graphics, and sound editing. I seamlessly combined two videos to create the illusion of one person engaging in a conversation with themselves. Additionally, I dedicated time to color editing to ensure optimal brightness and vibrant colors, creating an engaging and visually appealing video.',
  },
  {
    id: 'lion-lamb',
    doc: 'long',
    label: 'Lion & Lamb',
    tags: [],
    section: 'projects',
    entities: [],
    text: 'The choir provided three camera shots, strategically positioned on the left, center, and right, to keep the audience engaged. To enhance the viewer\'s experience, I incorporated subtitles, allowing them to focus on both the enchanting vocals and meaningful lyrics. Additionally, I added a subtle motion element at the beginning of the video to captivate the audience from the start.',
  },
  {
    id: 'soft-leadership',
    doc: 'long',
    tags: [],
    section: 'skills',
    entities: [],
    text: 'At STEM school, I developed leadership abilities through team projects and presentations, learning to steer efforts effectively. This experience taught me how to lead and coordinate teams towards shared objectives, ensuring focused efforts are directed appropriately.',
  },
  {
    id: 'soft-presentation',
    doc: 'long',
    tags: [],
    section: 'skills',
    entities: [],
    text: 'At STEM school, students are responsible for presenting and explaining scientific concepts in class. We conduct research using online resources and references to ensure accuracy. Teachers provide guidance by correcting any errors and fostering an environment where students actively participate in presenting accurate scientific information. This experience has honed my presentation skills, allowing me to effectively communicate complex ideas with clarity and precision.',
  },
  {
    id: 'soft-pressure',
    doc: 'long',
    tags: [],
    section: 'skills',
    entities: [],
    text: 'I have developed the ability to work efficiently under pressure through my experience with capstone projects and school presentations. Meeting tight deadlines, managing multiple tasks, and delivering high-quality work in demanding situations have strengthened my problem-solving skills and adaptability. I thrive in challenging environments where critical thinking and time management are essential.',
  },
  {
    id: 'soft-embedded',
    doc: 'long',
    tags: [],
    section: 'skills',
    entities: [],
    text: 'I have strong embedded systems skills, gained through hands-on experience in multiple capstone projects using Arduino UNO and ESP32. One of my key projects was an automated irrigation system, which optimized water usage based on soil moisture levels, enhancing efficiency in agriculture. I also worked on smart home automation, integrating sensors and microcontrollers to control lighting and appliances remotely. These projects allowed me to develop expertise in microcontroller programming, sensor integration, circuit design, and real-time data processing, strengthening my problem-solving abilities in embedded technology.',
  },
  {
    id: 'soft-sound',
    doc: 'long',
    tags: [],
    section: 'skills',
    entities: [],
    text: 'I actively supported the sound system team during numerous church events, acquiring a diverse set of skills in mixer operation, sound theory, and equipment types.',
  },
  {
    id: 'soft-teamwork',
    doc: 'long',
    tags: [],
    section: 'skills',
    entities: [],
    text: 'At STEM school, I gained valuable teamwork skills as collaboration was central to our projects. I learned to effectively manage group dynamics, striving for optimal efficiency without sacrificing quality. This experience equipped me to work seamlessly within teams, delivering high-quality outcomes in a time-effective manner.',
  },
  {
    id: 'soft-adaptation',
    doc: 'long',
    tags: [],
    section: 'skills',
    entities: [],
    text: 'Working on capstone projects, I learned to communicate effectively with diverse teammates and craftsmen. My presentation experience further highlights my ability to work seamlessly with teams for successful outcomes.',
  },
  {
    id: 'soft-video',
    doc: 'long',
    tags: [],
    section: 'skills',
    entities: [],
    text: 'I took on a leadership role within the video editing team in my church choir team, leading the video editing efforts. I not only edited videos to promote our performances but also provided guidance and training to team members, sharing my expertise with adobe premiere pro to enhance our collective skills and productivity.',
  },
  {
    id: 'soft-programming',
    doc: 'long',
    tags: [],
    section: 'skills',
    entities: [],
    text: 'I acquired programming skills using the C++ language due to its comprehensive coverage of fundamental programming concepts. This choice enables a smooth transition to other languages if necessary. Additionally, I applied C++ in problem-solving scenarios, enhancing my understanding of core programming principles.',
  },
  {
    id: 'soft-office',
    doc: 'long',
    tags: [],
    section: 'skills',
    entities: [],
    text: 'I am proficient in Microsoft Office, as it is an essential tool in both academic and professional life. I can efficiently work with Word for document creation, and PowerPoint for presentations, ensuring productivity and organization in various tasks.',
  },
  {
    id: 'interest-reading',
    doc: 'long',
    tags: [],
    section: 'about',
    entities: ['interests'],
    text: 'I believe that books are the foundation of knowledge, as they capture the original insights of intelligent minds before being simplified into courses or videos. For me, reading is the best way to access information directly from the source, free from manipulation or oversimplification. I enjoy learning through books and references, as they provide a deep and authentic understanding of any subject.',
  },
  {
    id: 'interest-technology',
    doc: 'long',
    tags: [],
    section: 'about',
    entities: ['interests'],
    text: 'I have always been passionate about technology and computers, with a natural curiosity for how things work. From a young age, I enjoyed exploring devices, and at just four years old, I successfully fixed a phone, sparking my interest in troubleshooting and problem-solving. This passion has grown over the years, and I continuously seek to expand my knowledge by exploring new technologies in my free time.',
  },
  {
    id: 'interest-gym',
    doc: 'long',
    tags: [],
    section: 'about',
    entities: ['interests'],
    text: 'I believe that a strong mind thrives in a healthy body, which is why I prioritize fitness and make time for the gym. Staying active helps me maintain my physical health, boost my energy levels, and enhance my productivity in both learning and daily life.',
  },
  {
    id: 'interest-learning',
    doc: 'long',
    tags: [],
    section: 'about',
    entities: ['interests'],
    text: 'I have a relentless drive for learning and self-improvement, always seeking knowledge from various sources. Whether through online resources, hands-on experience, or independent research, I continuously explore new concepts and technologies. I believe that every moment presents an opportunity to learn, and I never stop searching for ways to expand my understanding and refine my skills.',
  },
  {
    id: 'ieee-sessions',
    doc: 'long',
    tags: [],
    section: 'extras',
    entities: ['ieee'],
    text: 'As an active member of the IEEE HTI Computer Science Committee, I dedicated myself to advancing my programming skills through consistent C++ sessions held every Thursday and Friday. These sessions provided invaluable opportunities to practice competitive programming on platforms like Codeforces, promoting a deep understanding of key concepts.',
  },
]

/**
 * What one passage is indexed as: its own words, plus the label and topic tags that let a
 * question find it without repeating those words. The quoted text stays the passage itself.
 */
export function cvIndexText(chunk) {
  return [chunk.label, chunk.text, ...(chunk.tags || [])].filter(Boolean).join(' ')
}

/** The searchable corpus: one document per passage. */
export function cvIndex() {
  return CV_CHUNKS.map((chunk) => ({ id: chunk.id, text: cvIndexText(chunk) }))
}

/** The topic-only view of the corpus: what a passage is about, not what it says. */
export function cvTagIndex() {
  return CV_CHUNKS.map((chunk) => ({ id: chunk.id, text: (chunk.tags || []).join(' ') }))
}
