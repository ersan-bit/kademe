// KADEME uygulama simgesini (build/icon.png, 512×512) logodan üretir.
import sharp from 'sharp';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="512" height="512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1b3461"/><stop offset="1" stop-color="#0b1830"/></linearGradient></defs>
  <rect width="40" height="40" rx="9" fill="url(#g)"/>
  <path d="M8 9h8v8h8v8h8v6H8z" fill="#2bb3a3"/>
  <path d="M8 9h8v8h8v8h8" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="32" cy="25" r="2.6" fill="#ffffff"/>
</svg>`;

await sharp(Buffer.from(svg)).png().toFile('build/icon.png');
console.log('build/icon.png üretildi');
