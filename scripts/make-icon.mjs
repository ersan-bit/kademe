// KADEME uygulama simgesini (build/icon.png, 512×512) ana logodan (public/favicon.svg) üretir.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';

const svg = readFileSync('public/favicon.svg');
await sharp(svg, { density: 300 }).resize(512, 512).png().toFile('build/icon.png');
console.log('build/icon.png üretildi');
