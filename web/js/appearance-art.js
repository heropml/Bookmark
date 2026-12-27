// Local, scalable artwork for the appearance menu. Only built-in choice IDs enter the SVG.
// Each paint server belongs to its own preview, even for IDs used in several grids (ink, snow…).
const appearanceArt = (() => {
  function svg(group, id, [colors, shapes], box = "56 56") {
    const paint = `appearance-${group}-${id}`;
    const stops = colors.split(" ");
    const gradient = colors ? `<defs><linearGradient id="${paint}" x1=".2" y1="0" x2=".75" y2="1">
      ${stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="#${c}"/>`).join("")}
    </linearGradient></defs>` : "";
    const fit = group === "sky" ? "xMidYMid slice" : "xMidYMid meet";
    return `<svg viewBox="0 0 ${box}" preserveAspectRatio="${fit}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      ${gradient}${shapes.replaceAll("url(#paint)", `url(#${paint})`)}</svg>`;
  }
  const blue = "94f4ff 419bff 5740dc";
  const plum = "efb9ff b578f4 6340d7";
  const mint = "98ffe2 23d3ae 057676";
  const gold = "fff59c ffb333 f36617";
  const rose = "ffd4df ff7086 d52b63";
  const ice = "ecfeff 68ddff 1679de";
  const silver = "f9fcff a6bcd8 526787";
  const rim = 'stroke="#fff" stroke-opacity=".48" stroke-width="1.3"';
  const shine = 'stroke="white" stroke-width="2.3" opacity=".84"';
  const spark = (x, y, r, color = "white") =>
    `<path transform="translate(${x} ${y}) scale(${r / 10})" d="M0-10Q1-1 10 0Q1 1 0 10Q-1 1-10 0Q-1-1 0-10Z" fill="${color}"/>`;
  const heart = "M28 47C22 42 7 32 7 20C7 8 21 5 28 15C35 5 49 8 49 20C49 32 34 42 28 47Z";
  const power = `<path d="M18 13a18 18 0 1 0 20 0M28 6v21" stroke="url(#paint)" stroke-width="6"/>
    <path d="M28 6v18M17 13a18 18 0 0 0-6 10" ${shine}/>`;

  const menu = {
    skin: ["7df3ff 9981ff e349a2", `<g class="art-orbit">
      <ellipse cx="28" cy="28" rx="27" ry="10" transform="rotate(-32 28 28)" stroke="#b1a5ff" stroke-width="2.5"/>
      <circle cx="28" cy="28" r="18" fill="url(#paint)" ${rim}/>
      <path d="M11 29Q22 39 45 22Q46 29 42 36Q23 47 13 37Z" fill="#6631c5" opacity=".48"/>
      <path d="M16 22q3-7 11-8" ${shine}/>
      <path d="M5 42C11 52 57 24 51 14" stroke="#fce7ff" stroke-width="3"/>
      <circle cx="11" cy="42" r="3.6" fill="#ff9893"/>${spark(43,10,7,"#abefff")}
    </g>`],
    icon: [blue, `<rect x="6" y="9" width="34" height="37" rx="9" fill="#3477dc" stroke="#6adcff" stroke-width="1.5" transform="rotate(-14 23 28)"/>
      <g class="art-animated art-card"><g transform="rotate(10 33 29)">
        <rect x="15" y="10" width="35" height="38" rx="9" fill="#4237a3"/>
        <rect x="15" y="7" width="35" height="38" rx="9" fill="url(#paint)" ${rim}/>
        <path d="M32.5 13.5l3.9 8.2 9 1.1-6.6 6.3 1.6 8.9-7.9-4.4-8 4.4 1.6-8.9-6.5-6.3 9-1.1Z" fill="white"/>
      </g></g>`],
    layout: [mint, `<rect x="4" y="8" width="48" height="40" rx="8" fill="url(#paint)" ${rim}/>
      <path d="M5 19h46v20q0 8-8 8H13q-8 0-8-8Z" fill="#064456"/>
      <path d="M11 14h.1m5 0h.1m5 0h.1" stroke="#065566" stroke-width="3"/>
      <g fill="url(#paint)">
        <rect class="art-animated art-tile" x="10" y="24" width="14" height="18" rx="3"/>
        <rect class="art-animated art-tile" x="28" y="24" width="18" height="7" rx="2"/>
        <rect class="art-animated art-tile" x="28" y="35" width="18" height="7" rx="2" fill="#78ccf8"/>
      </g>`],
    motion: [gold, `<path d="M8 17h11M3 26h10M8 35h8" stroke="#ffae34" stroke-width="3.5"/>
      <g class="art-animated art-bolt">
        <path d="M32 5 14 32h14l-4 20 26-31H35l6-16Z" fill="url(#paint)" stroke="#f98934" stroke-width="1.6"/>
        <path d="M32 6 16 31h14l-4 15L42 25H29l11-19Z" fill="#fff6b4" opacity=".64"/>
        <path d="M33 7 19 28h10" ${shine}/>
      </g>`],
    trail: [rose, `<path class="art-animated art-stream" d="M5 43C19 43 7 20 24 24q14 6 21-13" stroke="#ff8eab" stroke-width="3" stroke-dasharray="1 6"/>
      <circle cx="7" cy="43" r="4" fill="#57cbff"/><circle cx="15" cy="29" r="4.5" fill="#a990ff"/>
      <g class="art-animated art-spark"><path d="M36 4Q38 18 51 20Q38 22 36 36Q34 22 21 20Q34 18 36 4" fill="url(#paint)" ${rim}/>
      ${spark(36,20,8,"#fff8e1")}</g>${spark(45,40,7,"#ffad75")}${spark(15,11,5,"#ffc2dc")}`],
    sky: ["dbbfff 9894ff 5842cf", `<path d="M36 8A21 21 0 1 0 49 36Q27 39 28 21Q28 13 36 8Z" fill="url(#paint)" ${rim}/>
      <path d="M11 29q1-12 13-16" ${shine}/>
      <g class="art-orbit">${spark(41,18,12,"#ffe190")}${spark(34,31,5,"#80f0ff")}${spark(12,9,4,"#ad98ff")}</g>
      <path d="M23 48a6 6 0 1 1 2-11 9 9 0 0 1 17 2 5 5 0 1 1 1 9Z" fill="#c9eaff" stroke="#91b0ff" stroke-width="1.5"/>`],
    fx: [mint, `<circle cx="28" cy="29" r="22" fill="#0f987a" fill-opacity=".17"/>
      <g class="art-animated art-power">${power}</g>`],
    presets: [gold, `<rect x="7" y="9" width="32" height="39" rx="6" transform="rotate(-12 23 28)" fill="#bf5523" stroke="#ffac53" stroke-width="1.6"/>
      <g class="art-animated art-card"><rect x="15" y="6" width="34" height="43" rx="6" fill="url(#paint)" ${rim}/>
      <path d="M25 6v22l7-5 7 5V6Z" fill="#a83427"/><path d="M23 35h18M23 41h11" stroke="#fffddb" stroke-width="3"/></g>`],
    wallpaper: [mint, `<rect x="4" y="8" width="48" height="40" rx="8" fill="url(#paint)" ${rim}/>
      <rect x="8" y="12" width="40" height="32" rx="5" fill="#12558a"/>
      <circle class="art-animated art-sun" cx="19" cy="22" r="6" fill="#ffda67"/>
      <path d="m8 38 10-9 13 10 8 5H13q-5 0-5-6Z" fill="#51aedb"/>
      <path d="m16 44 20-23 12 14v4q0 5-5 5Z" fill="url(#paint)"/><path d="m28 30 8-9 7 8-6-2-3 3-2-2Z" fill="white"/>`],
    advanced: [blue, `<path d="M7 12h42M7 28h42M7 44h42" stroke="url(#paint)" stroke-width="5"/>
      <g stroke="#296ece" stroke-width="2.4" fill="#e3f8ff">
        <circle class="art-animated art-slider" cx="18" cy="12" r="6"/>
        <circle class="art-animated art-slider" cx="39" cy="28" r="6"/>
        <circle class="art-animated art-slider" cx="23" cy="44" r="6"/>
      </g>`]
  };

  const bell = `<path d="M25 11V8a3 3 0 0 1 6 0v3M22 43a6 6 0 0 0 12 0" fill="#ff9123"/>
    <path d="M28 10c-8 0-13 6-13 15s-5 11-5 14q0 2 3 2h30q3 0 3-2c0-3-5-5-5-14S36 10 28 10Z" fill="url(#paint)" ${rim}/>
    <path d="M20 25q0-8 7-10M16 37h24" ${shine}/>`;
  const motion = {
    float: [blue, `<ellipse cx="28" cy="49" rx="15" ry="3" fill="#5d77e6" opacity=".34"/>
      <path d="M6 33V19m-4 4 4-4 4 4m40 10V19m-4 4 4-4 4 4" stroke="#3bace9" stroke-width="2.6"/>
      <g class="motion-anim motion-lift">
        <path d="m28 7 16 9v19l-16 9-16-9V16Z" fill="url(#paint)" ${rim}/>
        <path d="m12 16 16-9 16 9-16 9Z" fill="#a9edff"/><path d="M28 25l16-9v19l-16 9Z" fill="#4644c3" opacity=".58"/>
        <path d="m13 17 15 8 15-8M28 25v17" stroke="white" stroke-opacity=".72" stroke-width="1.6"/>
      </g>`],
    pulse: ["ffbad1 fe6f96 9936d7", `<circle cx="28" cy="28" r="24" stroke="#ed71ad" stroke-width="2.5" stroke-dasharray="4 6"/>
      <g class="motion-anim motion-breathe"><circle cx="28" cy="28" r="18" fill="url(#paint)" ${rim}/>
        <path d="M16 22q3-7 10-8" ${shine}/><path d="M13 29h8l4-8 6 14 4-6h8" stroke="white" stroke-width="3.2"/>
      </g>`],
    sweep: [blue, `<rect x="5" y="14" width="38" height="34" rx="8" fill="#6464d6" fill-opacity=".42"/>
      <rect x="10" y="9" width="38" height="34" rx="8" fill="url(#paint)" ${rim}/>
      <clipPath id="appearance-light-slot"><rect x="10" y="9" width="38" height="34" rx="8"/></clipPath>
      <g clip-path="url(#appearance-light-slot)"><path class="motion-anim motion-shine" d="M29 8h8L24 44h-8ZM40 8h3L30 44h-3Z" fill="white" opacity=".7"/></g>
      <path d="M16 36h12" ${shine}/>${spark(45,11,11,"#ffdf67")}`],
    sway: [gold, `<path d="M5 19Q1 33 9 43m-7-1 7 1 1-7M51 19q4 14-4 24m7-1-7 1-1-7" stroke="#ed9527" stroke-width="2.4"/>
      <g class="motion-anim motion-swing">${bell}</g>`],
    bounce: ["dbcdff 9864ff 4920c6", `<ellipse cx="28" cy="49" rx="16" ry="3" fill="#7657df" opacity=".35"/>
      <path d="M6 41Q0 18 22 9" stroke="#ab83ff" stroke-width="2.6" stroke-dasharray="3 5"/>
      <path d="m16 6 8 2-3 8M47 21l-3 5m8 3-5 2" stroke="#a78bfa" stroke-width="2.5"/>
      <g class="motion-anim motion-ball"><circle cx="28" cy="32" r="15" fill="url(#paint)" ${rim}/>
      <path d="M18 30q1-7 9-8" stroke="#fff" stroke-width="3.2"/><path d="M20 42q11 6 19-6" stroke="#d994ff" stroke-width="2"/></g>`],
    spin: [ice, `<g class="motion-anim motion-turn"><path d="M7 24A22 22 0 0 1 46 15m0-10v11l-11-1M49 32A22 22 0 0 1 10 41m0 10V40l11 1" stroke="url(#paint)" stroke-width="4.4"/>
        <path d="M28 13 40 28 28 43 16 28Z" fill="#2dcbb8" ${rim}/><path d="M28 13 40 28 28 43Z" fill="#2675df"/>
        <path d="M28 13 16 28h12Z" fill="#c2fcff"/>
      </g>`],
    ripple: [ice, `<g stroke="#1aabe6" stroke-width="2.3">
        <ellipse class="motion-anim motion-wave" cx="28" cy="40" rx="23" ry="9"/>
        <ellipse class="motion-anim motion-wave motion-wave-late" cx="28" cy="40" rx="15" ry="5.5"/>
      </g><path d="M28 4Q15 20 15 26a13 13 0 0 0 26 0Q41 20 28 4Z" fill="url(#paint)" ${rim}/>
      <path d="M20 26q0 6 6 8" stroke="white" stroke-width="3"/>`],
    flip: [blue, `<path d="M4 27Q6 10 24 8m28 21Q50 46 32 48" stroke="#6b96fa" stroke-dasharray="4 5" stroke-width="2.6"/>
      <g class="motion-anim motion-flip"><rect x="13" y="8" width="30" height="40" rx="8" fill="url(#paint)" ${rim}/>
      <path d="M20 28l6 6 11-13" stroke="white" stroke-width="4"/></g>`],
    shake: ["ffd087 ff7f40 de3447", `<path d="M7 12q-8 12 0 23m42-23q8 12 0 23M12 17q-4 7 0 13m32-13q4 7 0 13" stroke="#fb7a46" stroke-width="2.6"/>
      <g class="motion-anim motion-jitter">${bell}</g>`],
    zoom: [plum, `<g class="motion-anim motion-focus"><path d="M34 34 47 47" stroke="#9c78ec" stroke-width="8"/>
      <circle cx="23" cy="23" r="17" fill="url(#paint)" ${rim}/><circle cx="23" cy="23" r="11" fill="#532cb7" stroke="#ebdcff" stroke-width="2.2"/>
      <path d="M17 22q1-5 6-5M38 37l8 8" ${shine}/>${spark(26,26,5)}</g>`],
    slide: [mint, `<path d="M6 17h13M2 28h10M6 39h13" stroke="#22bea6" stroke-width="3.3"/>
      <g class="motion-anim motion-glide"><path d="m16 28 18-18 18 18-18 18Z" fill="url(#paint)" ${rim}/>
      <path d="M12 28h30M32 18l10 10-10 10" stroke="white" stroke-width="3.2"/></g>`],
    twist: ["ffb0af e966b6 8637d2", `<circle cx="28" cy="28" r="24" stroke="#c573d7" stroke-width="2.3" stroke-dasharray="2 6"/>
      <g class="motion-anim motion-twist">
        ${[0,90,180,270].map(a => `<path transform="rotate(${a} 28 28)" d="M28 28Q6 25 12 10Q28 3 28 28Z" fill="url(#paint)" ${rim}/>`).join("")}
        <circle cx="28" cy="28" r="5" fill="#fff1db"/>
      </g>`],
    blink: [gold, `<g class="motion-anim motion-flash"><path d="m28 3 5 15 15-6-9 14 13 8-16 1-1 16-8-13-13 10 5-16-16-5 16-5-6-15 13 10Z" fill="url(#paint)" ${rim}/>
      ${spark(28,27,14,"#fffbe5")}</g>`],
    drift: [ice, `<path d="M6 39q12 6 28 1t16 1M15 46q9 4 21 1" stroke="#419fce" stroke-width="2.6"/>
      <g class="motion-anim motion-drift"><path d="M15 35a9 9 0 0 1 0-18 13 13 0 0 1 26 1 8.5 8.5 0 1 1 0 17Z" fill="url(#paint)" ${rim}/>
      <path d="M20 16q4-9 13-5" ${shine}/></g>`],
    heartbeat: [rose, `<path d="M3 29h50" stroke="#f76c8b" stroke-width="2.3"/>
      <g class="motion-anim motion-heart"><path d="${heart}" fill="url(#paint)" ${rim}/>
      <path d="M13 20q1-6 6-6" ${shine}/><path d="M13 28h8l4-7 6 13 4-6h8" stroke="#fff" stroke-width="2.8"/></g>`],
    still: [silver, `<rect x="7" y="7" width="42" height="42" rx="13" fill="url(#paint)" ${rim}/>
      <rect x="11" y="11" width="34" height="34" rx="10" fill="#324768"/>
      <path d="M23 21v14m10-14v14" stroke="#fff" stroke-width="5" stroke-linecap="square"/>`]
  };

  const bubbles = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r/16})">
    <circle r="16" fill="#75d9ff" fill-opacity=".25" stroke="#67cbf5" stroke-width="2.4"/>
    <path d="M-11-3q2-7 9-8" stroke="#fff" stroke-width="3.6"/>
    <path d="M11 4q-2 6-9 7" stroke="#e898fc" stroke-width="2.8"/></g>`;
  const repeat = (n, draw) => Array.from({length: n}, (_, i) => draw(i)).join("");
  const crystal = repeat(6, i => `<path transform="rotate(${60*i} 28 28)" d="M28 5v23m-7-17 7 7 7-7" stroke="url(#paint)" stroke-width="3.6"/>`);
  const disabled = `<circle cx="28" cy="28" r="19" stroke="currentColor" stroke-width="4"/>
    <path d="M15 41 41 15" stroke="currentColor" stroke-width="4"/>`;
  const trail = {
    stardust: [blue, `<path d="M5 44Q22 44 35 14" stroke="url(#paint)" stroke-width="4" stroke-dasharray="1 8"/>
      ${spark(35,20,20,"url(#paint)")}${spark(35,20,9)}${spark(13,19,8,"#9386ff")}${spark(38,43,7,"#55c8ff")}`],
    comet: [ice, `<path d="M4 47Q15 21 29 11a12 12 0 1 1 16 18Q34 38 4 47Z" fill="url(#paint)" ${rim}/>
      <path d="m10 42 25-19-9 13Z" fill="#c5faff"/><circle cx="37" cy="20" r="8" fill="#fff"/>
      <path d="m8 27 10-12M28 45l15-8" stroke="#52baf4" stroke-width="2.6"/>`],
    bubble: ["", bubbles(33,22,17)+bubbles(14,39,9)+bubbles(11,12,5)],
    petal: ["fff1ef ff91bb df438d", `<path d="M11 42Q5 14 40 7l-2 9 10-3Q45 46 11 42Z" fill="url(#paint)" ${rim}/>
      <path d="M12 41Q26 25 37 22" ${shine}/><path d="M31 49Q34 39 47 41Q41 53 31 49" fill="#fa7baf"/>`],
    firefly: ["fcffac c9f834 66ae17", `<circle cx="27" cy="30" r="21" fill="#b8e820" opacity=".2"/>
      <g transform="rotate(35 28 28)"><path d="M25 17l-5-8m11 8 5-8" stroke="#7ac643" stroke-width="3"/>
      <path d="M27 22C3 12 1 38 19 34ZM29 22C53 12 55 38 37 34Z" fill="#8fe4dc" ${rim}/>
      <rect x="20" y="15" width="16" height="29" rx="8" fill="url(#paint)" stroke="#95c940" stroke-width="2"/>
      <path d="M20 26v-3a8 8 0 0 1 16 0v3Z" fill="#29493b"/><path d="M25 34v2" ${shine}/></g>
      ${spark(11,11,5,"#b5ec39")}${spark(44,44,6,"#99de32")}`],
    rainbow: ["", `<g stroke-width="5">
      ${["#fa6688","#ffad47","#fde76e","#2adaa9","#5096ff"].map((color,i) =>
        `<path d="M${5+i*4} 35a${23-i*4} ${23-i*4} 0 0 1 ${46-i*8} 0" stroke="${color}"/>`).join("")}
      </g><path d="M8 43a5 5 0 0 1-1-10 7 7 0 0 1 14 3 4 4 0 0 1-1 7Z" fill="#cff3ff" stroke="#89bce7"/>`],
    sparkle: [gold, `${spark(23,31,24,"url(#paint)")}${spark(23,31,12,"#fffbcd")}
      ${spark(41,13,12,"#ffb930")}${spark(46,39,6,"#fc9033")}${spark(9,12,5,"#ffc943")}`],
    sparks: [gold, `<path d="M26 49C6 44 8 25 17 14Q16 22 21 23Q32 15 28 4Q48 16 41 29l6-4Q49 46 26 49Z" fill="url(#paint)" ${rim}/>
      <path d="M28 49Q14 43 29 26Q28 32 34 35Q40 43 28 49" fill="#fff5bd"/><path d="m7 16-2-5m37 1 4-6" stroke="#f98d34" stroke-width="3"/>`],
    ribbon: ["56d6fc 775aff f045b9", `<path d="M10 14Q13 4 27 7l-5 8Q10 13 13 24Z" fill="#278edd"/>
      <path d="M47 39Q43 52 29 49l6-9Q47 41 43 32Z" fill="#7435b3"/>
      <path d="M10 14C10 28 47 17 47 39Q46 44 40 47C37 34 4 40 7 20Q7 17 10 14Z" fill="url(#paint)" ${rim}/>
      <path d="M12 22c7 9 22 3 29 13" stroke="white" stroke-opacity=".6" stroke-width="2"/>`],
    notes: [plum, `<path d="M17 34V13l28-6v29c0 10-17 11-17 3 0-5 6-8 12-7V19l-18 4v18c0 10-17 11-17 3 0-5 6-9 12-8Z" fill="url(#paint)" ${rim}/>
      <path d="m21 16 19-4" ${shine}/>${spark(8,24,5,"#a980ff")}`],
    pixels: ["", `<path d="M6 32h13v13H6Z" fill="#7772fe"/><path d="M19 19h13v13H19Z" fill="#21d2e6"/>
      <path d="M32 6h13v13H32Z" fill="#fb67b9"/><path d="M34 34h10v10H34Z" fill="#2cdab1"/>
      <path d="M8 11h6v6H8ZM45 23h6v6h-6Z" fill="#ffbb51"/>`],
    crystal: [ice, `${crystal}<path d="m28 20 8 8-8 8-8-8Z" fill="#ecfeff" stroke="#31b9ec" stroke-width="2"/>`],
    ink: ["91acc6 3c5879 0f172a", `<path d="M25 7Q10 23 10 33a16 16 0 0 0 32 0Q42 25 25 7Z" fill="url(#paint)" stroke="#809cb9" stroke-width="1.6"/>
      <path d="M17 33q0 6 6 8" ${shine}/><circle cx="44" cy="15" r="5" fill="#6382a5"/>
      <circle cx="46" cy="44" r="3" fill="#719bc2"/><circle cx="9" cy="20" r="2.6" fill="#7691b2"/>`],
    hearts: [rose, `<path d="${heart}" fill="url(#paint)" ${rim}/><path d="M13 21q1-6 7-6" stroke="white" stroke-width="3"/>
      ${spark(45,39,8,"#ffae7c")}${spark(10,9,5,"#ff7c9c")}`],
    smoke: ["abc4e5 7091c1 475c87", `<path d="M15 48C53 41-4 23 32 5 20 22 67 41 15 48Z" fill="url(#paint)" ${rim}/>
      <path d="M10 20C0 36 23 34 16 43M43 33Q54 21 38 15" stroke="url(#paint)" stroke-width="4"/>`],
    none: ["", disabled]
  };

  // Show the same bookmark in each material so the frame and silhouette can be compared.
  const mark = (color = "url(#paint)", stroke = "none") =>
    `<path d="M18 41V18q0-4 4-4h12q4 0 4 4v23l-10-7Z" fill="${color}" stroke="${stroke}" stroke-width="1.8"/>`;
  const tile = (radius, fill, edge, width = 2) =>
    `<rect x="6" y="6" width="44" height="44" rx="${radius}" fill="${fill}" stroke="${edge}" stroke-width="${width}"/>`;
  const icon = {
    logo: [blue, tile(12,"#7192ef20","#808fb77d",1)+mark()+spark(28,23,7)],
    letter: [blue, tile(11,"url(#paint)","#96dcff",1)+'<path d="M18 39 28 17l10 22m-16-7h12" stroke="white" stroke-width="4"/>'],
    glass: ["87eaffda 4387c69c 9173f1ca", `${tile(12,"url(#paint)","#c9f4ff",1.5)}
      ${mark("#184e9880","#f2fcff")}
      <path d="M9 29V18a9 9 0 0 1 9-9h20q5 0 8 5Q30 27 9 29Z" fill="white" opacity=".27"/>
      <path d="M10 20v-2a8 8 0 0 1 8-8h7" ${shine}/>
      <path d="M46 36v2a8 8 0 0 1-8 8h-4" stroke="#ebdfff" stroke-width="1.6"/>`],
    neon: ["5bfaff 6374ff f269fc", tile(22,"#0c1532","url(#paint)",4)+mark("none","#54fbff")+spark(28,23,6,"#fb7afb")],
    gem: [blue, `<path d="M28 2 54 28 28 54 2 28Z" fill="url(#paint)" ${rim}/>
      <path d="M28 2 18 22 2 28ZM54 28 38 33 28 54Z" fill="#fff" opacity=".44"/>
      <path d="M28 2 38 22 54 28ZM2 28 18 33 28 54Z" fill="#3b46a5" opacity=".5"/>${mark("white")}`],
    holo: ["76ffe3 9a9aff f27cde", `<path d="M12 5h32l9 12-10 33H13L3 17Z" fill="url(#paint)" ${rim}/>
      <path d="M6 25 45 7l6 9-42 19Z" fill="#ffdffa" opacity=".72"/>
      <path d="m10 38 39-17-2 7-35 16Z" fill="#82f6ff"/>${mark("#373277")}`],
    mono: [silver, tile(11,"#242c3e","#8795ac")+tile(11,"none","#dee9f655",6)+mark()+spark(28,22,5)],
    pixel: ["", `<path d="M10 10h42v42H10Z" fill="#ed4aa7"/>${tile(1,"#0b1d24","#00e692",3)}
      <path d="M17 41V15h22v26h-6v-5H23v5Z" fill="#5cf3ad"/><path d="M21 19h5v5h-5Z" fill="#fff"/>`],
    outline: [blue, `<rect x="6" y="6" width="44" height="44" rx="11" stroke="#519ee9" stroke-width="2.5" stroke-dasharray="4 5"/>${mark("none","url(#paint)")}${spark(28,23,6,"#58b3ff")}`],
    halo: [plum, tile(22,"url(#paint)","#bcaaff",4)+'<circle cx="28" cy="28" r="17.5" stroke="white" stroke-opacity=".75" stroke-width="2"/>'+mark("#fff")],
    frame: [blue, tile(7,"#7294fe22","url(#paint)",3.5)+mark()+spark(28,23,6)],
    badge: [gold, tile(5,"#71381d","#ee9e3a",4)+tile(5,"none","#ffeca7",1.5)+mark()+spark(28,23,6,"#87411c")],
    ink: ["86e8ca 1a997a 19483f", tile(7,"#3aa0881c","#439b83",1)+mark()+'<path d="m15 42 10-5M39 12l2-2m2 7h.1M12 30h.1" stroke="#2ca987" stroke-width="3"/>'],
    grain: ["", `${tile(10,"#506187","#8da1bf",1)}
      <path d="M9 17 16 47M15 11l8 36M21 10l8 36M27 10l8 36M33 10l8 36M39 10l8 32M45 10l3 14" stroke="#adc1e7" stroke-opacity=".52" stroke-width="2.5"/>
      ${mark("#eef7ff")}`],
    mirror: ["efffff 8bd3ef 335379 a8dfef", `${tile(22,"url(#paint)","#8fc5e6")}
      <path d="M10 28Q13 9 34 10" stroke="white" stroke-width="3" opacity=".82"/>
      ${mark("#1a4067","#ddf6ff")}<path d="M7 23 42 12l6 7L9 32Z" fill="white" opacity=".38"/>`],
    circuit: [mint, `${tile(10,"#103849","#37c6ba")}
      <path d="M6 18h6l5 5M6 37h7l3-3m34-16h-6l-5 5m11 14h-7l-3-3M28 6v7m0 28v8" stroke="#62dcc9" stroke-width="2"/>
      ${mark()}<path d="M28 23v4" stroke="#143452" stroke-width="5"/>`]
  };

  // Miniatures share an 80 × 48 grid. Use the theme's foreground for secondary detail.
  const box = (x, y, w, h, opacity = 1, r = 2) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="currentColor" opacity="${opacity}"/>`;
  const row = (y, n, w, h, gap = 4) => repeat(n, i => box(4+(w+gap)*i,y,w,h));
  const layout = {
    classic: [4,19,34].map(y => [4,42].map(x =>
      box(x,y,34,11,.16,3)+box(x+3,y+2,7,7)+box(x+13,y+4,17,3,.8)).join("")).join(""),
    compact: repeat(4, i => row(4+11*i,3,22,8,3)),
    list: repeat(3, i => box(5,4+15*i,10,10)+box(20,5+15*i,32,4)+box(20,11+15*i,54,3,.35)),
    icons: repeat(3, i => repeat(5, j => box(5+15*j,4+15*i,10,10,1,5))),
    board: repeat(3, i => {
      const x = 4+25*i;
      return box(x,3,22,42,.14,4)+box(x+3,7,12,4)+repeat([2,1,3][i],j => box(x+3,15+10*j,16,7,.68));
    }),
    tree: `<path d="M12 14v23h11m-11-13h11" stroke="currentColor" stroke-width="2"/>
      <path d="M4 4h9l3 3h9v9H4Zm18 15h7l2 2h9v8H22Zm0 14h7l2 2h9v8H22Z" fill="currentColor"/>
      ${box(47,3,29,42,.16,4)}${repeat(4,i => box(52,9+i*9,i===3?12:19,4))}`,
    tabs: box(4,4,21,7)+box(29,4,21,7,.36)+box(54,4,21,7,.36)+box(4,15,71,30,.16,4)+
      repeat(3,i => box(10,20+8*i,24,4)+box(42,20+8*i,25,4)),
    start: box(29,4,22,6)+box(10,16,60,9,.4,5)+repeat(4, i => box(12+i*15,32,11,11,1,5.5)),
    accordion: box(4,3,72,26,.15,4)+box(4,33,72,12,.24,4)+box(22,8,46,4)+box(22,37,46,4)+
      `<path d="m10 9 3 3 3-3m-4 27 3 3-3 3" stroke="currentColor" stroke-width="2.4"/>`+repeat(3,i => box(10+21*i,17,17,7,.75)),
    waterfall: repeat(3,i => {
      const h = [26,12,21][i];
      return box(4+i*25,3,22,h)+box(4+i*25,h+7,22,38-h,.5);
    }),
    shelves: row(3,3,21,13)+box(3,19,74,3,.5)+box(4,26,21,13)+box(29,26,21,13)+box(3,42,74,3,.5)+
      '<path d="m61 27 7 5-7 5" stroke="currentColor" stroke-width="3"/>',
    index: repeat(3,i => box(4,5+i*15,17,9)+box(27,7+i*15,20,5,.6)+box(52,7+i*15,23,5,.6)),
    table: box(4,4,72,10)+`<path d="M4 8v36h72V8M4 24h72M4 34h72M32 12v32M55 12v32" stroke="currentColor" stroke-width="2"/>`,
    tiles: box(4,3,29,26)+box(37,3,18,11,.5)+box(59,3,17,11)+box(37,18,39,26,.72)+box(4,33,29,11,.52),
    split: box(4,3,24,42,.23,4)+box(32,3,44,42,.12,4)+
      repeat(4,i => box(9,9+i*9,14,4)+box(38,9+i*9,i===3?22:32,4,.74)),
    text: repeat(2,i => box(5+38*i,4,20,6)+repeat(4,j => box(5+38*i,15+8*j,[29,22,31,18][j],3.5,.65)))
  };

  const stars = `<path d="M7 20h.1M18 34h.1M26 12h.1M48 39h.1M56 6h.1M70 26h.1M88 41h.1M102 11h.1M38 24h.1M93 24h.1" stroke="#e0efff" stroke-width="2.4"/>
    ${spark(15,9,5)}${spark(84,16,5)}${spark(64,33,4)}`;
  const mountains = '<path d="M0 39 17 30 35 40 66 25 79 34 91 32 112 39v9H0Z" fill="#101f40" opacity=".75"/><path d="m0 41 21-3 32 6 23-6 36-4v14H0Z" fill="#101730"/>';
  const clouds = '<path d="M0 36q5-10 19-9c4-16 26-17 32-2q14-1 21 11 5-7 15-7c6-9 17-11 25-8v27H0Z" fill="#f1faff"/>';
  const burst = (x,y,size,color) => `<g transform="translate(${x} ${y}) scale(${size})">
    ${repeat(12,i => `<path d="M0-6v-9m0-4v-.6" transform="rotate(${30*i})" stroke="${color}" stroke-width="2.5"/>`)}
    ${spark(0,0,5)}</g>`;
  const sky = {
    auto: ["2875bf 78caff c0edff", `<circle cx="70" cy="18" r="16" fill="#fff7da" opacity=".24"/>
      <circle cx="70" cy="18" r="11" fill="#ffda60" stroke="#fff5b0" stroke-width="2"/>${clouds}`],
    rain: ["203055 497eb1", `<path d="M0 9Q6 4 18 7 32 1 49 10T81 8Q96 1 112 8V0H0Z" fill="#97b4d1"/>
      <path d="m10 16-5 13m18-5-6 16m16-27-6 15m16 3-5 13m18-25-5 13m17-11-7 20m21-28-6 16m14-3-6 17m21-29-7 18" stroke="#bfe9ff" stroke-width="2.3"/>`],
    snow: ["285286 96c8f6", `${stars}<path d="M0 30q33 12 64 7t48-6v17H0Z" fill="#d4edff"/>
      <path d="M0 44q35-13 77-4t35-2v10H0Z" fill="white"/>
      <g transform="translate(49 19)">${repeat(6, i => `<path transform="rotate(${i*60})" d="M0 0V-14m-4 3 4 4 4-4" stroke="white" stroke-width="2.2"/>`)}</g>`],
    stars: ["06092c 434ba6", `${stars}${spark(44,15,8,"#ffe481")}${mountains}`],
    meteor: ["0b113a 324782", `${stars}<path d="M29 33 76 6 32 36ZM73 40l32-22-29 25Z" fill="#9be4ff"/>${spark(30,35,9)}${spark(74,41,6)}`],
    fireflies: ["132640 145845 072d31", `<path d="M0 45 7 22l5 16 4-9 6 11 8-12v15l17-6 24 7 18-9 1-13 10 14 7-21 5 16v17H0Z" fill="#052925"/>
      ${[[15,14],[32,30],[45,20],[73,29],[78,9],[96,19]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7" fill="#bdff5c" opacity=".19"/><circle cx="${x}" cy="${y}" r="2.6" fill="#e4ff80"/>`).join("")}`],
    blossom: ["803367 ff8daa", `<path d="m0 21 18-7 22 3 11-6M18 14l7-14" stroke="#652553" stroke-width="3"/>
      ${[[16,13,9],[39,17,7],[56,9,5]].map(([x,y,r])=>`<g transform="translate(${x} ${y})">${repeat(5,i=>`<ellipse cy="-${r*.69}" rx="${r*.55}" ry="${r*.75}" transform="rotate(${i*72})" fill="#ffe2ec"/>`)}<circle r="3" fill="#ff9b6c"/></g>`).join("")}
      <path d="M73 23q-3-11 12-10-2 10-12 10m-13 7q4-4 12 4-8 5-12-4M25 39q2-9 14-6-4 9-14 6m61 2q4-11 11-9-1 8-11 9" fill="#ffe7ed"/>`],
    aurora: ["081b40 325893 56ffe0", `<path d="M0 32C37-7 60 40 112 1V0H0Z" fill="#0c1c40"/>
      <path d="M0 41C40-4 62 51 112 10V0H0Z" fill="#172644" opacity=".65"/>
      <path d="M0 24Q23 1 55 13T112 5" stroke="#b781ff" stroke-width="5" opacity=".68"/>${stars}${mountains}`],
    bubbles: ["162254 146797", bubbles(20,31,11)+bubbles(45,13,7)+bubbles(72,23,17)+bubbles(98,10,5)],
    fireworks: ["0d0a29 35245b", burst(25,27,.8,"#ffc760")+burst(58,17,.6,"#ff89d1")+burst(87,26,.96,"#79eeff")],
    matrix: ["031311 075142", repeat(10,i=>`<path transform="translate(${6+11*i} ${i*19%23-11})" d="M0 0v4m-2 4h4v5h-4ZM0 17v4m-2 4h4v5h-4ZM0 34v4" stroke="${i%3===0?"#acffd2":"#32dd8e"}" stroke-width="2"/>`)],
    nebula: ["070730 6245c2 f577dc 523cbd 090731", `<path d="M5 39Q38 2 79 13T39 32Q68 36 77 24T5 39Z" fill="#fff" opacity=".38"/>${stars}${spark(58,22,9)}`],
    ripples: ["031c43 066090", `<g stroke="#70e3ff" stroke-width="2">
      ${repeat(3,i=>`<ellipse cx="37" cy="29" rx="${9+i*11}" ry="${4+i*5}"/>`)}
      <ellipse cx="86" cy="12" rx="18" ry="7"/><ellipse cx="86" cy="12" rx="7" ry="2.5"/></g>`],
    beams: ["180d46 095283", `<path d="M28 0h8L10 48H0ZM66 0h18L58 48H40ZM95 0h4L73 48h-4Z" fill="#8de5ff"/>
      <path d="M48 0h11L31 48H20ZM111 0h6L93 48h-8Z" fill="#bd92ff"/>`],
    confetti: ["162251 343371", repeat(17,i=>`<rect x="-2" y="-4" width="4" height="8" rx="1" transform="translate(${8+i*6} ${6+i*19%37}) rotate(${i*53})" fill="${["#ff65bc","#ffe46b","#63eab1","#74baff"][i%4]}"/>`)],
    none: ["", `<g transform="translate(32 0) scale(.85)">${disabled}</g>`]
  };

  const fx = { on: [mint, power], off: ["", disabled] };
  const dayNight = `<circle cx="25" cy="24" r="10" fill="#ffb239"/>
    <path d="M25 7v3m0 28v3M8 24h3m28 0h3M13 12l2 2m20 20 2 2M13 36l2-2m20-20 2-2" stroke="#e09927" stroke-width="2.5"/>
    <path d="M87 10a14 14 0 1 0 11 22Q79 32 87 10Z" fill="#fff4cf"/>${spark(95,15,6)}${spark(72,12,3)}`;

  function choice(key, id) {
    if (key === "skin") {
      const preview = id === "auto" ? svg("skin", id, ["", dayNight], "112 48") :
        window.BOOKMARK_PREFERENCES?.faviconVersions?.[id]
          ? `<img src="${themePreviewUrl(id)}" loading="lazy" alt="">` : "";
      return `<span class="skin-swatch">${preview}</span>`;
    }
    if (key === "layout") {
      return `<span class="layout-art">${svg(key, id, ["", layout[id]], "80 48")}</span>`;
    }
    if (key === "sky") {
      const [colors, scene] = sky[id];
      const background = colors ? '<rect width="112" height="48" fill="url(#paint)"/>' : "";
      return `<span class="sky-swatch">${svg(key, id, [colors, background+scene], "112 48")}</span>`;
    }
    const group = { icon, motion, trail, fx }[key];
    return `<span class="${key}-swatch">${svg(key, id, group[id])}</span>`;
  }
  function category(id) {
    return `<span class="appearance-art" aria-hidden="true">${svg("menu", id, menu[id])}</span>`;
  }
  return { category, choice };
})();
