import type {
  DecalLibraryItem,
  DecalMaskShape,
  PlayfieldDecal,
} from '../types/pinball.ts';

export interface DecalThemeGroup {
  id: string;
  label: string;
  items: DecalLibraryItem[];
}

export const DECAL_MASK_SHAPES: Array<{ id: DecalMaskShape; label: string }> = [
  { id: 'none', label: 'Full' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'star', label: 'Star' },
  { id: 'capsule', label: 'Capsule' },
  { id: 'table', label: 'Table' },
];

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const DECAL_THEMES: DecalThemeGroup[] = [
  {
    id: 'cosmic',
    label: 'Cosmic',
    items: [
      {
        id: 'starter-cosmic-crest',
        name: 'Comet Crest',
        theme: 'cosmic',
        width: 170,
        height: 170,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
            <circle cx="100" cy="100" r="90" fill="none" stroke="#F59E0B" stroke-width="5" stroke-dasharray="14 8"/>
            <circle cx="100" cy="100" r="66" fill="#F59E0B" fill-opacity="0.16" stroke="#F59E0B" stroke-width="3"/>
            <polygon points="100,26 118,78 174,78 128,110 145,164 100,131 55,164 72,110 26,78 82,78" fill="#F59E0B" fill-opacity="0.9"/>
            <circle cx="100" cy="100" r="18" fill="#0F172A" stroke="#FDE68A" stroke-width="3"/>
          </svg>
        `),
      },
      {
        id: 'starter-cosmic-orbit',
        name: 'Orbit Ring',
        theme: 'cosmic',
        width: 180,
        height: 180,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
            <circle cx="100" cy="100" r="84" fill="#0F172A" fill-opacity="0.35" stroke="#38BDF8" stroke-width="4"/>
            <ellipse cx="100" cy="100" rx="86" ry="34" transform="rotate(-28 100 100)" fill="none" stroke="#38BDF8" stroke-width="5"/>
            <ellipse cx="100" cy="100" rx="86" ry="34" transform="rotate(28 100 100)" fill="none" stroke="#A855F7" stroke-width="4"/>
            <circle cx="100" cy="100" r="24" fill="#38BDF8"/>
            <circle cx="152" cy="64" r="8" fill="#FDE68A"/>
          </svg>
        `),
      },
      {
        id: 'starter-cosmic-nebula',
        name: 'Nebula Spiral',
        theme: 'cosmic',
        width: 170,
        height: 170,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
            <defs>
              <radialGradient id="neb" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#A855F7" stop-opacity="0.9"/>
                <stop offset="55%" stop-color="#38BDF8" stop-opacity="0.45"/>
                <stop offset="100%" stop-color="#0F172A" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <circle cx="100" cy="100" r="95" fill="url(#neb)"/>
            <path d="M100,100 C130,70 165,105 140,145 C110,185 45,165 40,110 C35,55 95,20 150,45" fill="none" stroke="#E0F2FE" stroke-width="5" stroke-linecap="round"/>
            <circle cx="100" cy="100" r="10" fill="#FFFFFF"/>
          </svg>
        `),
      },
      {
        id: 'starter-cosmic-rocket',
        name: 'Rocket Emblem',
        theme: 'cosmic',
        width: 140,
        height: 180,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 180">
            <path d="M70 14 C96 42 102 88 94 128 L46 128 C38 88 44 42 70 14 Z" fill="#E2E8F0" stroke="#38BDF8" stroke-width="4"/>
            <path d="M46 98 L22 132 L46 128 Z" fill="#EF4444"/>
            <path d="M94 98 L118 132 L94 128 Z" fill="#EF4444"/>
            <circle cx="70" cy="68" r="15" fill="#0F172A" stroke="#38BDF8" stroke-width="4"/>
            <polygon points="55,132 85,132 70,170" fill="#F59E0B"/>
          </svg>
        `),
      },
      {
        id: 'starter-cosmic-planet',
        name: 'Ringed Planet',
        theme: 'cosmic',
        width: 190,
        height: 130,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 140">
            <circle cx="100" cy="70" r="42" fill="#F59E0B"/>
            <path d="M62 60 Q100 76 138 60" fill="none" stroke="#92400E" stroke-width="6"/>
            <ellipse cx="100" cy="70" rx="88" ry="22" transform="rotate(-14 100 70)" fill="none" stroke="#FDE68A" stroke-width="7"/>
          </svg>
        `),
      },
    ],
  },
  {
    id: 'arcade',
    label: 'Arcade',
    items: [
      {
        id: 'starter-arcade-bolt',
        name: 'Voltage Bolt',
        theme: 'arcade',
        width: 130,
        height: 180,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 180">
            <polygon points="84,12 26,96 68,96 52,168 114,78 72,78" fill="#F59E0B" stroke="#FEF08A" stroke-width="5" stroke-linejoin="round"/>
          </svg>
        `),
      },
      {
        id: 'starter-arcade-chevrons',
        name: 'Lane Chevrons',
        theme: 'arcade',
        width: 120,
        height: 180,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 180">
            <path d="M18 145 L60 105 L102 145" fill="none" stroke="#38BDF8" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>
            <path d="M18 102 L60 62 L102 102" fill="none" stroke="#38BDF8" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity="0.7"/>
            <path d="M18 59 L60 19 L102 59" fill="none" stroke="#F59E0B" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        `),
      },
      {
        id: 'starter-arcade-wings',
        name: 'Flipper Wings',
        theme: 'arcade',
        width: 210,
        height: 110,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 110">
            <path d="M18 28 L88 46 L72 64 L28 54 Z" fill="#EF4444"/>
            <path d="M36 62 L90 70 L80 86 L44 80 Z" fill="#F59E0B"/>
            <path d="M202 28 L132 46 L148 64 L192 54 Z" fill="#EF4444"/>
            <path d="M184 62 L130 70 L140 86 L176 80 Z" fill="#F59E0B"/>
            <circle cx="110" cy="58" r="22" fill="#0F172A" stroke="#F8FAFC" stroke-width="4"/>
            <polygon points="110,43 115,54 127,54 117,61 121,73 110,66 99,73 103,61 93,54 105,54" fill="#F59E0B"/>
          </svg>
        `),
      },
      {
        id: 'starter-arcade-bullseye',
        name: 'Target Bullseye',
        theme: 'arcade',
        width: 160,
        height: 160,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
            <circle cx="90" cy="90" r="80" fill="#EF4444"/>
            <circle cx="90" cy="90" r="58" fill="#F8FAFC"/>
            <circle cx="90" cy="90" r="36" fill="#EF4444"/>
            <circle cx="90" cy="90" r="15" fill="#F59E0B"/>
          </svg>
        `),
      },
      {
        id: 'starter-arcade-burst',
        name: '2X Starburst',
        theme: 'arcade',
        width: 170,
        height: 170,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
            <polygon points="90,10 110,55 158,38 134,82 174,110 126,120 138,168 90,140 42,168 54,120 6,110 46,82 22,38 70,55" fill="#10B981" fill-opacity="0.85" stroke="#A7F3D0" stroke-width="4"/>
            <circle cx="90" cy="94" r="32" fill="#0F172A"/>
            <text x="90" y="104" text-anchor="middle" fill="#FDE68A" font-family="monospace" font-weight="bold" font-size="30">2X</text>
          </svg>
        `),
      },
    ],
  },
  {
    id: 'racing',
    label: 'Racing',
    items: [
      {
        id: 'starter-racing-checkers',
        name: 'Finish Stripe',
        theme: 'racing',
        width: 240,
        height: 52,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 48">
            <rect x="0" y="0" width="240" height="48" rx="6" fill="#0F172A" stroke="#94A3B8" stroke-width="2"/>
            <g fill="#F8FAFC">
              <rect x="0" y="0" width="24" height="24"/>
              <rect x="48" y="0" width="24" height="24"/>
              <rect x="96" y="0" width="24" height="24"/>
              <rect x="144" y="0" width="24" height="24"/>
              <rect x="192" y="0" width="24" height="24"/>
              <rect x="24" y="24" width="24" height="24"/>
              <rect x="72" y="24" width="24" height="24"/>
              <rect x="120" y="24" width="24" height="24"/>
              <rect x="168" y="24" width="24" height="24"/>
              <rect x="216" y="24" width="24" height="24"/>
            </g>
          </svg>
        `),
      },
      {
        id: 'starter-racing-stripes',
        name: 'Twin Rally',
        theme: 'racing',
        width: 100,
        height: 220,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 220">
            <rect x="14" y="0" width="26" height="220" fill="#EF4444"/>
            <rect x="60" y="0" width="26" height="220" fill="#EF4444"/>
            <rect x="45" y="0" width="10" height="220" fill="#F8FAFC" fill-opacity="0.8"/>
          </svg>
        `),
      },
      {
        id: 'starter-racing-tach',
        name: 'Redline Gauge',
        theme: 'racing',
        width: 170,
        height: 170,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
            <circle cx="90" cy="90" r="80" fill="#0F172A" stroke="#64748B" stroke-width="6"/>
            <path d="M35 130 A 70 70 0 1 1 145 130" fill="none" stroke="#38BDF8" stroke-width="10" stroke-linecap="round"/>
            <path d="M128 45 A 70 70 0 0 1 145 130" fill="none" stroke="#EF4444" stroke-width="10" stroke-linecap="round"/>
            <line x1="90" y1="90" x2="138" y2="52" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>
            <circle cx="90" cy="90" r="10" fill="#E2E8F0"/>
          </svg>
        `),
      },
      {
        id: 'starter-racing-apex',
        name: 'Apex Pointer',
        theme: 'racing',
        width: 130,
        height: 160,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 170">
            <polygon points="70,14 126,118 94,118 94,158 46,158 46,118 14,118" fill="#10B981" stroke="#ECFDF5" stroke-width="5" stroke-linejoin="round"/>
          </svg>
        `),
      },
      {
        id: 'starter-racing-shield',
        name: 'Grand Prix Shield',
        theme: 'racing',
        width: 150,
        height: 170,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 180">
            <path d="M20 24 L140 24 L140 94 C140 134 80 164 80 164 C80 164 20 134 20 94 Z" fill="#1E293B" stroke="#F59E0B" stroke-width="6"/>
            <path d="M36 42 L124 42 L124 92 C124 120 80 144 80 144 C80 144 36 120 36 92 Z" fill="#EF4444" fill-opacity="0.85"/>
            <text x="80" y="98" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="bold" font-size="34">GP</text>
          </svg>
        `),
      },
    ],
  },
  {
    id: 'reactor',
    label: 'Reactor',
    items: [
      {
        id: 'starter-reactor-core',
        name: 'Reactor Core',
        theme: 'reactor',
        width: 170,
        height: 170,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
            <circle cx="90" cy="90" r="82" fill="#0F172A" stroke="#10B981" stroke-width="5"/>
            <path d="M90 90 L52 24 A 76 76 0 0 1 128 24 Z" fill="#F59E0B"/>
            <path d="M90 90 L162 96 A 76 76 0 0 1 122 158 Z" fill="#F59E0B"/>
            <path d="M90 90 L58 158 A 76 76 0 0 1 18 96 Z" fill="#F59E0B"/>
            <circle cx="90" cy="90" r="22" fill="#0F172A" stroke="#10B981" stroke-width="5"/>
          </svg>
        `),
      },
      {
        id: 'starter-reactor-hex',
        name: 'Hex Grid',
        theme: 'reactor',
        width: 170,
        height: 170,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
            <polygon points="90,12 158,51 158,129 90,168 22,129 22,51" fill="#38BDF8" fill-opacity="0.18" stroke="#38BDF8" stroke-width="6"/>
            <polygon points="90,38 135,64 135,116 90,142 45,116 45,64" fill="#0F172A" stroke="#10B981" stroke-width="4"/>
            <circle cx="90" cy="90" r="16" fill="#38BDF8"/>
          </svg>
        `),
      },
      {
        id: 'starter-reactor-hazard',
        name: 'Hazard Stripe',
        theme: 'reactor',
        width: 230,
        height: 48,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 48">
            <rect width="240" height="48" rx="6" fill="#0F172A"/>
            <g fill="#F59E0B">
              <polygon points="10,48 34,0 58,0 34,48"/>
              <polygon points="58,48 82,0 106,0 82,48"/>
              <polygon points="106,48 130,0 154,0 130,48"/>
              <polygon points="154,48 178,0 202,0 178,48"/>
              <polygon points="202,48 226,0 240,0 240,20 226,48"/>
            </g>
          </svg>
        `),
      },
      {
        id: 'starter-reactor-pulse',
        name: 'Ion Pulse',
        theme: 'reactor',
        width: 170,
        height: 170,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
            <circle cx="90" cy="90" r="78" fill="none" stroke="#10B981" stroke-width="3" stroke-dasharray="10 6"/>
            <circle cx="90" cy="90" r="56" fill="none" stroke="#38BDF8" stroke-width="5"/>
            <circle cx="90" cy="90" r="34" fill="#10B981" fill-opacity="0.35" stroke="#10B981" stroke-width="4"/>
            <polyline points="28,90 62,90 74,60 92,122 108,74 118,90 152,90" fill="none" stroke="#F8FAFC" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        `),
      },
      {
        id: 'starter-reactor-circuit',
        name: 'Circuit Crosshair',
        theme: 'reactor',
        width: 165,
        height: 165,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
            <rect x="24" y="24" width="132" height="132" rx="20" fill="#0F172A" fill-opacity="0.65" stroke="#38BDF8" stroke-width="4"/>
            <line x1="90" y1="10" x2="90" y2="170" stroke="#38BDF8" stroke-width="3"/>
            <line x1="10" y1="90" x2="170" y2="90" stroke="#38BDF8" stroke-width="3"/>
            <circle cx="90" cy="90" r="32" fill="#0F172A" stroke="#10B981" stroke-width="6"/>
            <circle cx="90" cy="90" r="10" fill="#10B981"/>
          </svg>
        `),
      },
    ],
  },
  {
    id: 'royal',
    label: 'Royal',
    items: [
      {
        id: 'starter-royal-crown',
        name: 'Royal Crown',
        theme: 'royal',
        width: 170,
        height: 140,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 140">
            <polygon points="22,108 16,42 58,74 90,26 122,74 164,42 158,108" fill="#F59E0B" stroke="#FEF08A" stroke-width="5" stroke-linejoin="round"/>
            <rect x="22" y="108" width="136" height="18" rx="5" fill="#B45309" stroke="#FEF08A" stroke-width="3"/>
            <circle cx="90" cy="24" r="8" fill="#EF4444"/>
            <circle cx="16" cy="40" r="7" fill="#38BDF8"/>
            <circle cx="164" cy="40" r="7" fill="#38BDF8"/>
          </svg>
        `),
      },
      {
        id: 'starter-royal-spade',
        name: 'Ace Spade',
        theme: 'royal',
        width: 150,
        height: 170,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 180">
            <path d="M80 16 C40 60 16 86 16 112 C16 134 34 148 54 148 C66 148 74 142 78 134 L66 164 L94 164 L82 134 C86 142 94 148 106 148 C126 148 144 134 144 112 C144 86 120 60 80 16 Z" fill="#1E293B" stroke="#F59E0B" stroke-width="5"/>
          </svg>
        `),
      },
      {
        id: 'starter-royal-diamond',
        name: 'Lucky Diamond',
        theme: 'royal',
        width: 150,
        height: 170,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 180">
            <polygon points="80,14 144,90 80,166 16,90" fill="#EF4444" stroke="#FDE68A" stroke-width="5"/>
            <polygon points="80,38 120,90 80,142 40,90" fill="#FCA5A5" fill-opacity="0.35"/>
          </svg>
        `),
      },
      {
        id: 'starter-royal-sunburst',
        name: 'Jackpot Medallion',
        theme: 'royal',
        width: 175,
        height: 175,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
            <circle cx="90" cy="90" r="80" fill="#78350F" stroke="#F59E0B" stroke-width="6"/>
            <circle cx="90" cy="90" r="64" fill="none" stroke="#FDE68A" stroke-width="2" stroke-dasharray="6 5"/>
            <text x="90" y="96" text-anchor="middle" fill="#FDE68A" font-family="serif" font-weight="bold" font-size="24">JACKPOT</text>
          </svg>
        `),
      },
      {
        id: 'starter-royal-banner',
        name: 'Gold Crest Banner',
        theme: 'royal',
        width: 220,
        height: 75,
        src: svgToDataUri(`
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 80">
            <polygon points="10,20 42,20 34,40 42,60 10,60 22,40" fill="#B45309"/>
            <polygon points="210,20 178,20 186,40 178,60 210,60 198,40" fill="#B45309"/>
            <rect x="34" y="14" width="152" height="52" rx="8" fill="#1E293B" stroke="#F59E0B" stroke-width="4"/>
            <text x="110" y="48" text-anchor="middle" fill="#FDE68A" font-family="serif" font-weight="bold" font-size="22">FOUNDRY</text>
          </svg>
        `),
      },
    ],
  },
];

export function createDecalId(): string {
  return `decal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createDecalFromLibraryItem(
  item: DecalLibraryItem,
  x = 243,
  y = 410
): PlayfieldDecal {
  return {
    id: createDecalId(),
    name: item.name,
    src: item.src,
    x,
    y,
    width: item.width,
    height: item.height,
    rotation: 0,
    opacity: 0.85,
    maskShape: 'none',
    maskInverted: false,
    layer: 'under',
  };
}

export async function processUploadedDecalFile(
  file: File,
  x = 243,
  y = 410
): Promise<{ libraryItem: DecalLibraryItem; decal: PlayfieldDecal }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image'));
      el.src = objectUrl;
    });

    const natW = img.naturalWidth || 200;
    const natH = img.naturalHeight || 200;

    // Resize stored bitmap cleanly so full-table floor art stays sharp while staying compact
    const maxStoreDim = 900;
    const storeScale = Math.min(1, maxStoreDim / Math.max(natW, natH));
    const storeW = Math.max(1, Math.round(natW * storeScale));
    const storeH = Math.max(1, Math.round(natH * storeScale));

    const canvas = document.createElement('canvas');
    canvas.width = storeW;
    canvas.height = storeH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, storeW, storeH);

    let dataUrl = canvas.toDataURL('image/png');
    if (dataUrl.length > 420_000) {
      const webpUrl = canvas.toDataURL('image/webp', 0.84);
      if (webpUrl.startsWith('data:image/webp') && webpUrl.length < dataUrl.length) {
        dataUrl = webpUrl;
      }
    }

    const maxPlayfieldDim = 210;
    const displayScale = Math.min(1, maxPlayfieldDim / Math.max(natW, natH));
    const displayW = Math.max(40, Math.round(natW * displayScale));
    const displayH = Math.max(40, Math.round(natH * displayScale));

    const cleanName = (file.name.replace(/\.[^.]+$/, '') || 'Custom Decal').slice(
      0,
      32
    );

    const libraryItem: DecalLibraryItem = {
      id: `lib-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      src: dataUrl,
      width: displayW,
      height: displayH,
      theme: 'uploads',
    };

    const decal = createDecalFromLibraryItem(libraryItem, x, y);
    return { libraryItem, decal };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export interface GridSliceOptions {
  cols: number;
  rows: number;
  skipEmpty?: boolean;
  baseName?: string;
}

export async function sliceImageIntoGrid(
  source: File | string,
  options: GridSliceOptions
): Promise<DecalLibraryItem[]> {
  const cols = Math.max(1, Math.min(12, Math.round(options.cols)));
  const rows = Math.max(1, Math.min(12, Math.round(options.rows)));
  const skipEmpty = Boolean(options.skipEmpty);

  const isFile = typeof source !== 'string';
  const objectUrl = isFile ? URL.createObjectURL(source) : source;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load image for slicing'));
      el.src = objectUrl;
    });

    const natW = img.naturalWidth || 500;
    const natH = img.naturalHeight || 400;
    const cellSrcW = natW / cols;
    const cellSrcH = natH / rows;

    // Keep each sliced decal sharp while compact enough to store 20+ items in localStorage
    const maxTileStoreDim = cols * rows > 12 ? 320 : 420;
    const tileScale = Math.min(
      1,
      maxTileStoreDim / Math.max(cellSrcW, cellSrcH)
    );
    const outW = Math.max(8, Math.round(cellSrcW * tileScale));
    const outH = Math.max(8, Math.round(cellSrcH * tileScale));

    const maxPlayfieldDim = 110;
    const displayScale = Math.min(
      1,
      maxPlayfieldDim / Math.max(cellSrcW, cellSrcH)
    );
    const displayW = Math.max(32, Math.round(cellSrcW * displayScale));
    const displayH = Math.max(32, Math.round(cellSrcH * displayScale));

    const rawName =
      options.baseName ||
      (isFile ? source.name.replace(/\.[^.]+$/, '') : 'Grid');
    const cleanName = (rawName.trim() || 'Slice').slice(0, 22);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d', { willReadFrequently: skipEmpty });
    if (!ctx) throw new Error('Canvas unavailable');

    const total = cols * rows;
    const padDigits = total >= 10 ? 2 : 1;
    const batchTag = Date.now().toString(36);
    const results: DecalLibraryItem[] = [];

    let index = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        index += 1;
        const sx = c * cellSrcW;
        const sy = r * cellSrcH;

        ctx.clearRect(0, 0, outW, outH);
        ctx.drawImage(img, sx, sy, cellSrcW, cellSrcH, 0, 0, outW, outH);

        if (skipEmpty) {
          const data = ctx.getImageData(0, 0, outW, outH).data;
          let opaquePixels = 0;
          for (let i = 3; i < data.length; i += 16) {
            if (data[i] > 12) {
              opaquePixels += 1;
              if (opaquePixels > 4) break;
            }
          }
          if (opaquePixels <= 4) continue;
        }

        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > 45_000 || total > 8) {
          const webpUrl = canvas.toDataURL('image/webp', 0.86);
          if (
            webpUrl.startsWith('data:image/webp') &&
            webpUrl.length < dataUrl.length
          ) {
            dataUrl = webpUrl;
          }
        }

        const labelNum = String(index).padStart(padDigits, '0');
        results.push({
          id: `lib-${batchTag}-${index}`,
          name: `${cleanName} ${labelNum}`,
          src: dataUrl,
          width: displayW,
          height: displayH,
          theme: 'uploads',
        });
      }
    }

    return results;
  } finally {
    if (isFile) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export function hitTestDecal(
  decal: PlayfieldDecal,
  wx: number,
  wy: number
): { hit: boolean; handle?: 'move' | 'resize' | 'rotate' } {
  const rad = (-decal.rotation * Math.PI) / 180;
  const dx = wx - decal.x;
  const dy = wy - decal.y;
  const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ly = dx * Math.sin(rad) + dy * Math.cos(rad);

  const halfW = decal.width / 2;
  const halfH = decal.height / 2;

  if (Math.hypot(lx, ly - (-halfH - 22)) <= 12) {
    return { hit: true, handle: 'rotate' };
  }

  if (Math.hypot(lx - halfW, ly - halfH) <= 12) {
    return { hit: true, handle: 'resize' };
  }

  if (Math.abs(lx) <= halfW + 4 && Math.abs(ly) <= halfH + 4) {
    return { hit: true, handle: 'move' };
  }

  return { hit: false };
}
