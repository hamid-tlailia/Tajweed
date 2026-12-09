/**
 * أيقونات التطبيق — مجموعةٌ واحدة بأسلوبٍ واحد (Lucide، خطوطٌ لا مصمتات).
 *
 * كلُّها مرسومةٌ هنا بدل حزمةٍ خارجية: فالتطبيق يعمل دون إنترنت، وحزمةُ أيقوناتٍ
 * كاملة تزيد حجمَه بلا حاجة. والمقاييسُ موحَّدة: شبكةُ ٢٤، وسماكةُ ١٫٨، وأطرافٌ
 * ونهاياتٌ مستديرة — فلا تختلط أساليب.
 */
export type IconProps = { className?: string };

const S = {
  fill: 'none' as const,
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function Svg({ className = 'h-5 w-5', children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden {...S}>
      {children}
    </svg>
  );
}

export const LuHome = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 10.2 12 3.4l9 6.8V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8.8Z" />
    <path d="M9.5 21v-6a2.5 2.5 0 0 1 5 0v6" />
  </Svg>
);
export const LuBook = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z" />
    <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5Z" />
  </Svg>
);
export const LuMic = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="2.5" width="6" height="11" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" />
  </Svg>
);
export const LuGraduation = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3.6 22 8l-10 4.4L2 8l10-4.4Z" />
    <path d="M6 10.2V15c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.8M20.5 9v5" />
  </Svg>
);
export const LuMore = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="5" cy="12" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="19" cy="12" r="1.3" fill="currentColor" stroke="none" />
  </Svg>
);
export const LuChart = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 21h18M6.5 21v-7M12 21V7M17.5 21v-4.5" />
  </Svg>
);
export const LuStar = (p: IconProps) => (
  <Svg {...p}>
    <path d="m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.6Z" />
  </Svg>
);
export const LuSettings = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 14.5a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19.3a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.56-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.1A1.7 1.7 0 0 0 15.1 4.7a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V9a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1.03Z" />
  </Svg>
);
export const LuSearch = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.6-3.6" />
  </Svg>
);
export const LuChevronLeft = (p: IconProps) => (
  <Svg {...p}>
    <path d="M15 5.5 8.5 12 15 18.5" />
  </Svg>
);
export const LuChevronRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 5.5 15.5 12 9 18.5" />
  </Svg>
);
/** سهمٌ إلى أسفل — لفتح التفصيل وطيِّه */
export const LuChevronDown = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.5 9 12 15.5 18.5 9" />
  </Svg>
);
export const LuPlay = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7 4.8 19 12 7 19.2V4.8Z" />
  </Svg>
);
export const LuPause = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 4.5v15M15 4.5v15" />
  </Svg>
);
export const LuSquare = (p: IconProps) => (
  <Svg {...p}>
    <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none" />
  </Svg>
);
export const LuSkipBack = (p: IconProps) => (
  <Svg {...p}>
    <path d="M18 5.5 9 12l9 6.5v-13ZM6 5v14" />
  </Svg>
);
export const LuSkipFwd = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 5.5 15 12l-9 6.5v-13ZM18 5v14" />
  </Svg>
);
export const LuCheck = (p: IconProps) => (
  <Svg {...p}>
    <path d="m5 12.5 4.5 4.5L19 7" />
  </Svg>
);
export const LuX = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
export const LuInfo = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8h.01" />
  </Svg>
);
export const LuRefresh = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20.5 11A8.5 8.5 0 0 0 6 6.3L3.5 8.5" />
    <path d="M3.5 13A8.5 8.5 0 0 0 18 17.7l2.5-2.2" />
    <path d="M3.5 4.5v4h4M20.5 19.5v-4h-4" />
  </Svg>
);
export const LuDownload = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3.5v11M8 11l4 4 4-4M4.5 19.5h15" />
  </Svg>
);
export const LuHeadphones = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
    <rect x="2.5" y="13.5" width="4.5" height="7" rx="2" />
    <rect x="17" y="13.5" width="4.5" height="7" rx="2" />
  </Svg>
);
export const LuCalendar = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </Svg>
);
export const LuTarget = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.5" />
    <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
  </Svg>
);
export const LuMoon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 14.2A8.4 8.4 0 0 1 9.8 4 8.5 8.5 0 1 0 20 14.2Z" />
  </Svg>
);
export const LuSun = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2.5 12h2M19.5 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
  </Svg>
);
export const LuShield = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3 5 6v6c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6l-7-3Z" />
    <path d="m9 12 2 2 4-4" />
  </Svg>
);
export const LuBell = (p: IconProps) => (
  <Svg {...p}>
    <path d="M18 8.5a6 6 0 1 0-12 0c0 5-2 6.5-2 6.5h16s-2-1.5-2-6.5Z" />
    <path d="M13.7 19a2 2 0 0 1-3.4 0" />
  </Svg>
);
export const LuDatabase = (p: IconProps) => (
  <Svg {...p}>
    <ellipse cx="12" cy="6" rx="8" ry="3" />
    <path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
  </Svg>
);
export const LuType = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 7V5h16v2M9 19h6M12 5v14" />
  </Svg>
);
export const LuWifiOff = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 4l18 18M9.5 15.5a3.5 3.5 0 0 1 5 0M6 12.3a8 8 0 0 1 3-1.9M18 12.3a8 8 0 0 0-5.4-2.2M2.8 8.9A13 13 0 0 1 7 6.3M21.2 8.9a13 13 0 0 0-8.6-3.2M12 19h.01" />
  </Svg>
);
export const LuWaves = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 10c1.5 0 1.5 3 3 3s1.5-3 3-3 1.5 3 3 3 1.5-3 3-3 1.5 3 3 3 1.5-3 3-3" />
    <path d="M2 16c1.5 0 1.5 3 3 3s1.5-3 3-3 1.5 3 3 3 1.5-3 3-3 1.5 3 3 3 1.5-3 3-3" />
  </Svg>
);
export const LuUser = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="3.6" />
    <path d="M4.5 20.2a7.5 7.5 0 0 1 15 0" />
  </Svg>
);
export const LuAlert = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3.6 2.8 19.4h18.4L12 3.6Z" />
    <path d="M12 10v4" />
    <circle cx="12" cy="16.9" r="0.6" fill="currentColor" />
  </Svg>
);
export const LuFlag = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.5 21V3.8h11l-2 3.6 2 3.6h-11" />
  </Svg>
);
export const LuThumbDown = (p: IconProps) => (
  <Svg {...p}>
    <path d="M7.5 3.5h7.8a2 2 0 0 1 2 1.6l1 5.4a2 2 0 0 1-2 2.4h-4l.8 3.4a2 2 0 0 1-1.9 2.5h-.5l-3.2-5.9" />
    <rect x="3" y="3.5" width="4" height="9.4" rx="1.2" />
  </Svg>
);
