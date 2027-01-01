import type { Mode } from '@/lib/types';

const steel = 'url(#rhythm-steel)';
const face = 'url(#rhythm-face)';
const sheen = 'url(#rhythm-sheen)';
const glow = 'url(#rhythm-glow)';

function Materials() {
  return (
    <defs>
      <linearGradient id="rhythm-steel" x1=".12" y1=".02" x2=".76" y2="1">
        <stop stopColor="#fff" />
        <stop offset=".15" stopColor="#a8a8ad" />
        <stop offset=".3" stopColor="#f9f9fb" />
        <stop offset=".54" stopColor="#55555a" />
        <stop offset=".72" stopColor="#e4e4e9" />
        <stop offset=".93" stopColor="#727275" />
        <stop offset="1" stopColor="#dddde2" />
      </linearGradient>
      <radialGradient id="rhythm-face" cx=".29" cy=".02" r="1.06">
        <stop stopColor="#5a5a60" />
        <stop offset=".36" stopColor="#262629" />
        <stop offset=".86" stopColor="#070708" />
        <stop offset=".97" stopColor="#151518" />
        <stop offset="1" stopColor="#36363c" />
      </radialGradient>
      <linearGradient id="rhythm-sheen" x1="0" y1="0" x2=".21" y2="1">
        <stop stopColor="white" stopOpacity=".75" />
        <stop offset=".21" stopColor="white" stopOpacity=".07" />
        <stop offset=".75" stopColor="white" stopOpacity=".03" />
        <stop offset="1" stopColor="white" stopOpacity=".3" />
      </linearGradient>
      <radialGradient id="rhythm-glow">
        <stop stopColor="white" stopOpacity=".94" />
        <stop offset=".16" stopColor="white" stopOpacity=".38" />
        <stop offset=".5" stopColor="white" stopOpacity=".11" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="rhythm-trail">
        <stop stopColor="white" stopOpacity="0" />
        <stop offset=".8" stopColor="white" stopOpacity=".86" />
        <stop offset="1" stopColor="white" />
      </linearGradient>
    </defs>
  );
}

function Hit({ x, y, n, r = 48 }: { x: number; y: number; n?: number; r?: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + r / 50 + ')'}>
      <circle r="51" cy="3" fill="#050505" />
      <circle r="50" fill={steel} stroke={sheen} strokeWidth="1.6" />
      <circle r="45" fill={face} stroke="#000" strokeWidth="2.6" />
      <circle r="42.5" stroke={sheen} />
      {n && (
        <text textAnchor="middle" y="16" fontSize="46" fontWeight="650" fill="white">
          {n}
        </text>
      )}
    </g>
  );
}

function Standard() {
  const slider = 'M268 110C370 108 341 254 439 256';
  return (
    <>
      <g stroke="white" strokeOpacity=".13">
        <circle cx="268" cy="110" r="117" />
        <circle cx="268" cy="110" r="141" strokeDasharray="1 7" strokeWidth="5" />
        <circle cx="268" cy="110" r="172" />
      </g>
      <path
        d="M112 259 268 110M439 256 500 106"
        stroke="#fff9"
        strokeWidth="5"
        strokeDasharray=".1 15"
        strokeLinecap="round"
      />
      <g strokeLinecap="round">
        <path d={slider} stroke="#020203" strokeWidth="109" transform="translate(0 4)" />
        <path d={slider} stroke={steel} strokeWidth="105" />
        <path d={slider} stroke="#09090b" strokeWidth="98" />
        <path d={slider} stroke={face} strokeWidth="92" />
        <path d={slider} stroke="#ffffff3a" strokeWidth="2" strokeDasharray="1 10" />
      </g>
      <circle cx="439" cy="256" r="40" stroke={sheen} strokeWidth="2" />
      <circle cx="439" cy="256" r="11" fill="#cfcfd2" />
      <circle cx="439" cy="256" r="7" fill="#252528" />
      <path d="M112 259Q186 248 216 166" stroke="url(#rhythm-trail)" strokeWidth="4" strokeLinecap="round" />
      <Hit x={112} y={259} n={1} r={45} />
      <Hit x={268} y={110} n={2} r={53} />
      <Hit x={500} y={106} n={3} r={40} />
      <circle cx="500" cy="106" r="71" stroke="#fff6" strokeWidth="1.5" />
      <circle cx="268" cy="110" r="84" stroke="#f5f5f7" strokeWidth="2.6" />
      <circle cx="216" cy="166" r="67" fill={glow} />
      <circle cx="216" cy="166" r="10" fill="white" />
    </>
  );
}

function Drums() {
  return (
    <g transform="rotate(-14 314 184)">
      <path d="M68 108H575M68 260H575" stroke={sheen} strokeWidth="2" />
      <path d="M68 184H575" stroke="#fff4" strokeWidth="2" strokeDasharray="2 12" />
      <circle cx="190" cy="184" r="102" stroke="#fff3" strokeWidth="2" />
      <circle cx="190" cy="184" r="123" stroke="#fff3" strokeWidth="5" strokeDasharray="1 7" />
      <circle cx="190" cy="184" r="84" stroke={steel} strokeWidth="3" />
      {[190, 343, 443, 535].map((x, i) => (
        <g key={x}>
          <Hit x={x} y={184} r={i ? 44 : 68} />
          <circle
            cx={x}
            cy="184"
            r={i ? 29 : 46}
            fill={i === 1 || i === 2 ? steel : face}
            stroke={steel}
            strokeWidth={i ? 2 : 4}
          />
          <path
            d={'M' + x + ' ' + (i ? 155 : 138) + 'v' + (i ? 58 : 92)}
            stroke={i === 1 || i === 2 ? '#252528' : '#e5e5e7'}
            strokeWidth="3"
          />
        </g>
      ))}
      <circle cx="109" cy="184" r="64" fill={glow} />
      <circle cx="109" cy="184" r="8" fill="white" />
    </g>
  );
}

function Catch() {
  return (
    <>
      <path d="M52 296Q190 250 281 287T564 286" stroke="#fff3" strokeWidth="3" strokeDasharray="1 10" />
      <path
        d="M144 112 Q255 266 338 202 T491 90"
        stroke="#fffa"
        strokeWidth="5"
        strokeDasharray="0 17"
        strokeLinecap="round"
      />
      {[
        [144, 112, 46],
        [338, 202, 54],
        [491, 90, 36],
      ].map(([x, y, r]) => (
        <g key={x} transform={'translate(' + x + ' ' + y + ') scale(' + r / 50 + ')'}>
          <path d="M-1 -46Q1 -79 36 -80Q31 -47 -1 -46" fill={steel} />
          <circle r="46" fill={face} stroke={steel} strokeWidth="5" />
          <path d="M-29 -8Q-24 -25 -9 -28" stroke="white" strokeLinecap="round" strokeWidth="6" />
        </g>
      ))}
      <path d="M232 274Q338 283 444 274Q435 316 338 316T232 274" fill={face} stroke={steel} strokeWidth="4" />
      <ellipse cx="338" cy="276" rx="112" ry="6" fill={steel} />
      <ellipse cx="338" cy="274" rx="101" ry="29" fill={glow} />
    </>
  );
}

function Keys() {
  return (
    <g transform="translate(311 185) skewX(-22) translate(-171 -152)">
      {[0, 1, 2, 3].map((lane) => (
        <g key={lane} transform={'translate(' + lane * 88 + ' 0)'}>
          <rect width="78" height="299" rx="10" stroke="#ffffff2a" fill="#0b0b0d" />
          <rect
            width="78"
            height="53"
            y="246"
            rx="9"
            fill={lane === 1 ? steel : face}
            stroke={steel}
            strokeWidth="2"
          />
          <rect width="36" height="4" x="21" y="271" rx="2" fill={lane === 1 ? '#222225' : '#fff9'} />
          {[[96], [30, 221], [150], [56, 184]][lane].map((y) => (
            <g key={y}>
              <rect
                x="5"
                y={y - 36}
                width="68"
                height="42"
                fill={sheen}
                opacity=".24"
                transform={'rotate(180 39 ' + (y - 15) + ')'}
              />
              <rect x="3" y={y} width="72" height="16" rx="5" fill={steel} stroke="#fff" />
            </g>
          ))}
        </g>
      ))}
      <ellipse cx="127" cy="246" rx="105" ry="63" fill={glow} />
    </g>
  );
}

const patterns = { osu: Standard, taiko: Drums, fruits: Catch, mania: Keys };

export function Rhythm({ mode }: { mode: Mode }) {
  const Pattern = patterns[mode];
  return (
    <svg viewBox="0 0 620 370" className="rhythm" fill="none" focusable="false" data-mode={mode}>
      <Materials />
      <g key={mode}>
        <Pattern />
      </g>
    </svg>
  );
}
