// KADEME uygulama simgesini (build/icon.png, 512×512) logodan üretir.
import sharp from 'sharp';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="512" height="512"><rect width="40" height="40" rx="7" fill="#1D2430"/><rect x="7" y="9" width="8.5" height="23" fill="#E6E9EE"/><rect x="15.5" y="16" width="8.5" height="16" fill="#9AA4B2"/><rect x="24" y="23" width="9" height="9" fill="#C99412"/></svg>`;

await sharp(Buffer.from(svg)).png().toFile('build/icon.png');
console.log('build/icon.png üretildi');
