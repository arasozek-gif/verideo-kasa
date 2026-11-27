// Tasarımdaki çizgi simgeler
import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C } from './theme';

type P = { size?: number; color?: string; width?: number };

function S({ size = 22, color = C.text2, width = 1.8, children }: P & { children: React.ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}

export const IScan = (p: P) => (
  <S {...p}>
    <Path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
    <Path d="M7 8v8M10 8v8M13 8v8M17 8v8" />
  </S>
);
export const IBox = (p: P) => (
  <S {...p}>
    <Path d="M21 8l-9-5-9 5 9 5 9-5z" />
    <Path d="M3 8v8l9 5 9-5V8" />
    <Path d="M12 13v8" />
  </S>
);
export const IChart = (p: P) => (
  <S {...p}>
    <Path d="M3 20h18" />
    <Path d="M6 16v-5M11 16V6M16 16v-8" />
  </S>
);
export const ISliders = (p: P) => (
  <S {...p}>
    <Path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
    <Circle cx="16" cy="6" r="2" />
    <Circle cx="10" cy="12" r="2" />
    <Circle cx="18" cy="18" r="2" />
  </S>
);
export const IKeyboard = (p: P) => (
  <S {...p}>
    <Rect x="2" y="6" width="20" height="12" rx="2" />
    <Path d="M6 10h0M10 10h0M14 10h0M18 10h0M7 14h10" />
  </S>
);
export const IFlash = (p: P) => (
  <S {...p}>
    <Path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
  </S>
);
export const ITrash = (p: P) => (
  <S {...p}>
    <Path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
  </S>
);
export const IPlus = (p: P) => (
  <S width={2.2} {...p}>
    <Path d="M12 5v14M5 12h14" />
  </S>
);
export const IMinus = (p: P) => (
  <S width={2.2} {...p}>
    <Path d="M5 12h14" />
  </S>
);
export const ICheck = (p: P) => (
  <S width={2.2} {...p}>
    <Path d="M5 12l5 5 9-10" />
  </S>
);
export const ICheckCircle = (p: P) => (
  <S width={2} {...p}>
    <Circle cx="12" cy="12" r="9" />
    <Path d="M8 12l3 3 5-6" />
  </S>
);
export const IAlert = (p: P) => (
  <S width={2} {...p}>
    <Path d="M12 3l10 18H2L12 3z" />
    <Path d="M12 10v4M12 17.5h0" />
  </S>
);
export const IBan = (p: P) => (
  <S width={2.2} {...p}>
    <Circle cx="12" cy="12" r="9" />
    <Path d="M6 18L18 6" />
  </S>
);
export const IShare = (p: P) => (
  <S {...p}>
    <Circle cx="18" cy="5" r="3" />
    <Circle cx="6" cy="12" r="3" />
    <Circle cx="18" cy="19" r="3" />
    <Path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
  </S>
);
export const ISearch = (p: P) => (
  <S width={2} {...p}>
    <Circle cx="11" cy="11" r="7" />
    <Path d="M20 20l-4-4" />
  </S>
);
export const IBack = (p: P) => (
  <S width={2} {...p}>
    <Path d="M15 5l-7 7 7 7" />
  </S>
);
export const IChevron = (p: P) => (
  <S width={2} {...p}>
    <Path d="M9 5l7 7-7 7" />
  </S>
);
export const IClose = (p: P) => (
  <S width={2} {...p}>
    <Path d="M6 6l12 12M18 6L6 18" />
  </S>
);
export const IDownload = (p: P) => (
  <S {...p}>
    <Path d="M12 3v12M7 10l5 5 5-5M4 21h16" />
  </S>
);
export const IUpload = (p: P) => (
  <S width={2} {...p}>
    <Path d="M12 21V9M7 14l5-5 5 5M4 3h16" />
  </S>
);
export const ISheet = (p: P) => (
  <S {...p}>
    <Rect x="4" y="3" width="16" height="18" rx="2" />
    <Path d="M4 9h16M4 15h16M10 9v12" />
  </S>
);
export const IMail = (p: P) => (
  <S {...p}>
    <Rect x="3" y="5" width="18" height="14" rx="2" />
    <Path d="M3 7l9 6 9-6" />
  </S>
);
export const IMessage = (p: P) => (
  <S {...p}>
    <Path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5z" />
  </S>
);
export const ITag = (p: P) => (
  <S {...p}>
    <Path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
    <Circle cx="7.5" cy="7.5" r="1.5" />
  </S>
);
export const IPrinter = (p: P) => (
  <S {...p}>
    <Path d="M6 9V3h12v6" />
    <Path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <Rect x="6" y="14" width="12" height="7" rx="1" />
  </S>
);
