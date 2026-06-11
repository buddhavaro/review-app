// Demo creative assets generated as inline SVG data URLs so the seed data
// needs no network and stays tiny in localStorage.

function svgUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const ASSET_SUMMER_POSTER = svgUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600" viewBox="0 0 1200 1600">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FF9A56"/><stop offset="0.55" stop-color="#FF5E62"/><stop offset="1" stop-color="#8E2DE2"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="1600" fill="url(#sky)"/>
  <circle cx="600" cy="560" r="220" fill="#FFD86F"/>
  <g fill="#6A1B9A" opacity="0.85">
    <path d="M0 1100 Q300 980 600 1100 T1200 1100 V1600 H0 Z"/>
  </g>
  <g fill="#4A148C">
    <path d="M0 1220 Q300 1120 600 1220 T1200 1220 V1600 H0 Z"/>
  </g>
  <text x="600" y="220" font-family="Georgia, serif" font-size="120" font-weight="bold" fill="#fff" text-anchor="middle">SUMMER</text>
  <text x="600" y="330" font-family="Georgia, serif" font-size="64" fill="#FFE9D6" text-anchor="middle" letter-spacing="18">FESTIVAL 2026</text>
  <text x="600" y="1420" font-family="Helvetica, Arial, sans-serif" font-size="44" fill="#FFD86F" text-anchor="middle">JULY 18–20 · RIVERSIDE PARK</text>
  <text x="600" y="1500" font-family="Helvetica, Arial, sans-serif" font-size="34" fill="#fff" opacity="0.9" text-anchor="middle">tickets at summerfest.example.com</text>
</svg>`);

export const ASSET_SUMMER_POSTER_V2 = svgUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1600" viewBox="0 0 1200 1600">
  <defs>
    <linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFB75E"/><stop offset="0.5" stop-color="#ED4264"/><stop offset="1" stop-color="#3A1C71"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="1600" fill="url(#sky2)"/>
  <circle cx="600" cy="520" r="240" fill="#FFE082"/>
  <circle cx="600" cy="520" r="280" fill="none" stroke="#FFE082" stroke-width="6" opacity="0.5"/>
  <g fill="#311B92" opacity="0.9">
    <path d="M0 1080 Q300 960 600 1080 T1200 1080 V1600 H0 Z"/>
  </g>
  <g fill="#1A0E5E">
    <path d="M0 1210 Q300 1110 600 1210 T1200 1210 V1600 H0 Z"/>
  </g>
  <text x="600" y="230" font-family="Georgia, serif" font-size="130" font-weight="bold" fill="#fff" text-anchor="middle">SUMMER</text>
  <text x="600" y="345" font-family="Georgia, serif" font-size="66" fill="#FFECB3" text-anchor="middle" letter-spacing="20">FESTIVAL 2026</text>
  <text x="600" y="1400" font-family="Helvetica, Arial, sans-serif" font-size="48" font-weight="bold" fill="#FFE082" text-anchor="middle">JULY 18–20 · RIVERSIDE PARK</text>
  <text x="600" y="1480" font-family="Helvetica, Arial, sans-serif" font-size="34" fill="#fff" text-anchor="middle">Early-bird tickets: summerfest.example.com</text>
  <text x="600" y="1545" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#FFD180" text-anchor="middle">21+ area · free parking · rain or shine</text>
</svg>`);

export const ASSET_APP_BANNER = svgUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0F2027"/><stop offset="0.5" stop-color="#203A43"/><stop offset="1" stop-color="#2C5364"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#bg)"/>
  <g>
    <rect x="950" y="140" width="330" height="640" rx="44" fill="#0B1220" stroke="#3DDC97" stroke-width="4"/>
    <rect x="985" y="210" width="260" height="44" rx="10" fill="#16324F"/>
    <rect x="985" y="280" width="260" height="140" rx="10" fill="#1D4E89"/>
    <rect x="985" y="445" width="120" height="120" rx="10" fill="#3DDC97"/>
    <rect x="1125" y="445" width="120" height="120" rx="10" fill="#FFC857"/>
    <rect x="985" y="590" width="260" height="44" rx="22" fill="#3DDC97"/>
  </g>
  <text x="120" y="330" font-family="Helvetica, Arial, sans-serif" font-size="92" font-weight="bold" fill="#fff">Track money.</text>
  <text x="120" y="440" font-family="Helvetica, Arial, sans-serif" font-size="92" font-weight="bold" fill="#3DDC97">Grow savings.</text>
  <text x="120" y="540" font-family="Helvetica, Arial, sans-serif" font-size="40" fill="#B8C7D9">The budgeting app your future self will thank you for.</text>
  <rect x="120" y="610" width="290" height="78" rx="39" fill="#3DDC97"/>
  <text x="265" y="660" font-family="Helvetica, Arial, sans-serif" font-size="34" font-weight="bold" fill="#06281B" text-anchor="middle">Download free</text>
</svg>`);

export const ASSET_LOGO_CONCEPTS = svgUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1000" viewBox="0 0 1400 1000">
  <rect width="1400" height="1000" fill="#F7F5F0"/>
  <text x="700" y="90" font-family="Helvetica, Arial, sans-serif" font-size="40" font-weight="bold" fill="#2D2A26" text-anchor="middle">NORTHWIND COFFEE — LOGO CONCEPTS</text>
  <g transform="translate(180,180)">
    <circle cx="160" cy="160" r="150" fill="#2D5A4A"/>
    <path d="M100 200 Q160 90 220 200 Q160 170 100 200 Z" fill="#F7F5F0"/>
    <text x="160" y="400" font-family="Georgia, serif" font-size="36" fill="#2D2A26" text-anchor="middle">Concept A · Leaf</text>
  </g>
  <g transform="translate(560,180)">
    <rect x="20" y="20" width="280" height="280" rx="24" fill="#C8553D"/>
    <path d="M90 230 Q160 60 230 230 Z" fill="none" stroke="#F7F5F0" stroke-width="14"/>
    <circle cx="160" cy="120" r="16" fill="#F7F5F0"/>
    <text x="160" y="400" font-family="Georgia, serif" font-size="36" fill="#2D2A26" text-anchor="middle">Concept B · Peak</text>
  </g>
  <g transform="translate(940,180)">
    <circle cx="160" cy="160" r="150" fill="#1F2B38"/>
    <path d="M80 190 q40 -90 160 -60 q-20 80 -160 60Z" fill="#E0A458"/>
    <text x="160" y="400" font-family="Georgia, serif" font-size="36" fill="#2D2A26" text-anchor="middle">Concept C · Wind</text>
  </g>
  <text x="700" y="720" font-family="Helvetica, Arial, sans-serif" font-size="30" fill="#6B6660" text-anchor="middle">Primary palette: forest #2D5A4A · clay #C8553D · slate #1F2B38 · gold #E0A458</text>
  <g transform="translate(380,780)">
    <rect width="120" height="90" fill="#2D5A4A"/><rect x="160" width="120" height="90" fill="#C8553D"/>
    <rect x="320" width="120" height="90" fill="#1F2B38"/><rect x="480" width="120" height="90" fill="#E0A458"/>
  </g>
</svg>`);

export const ASSET_WEB_HERO = svgUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
  <rect width="1600" height="1000" fill="#FAFAF8"/>
  <rect width="1600" height="84" fill="#ffffff"/>
  <line x1="0" y1="84" x2="1600" y2="84" stroke="#E5E2DC" stroke-width="2"/>
  <text x="80" y="56" font-family="Georgia, serif" font-size="36" font-weight="bold" fill="#1A1A1A">verdant.</text>
  <g font-family="Helvetica, Arial, sans-serif" font-size="26" fill="#444">
    <text x="1080" y="54">Shop</text><text x="1180" y="54">Care guide</text><text x="1350" y="54">Journal</text>
  </g>
  <rect x="1470" y="22" width="80" height="44" rx="22" fill="#244B35"/>
  <text x="1510" y="52" font-family="Helvetica" font-size="24" fill="#fff" text-anchor="middle">Cart</text>
  <text x="100" y="320" font-family="Georgia, serif" font-size="96" fill="#1A1A1A">Bring the outside,</text>
  <text x="100" y="430" font-family="Georgia, serif" font-size="96" font-style="italic" fill="#244B35">inside.</text>
  <text x="100" y="520" font-family="Helvetica, Arial, sans-serif" font-size="34" fill="#666">Hand-potted houseplants delivered to your door.</text>
  <rect x="100" y="580" width="260" height="74" rx="37" fill="#244B35"/>
  <text x="230" y="628" font-family="Helvetica, Arial, sans-serif" font-size="30" fill="#fff" text-anchor="middle">Shop plants</text>
  <g transform="translate(1000,180)">
    <rect x="60" y="420" width="360" height="260" rx="16" fill="#C8553D"/>
    <path d="M240 430 C 80 360 100 150 240 90 C 380 150 400 360 240 430 Z" fill="#2D6A4F"/>
    <path d="M240 430 C 160 330 160 220 240 160" stroke="#1B4332" stroke-width="10" fill="none"/>
    <path d="M240 430 C 320 330 320 220 240 160" stroke="#1B4332" stroke-width="10" fill="none"/>
  </g>
</svg>`);

export const ASSET_EMAIL_CAMPAIGN = svgUrl(`
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1400" viewBox="0 0 800 1400">
  <rect width="800" height="1400" fill="#EFEDE8"/>
  <rect x="40" y="40" width="720" height="1320" rx="18" fill="#ffffff"/>
  <rect x="40" y="40" width="720" height="220" rx="18" fill="#1F2B38"/>
  <text x="400" y="140" font-family="Georgia, serif" font-size="56" fill="#E0A458" text-anchor="middle">NORTHWIND</text>
  <text x="400" y="205" font-family="Helvetica, Arial, sans-serif" font-size="30" fill="#fff" text-anchor="middle" letter-spacing="8">WINTER MENU LAUNCH</text>
  <circle cx="400" cy="500" r="170" fill="#C8553D"/>
  <circle cx="400" cy="500" r="130" fill="#8C3B2A"/>
  <ellipse cx="400" cy="500" rx="92" ry="86" fill="#4A2C20"/>
  <path d="M340 360 q20 -40 0 -70 M400 350 q20 -40 0 -70 M460 360 q20 -40 0 -70" stroke="#9aa5ad" stroke-width="10" fill="none"/>
  <text x="400" y="800" font-family="Georgia, serif" font-size="48" fill="#1F2B38" text-anchor="middle">Cardamom season is here</text>
  <text x="400" y="870" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#666" text-anchor="middle">Three new drinks. One cozy lineup.</text>
  <text x="400" y="910" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#666" text-anchor="middle">Available in stores December 1.</text>
  <rect x="250" y="980" width="300" height="80" rx="40" fill="#2D5A4A"/>
  <text x="400" y="1032" font-family="Helvetica, Arial, sans-serif" font-size="30" font-weight="bold" fill="#fff" text-anchor="middle">See the menu</text>
  <text x="400" y="1320" font-family="Helvetica, Arial, sans-serif" font-size="20" fill="#999" text-anchor="middle">Northwind Coffee Co · 12 Harbor St · Unsubscribe</text>
</svg>`);
