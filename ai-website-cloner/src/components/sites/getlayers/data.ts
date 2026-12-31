export type CardItem = {
  title: string;
  category: string;
  href: string;
  likes?: number;
  isNew?: boolean;
  free?: boolean;
  figma?: boolean;
};

export const SOURCE = "https://www.getlayers.ai";

const asset = (p: string) => `/sites/getlayers/${p}`;

export type Shelf = {
  id: string;
  eyebrow: string;
  title: string;
  allLabel: string;
  allHref: string;
  exploreLabel: string;
  showLikes: boolean;
  items: (CardItem & { img: string })[];
};

const templates: CardItem[] = [
  { title: "Christmas", category: "landing page", href: "/layer/christmas", likes: 2, isNew: true, free: true, figma: true },
  { title: "Relay", category: "SaaS", href: "/layer/relay", likes: 411, figma: true },
  { title: "Kova", category: "E-commerce", href: "/layer/kova", likes: 405, figma: true },
  { title: "Lumière", category: "E-commerce", href: "/layer/lumi-re", likes: 379, figma: true },
  { title: "Hale & Hone", category: "Fashion / Beauty", href: "/layer/hale-hone", likes: 365, figma: true },
  { title: "AI Studio", category: "AI / Tech", href: "/layer/ai-studio", likes: 359 },
  { title: "Kelder", category: "Fintech", href: "/layer/kelder", likes: 347, figma: true },
  { title: "Fathom", category: "Logistics", href: "/layer/fathom", likes: 343, figma: true },
  { title: "Leeward", category: "Energy", href: "/layer/leeward", likes: 327, figma: true },
  { title: "Nocturne", category: "Agency / Studio", href: "/layer/nocturne", likes: 320, figma: true },
  { title: "Brewns", category: "Hospitality / Travel", href: "/layer/brewns", likes: 316, figma: true },
  { title: "Artefakt", category: "E-commerce", href: "/layer/artefakt", likes: 312, figma: true },
];

const templateFiles = [
  "christmas-d39e6dcf04", "relay-4ee0729d77", "kova-218d52b5e6", "lumi-re-9893947dfd",
  "hale-hone-31b1c06620", "ai-studio", "kelder-16e7bb63f4", "fathom-a8c2405830",
  "leeward-42f6578e8a", "nocturne-e9048ee6d5", "brewns-b9f02b6657", "artefakt-5f7a0c9962",
];

const sections: CardItem[] = [
  { title: "Mirror Hall", category: "Carousel", href: "/layer/mirror-hall", likes: 184 },
  { title: "Cards Cascade", category: "Cards", href: "/layer/cards-cascade", likes: 124 },
  { title: "Curve Reel", category: "Products", href: "/layer/curve-reel", likes: 113, figma: true },
  { title: "Slider Slipstream", category: "Carousel", href: "/layer/slider-slipstream", likes: 94 },
  { title: "Numeral Steps", category: "Process / Roadmap", href: "/layer/numeral-steps", likes: 83, figma: true },
  { title: "Segment Stack", category: "Features", href: "/layer/segment-stack", likes: 82, figma: true },
  { title: "Blueprint Tabs", category: "Features", href: "/layer/blueprint-tabs", likes: 81, figma: true },
  { title: "Carousel Spotlight", category: "Carousel", href: "/layer/carousel-spotlight", likes: 81 },
  { title: "Cards Almanac", category: "Cards", href: "/layer/cards-almanac", likes: 80 },
  { title: "Era Dial", category: "Process / Roadmap", href: "/layer/era-dial", likes: 79, figma: true },
  { title: "Headline Gallery", category: "Showcase", href: "/layer/headline-gallery", likes: 77 },
  { title: "Carousel Under The Radar", category: "Carousel", href: "/layer/carousel-under-the-radar", likes: 77 },
];

const sectionFiles = [
  "mirror-hall", "cards-cascade", "curve-reel-3dce10a7d9", "slider-slipstream",
  "numeral-steps-36a4546c6f", "segment-stack-f361993d18", "blueprint-tabs-6f6ae48458",
  "carousel-spotlight", "cards-almanac", "era-dial-e9baadeeed", "headline-gallery-e78b915c1f",
  "carousel-under-the-radar",
];

const scenes: CardItem[] = [
  { title: "Tunnel Gallery", category: "Vortex & Tunnel", href: "/layer/tunnel-gallery", likes: 155 },
  { title: "Token Ring", category: "3D Element", href: "/layer/token-ring", likes: 155 },
  { title: "Obsidian Rift", category: "3D Element", href: "/layer/obsidian-rift", likes: 154 },
  { title: "Shop Sign", category: "3D Element", href: "/layer/shop-sign", likes: 153 },
  { title: "Voxel Cube", category: "3D Element", href: "/layer/voxel-cube", likes: 153 },
  { title: "Mossy Rocks", category: "3D Element", href: "/layer/mossy-rocks", likes: 152 },
  { title: "Neural Cathedral", category: "3D Element", href: "/layer/neural-cathedral", likes: 151 },
  { title: "Glow City", category: "3D Element", href: "/layer/glow-city", likes: 150 },
  { title: "Candle Jar", category: "3D Element", href: "/layer/candle-jar", likes: 149 },
  { title: "Bioluminescent Bay", category: "Waves & Terrain", href: "/layer/bioluminescent-bay", likes: 149 },
  { title: "Aperture Iris", category: "3D Element", href: "/layer/aperture-iris", likes: 148 },
  { title: "Cassette Tape", category: "3D Element", href: "/layer/cassette-tape", likes: 148 },
];

const sceneFiles = [
  "tunnel-gallery-9581e0b975", "token-ring-380c9f0d90", "obsidian-rift-8bb4e5656c",
  "shop-sign-631b50c9a4", "voxel-cube-87a9b931e0", "mossy-rocks-3653f37a8e",
  "neural-cathedral-8e381928e0", "glow-city-f53bd7917f", "candle-jar-a75cba1546",
  "bioluminescent-bay-f2f8d11d8b", "aperture-iris-4783f2d5f3", "cassette-tape-034bd3c639",
];

const gradients: CardItem[] = [
  { title: "Tress", category: "Default", href: "/layer/tress", likes: 41 },
  { title: "Tombac", category: "Default", href: "/layer/tombac", likes: 39 },
  { title: "Strigil", category: "Default", href: "/layer/strigil", likes: 39 },
  { title: "Serigraph", category: "Default", href: "/layer/serigraph", likes: 37 },
  { title: "Quicksilver", category: "Default", href: "/layer/quicksilver", likes: 36 },
  { title: "Raking", category: "Default", href: "/layer/raking", likes: 36 },
  { title: "Pharos", category: "Default", href: "/layer/pharos", likes: 35 },
  { title: "Planckian", category: "Default", href: "/layer/planckian", likes: 34 },
  { title: "Occultation", category: "Default", href: "/layer/occultation", likes: 32 },
  { title: "Laminar", category: "Default", href: "/layer/laminar", likes: 31 },
  { title: "Komorebi", category: "Default", href: "/layer/komorebi", likes: 31 },
  { title: "Fetch", category: "Default", href: "/layer/fetch", likes: 30 },
];

const gradientFiles = [
  "tress", "tombac", "strigil", "serigraph", "quicksilver", "raking-83dff4a536",
  "pharos", "planckian-35aedb233d", "occultation-4963c3ba12", "laminar", "komorebi",
  "fetch-a9e593e101",
];

const backgrounds: CardItem[] = [
  { title: "Violet Bloom Cap", category: "Character", href: "/layer/violet-bloom-cap", likes: 158 },
  { title: "Midnight Iridescent Silk", category: "Abstract / Glass", href: "/layer/midnight-iridescent-silk", likes: 153 },
  { title: "Lilac Crystal Moon", category: "Cosmic / Space", href: "/layer/lilac-crystal-moon", likes: 152 },
  { title: "Retro Computer Flowers", category: "Product / Object", href: "/layer/retro-computer-flowers", likes: 151 },
  { title: "Rose Blue Grain Blobs", category: "Abstract / Glass", href: "/layer/rose-blue-grain-blobs", likes: 150 },
  { title: "Rust Charcoal Swirl", category: "Abstract / Glass", href: "/layer/rust-charcoal-swirl", likes: 150 },
  { title: "Pastel Dream City", category: "Character", href: "/layer/pastel-dream-city", likes: 150 },
  { title: "Lilac Mushroom Clocks", category: "Landscape / Nature", href: "/layer/lilac-mushroom-clocks", likes: 150 },
  { title: "Pastel Sphere Wedge", category: "Product / Object", href: "/layer/pastel-sphere-wedge", likes: 149 },
  { title: "Green Inkblot Symmetry", category: "Abstract / Glass", href: "/layer/green-inkblot-symmetry", likes: 149 },
  { title: "Green Glass Pebbles", category: "Abstract / Glass", href: "/layer/green-glass-pebbles", likes: 149 },
  { title: "Zen Arch Waterfall", category: "Landscape / Nature", href: "/layer/zen-arch-waterfall", likes: 149 },
];

const backgroundFiles = [
  "violet-bloom-cap-657e222e77", "midnight-iridescent-silk-e65eb78198",
  "lilac-crystal-moon-8d51719295", "retro-computer-flowers-94a0a6e11b",
  "rose-blue-grain-blobs-d11b98bb50", "rust-charcoal-swirl-9a30053b12",
  "pastel-dream-city-c6f2de8acb", "lilac-mushroom-clocks-d8fe407072",
  "pastel-sphere-wedge-6fc19b56bd", "green-inkblot-symmetry-9a60b02d91",
  "green-glass-pebbles-b9f5936ed6", "zen-arch-waterfall-b762f34fa3",
];

const withImages = (items: CardItem[], group: string, files: string[]) =>
  items.map((item, i) => ({ ...item, img: asset(`cards/${group}/${files[i]}.webp`) }));

export const shelves: Shelf[] = [
  {
    id: "templates",
    eyebrow: "New templates arrive weekly",
    title: "Immersive website prompts",
    allLabel: "All Templates",
    allHref: "/templates",
    exploreLabel: "Explore Templates",
    showLikes: false,
    items: withImages(templates, "templates", templateFiles),
  },
  {
    id: "sections",
    eyebrow: "New sections arrive weekly",
    title: "Interactive section prompts",
    allLabel: "All Sections",
    allHref: "/sections",
    exploreLabel: "Explore Sections",
    showLikes: true,
    items: withImages(sections, "sections", sectionFiles),
  },
  {
    id: "3d-scenes",
    eyebrow: "New scenes arrive weekly",
    title: "3D scene prompts",
    allLabel: "All 3D Scenes",
    allHref: "/3d-scenes",
    exploreLabel: "Explore 3D Scenes",
    showLikes: true,
    items: withImages(scenes, "3d-scenes", sceneFiles),
  },
  {
    id: "gradients",
    eyebrow: "New gradients arrive weekly",
    title: "Interactive gradient prompts",
    allLabel: "All Gradients",
    allHref: "/gradients",
    exploreLabel: "Explore Gradients",
    showLikes: true,
    items: withImages(gradients, "gradients", gradientFiles),
  },
  {
    id: "backgrounds",
    eyebrow: "New backgrounds arrive weekly",
    title: "Animated background prompts",
    allLabel: "All Backgrounds",
    allHref: "/backgrounds",
    exploreLabel: "Explore Backgrounds",
    showLikes: true,
    items: withImages(backgrounds, "backgrounds", backgroundFiles),
  },
];

export type ToolItem = { slug: string; title: string; category: string; isNew?: boolean };

export const tools: ToolItem[] = [
  { slug: "text-animations", title: "Text Animations", category: "Layout" },
  { slug: "custom-cursors", title: "Custom Cursors", category: "Layout" },
  { slug: "ascii-studio", title: "ASCII Studio", category: "Background" },
  { slug: "particle-forms", title: "Particle Forms", category: "3D" },
  { slug: "holographic-cloth", title: "Holographic Cloth", category: "3D" },
  { slug: "depth-swarm", title: "Depth Swarm", category: "3D", isNew: true },
  { slug: "kinetic-type", title: "Kinetic Type", category: "Layout", isNew: true },
  { slug: "cutout-type", title: "Cut-out Type", category: "Layout", isNew: true },
  { slug: "ocean", title: "Ocean", category: "Background", isNew: true },
  { slug: "halftone-pulse", title: "Halftone Pulse", category: "Layout", isNew: true },
  { slug: "stained-glass", title: "Stained Glass", category: "Background", isNew: true },
  { slug: "sketchify", title: "Sketchify", category: "Layout", isNew: true },
  { slug: "fluid", title: "Fluid", category: "Background", isNew: true },
  { slug: "light-trails", title: "Light Trails", category: "Background", isNew: true },
  { slug: "physics-drop", title: "Physics Drop", category: "Layout", isNew: true },
  { slug: "grain", title: "Grain", category: "Background", isNew: true },
  { slug: "sky-clouds", title: "Sky Clouds", category: "Background", isNew: true },
  { slug: "holo-card", title: "Holo Card", category: "Layout", isNew: true },
  { slug: "dither-reveal", title: "Dither Reveal", category: "Background", isNew: true },
  { slug: "live-wire", title: "Live Wire", category: "Background", isNew: true },
  { slug: "ascii-type", title: "ASCII Type", category: "Layout", isNew: true },
  { slug: "particle-type", title: "Particle Type", category: "Layout", isNew: true },
  { slug: "dot-globe", title: "Dot Globe", category: "3D", isNew: true },
  { slug: "light-veils", title: "Light Veils", category: "Gradient", isNew: true },
  { slug: "image-compressor", title: "Image Compressor", category: "Background" },
  { slug: "image-motion", title: "Image Motion", category: "Layout" },
  { slug: "svg-to-3d", title: "SVG to 3D", category: "3D" },
  { slug: "refract", title: "Refract", category: "Background" },
  { slug: "liquid-colour", title: "Liquid Colour", category: "Gradient" },
  { slug: "orb-studio", title: "Orb Studio", category: "3D" },
  { slug: "dither-art", title: "Dither Art", category: "Background" },
  { slug: "shader-backgrounds", title: "Shader Backgrounds", category: "Background" },
];

export const toSource = (path: string) => `${SOURCE}${path}`;

export const nav = {
  primary: [
    { label: "Library", href: "/templates" },
    { label: "Tools", href: "/tools" },
    { label: "Pricing", href: "/pricing" },
    { label: "Docs", href: "/docs" },
    { label: "Affiliate", href: "/programs/affiliate" },
    { label: "Contact", href: "/contact" },
  ],
  studio: "https://studio.getlayers.ai/",
};

export const faqs = [
  {
    q: "Is there anything I can try for free?",
    a: "Yes — a curated set of free layers, full prompt included, no card. Copy one into your AI and you will know within a few minutes whether this is for you. That is what it is there for.",
  },
  {
    q: "How do I actually use a prompt?",
    a: "Press Copy prompt, paste it into whatever AI writes your code — Claude, ChatGPT, Cursor, Copilot, Lovable, Bolt, v0 — and it recreates the layer. Pair that with our Next.js + Claude starter, or with the AI design vault if you are not on Next.js — it is stack-agnostic, so you can build in any framework — and that is where the AI design superpowers actually start.",
  },
  {
    q: "Will it work with my stack?",
    a: "Yes. A prompt is plain structured language, not code, so it is tied to no framework and no vendor. It builds a self-contained HTML file by default; add one line and your AI builds it in Next.js, Astro, Vue, WordPress, whatever you are already in. Full Stack ships a real Next.js project if you would rather start from working code.",
  },
  {
    q: "I do not see anything for my industry.",
    a: "You will not — and that is the point. A layer is a foundation, not a finished site for a sector: the motion, depth and craft are what you are taking, and the subject is yours to swap. Pick the one that feels right, then tell your AI to make it about your business. Search by feeling, not by niche.",
  },
  {
    q: "Can I change it, or am I stuck with the design?",
    a: "Change everything. Scenes and gradients you tune live on the page before you copy, so the prompt already carries your values. After that it is your AI and your words — colours, copy, sections, layout.",
  },
  {
    q: "Can I use it for client work?",
    a: "Yes, on any paid plan: a commercial licence, no attribution, no cap on how many sites. Free layers are for trying the product — extend them into your own thing rather than shipping one as-is.",
  },
];

export const footerColumns = [
  {
    title: "Product",
    links: [
      { label: "Templates", href: "/templates" },
      { label: "Sections", href: "/sections" },
      { label: "3D Scenes", href: "/3d-scenes" },
      { label: "Backgrounds", href: "/backgrounds" },
      { label: "Gradients", href: "/gradients" },
      { label: "Tools", href: "/tools" },
      { label: "Studio", href: "https://studio.getlayers.ai/", external: true },
      { label: "Docs", href: "/docs" },
      { label: "MCP", href: "/mcp" },
      { label: "Figma", href: "/figma" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "/about" },
      { label: "Affiliate", href: "/programs/affiliate" },
      { label: "Contact us", href: "/contact" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms of Use", href: "/terms-of-use" },
      { label: "Cookie Policy", href: "/cookies-policy" },
      { label: "Affiliate Terms", href: "/affiliate-terms" },
      { label: "Cookie preferences", href: "/cookies-policy" },
    ],
  },
  {
    title: "Social",
    external: true,
    links: [
      { label: "textura.us", href: "https://instagram.com/textura.us", icon: "instagram" },
      { label: "textura.eu", href: "https://instagram.com/textura.eu", icon: "instagram" },
      { label: "Facebook", href: "https://www.facebook.com/textura.agency", icon: "facebook" },
      { label: "Pinterest", href: "https://www.pinterest.com/texturaagency/", icon: "pinterest" },
      { label: "Dzianis on X", href: "https://x.com/thedzianis", icon: "x" },
      { label: "Dzianis on LinkedIn", href: "https://www.linkedin.com/in/denkravchu/", icon: "linkedin" },
    ],
  },
  {
    title: "Contact",
    links: [
      { label: "team@getlayers.ai", href: "mailto:team@getlayers.ai", icon: "mail" },
      { label: "den@getlayers.ai", href: "mailto:den@getlayers.ai", icon: "mail" },
      { label: "textura.agency", href: "https://www.textura.agency", icon: "globe", external: true },
    ],
  },
] as const;
