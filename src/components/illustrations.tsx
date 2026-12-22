import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { categoryColors, type CategoryColor } from '../lib/category-style';
import { useTheme } from '../lib/theme';

/**
 * Ledgerly's illustrations: ink line drawings over a slightly offset splash of brand colour,
 * standing on a soft shadow. Drawn in a 200×160 box; ink and paper follow the theme.
 */

type Shape = {
  d: string;
  /** Colour printed behind the line, offset down and to the right. */
  spot?: CategoryColor;
  /** Fill the shape with the card colour so it covers what is behind it. */
  paper?: boolean;
  /** Fill the shape with a colour in place (not offset), inside the line drawing. */
  fill?: CategoryColor;
  /** Draw no line: only the spot, fill or paper. */
  noInk?: boolean;
  width?: number;
};
type Scene = { shapes: Shape[]; sparkles?: [number, number][] };

/** A circle as a path. */
const C = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
/** A rounded rectangle as a path. */
const R = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;

const receiptPath = 'M70 30h60a6 6 0 0 1 6 6v84l-8-6-8 6-8-6-8 6-8-6-8 6-8-6-8 6V36a6 6 0 0 1 6-6z';
const jarPath = 'M70 58h60a8 8 0 0 1 8 8v52a12 12 0 0 1-12 12H74a12 12 0 0 1-12-12V66a8 8 0 0 1 8-8z';
const bellPath = 'M100 30c-20 0-32 15-32 34v22l-10 14h84l-10-14V64c0-19-12-34-32-34z';
const check = (x: number, y: number) => `M${x - 9} ${y}l6 6 12-13`;

const scenes = {
  /** No transactions. */
  receipt: {
    shapes: [
      { d: receiptPath, spot: 'sun', paper: true },
      { d: 'M82 52h36M82 68h26M82 84h18' },
      { d: C(140, 110, 20), spot: 'coral', paper: true },
      { d: C(140, 110, 10) },
    ],
    sparkles: [[44, 40], [162, 52]],
  },
  /** No accounts. */
  wallet: {
    shapes: [
      { d: R(66, 32, 72, 40, 7), spot: 'teal', paper: true },
      { d: 'M78 46h30' },
      { d: R(48, 54, 108, 74, 12), spot: 'sun', paper: true },
      { d: R(122, 78, 44, 28, 9), paper: true },
      { d: C(137, 92, 4) },
    ],
    sparkles: [[38, 40], [172, 52]],
  },
  /** No figures for the period. */
  chart: {
    shapes: [
      { d: R(62, 84, 22, 40, 6), spot: 'sky', paper: true },
      { d: R(94, 56, 22, 68, 6), spot: 'coral', paper: true },
      { d: R(126, 96, 22, 28, 6), spot: 'sun', paper: true },
      { d: 'M46 124h116' },
    ],
    sparkles: [[48, 50], [160, 60]],
  },
  /** No budgets. */
  budget: {
    shapes: [
      { d: C(92, 78, 42), spot: 'teal', paper: true },
      { d: 'M92 36a42 42 0 0 1 39 58L92 78z', fill: 'coral', noInk: true },
      { d: 'M92 78V36M92 78l39 16' },
      { d: C(146, 114, 16), spot: 'sun', paper: true },
      { d: 'M146 106v16' },
    ],
    sparkles: [[40, 46], [160, 40]],
  },
  /** No savings goals. */
  jar: {
    shapes: [
      { d: jarPath, spot: 'sky', paper: true },
      { d: 'M150 28l26 9-26 9z', spot: 'coral', paper: true },
      { d: R(66, 44, 68, 14, 5), paper: true },
      { d: C(88, 114, 10) },
      { d: C(112, 114, 10) },
      { d: C(100, 96, 10) },
      { d: 'M150 28v48' },
    ],
    sparkles: [[40, 60]],
  },
  /** No bills. */
  calendar: {
    shapes: [
      { d: R(52, 38, 96, 90, 12), spot: 'sky', paper: true },
      { d: 'M52 62h96M76 30v16M124 30v16' },
      { d: R(117, 98, 18, 14, 4), fill: 'coral', noInk: true },
      { d: 'M68 80h12M94 80h12M120 80h12M68 104h12M94 104h12', width: 3 },
      { d: C(152, 112, 18), spot: 'sun', paper: true },
      { d: 'M152 102v10l7 5' },
    ],
    sparkles: [[38, 60]],
  },
  /** Nothing expected. */
  inbox: {
    shapes: [
      { d: 'M48 92l18-40h68l18 40v28a6 6 0 0 1-6 6H54a6 6 0 0 1-6-6z', spot: 'teal', paper: true },
      { d: 'M48 92h34a18 18 0 0 0 36 0h34' },
      { d: C(100, 38, 14), spot: 'sun', paper: true },
      { d: C(100, 38, 6) },
      { d: 'M76 26v10M124 26v10' },
    ],
    sparkles: [[166, 58]],
  },
  /** No matches, not found. */
  search: {
    shapes: [
      { d: 'M118 100l26 26', width: 7 },
      { d: C(92, 74, 34), spot: 'sky', paper: true },
      { d: 'M84 66a8 8 0 1 1 11 7.5c-2 1-3 2.5-3 4.5v3M92 89v.5' },
    ],
    sparkles: [[150, 44], [44, 112]],
  },
  /** No allocations or templates. */
  split: {
    shapes: [
      { d: 'M92 80h24M92 70l24-23M92 90l24 23' },
      { d: C(70, 80, 22), spot: 'sun', paper: true },
      { d: C(70, 80, 10) },
      { d: R(118, 36, 38, 22, 8), spot: 'teal', paper: true },
      { d: R(118, 69, 38, 22, 8), spot: 'coral', paper: true },
      { d: R(118, 102, 38, 22, 8), spot: 'sky', paper: true },
    ],
    sparkles: [[40, 44]],
  },
  /** No contributions. */
  coins: {
    shapes: [
      { d: R(62, 100, 60, 18, 9), spot: 'sun', paper: true },
      { d: R(66, 82, 60, 18, 9), spot: 'sun', paper: true },
      { d: R(60, 64, 60, 18, 9), spot: 'sun', paper: true },
      { d: C(150, 104, 18), spot: 'coral', paper: true },
      { d: C(150, 104, 8) },
      { d: 'M150 40v30M140 60l10 10 10-10' },
    ],
    sparkles: [[44, 48]],
  },
  /** No imports. */
  sheet: {
    shapes: [
      { d: R(62, 28, 76, 98, 8), spot: 'teal', paper: true },
      { d: 'M62 54h76M62 76h76M62 98h76M94 54v72' },
      { d: C(142, 110, 18), spot: 'sun', paper: true },
      { d: 'M142 118v-16M135 109l7-7 7 7' },
    ],
    sparkles: [[44, 44], [166, 56]],
  },
  /** No notifications. */
  bell: {
    shapes: [
      { d: bellPath, spot: 'sun', paper: true },
      { d: 'M92 112a8 8 0 0 0 16 0' },
      { d: C(138, 48, 19), spot: 'teal', paper: true },
      { d: check(138, 49) },
    ],
    sparkles: [[46, 44], [164, 100]],
  },
  /** No recurring transactions. */
  repeat: {
    shapes: [
      { d: C(100, 80, 40), spot: 'teal', paper: true, noInk: true },
      { d: 'M62 74a40 40 0 0 1 68-24M130 36v16h-16' },
      { d: 'M138 86a40 40 0 0 1-68 24M70 124v-16h16' },
      { d: C(100, 80, 16), fill: 'sun' },
      { d: C(100, 80, 7) },
    ],
    sparkles: [[44, 40], [160, 120]],
  },
  /** Sign in and sign up. */
  welcome: {
    shapes: [
      { d: R(70, 18, 60, 112, 12), spot: 'sun', paper: true },
      { d: 'M92 30h16M82 50h36M82 62h24' },
      { d: R(82, 78, 8, 26, 3), spot: 'teal', paper: true },
      { d: R(96, 70, 8, 34, 3), spot: 'coral', paper: true },
      { d: R(110, 86, 8, 18, 3), spot: 'sky', paper: true },
      { d: C(146, 104, 18), spot: 'coral', paper: true },
      { d: C(146, 104, 8) },
      { d: C(52, 64, 13), spot: 'teal', paper: true },
    ],
    sparkles: [[44, 108], [160, 40]],
  },
  /** Email codes and passwords. */
  mail: {
    shapes: [
      { d: R(46, 44, 108, 76, 10), spot: 'sky', paper: true },
      { d: 'M48 52l52 36 52-36' },
      { d: C(152, 112, 18), spot: 'sun', paper: true },
      { d: 'M144 112h.5M152 112h.5M160 112h.5', width: 5 },
    ],
    sparkles: [[40, 36], [164, 42]],
  },
  /** Ready to go. */
  ready: {
    shapes: [
      { d: 'M46 126c14-22 32-32 54-32s40 10 54 32z', spot: 'teal', paper: true },
      { d: 'M100 94V28' },
      { d: 'M100 28l42 14-42 14z', spot: 'coral', paper: true },
      { d: C(58, 54, 8), spot: 'sun', paper: true },
    ],
    sparkles: [[150, 76], [70, 28], [36, 96]],
  },
} satisfies Record<string, Scene>;

export type IllustrationName = keyof typeof scenes;

export function Illustration({ name, width = 176 }: { name: IllustrationName; width?: number }) {
  const { colors: c, isDark } = useTheme();
  const scene: Scene = scenes[name];
  const ink = c.text;
  return (
    <Svg width={width} height={(width * 160) / 200} viewBox="0 0 200 160" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Ellipse cx={100} cy={141} rx={56} ry={7} fill={isDark ? '#000000' : c.text} fillOpacity={isDark ? 0.35 : 0.1} />
      <G transform="translate(6 5)">
        {scene.shapes.map((s, i) => (s.spot ? <Path key={i} d={s.d} fill={categoryColors[s.spot].base} /> : null))}
      </G>
      {scene.shapes.map((s, i) => {
        const fill = s.fill ? categoryColors[s.fill].base : s.paper ? c.surface : 'none';
        if (s.noInk) return fill === 'none' ? null : <Path key={i} d={s.d} fill={fill} />;
        return (
          <Path
            key={i}
            d={s.d}
            fill={fill}
            stroke={ink}
            strokeWidth={s.width ?? 3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
      {(scene.sparkles ?? []).map(([x, y], i) => (
        <Path key={`s${i}`} d={`M${x} ${y - 6}v12M${x - 6} ${y}h12`} stroke={ink} strokeWidth={2.5} strokeLinecap="round" />
      ))}
    </Svg>
  );
}
