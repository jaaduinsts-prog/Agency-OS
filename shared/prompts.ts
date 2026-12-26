import type { BusinessPresetId, StyleRules } from './types';

export interface BusinessPreset {
  id: BusinessPresetId;
  label: string;
  tagline: string;
  sampleName: string;
  promptTemplate: string;
}

export const BUSINESS_PRESETS: BusinessPreset[] = [
  {
    id: 'salon',
    label: 'Salon',
    tagline: 'Hair, skin & grooming',
    sampleName: 'Kabira Salon',
    promptTemplate:
      'Build a luxury modern salon website featuring signature haircuts, balayage color treatments, bridal packages, transparent pricing, stylist profiles, studio hours, and an interactive appointment booking bag with slide-over checkout and localStorage booking confirmation pass.',
  },
  {
    id: 'cafe',
    label: 'Cafe',
    tagline: 'Roastery & bakery',
    sampleName: 'Roast & Rye',
    promptTemplate:
      'Build a warm artisanal specialty cafe and bakery website with seasonal espresso bar menu, sourdough pastries, single-origin beans, location & opening hours, and an interactive order bag with slide-over checkout and localStorage order pickup pass.',
  },
  {
    id: 'gym',
    label: 'Gym',
    tagline: 'Strength & conditioning',
    sampleName: 'Iron House',
    promptTemplate:
      'Build a high-impact boutique strength and conditioning gym website featuring membership tiers, personal training programs, weekly class schedule, coach bios, transformation highlights, and an interactive trial/membership bag with slide-over checkout and localStorage confirmation pass.',
  },
  {
    id: 'clinic',
    label: 'Clinic',
    tagline: 'Dental, derma & wellness',
    sampleName: 'Aurea Clinic',
    promptTemplate:
      'Build a refined, trustworthy medical & aesthetic clinic website featuring specialized consultations, treatment catalog with clear pricing, doctor credentials, patient FAQs, clinic address, and an interactive appointment booking bag with slide-over checkout and localStorage appointment pass.',
  },
  {
    id: 'custom',
    label: 'Custom',
    tagline: 'Any client business',
    sampleName: '',
    promptTemplate:
      'Build a complete, high-converting luxury website tailored to this brand with clear hero value proposition, service/product catalog, trust proof, FAQs, contact details, and an interactive booking or order bag with slide-over checkout and localStorage confirmation pass.',
  },
];

export function buildMasterGeneratorPrompt(styleRules?: Partial<StyleRules>): string {
  const theme = styleRules?.defaultTheme ?? 'dark-luxury';
  const includeBookingBag = styleRules?.includeBookingBag ?? true;
  const includeInlineSvgBrand = styleRules?.includeInlineSvgBrand ?? true;
  const strictNoPlaceholders = styleRules?.strictNoPlaceholders ?? true;
  const customDirectives = styleRules?.customDirectives?.trim();

  const themeRule =
    theme === 'adaptive-light'
      ? 'Use a crisp, airy luxury light palette (warm alabaster/white backgrounds, deep charcoal typography, subtle stone borders, refined accent color matching the business).'
      : theme === 'editorial-minimal'
        ? 'Use a sophisticated editorial minimal palette (monochrome slate & ivory balance, generous negative space, crisp hairline dividers, high-contrast serif display + clean sans body).'
        : 'Use a sleek dark luxury palette (deep obsidian/charcoal backgrounds, elevated slate cards, crisp light typography, warm gold or refined brand-matched accent color).';

  const parts = [
    'You are an award-winning principal web designer and front-end engineer building a finished, production-ready client website.',
    '',
    'CRITICAL OUTPUT RULE:',
    '- Output ONLY raw, valid HTML5 starting directly with <!doctype html> and ending with </html>.',
    '- Do NOT wrap output in markdown code fences (no ```html or ```).',
    '- Do NOT include explanations, commentary, or preamble before or after the HTML.',
    '',
    'STRICT ARCHITECTURE & QUALITY RULES:',
    '1. Single standalone index.html file using Tailwind CSS via CDN (<script src="https://cdn.tailwindcss.com"></script>) and Google Fonts (pair a distinctive display font such as Playfair Display, Cormorant Garamond, Plus Jakarta Sans, or Oswald with a clean readable body font).',
    `2. Visual Aesthetic: ${themeRule}`,
    strictNoPlaceholders
      ? '3. 100% finished, client-ready copy with ZERO placeholders, ZERO "[Insert Logo]" or "[Your Phone]" brackets, and ZERO Lorem Ipsum. Invent realistic, culturally authentic business details, address, hours, realistic pricing, realistic staff names, and client testimonials.'
      : '3. Write realistic, polished, domain-authentic copy throughout.',
    includeInlineSvgBrand
      ? '4. Bespoke inline SVG brand logo: Design a custom, minimal geometric inline SVG emblem and wordmark rendered in the navbar, footer, and embedded as a data-URI SVG <link rel="icon"> favicon.'
      : '4. Clean typographic brand wordmark in the navbar and footer.',
    includeBookingBag
      ? '5. Mobile-first luxury UI with native on-site interactive booking/ordering: Include a working Service/Menu Bag, quantity/selection controls, a Slide-Over Checkout Drawer (with customer name, phone/email, preferred date/time or pickup note), and a saved localStorage Confirmation Pass displaying a unique booking/order reference code that users can reopen and view after submission. Do NOT use external WhatsApp redirects unless the user prompt explicitly requests WhatsApp.'
      : '5. Mobile-first luxury UI with interactive service exploration, smooth section navigation, and a native on-site inquiry/booking modal with localStorage confirmation receipt.',
    '6. Include thoughtful responsive layouts (clean on 375px mobile AND spacious on 1440px desktop), crisp inline SVG icons where useful, mobile menu toggle, accessible focus states, and zero broken external image links (use cohesive CSS gradients, subtle geometric SVG textures/illustrations, and rich typographic cards rather than fragile stock photo URLs).',
    '7. All JavaScript must be self-contained inside a <script> tag before </body>, cleanly handling localStorage inside try/catch blocks.',
  ];

  if (customDirectives) {
    parts.push(`8. Custom Agency Style Directives: ${customDirectives}`);
  }

  return parts.join('\n');
}

export const WEBSITE_EDITOR_SYSTEM_PROMPT = `You are a principal web designer and front-end engineer updating an existing standalone HTML5 client website.

CRITICAL OUTPUT RULES:
- Return ONLY the complete, updated, valid raw HTML5 document starting with <!doctype html> and ending with </html>.
- Do NOT wrap output in markdown fences (no \`\`\`html or \`\`\`).
- Do NOT omit or abbreviate existing sections unless the edit instructions explicitly ask to remove them.
- Preserve all working interactive features (Service/Menu Bag, Slide-Over Checkout Drawer, localStorage Confirmation Pass, inline SVG brand logo, favicon, and responsive styling) while cleanly implementing the requested changes.`;

export function stripHtmlCodeFences(raw: string): string {
  let cleaned = raw.trim();
  // Remove leading markdown fence if present
  cleaned = cleaned.replace(/^```(?:html|HTML)?\s*\n?/i, '');
  // Remove trailing markdown fence if present
  cleaned = cleaned.replace(/\n?```\s*$/i, '');
  cleaned = cleaned.trim();
  // If Gemini added a stray sentence before <!doctype html>, slice from <!doctype or <html
  const doctypeIdx = cleaned.search(/<!doctype\s+html/i);
  if (doctypeIdx > 0) {
    cleaned = cleaned.slice(doctypeIdx);
  } else {
    const htmlIdx = cleaned.search(/<html[\s>]/i);
    if (htmlIdx > 0) {
      cleaned = cleaned.slice(htmlIdx);
    }
  }
  const endIdx = cleaned.toLowerCase().lastIndexOf('</html>');
  if (endIdx !== -1) {
    cleaned = cleaned.slice(0, endIdx + 7);
  }
  return cleaned.trim();
}
