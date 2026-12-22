import {
  Baby,
  Briefcase,
  Car,
  Clapperboard,
  CreditCard,
  Fuel,
  Gift,
  GraduationCap,
  HandHeart,
  HeartPulse,
  House,
  PiggyBank,
  Plane,
  Shirt,
  ShoppingCart,
  Smartphone,
  Store,
  Tag,
  Utensils,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';

/**
 * Category colors. Kept on the device only: the API stores no icon or color for a category,
 * so both come from the category's name (see categoryStyle).
 */
export type CategoryColor = 'coral' | 'sun' | 'teal' | 'sky' | 'violet' | 'orange' | 'pink' | 'green';

type Swatch = {
  /** The color itself, for charts and legends. */
  base: string;
  light: { soft: string; fg: string };
  dark: { soft: string; fg: string };
};

export const categoryColors: Record<CategoryColor, Swatch> = {
  coral: { base: '#FF5A5F', light: { soft: '#FFE3E4', fg: '#C9363B' }, dark: { soft: '#3D2330', fg: '#FF7A7E' } },
  sun: { base: '#FFC83D', light: { soft: '#FFF3D1', fg: '#9A6A00' }, dark: { soft: '#3A3324', fg: '#FFC83D' } },
  teal: { base: '#13A88F', light: { soft: '#D6F2EC', fg: '#0B7A67' }, dark: { soft: '#1B3838', fg: '#3DD9B4' } },
  sky: { base: '#3FA9F5', light: { soft: '#DCEFFD', fg: '#1F78BF' }, dark: { soft: '#1E3048', fg: '#6CC4FF' } },
  violet: { base: '#7B61FF', light: { soft: '#E8E3FF', fg: '#5A3FE0' }, dark: { soft: '#2B2752', fg: '#A898FF' } },
  orange: { base: '#FF8A3D', light: { soft: '#FFE7D6', fg: '#C25A14' }, dark: { soft: '#3D2A26', fg: '#FFA56B' } },
  pink: { base: '#F25FA8', light: { soft: '#FDE1EF', fg: '#C23A7F' }, dark: { soft: '#3B2338', fg: '#FF8CC6' } },
  green: { base: '#5BB450', light: { soft: '#E2F3DF', fg: '#3A8A30' }, dark: { soft: '#23352A', fg: '#7FD173' } },
};

const order: CategoryColor[] = ['coral', 'sun', 'teal', 'sky', 'violet', 'orange', 'pink', 'green'];

/** First match wins, so the more specific words come first. */
const rules: [RegExp, LucideIcon, CategoryColor][] = [
  [/salary|wage|payroll|pay ?check|stipend|allowance/i, Briefcase, 'teal'],
  [/business|sales|client|invoice|freelance|consult|revenue|commission/i, Store, 'teal'],
  [/saving|invest|pension|stock|crypto|dividend/i, PiggyBank, 'teal'],
  [/grocer|market|supermarket|shoprite|\bspar\b|provision/i, ShoppingCart, 'green'],
  [/food|restaurant|\beat|lunch|dinner|breakfast|snack|chop|meal|cafe|coffee/i, Utensils, 'coral'],
  [/fuel|petrol|diesel|gas station|filling/i, Fuel, 'orange'],
  [/transport|uber|bolt|taxi|okada|keke|\bbus|\bcars?\b|\bride|parking|toll/i, Car, 'sky'],
  [/travel|flight|hotel|trip|vacation|holiday|visa/i, Plane, 'sky'],
  [/\brent|house|housing|home|mortgage|accommodation|repairs/i, House, 'violet'],
  [/internet|wifi|broadband|starlink|spectranet/i, Wifi, 'orange'],
  [/data|airtime|phone|mtn|glo|airtel|9mobile|recharge/i, Smartphone, 'orange'],
  [/bill|electric|nepa|power|light|ikedc|ekedc|phcn|utilit|water|waste|dstv|gotv|cable/i, Zap, 'sun'],
  [/health|medical|hospital|clinic|pharm|drug|doctor|dental|gym|fitness/i, HeartPulse, 'pink'],
  [/school|fee|tuition|educat|course|book|training|exam/i, GraduationCap, 'sky'],
  [/entertain|movie|cinema|netflix|spotify|showmax|subscription|music|game/i, Clapperboard, 'violet'],
  [/cloth|fashion|shoe|tailor|outfit|beauty|salon|hair|barb/i, Shirt, 'pink'],
  [/gift|birthday|wedding|party|celebrat/i, Gift, 'pink'],
  [/church|mosque|tithe|offering|donat|charity|family|support|dependant|parent/i, HandHeart, 'coral'],
  [/child|kid|baby|creche|nanny/i, Baby, 'green'],
  [/loan|debt|credit|interest|repay|card/i, CreditCard, 'coral'],
];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export type CategoryStyle = { icon: LucideIcon; color: CategoryColor };

/** The icon and color for a category, chosen from its name. Unknown names get a tag and a stable color. */
export function categoryStyle(name: string | null | undefined): CategoryStyle {
  const n = (name ?? '').trim();
  for (const [re, icon, color] of rules) if (re.test(n)) return { icon, color };
  return { icon: Tag, color: order[hash(n.toLowerCase()) % order.length] };
}
