import fs from 'fs';
import path from 'path';

const file = fs.readFileSync('src/data/products.ts', 'utf8');
const regex = /image:\s*"([^"]+)"/g;
let match;
const matches = [];
while ((match = regex.exec(file)) !== null) {
  matches.push(match[1]);
}

console.log('Total product images referenced:', matches.length);
const missing = [];
matches.forEach(img => {
  const p = path.join('public', img.replace(/^\//, ''));
  if (!fs.existsSync(p)) missing.push(img);
});
console.log('Missing product images:', missing.length, missing);

const catFile = fs.readFileSync('src/data/categories.ts', 'utf8');
const catMatches = [];
while ((match = regex.exec(catFile)) !== null) {
  catMatches.push(match[1]);
}
console.log('Total category images referenced:', catMatches.length);
const missingCat = [];
catMatches.forEach(img => {
  const p = path.join('public', img.replace(/^\//, ''));
  if (!fs.existsSync(p)) missingCat.push(img);
});
console.log('Missing category images:', missingCat.length, missingCat);

