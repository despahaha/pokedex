/* Pixel icons of our own (16x16, one letter per pixel, '.' is empty). icon(name) draws one as inline SVG rectangles. */
const ICON_PAL = { k:'#16161d', w:'#ffffff', g:'#c3c3cc', G:'#7c7c8a', r:'#e8402a', R:'#a5241a', y:'#ffd23f', Y:'#d39a12', b:'#46a3ff', B:'#1f63c2', c:'#8fe3ff', n:'#5cbf4a', m:'#efe0b0', M:'#c7ad6e', o:'#ef8a3c', O:'#b05a1c' };
const ICONS = {
  dex: [
    '................',
    '.kkkkkkkkkkkkkk.',
    '.krrrrrrrrrrrrk.',
    '.krkkkrrrrrrrrk.',
    '.kkwbbkryrnrbrk.',
    '.kkbbBkrrrrrrrk.',
    '.krkkkrrrrrrrrk.',
    '.kRRRRRRRRRRRRk.',
    '.kkkkkkkkkkkkkk.',
    '.krrrrrrrrrrrrk.',
    '.krkkkkkkkkkkrk.',
    '.krkcccccccckrk.',
    '.krkcwcccccckrk.',
    '.krkkkkkkkkkkrk.',
    '.kRRRRRRRRRRRRk.',
    '.kkkkkkkkkkkkkk.'
  ],
  map: [
    '..........kkk...',
    '.........krrrk..',
    '.........krwrk..',
    '.kkkkkkkkkrrrkk.',
    '.kmnnMmmbbkrkmk.',
    '.kmnnMmbbbMkbmk.',
    '.kmmnMmbbmMmmmk.',
    '.kmmmMmmmmMnnmk.',
    '.kbmmMmmmmMnnmk.',
    '.kbbmMmnnmMmmmk.',
    '.kbbmMnnnmMmbbk.',
    '.kmmmMmnmmMmbbk.',
    '.kmmmMmmmmMmmmk.',
    '.kMMMMMMMMMMMMk.',
    '.kkkkkkkkkkkkkk.',
    '................'
  ],
  badge: [
    '................',
    '.......kk.......',
    '......kyyk......',
    '.....kywyyk.....',
    '....kyyyyyYk....',
    '...kyyykkyyYk...',
    '..kyyykbbkyyYk..',
    '.kyyykbwbBkyyYk.',
    '.kyyykbbBBkyyYk.',
    '..kyyykBBkyyYk..',
    '...kyyykkyyYk...',
    '....kyyyyYYk....',
    '.....kyyYYk.....',
    '......kYYk......',
    '.......kk.......',
    '................'
  ],
  ball: [
    '................',
    '.....kkkkkk.....',
    '...kkrrrrrrkk...',
    '..krrwwrrrrrrk..',
    '.krrwwrrrrrrrRk.',
    '.krwrrrrrrrrrRk.',
    'krrrrrkkkkrrrrRk',
    'kkkkkkkwwkkkkkkk',
    'kkkkkkkwgkkkkkkk',
    'kwwwwwkkkkwwwwgk',
    '.kwwwwwwwwwwwgk.',
    '.kwwwwwwwwwwwgk.',
    '..kwwwwwwwwwgk..',
    '...kkggggggkk...',
    '.....kkkkkk.....',
    '................'
  ],
  bag: [
    '................',
    '......kkkk......',
    '.....k....k.....',
    '.....k....k.....',
    '..kkkkkkkkkkkk..',
    '..kooooooooOOk..',
    '..kooooyyoooOk..',
    '..kkkkkyykkkkk..',
    '..koooooooooOk..',
    '..koooooooooOk..',
    '..koOOOOOOOoOk..',
    '..koOoooooOoOk..',
    '..koOOOOOOOoOk..',
    '..kOOOOOOOOOOk..',
    '..kkkkkkkkkkkk..',
    '................'
  ],
  ask: [
    '................',
    '..kkkkkkkkkkkk..',
    '.kwwwwwwwwwwwwk.',
    '.kwwwwbbbbwwwwk.',
    '.kwwwbbwwbbwwwk.',
    '.kwwwwwwwbbwwwk.',
    '.kwwwwwwbbwwwwk.',
    '.kwwwwwbbwwwwwk.',
    '.kwwwwwwwwwwwwk.',
    '.kwwwwwbbwwwwwk.',
    '.kgwwwwwwwwwwgk.',
    '..kkkkwwkkkkkk..',
    '.....kwk........',
    '....kk..........',
    '................',
    '................'
  ],
  shiny: [
    '......k.........',
    '.....kyk........',
    '.....kyk........',
    '....kyyyk.......',
    '...kyywyyk......',
    'kyyyywwwyyyyk...',
    '...kyywyyk......',
    '....kyyyk.......',
    '.....kyk........',
    '.....kyk...k....',
    '......k...kyk...',
    '.........kywyk..',
    '..........kyk...',
    '...........k....',
    '................',
    '................'
  ],
  gear: [
    '................',
    '......kkkk......',
    '..kk..kggk..kk..',
    '..kgkkggggkkgk..',
    '...kggggggggk...',
    '..kggggkkggggk..',
    'kkkgggk..kgggkkk',
    'kgggggk..kgggggk',
    'kgggggk..kgggggk',
    'kkkgggk..kgggkkk',
    '..kggggkkggggk..',
    '...kggggggggk...',
    '..kgkkggggkkgk..',
    '..kk..kggk..kk..',
    '......kkkk......',
    '................'
  ]
};
const icon = name => {
  let out = '';
  ICONS[name].forEach((row, y) => {
    for (let x = 0, e; x < 16; x = e) {
      const ch = row[x];
      for (e = x + 1; e < 16 && row[e] === ch; e++);
      if (ch !== '.') out += `<rect x="${x}" y="${y}" width="${e - x}" height="1" fill="${ICON_PAL[ch]}"/>`;
    }
  });
  return `<svg class="px" viewBox="0 0 16 16" aria-hidden="true">${out}</svg>`;
};
