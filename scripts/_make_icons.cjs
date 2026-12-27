// Design sources for the theme icons. Only asset generation needs Node and sharp.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const root = path.join(__dirname, '..');
const icons = path.join(root, 'assets/icons');
const sizes = [16, 24, 32, 48, 64, 128, 256];
const macSizes = {icp4:16, ic11:32, icp5:32, ic12:64, ic07:128, ic13:256, ic08:256, ic14:512, ic09:512, ic10:1024};

// Top and base of the tile, then three ribbon stops and its bevel.
const palettes = {
  aurora:   '193276 070d30 66f5ff 2565fd 8314f5 bdfdff',
  cyber:    '0f3432 050f1a a7ff9c 20f5ac 00a595 aaffc5',
  ember:    '692027 220914 ffd562 ff6a18 d81531 fff2ab',
  abyss:    '075676 021b39 7afdf4 0bc7d8 0353a2 b4fffa',
  nebula:   '422483 120c3c ffabee 9855fa 4627d3 ffe7ff',
  prism:    '2d386c 10112b 68f6ff 9075ff ff53b9 e4fbff',
  obsidian: '353338 0b0a0f fff5b6 ecb75a 98601f fff3cc',
  paper:    'fff8e3 e6c194 e2a966 b56b37 743420 ffd89d',
  snow:     'faffff c4d5f1 96ceff 467adc 5847aa ffffff',
  sakura:   'fff6fa f4b4ce ff9fb4 e04e84 98205f fff7fa',
  celadon:  'f1fff7 a0d8c9 92e8c8 279e8e 065561 e8ffeb',
  shuimo:   'faf9f0 c9c7b9 f8f7e9 b2bcb7 353c42 6a726c',
  daiqing:  'defff2 83b6b1 b1dac4 228080 103a55 fbe3a1',
  zhusha:   'fff8e2 ecc18b ff8352 d33621 8b151d ffc668',
  yemo:     '263449 080f21 334d65 182840 091525 e3be77',
};
const repeat = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('');
const star = (x, y, r) => `<path fill="#fff" transform="translate(${x} ${y}) scale(${r})"
  d="M0-1Q.1-.1 1 0Q.1.1 0 1Q-.1.1-1 0Q-.1-.1 0-1"/>`;
const stars = star(34,34,1.8) + star(66,57,1.4) + star(61,26,1.2) +
  '<path d="M40 26h.1m23 8h.1M35 51h.1m8 8h.1m12-29h.1" stroke="white" stroke-width=".85" stroke-linecap="round"/>';
const waves = (color, opacity) => `<g stroke="#${color}" fill="none" opacity="${opacity}" stroke-width=".55">
  ${repeat(6,i=>`<path transform="translate(0 ${i*2.4})" d="M22 55Q36 63 53 57T77 56"/>`)}
</g>`;
const motifs = {
  aurora: `${stars}
    <path fill="#6fffea" opacity=".65" d="M23 52C36 56 46 29 59 33S67 32 78 21V32C60 45 56 29 42 53S31 62 23 64Z"/>
    <path fill="#f090ff" d="M24 67C38 65 38 48 54 46S65 50 75 39V64Q48 46 24 75Z"/>
    <path fill="#5c32e6" d="M24 79C41 52 52 62 61 53Q70 44 77 51V90H24Z"/>
    ${star(50,42,11)}${star(60,32,3.3)}`,
  cyber: `<path stroke="#007963" fill="none" stroke-width="1" opacity=".7" d="M26 32H37L49 20M25 38H34L40 32M75 49H66L54 61V74M75 55H67L59 63V74"/>
    <path fill="#fc2baf" d="M27 49h10v4H27zM61 32h15v4H61zM47 64h18v3H47z"/>
    <path fill="#062426" d="M51 27H63L51 42H64L39 64L46 48H35Z"/>
    <path fill="#fff" d="M36 47L51 26H63L60 29H52L41 43Z"/>`,
  ember: `<path fill="#ffbf3d" d="M24 75Q19 55 31 46Q29 54 38 60L46 57L70 39Q81 60 70 73Z" opacity=".7"/>
    <path fill="#ff6212" d="M22 55Q34 60 39 75L63 68Q71 59 74 44V88H22Z"/>
    <path fill="#fff8c5" d="M47 23C51 34 35 39 35 51C35 60 44 64 51 64C71 61 68 44 59 35C60 42 56 45 55 45C57 35 53 28 47 23Z"/>
    <path fill="#ff7821" d="M51 46C49 53 39 58 51 65C60 62 58 53 51 46Z"/>
    <path fill="#fff7bd" d="M34 41q-3-4 3-9q1 7-3 9m29-8q-5-3-4-6q5 1 4 6"/>`,
  abyss: `<path fill="#027498" d="M22 55C34 37 42 32 58 43Q67 49 78 42V83H22Z" opacity=".42"/>
    <path fill="#f4fffe" d="M25 48C40 56 44 31 57 33C65 33 68 40 65 46C64 40 58 41 55 45C48 57 63 58 74 52V86H25Z"/>
    <path fill="#158ddb" d="M25 56C46 54 42 36 58 37C46 41 48 63 75 55V88H25Z"/>
    <path fill="#094ba2" d="M25 67Q34 64 44 54Q59 68 75 60V85H25Z"/>
    <path fill="#49e2e7" d="M26 63Q44 54 44 44Q39 55 26 56Z"/>
    <circle cx="41" cy="35" r="2" fill="white"/><circle cx="49" cy="29" r="1.1" fill="white"/>`,
  nebula: `${stars}
    <defs><linearGradient id="planet" x2=".4" y2="1"><stop stop-color="#fffcdc"/><stop offset=".55" stop-color="#ffb4da"/><stop offset="1" stop-color="#ea69f0"/></linearGradient></defs>
    <g transform="rotate(-30 50 44)">
      <ellipse cx="50" cy="44" rx="22" ry="6" fill="none" stroke="#fff" stroke-width="2.4"/>
      <circle cx="50" cy="44" r="13.4" fill="url(#planet)"/>
      <path d="M36 45Q48 52 64 45L62 51Q49 57 39 52Z" fill="#9e55db"/>
      <path d="M28 44a22 6 0 0 0 44 0" stroke="white" fill="none" stroke-width="2.4"/>
    </g>${star(39,28,3)}`,
  prism: `<path fill="#32defb" d="M26 24L54 19L29 57Z"/><path fill="#e9b1ff" d="M59 17L71 52L73 22Z"/>
    <path fill="#a721ff" d="M71 35L43 69L73 86Z"/><path fill="#4744ee" d="M27 34L53 82L25 88Z"/>
    <path fill="#ff80cf" d="M72 52L54 65L72 80Z"/>
    <path fill="#ecfffd" d="M50 28L67 55H33Z"/><path fill="#5cf4ff" d="M50 35L50 51H40Z"/>
    <path fill="#9646fa" d="M50 35L60 51H50Z"/><path fill="#ff73bb" d="M50 46L60 51H50Z"/>
    <path fill="white" d="M27 49L43 44L44 46L27 52Z"/>`,
  obsidian: `<path fill="#fff2b3" d="M26 21L73 19L28 46Z"/><path fill="#72421d" opacity=".3" d="M25 54L72 37V43L25 79Z"/>
    <path fill="#261e22" d="M50 26L65 43L50 61L35 43Z"/>
    <path fill="#ffe398" d="M50 32L59 43H50V55L41 43H50Z"/>
    <path stroke="#fff8ce" stroke-width=".65" d="M50 25L66 43L50 62L34 43Z" fill="none"/>`,
  paper: `<path fill="#7d321c" opacity=".45" d="M27 71L73 48V85H27Z"/>
    <path fill="#fff3cd" d="M36 63L41 50C39 38 49 28 66 26L61 38L54 41L60 40Q56 50 45 52L58 33Q49 41 39 63Z"/>
    <path d="M43 59H61M46 63H55" stroke="#ffe4a5" stroke-width=".9" stroke-linecap="round"/>`,
  snow: `<g fill="none" stroke="white" stroke-linecap="round" stroke-width="2.8">
    ${repeat(6,i=>`<path transform="rotate(${i*60} 50 43)" d="M50 43V26M45 30L50 35L55 30"/>`)}</g>
    <path fill="#b9e6ff" d="M25 54L44 67L58 58L66 62L75 54V88H25Z"/>
    <path fill="#799bde" d="M25 72L55 59L66 70L75 66V88H25Z"/>${star(35,27,1.8)}${star(65,55,2)}`,
  sakura: `<g transform="rotate(12 50 43)">
    ${repeat(5,i=>`<path transform="rotate(${i*72} 50 43)" fill="#fff6f5" d="M50 42C42 39 41 29 47 26L50 29L53 26C59 29 58 39 50 42"/>`)}
    <circle cx="50" cy="43" r="4" fill="#ffcf78"/>
    ${repeat(5,i=>`<circle transform="rotate(${i*72} 50 43)" cx="50" cy="36" r="1" fill="#fa7f91"/>`)}
    </g><path fill="#ffcadc" d="M34 55Q42 60 34 64Q30 61 34 55M65 24Q67 31 61 31Q59 26 65 24M61 69Q58 62 66 62Q68 67 61 69"/>`,
  celadon: `${waves('b1fff3',.65)}
    <path fill="#c9fff0" d="M50 54Q33 57 31 41Q47 41 50 54Q53 41 69 41Q67 57 50 54"/>
    <path fill="#eaffec" d="M50 53Q35 49 36 33Q50 38 50 53Q50 38 64 33Q65 49 50 53"/>
    <path fill="#fffef0" stroke="#39ac8b" stroke-width="1" d="M50 53Q37 39 50 26Q63 39 50 53Z"/>
    <path d="M41 57Q50 58 59 57" fill="none" stroke="#ffe3a1" stroke-linecap="round" stroke-width="1.2"/>`,
  shuimo: `<circle fill="#cb3823" cx="58" cy="32" r="6.2"/>
    ${gradient('mist',['535d5d','f7f6ed'],'0')}
    <path fill="url(#mist)" d="M24 46Q30 36 34 40L37 35L39 36Q44 27 47 34L52 41Q57 48 65 37L68 39L76 32V53H24Z"/>
    <path fill="url(#mist)" d="M24 38Q31 41 34 45L38 43L40 48Q46 54 50 46L54 45L56 42L58 43L61 41Q64 48 74 46V58H24Z"/>
    <path fill="#354246" d="M24 58Q34 54 36 49L39 47L42 40L44 39L45 42L47 43L51 51L58 57L67 51L76 54V84H24Z"/>
    <path fill="#b6beb6" d="M44 39L42 46L39 48L38 52L31 56L37 48L39 47L42 40Z"/>
    <path fill="#e0e2d7" d="M24 60Q45 50 74 55L74 78H24Z"/>
    <path fill="#162429" d="M25 55L43 63Q50 59 55 59Q60 55 64 48L66 49L69 44L74 47V88H25Z"/>
    <path fill="#f5ecdb" d="M22 63Q46 62 59 57Q49 63 34 65Z"/>`,
  daiqing: `<circle fill="#fff2bf" cx="43" cy="32" r="6"/>
    <path fill="#99ddc0" d="M26 48Q33 37 38 41C51 56 51 28 61 33Q64 34 75 50V85H26Z"/>
    <path fill="#288e87" d="M26 36C42 31 40 59 52 50S66 38 75 46V85H26Z"/>
    <path fill="#09495f" stroke="#f3d898" stroke-width=".8" d="M26 57Q39 56 45 50C55 38 60 76 75 53V85H26Z"/>
    <path fill="#10324e" stroke="#dab872" stroke-width=".75" d="M25 68Q52 64 58 54T75 42V87H25Z"/>`,
  zhusha: `<circle cx="54" cy="37" r="11" fill="#ffda83"/>
    <path fill="none" stroke="#ffda83" opacity=".8" stroke-width=".6" d="M40 37a14 14 0 1 1 28 0"/>
    <path fill="#a6241e" d="M27 58L52 43L76 47V86H27Z"/>
    <path fill="#fff8dd" d="M25 53H43Q53 53 53 46Q53 40 47 40Q42 40 42 44Q42 48 46 48Q44 46 46 45Q49 44 49 47Q49 50 44 50Q38 50 38 44Q38 36 47 36Q57 36 57 46Q57 57 43 57H25Z"/>
    <path fill="#fff8dd" d="M24 45H31Q31 39 40 39L39 46H24ZM54 45H74V49H54Z"/>
    <path fill="none" stroke="#ffda83" stroke-width="1.3" stroke-linecap="round" d="M36 61H47Q54 61 58 54H75M51 32H29"/>`,
  yemo: `${stars}<path fill="#ffe4a1" d="M52 27A13 13 0 1 0 63 43A12 12 0 0 1 52 27Z"/>
    ${star(58,34,3.1)}
    <path fill="#223751" stroke="#efd296" stroke-width=".7" d="M23 60Q34 50 44 57Q48 59 55 56Q66 49 74 54V90H23Z"/>
    <path fill="#0b1528" stroke="#af8955" stroke-width=".7" d="M24 56Q31 54 49 61T76 58V90H24Z"/>`,
};

// At 16 px the picture inside the ribbon has only 8–10 pixels across.
// Use bold silhouettes instead of scaling down fine texture and hairlines.
const smallMotifs = {
  aurora: `<path fill="#cf6eff" d="M22 62Q38 67 48 54T75 44L75 63Q60 52 47 66T22 75Z"/>
    <path fill="white" d="M50 22Q53 38 68 41Q53 44 50 60Q47 44 32 41Q47 38 50 22"/>`,
  cyber: '<path fill="#04171d" d="M50 24H65L53 39H66L37 66L46 47H33Z"/>',
  ember: `<path fill="#fffce0" d="M46 23C46 36 33 40 34 51C35 68 65 68 66 49Q66 42 60 34L56 43Q56 31 46 23Z"/>
    <path fill="#f84915" d="M51 46Q36 63 51 65Q63 62 51 46Z"/>`,
  abyss: `<path fill="#0451b2" d="M22 49Q38 54 47 40T76 43V84H22Z"/>
    <path fill="white" d="M22 47C42 52 41 29 56 30Q67 30 68 45C55 33 49 54 75 54V63Q43 62 50 43Q37 60 22 58Z"/>`,
  nebula: `<circle cx="50" cy="43" r="14" fill="#ffe2f7"/>
    <path d="M31 56L69 30" stroke="#7032cb" stroke-width="8"/>
    <path d="M31 56Q53 47 69 30" stroke="white" fill="none" stroke-width="5"/>`,
  prism: `<path fill="#0de7fa" d="M23 18H65L25 79Z"/><path fill="#ff39ad" d="M72 21L73 83L40 75Z"/>
    <path fill="white" d="M50 24L68 58H32Z"/><path fill="#733ae9" d="M50 38L58 52H42Z"/>`,
  obsidian: '<path fill="#28191b" d="M50 24L67 43L50 62L33 43Z"/><path fill="#ffed9f" d="M50 36L57 43L50 50L43 43Z"/>',
  paper: '<path fill="#fff5d8" d="M33 63L40 45Q41 30 67 25Q66 49 47 51L40 63Z"/>',
  snow: `<path stroke="white" stroke-width="5" stroke-linecap="round" d="M50 26V60M35 34L65 52M35 52L65 34"/>`,
  sakura: `<g fill="#fff6f5">${repeat(5,i=>`<circle transform="rotate(${i*72} 50 43)" cx="50" cy="32" r="7.7"/>`)}</g>
    <circle cx="50" cy="43" r="5" fill="#ff8a33"/>`,
  celadon: `<path fill="#fffef3" d="M50 50Q40 38 50 24Q60 38 50 50M50 58Q32 58 31 37Q44 40 50 54Q56 40 69 37Q68 58 50 58"/>`,
  shuimo: `<circle cx="58" cy="32" r="8" fill="#df2f18"/>
    <path fill="#334047" d="M25 57L42 35L55 55L72 42V85H25Z"/><path fill="#e2e8de" d="M25 52L52 60L25 65Z"/>`,
  daiqing: `<circle fill="#ffefac" cx="42" cy="33" r="8"/>
    <path fill="#70e5b4" d="M24 44L44 51L60 33L75 52V85H24Z"/>
    <path fill="#064064" d="M25 49L44 56L65 44L76 52V90H25Z"/>`,
  zhusha: `<circle cx="54" cy="37" r="12" fill="#ffdf86"/>
    <path fill="#fffce6" d="M26 43H34A11 11 0 1 1 45 57H26V51H45A5 5 0 1 0 40 46V49H26ZM53 47H74V53H53Z"/>`,
  yemo: '<path fill="#ffdfa0" d="M51 26A16 16 0 1 0 66 47A15 15 0 0 1 51 26Z"/>',
};

const tile = 'M50 6C70 6 80 6 87 13S94 30 94 50S94 80 87 87S70 94 50 94S20 94 13 87S6 70 6 50S6 20 13 13S30 6 50 6Z';
const ribbon = 'M28 27Q28 18 37 18H63Q72 18 72 27V79Q72 84 68 81L51.5 68.5Q50 67.4 48.5 68.5L32 81Q28 84 28 79Z';

function gradient(id, colors, x = '.35') {
  const stops = colors.map((hex,i) => `<stop offset="${i/(colors.length-1)}" stop-color="#${hex}"/>`);
  return `<linearGradient id="${id}" x2="${x}" y2="1">${stops.join('')}</linearGradient>`;
}

function draw(name, size) {
  const [top, bottom, start, middle, end, bevel] = palettes[name].split(' ');
  const small = size <= 24;
  const canvas = size <= 32 ? 512 : 2048;
  const scaleX = size === 16 ? 1.42 : size === 24 ? 1.32 : 1.14;
  const smallTransform = `translate(50 50) scale(${scaleX} 1.16) translate(-50 -50)`;
  const light = ['snow','sakura','celadon','shuimo','daiqing','paper','zhusha'].includes(name);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${canvas}" height="${canvas}">
  <defs>
    ${gradient('base', [top,bottom])}
    ${gradient('face', [start,middle,end], '.22')}
    ${gradient('edge', [bevel,start,end,bevel], '.7')}
    <radialGradient id="glow"><stop stop-color="#${middle}"/><stop offset="1" stop-color="#${middle}" stop-opacity="0"/></radialGradient>
    <linearGradient id="light" x2=".45" y2="1"><stop stop-color="white" stop-opacity=".42"/><stop offset=".55" stop-color="white" stop-opacity="0"/></linearGradient>
    <linearGradient id="rim" x2=".2" y2="1"><stop stop-color="white" stop-opacity=".8"/><stop offset=".5" stop-color="white" stop-opacity=".04"/><stop offset="1" stop-color="white" stop-opacity=".32"/></linearGradient>
    <clipPath id="cut"><path d="${ribbon}"/></clipPath>
    <clipPath id="frame"><path d="${tile}"/></clipPath>
    <filter id="soft" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="3.2"/></filter>
    <filter id="contact" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1"/></filter>
  </defs>
  <path d="${tile}" transform="translate(0 1.7)" fill="#001121" opacity=".34" filter="url(#contact)"/>
  <path d="${tile}" fill="url(#base)"/>
  <g clip-path="url(#frame)">
    <ellipse cx="47" cy="45" rx="56" ry="59" fill="url(#glow)" opacity="${light ? .23 : .58}"/>
    <path d="${tile}" fill="url(#light)" opacity="${light ? 1 : .26}"/>
    <path d="${tile}" fill="none" stroke="url(#rim)" stroke-width="1.6"/>
    <g transform="${size <= 32 ? smallTransform : 'scale(1)'}">
      <path d="${ribbon}" fill="#000517" opacity="${light ? .36 : .73}" transform="translate(0 4)" filter="url(#soft)"/>
      <path d="${ribbon}" fill="#${end}" transform="translate(0 1.5)" stroke="#${end}" stroke-width="1"/>
      <path d="${ribbon}" fill="url(#face)"/>
      <g clip-path="url(#cut)">
        ${small ? smallMotifs[name] : motifs[name]}
        ${small ? '' : '<path d="M24 14H74L24 46Z" fill="url(#light)" opacity=".55"/>'}
      </g>
      <path d="${ribbon}" fill="none" stroke="${name==='yemo'?'#ecc888':'url(#edge)'}" stroke-width="${small && name==='yemo' ? 2.6 : name==='yemo' ? 1.3 : 1}"/>
      <path d="${ribbon}" fill="none" stroke="url(#rim)" stroke-width=".68"/>
    </g>
  </g></svg>`;
}

// Windows and browser ICO directory. A zero byte denotes 256 pixels.
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach((png, i) => {
    const at = 6 + i * 16;
    header[at] = header[at+1] = sizes[i] % 256;
    header.writeUInt16LE(1, at+4);
    header.writeUInt16LE(32, at+6);
    header.writeUInt32LE(png.length, at+8);
    header.writeUInt32LE(offset, at+12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images]);
}

function chunk(type, payload) {
  const header = Buffer.alloc(8);
  header.write(type);
  header.writeUInt32BE(payload.length + 8, 4);
  return Buffer.concat([header, payload]);
}

async function main() {
  const mac = path.join(root, 'launchers/macos');
  fs.mkdirSync(path.join(mac, 'DockIcons'), {recursive: true});
  for (const name of Object.keys(palettes)) {
    // Rasterize the vector at double the largest output size, once per theme.
    const master = await sharp(Buffer.from(draw(name, 2048))).png().toBuffer();
    const images = {};
    for (const size of new Set([...sizes, ...Object.values(macSizes)])) {
      const input = size <= 32 ? Buffer.from(draw(name, size)) : master;
      images[size] = await sharp(input).resize(size).png({compressionLevel: 9}).toBuffer();
    }
    const data = ico(sizes.map(size => images[size]));
    fs.writeFileSync(path.join(icons, 'icon-' + name + '.ico'), data);
    if (name === 'aurora') fs.writeFileSync(path.join(icons, 'bookmark.ico'), data);
    // Finder and the Dock before the first page load use the default theme.
    const parts = Object.entries(macSizes).map(([type, size]) => chunk(type, images[size]));
    const target = name === 'aurora' ? 'Bookmark.app/Contents/Resources/AppIcon.icns' : `DockIcons/${name}.icns`;
    fs.writeFileSync(path.join(mac, target), chunk('icns', Buffer.concat(parts)));
  }
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { draw, palettes };
