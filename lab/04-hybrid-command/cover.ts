// Original landscape printed into the standalone HTML during the build.
export function coverScene() {
  const repeat = (count: number, draw: (i: number) => string) =>
    Array.from({ length: count }, (_, i) => draw(i)).join('');
  const noise = (n: number) => {
    const f = Math.sin(n * 17.813 + 91) * 6832.347;
    return f - Math.floor(f);
  };
  const tower = (x: number, y: number, w: number, color: string, seed: number) => {
    const columns = Math.floor(w / 18);
    return `<g transform="translate(${x} ${y})">
      <path fill="${color}" d="M0 0h${w}v${510 - y}H0z"/>
      <path fill="#779cb7" opacity=".15" d="M0 0h${w}v4H0zM0 0h6v${510 - y}H0z"/>
      <path fill="${color}" d="M10 0v-11h29V0M23 -10v-20h2v20M52 0v-6h19v6"/>
      ${repeat(columns * Math.floor((500 - y) / 19), (i) => {
        const value = noise(i + seed);
        if (value < 0.37) return '';
        return `<rect x="${8 + (i % columns) * 17}" y="${11 + Math.floor(i / columns) * 19}" width="11" height="7" fill="${value > 0.91 ? '#ffb258' : '#68b6d9'}" opacity="${(0.07 + value ** 6 * 0.6).toFixed(2)}"/>`;
      })}
    </g>`;
  };
  const skyline = repeat(16, (i) =>
    tower(
      i * 101,
      Math.round(62 + 248 * noise(i)),
      92 + (i % 3) * 8,
      i % 3 ? '#132c41' : '#193951',
      i * 50,
    ),
  );
  const crowd = repeat(145, (i) => {
    const x = 280 + noise(i) * 580;
    const y = 488 + noise(i + 46) * 62;
    return `<g transform="translate(${Math.round(x)} ${Math.round(y)}) scale(${((y - 445) / 90).toFixed(2)})"><path fill="#071829" d="M-10 25v-11q0-9 6-9a7 7 0 1 1 8 0q6 0 6 9v11Z"/>
    ${i % 3 ? '<path stroke="#dc995b" d="M8 12v-22"/><ellipse fill="#fff1ac" cx="8" cy="-13" rx="2" ry="5"/><circle cx="8" cy="-12" r="21" fill="url(#lamp)"/>' : ''}</g>`;
  });
  const streaks = repeat(580, (i) => {
    const y = Math.floor(noise(i * 9) * 391);
    const x = Math.round(200 + noise(i) * 1410);
    const warm = Math.abs(x - 886) < 62 || Math.abs(x - 1095) < 51 || x < 770;
    return `<path d="M${x} ${y + 502}h${Math.round(7 + noise(i + 33) * (8 + y * 0.18))}" stroke="${warm ? '#ffad54' : '#519aff'}" stroke-width="${1 + (i % 3)}" opacity="${(0.05 + 0.39 * noise(i * 5)).toFixed(2)}"/>`;
  });
  const rain = repeat(
    370,
    (i) =>
      `<path d="M${Math.round(noise(i + 128) * 1630)} ${Math.round(noise(i + 32) * 940)}l-5 ${12 + (i % 22)}"/>`,
  );
  const sideWindows = repeat(8, (i) => {
    const x = 1137 + i * 39;
    const y = 251 + i * 8;
    const h = 143 - i * 6;
    return `<g transform="translate(${x} ${y})"><path fill="#061425" stroke="#55839b" stroke-width="2" d="M0 0l33 7v${h - 5}l-33 -2Z"/>
      <path fill="#24405a" d="M4 8l25 6v${h - 18}l-25 -2Z"/><path fill="#08182b" d="M12 9l17 52v${h - 64}l-25 -1V7Z"/>
      <path stroke="#58778a" stroke-opacity=".62" stroke-width="1.5" d="M1 35l32 6M2 72l31 5M10 4v${h - 5}m12 2v-${h - 4}"/>
    </g>`;
  });
  const wheel = (cx: number, cy: number, size: number) =>
    `<g transform="translate(${cx} ${cy}) scale(${size})"><ellipse rx="39" ry="67" fill="#050e19"/><ellipse cx="9" rx="28" ry="54" stroke="#315475" stroke-width="5" fill="#122538"/><ellipse cx="11" rx="14" ry="26" fill="#456583"/><ellipse cx="12" rx="10" ry="21" fill="#132a42"/></g>`;
  const officer = (
    x: number,
    y: number,
    scale: number,
  ) => `<g transform="translate(${x} ${y}) scale(${scale})">
    <ellipse cx="4" cy="289" rx="76" ry="9" fill="#02101d" opacity=".7"/>
    <path fill="#071421" stroke="#274865" stroke-width="3" d="M-27 149l-12 122-17 10v8h42l22-97 22 90h38l-18-17-9-116Z"/>
    <path fill="#091826" stroke="#336489" stroke-width="2" d="M-21 16l-27 12-13 94 29 7 1 42 73 3-3-42 20-6-14-94L21 17Z"/>
    <path fill="#182e45" d="M-16 17l-33 14-7 52 18-10 7-27 23-16Z"/>
    <path stroke="#3472aa" stroke-width="5" d="M-47 33l-10 68M-30 190l-5 58M26 33l15 13"/>
    <path fill="#0c2135" stroke="#4b7597" stroke-width="2" d="M-27 -1q1-34 26-34 28 0 30 35l-5 18-40 1Z"/>
    <path fill="#061425" d="M-23 -4q31-10 51 1L25 16h-32Z"/>
    <path stroke="#88caeb" stroke-width="3" fill="none" d="M-28 0q0-31 22-34"/>
    <path fill="#355b7d" stroke="#78adc9" stroke-width="2" d="M-32 -5l2 22 11 4-2-28Z"/>
    <path fill="#2c5780" d="M-22 51h51v20h-51Z"/><text x="-16" y="66" fill="#caeaf4" font-weight="900" font-size="15">경 찰</text>
    <path fill="#173248" fill-opacity=".85" stroke="#739bb7" stroke-width="2" d="M-70 64l38 16v139l-38-18Z"/><path stroke="#a9edff" stroke-width="3" d="M-70 65v133"/><path fill="#416789" d="M-66 79l15 6 13 61Z"/>
  </g>`;
  return `<svg viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#071120"/><stop offset=".56" stop-color="#3b718c"/><stop offset="1" stop-color="#182944"/></linearGradient>
      <linearGradient id="road" x2="0" y2="1"><stop stop-color="#346584"/><stop offset=".32" stop-color="#1b435f"/><stop offset="1" stop-color="#071627"/></linearGradient>
      <linearGradient id="body" x2="0.3" y2="1"><stop stop-color="#ddeef1"/><stop offset=".34" stop-color="#83a7b5"/><stop offset=".6" stop-color="#446c86"/><stop offset="1" stop-color="#234268"/></linearGradient>
      <linearGradient id="glass" x2=".3" y2="1"><stop stop-color="#4c9ec7"/><stop offset=".3" stop-color="#205986"/><stop offset=".65" stop-color="#0e2c4b"/><stop offset="1" stop-color="#061523"/></linearGradient>
      <linearGradient id="reflection" x2="0" y2="1"><stop stop-color="#ffeaad" stop-opacity=".8"/><stop offset=".3" stop-color="#ff933d" stop-opacity=".4"/><stop offset="1" stop-color="#ff7c36" stop-opacity="0"/></linearGradient>
      <radialGradient id="lamp"><stop stop-color="#fff9bf"/><stop offset=".09" stop-color="#ffbc5e" stop-opacity=".95"/><stop offset=".29" stop-color="#ff8128" stop-opacity=".55"/><stop offset="1" stop-color="#ff7627" stop-opacity="0"/></radialGradient>
      <radialGradient id="blue"><stop stop-color="#b7ffff"/><stop offset=".13" stop-color="#28b9ff" stop-opacity=".95"/><stop offset=".37" stop-color="#0085ff" stop-opacity=".5"/><stop offset="1" stop-color="#006eff" stop-opacity="0"/></radialGradient>
      <radialGradient id="red"><stop stop-color="#fff1bf"/><stop offset=".12" stop-color="#ff6749" stop-opacity=".95"/><stop offset=".35" stop-color="#ff2c19" stop-opacity=".55"/><stop offset="1" stop-color="#ff3919" stop-opacity="0"/></radialGradient>
      <linearGradient id="shadow"><stop stop-color="#03111e" stop-opacity=".98"/><stop offset=".27" stop-color="#03111e" stop-opacity=".88"/><stop offset=".61" stop-color="#03111e" stop-opacity="0"/></linearGradient>
      <linearGradient id="fade" x2="0" y2="1"><stop stop-color="#061220" stop-opacity="0"/><stop offset="1" stop-color="#04101d"/></linearGradient>
    </defs>
    <rect width="1600" height="900" fill="url(#sky)"/>
    ${skyline}
    <rect y="200" width="1600" height="310" fill="#438bae" opacity=".13"/>
    ${tower(450, 217, 125, '#0a1d31', 74)}${tower(1270, 0, 175, '#0a1e32', 124)}${tower(1440, 94, 160, '#05192b', 69)}
    <path fill="#071a2b" d="M0 420h540v44h40v-95h105v40h82v-62h50v21h250v-45h162v70h371v153H0z"/>
    <path fill="none" stroke="#071927" stroke-width="4" d="M0 177Q482 322 844 190T1600 99M1600 130Q1320 177 1200 205"/>
    <path stroke="#0a1925" fill="none" stroke-width="9" d="M772 503V194Q770 150 724 150H617M1512 501V182Q1512 148 1469 148H1380"/>
    <path stroke="#346585" fill="none" stroke-width="2" d="M778 491V202M1517 490V192"/>
    <ellipse cx="648" cy="153" rx="170" ry="135" fill="url(#lamp)"/><rect x="616" y="150" width="69" height="8" rx="4" fill="#ffefad"/>
    <ellipse cx="1406" cy="152" rx="150" ry="126" fill="url(#lamp)"/><rect x="1379" y="148" width="60" height="7" rx="4" fill="#fff6c1"/>
    <path fill="#082133" stroke="#80a9b9" stroke-width="2" d="M567 254h190v67H567z"/>
    <text x="582" y="298" font-size="30" font-weight="700" fill="#c6ddea">↑ 광 화 문</text>
    <rect y="508" width="1600" height="392" fill="url(#road)"/>
    <path d="M670 900L814 509h5L718 900M1250 900L853 509h5l462 391M300 900l438-391h8L367 900" fill="#adc8c2" opacity=".22"/>
    ${crowd}
    <ellipse cx="1090" cy="627" rx="397" ry="58" fill="#061120" opacity=".85"/>
    <path fill="url(#reflection)" d="M852 577h43l46 316H759zM1044 587h42l85 279H992z"/>
    ${streaks}
    <g stroke-linejoin="round">
      ${wheel(922, 598, 0.98)}${wheel(1156, 589, 1.12)}${wheel(1385, 554, 0.82)}
      <path fill="#0d2c48" stroke="#06213a" stroke-width="8" d="M1064 220l386 94 8 235-40 14q-2-71-37-63-36 9-37 76l-137 21q-4-95-53-87-46 7-49 103l-66 11Z"/>
      <path fill="#45677b" d="M1070 225l374 94 8 106-382-16Z"/>
      <path fill="#83afbc" d="M1060 221l375 88 10 13-373-85Z"/>
      ${sideWindows}
      <path fill="#3e80ba" d="M1085 420l369 10v53l-376 19Z"/>
      <path stroke="#ffe392" stroke-width="5" d="M1084 432l366 8"/>
      <path stroke="#123650" stroke-width="4" d="M1199 415v169M1327 413v155M1404 423v88"/>
      <path stroke="#88b5cc" stroke-width="2" d="M1205 581l126-15m-126 7l126-14"/>
      <text transform="translate(1231 482) skewY(-2)" font-size="38" font-weight="900" fill="#cde6e7">경 찰</text>
      <path fill="url(#body)" stroke="#abcbd1" stroke-width="3" d="M835 240Q838 214 865 211L1056 209Q1100 210 1103 239L1114 603 1087 626 834 608 815 585 821 416Z"/>
      <path fill="#0a223d" d="M842 240l239-2q12 0 12 17l8 173-272-10 4-150q0-28 9-28Z"/>
      <path fill="url(#glass)" d="M842 271l241-1 7 142-251-7Z"/>
      <path fill="#71bae3" opacity=".22" d="M856 270l80 135h32l-65-135M972 270l83 139h22l-71-139M1042 270l43 75v-42l-9-33"/>
      <path fill="#071c33" d="M839 391l26-14 19 4 25-14 60 2 36 28 55-17 30 11v24l-252-6z"/>
      <path stroke="#081725" stroke-width="4" d="M960 265l-2 144M847 405l107-39M981 411l94-40M878 421l51-49M1023 415l33-37"/>
      <path stroke="#0c1f33" stroke-width="7" fill="none" d="M839 265h-57v56M1084 263l76 9v51"/>
      <rect x="775" y="302" width="25" height="64" rx="5" fill="#0a2033" stroke="#5e9dc0" stroke-width="2"/>
      <rect x="1141" y="302" width="26" height="65" rx="5" fill="#0a2033" stroke="#5e9dc0" stroke-width="2"/>
      <path fill="#164880" d="M822 428l283 8 5 70-292-13Z"/>
      <path stroke="#ffcd67" stroke-width="6" d="M822 434l281 10"/>
      <text x="883" y="484" fill="#f6f5de" font-size="32" font-weight="900" transform="rotate(2 950 480)">지 휘 차</text>
      <text x="911" y="263" fill="#ffeeaf" font-size="18" font-weight="800">제 3 중대</text>
      <path fill="#081c31" d="M820 501l291 14 1 68-293-15z"/>
      ${repeat(6, (i) => `<path stroke="#497087" stroke-width="3" d="M897 ${515 + i * 8}l128 6"/>`)}
      <path fill="#0f304c" d="M813 570l309 14-3 40-19 12-280-20Z"/>
      <path stroke="#72a7b7" stroke-width="4" d="M820 572l295 15"/>
      <rect x="932" y="586" width="67" height="23" rx="3" fill="#32644f" stroke="#e9fccf" transform="rotate(3 931 589)"/>
      <text x="941" y="604" fill="#eafdcb" font-size="14" font-weight="800">03  0610</text>
      <path fill="#fff2be" d="M830 521l56 3v27l-57-2ZM1036 531l61 3v27l-60-3Z"/>
      <path fill="#102537" d="M883 216v-15h149v15Z"/>
      <path fill="#e94835" d="M892 199v-16h62v16Z"/><path fill="#2aceff" d="M968 199v-16h53v16Z"/>
      <g class="beacon"><ellipse cx="913" cy="190" rx="186" ry="120" fill="url(#red)"/><path stroke="#fff2c8" stroke-width="5" d="M893 188h59"/></g>
      <g class="beacon second"><ellipse cx="1000" cy="190" rx="216" ry="155" fill="url(#blue)"/><path stroke="#b8faff" stroke-width="5" d="M970 188h54"/></g>
      <ellipse cx="856" cy="537" rx="157" ry="113" fill="url(#lamp)"/>
      <ellipse cx="1067" cy="546" rx="159" ry="115" fill="url(#lamp)"/>
      <path stroke="#ffffda" stroke-width="9" d="M833 537h45M1041 547h50"/>
    </g>
    ${officer(1302, 406, 0.85)}${officer(1442, 353, 1.22)}${officer(1583, 345, 1.58)}
    <g stroke="#c3eaff" stroke-width="1.3" opacity=".21" class="rain">${rain}</g>
    <path fill="url(#shadow)" d="M0 0h1600v900H0z"/><path fill="url(#fade)" d="M0 674h1600v226H0z"/>
  </svg>`;
}
