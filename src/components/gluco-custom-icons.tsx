import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { BrandPalette } from '@/constants/theme';

export type GlucoIconName =
  | 'home-watch'
  | 'pulse-watch'
  | 'droplet-plus'
  | 'lab-droplet'
  | 'user-badge'
  | 'bell-dot'
  | 'heart-rhythm'
  | 'glucose-gauge'
  | 'ai-vision'
  | 'ble-signal'
  | 'clarke-target'
  | 'connect-chevrons';

interface GlucoIconProps {
  name: GlucoIconName;
  size?: number;
  color?: string;
  accentColor?: string;
}

/**
 * Custom vector icon system modeled after `assets/images/logo.png`:
 * - Signature rounded watch squircle with top-left offset crown lug
 * - Smiling blood-droplet silhouette
 * - Golden "VISION" double-dot / halo accents (#F8D890)
 */
export function GlucoIcon({
  name,
  size = 22,
  color = BrandPalette.ink,
  accentColor = BrandPalette.vermilion,
}: GlucoIconProps) {
  switch (name) {
    case 'home-watch':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          {/* Top-left watch lug */}
          <Rect x="7.5" y="2.2" width="3.8" height="2.2" rx="1" fill={accentColor} />
          {/* Rounded watch frame echoing logo emblem */}
          <Rect
            x="4"
            y="4"
            width="16"
            height="16.2"
            rx="5.4"
            stroke={color}
            strokeWidth="2"
          />
          {/* Inner blood-droplet home core */}
          <Path
            d="M12 7.4C12 7.4 8.6 11.4 8.6 13.7C8.6 15.6 10.1 17 12 17C13.9 17 15.4 15.6 15.4 13.7C15.4 11.4 12 7.4 12 7.4Z"
            fill={accentColor}
          />
          <Circle cx="10.9" cy="13.2" r="0.85" fill="#FFFFFF" />
        </Svg>
      );

    case 'pulse-watch':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="7.5" y="2.2" width="3.8" height="2.1" rx="1" fill={accentColor} />
          <Rect x="4" y="4" width="16" height="16" rx="5.2" stroke={color} strokeWidth="2" />
          <Path
            d="M6.8 12.6H9.3L10.7 9.2L12.6 15.2L14.2 10.8L15.4 12.6H17.3"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Circle cx="16.5" cy="7.5" r="1.4" fill={accentColor} />
        </Svg>
      );

    case 'droplet-plus':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 3.2C12 3.2 6.2 9.9 6.2 14.1C6.2 17.6 8.8 20.5 12 20.5C15.2 20.5 17.8 17.6 17.8 14.1C17.8 9.9 12 3.2 12 3.2Z"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <Path
            d="M12 11.3V16.7M9.3 14H14.7"
            stroke={accentColor}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <Circle cx="16.8" cy="6" r="1.5" fill={accentColor} />
        </Svg>
      );

    case 'lab-droplet':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M9.5 3.8H14.5M10.4 3.8V8.4L6.3 16.4C5.5 18 6.6 20 8.5 20H15.5C17.4 20 18.5 18 17.7 16.4L13.6 8.4V3.8"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M12 12.1C12 12.1 9.6 14.6 9.6 16.1C9.6 17.4 10.7 18.4 12 18.4C13.3 18.4 14.4 17.4 14.4 16.1C14.4 14.6 12 12.1 12 12.1Z"
            fill={accentColor}
          />
        </Svg>
      );

    case 'user-badge':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="7.5" y="2.2" width="3.8" height="2.1" rx="1" fill={accentColor} />
          <Rect x="4" y="4" width="16" height="16.2" rx="5.4" stroke={color} strokeWidth="2" />
          <Circle cx="12" cy="10.2" r="2.5" stroke={color} strokeWidth="1.8" />
          <Path
            d="M8.1 16.6C8.8 14.7 10.3 13.8 12 13.8C13.7 13.8 15.2 14.7 15.9 16.6"
            stroke={accentColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'bell-dot':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M6.8 15.2V10.4C6.8 7.5 9.1 5.2 12 5.2C14.9 5.2 17.2 7.5 17.2 10.4V15.2L18.8 17.2H5.2L6.8 15.2Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <Path
            d="M10.2 17.4C10.5 18.4 11.2 19 12 19C12.8 19 13.5 18.4 13.8 17.4"
            stroke={color}
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <Circle cx="17.2" cy="5.8" r="2.1" fill={accentColor} />
        </Svg>
      );

    case 'heart-rhythm':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 19.6C12 19.6 4.4 14.8 4.4 9.5C4.4 6.9 6.5 5 8.9 5C10.4 5 11.5 5.8 12 6.8C12.5 5.8 13.6 5 15.1 5C17.5 5 19.6 6.9 19.6 9.5C19.6 14.8 12 19.6 12 19.6Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <Path
            d="M7.6 11.8H9.8L11 9.5L12.4 14L13.7 10.9L14.7 11.8H16.4"
            stroke={accentColor}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'glucose-gauge':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 3.4C12 3.4 6.5 9.8 6.5 13.9C6.5 17.2 9 19.8 12 19.8C15 19.8 17.5 17.2 17.5 13.9C17.5 9.8 12 3.4 12 3.4Z"
            fill={accentColor}
          />
          <Path
            d="M8.8 14.1H10.5L11.4 11.7L12.7 16L13.7 13.4L14.5 14.1H15.4"
            stroke="#FFFFFF"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'ai-vision':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="7.5" y="2.6" width="3.6" height="2" rx="1" fill={accentColor} />
          <Rect x="4.2" y="4.5" width="15.6" height="15.2" rx="5" stroke={color} strokeWidth="1.9" />
          {/* Two golden dots inspired by "VISION" */}
          <Circle cx="9.6" cy="9.4" r="1.4" fill={BrandPalette.gold} stroke={color} strokeWidth="0.9" />
          <Circle cx="14.4" cy="9.4" r="1.4" fill={BrandPalette.gold} stroke={color} strokeWidth="0.9" />
          {/* Mascot friendly smile */}
          <Path
            d="M9.3 13.8C10.1 15.2 13.9 15.2 14.7 13.8"
            stroke={accentColor}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'ble-signal':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="7.8" y="3" width="8.4" height="12.2" rx="3.4" stroke={color} strokeWidth="1.9" />
          <Circle cx="12" cy="9.1" r="2.1" fill={accentColor} />
          <Path
            d="M8.8 17.8C10.8 19 13.2 19 15.2 17.8M6.6 19.9C10 21.6 14 21.6 17.4 19.9"
            stroke={color}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'clarke-target':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="4.2" y="4.2" width="15.6" height="15.6" rx="4.5" stroke={color} strokeWidth="1.9" />
          <Path d="M6.5 17.5L17.5 6.5" stroke={color} strokeWidth="1.6" strokeDasharray="2.5 2.5" />
          <Circle cx="10.2" cy="13.5" r="1.8" fill={accentColor} />
          <Circle cx="14.5" cy="9.5" r="1.8" fill={BrandPalette.crimson} />
        </Svg>
      );

    case 'connect-chevrons':
      return (
        <Svg width={size * 1.45} height={size * 0.85} viewBox="0 0 34 20" fill="none">
          <Path
            d="M4 4L10 10L4 16"
            stroke={color}
            strokeOpacity="0.45"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M14 4L20 10L14 16"
            stroke={color}
            strokeOpacity="0.72"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M24 4L30 10L24 16"
            stroke={color}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
  }
}

/**
 * Reference-style 38x38 pure white circular badge container sitting at the top-left of Bento cards.
 */
export function WhiteIconBadge({
  icon,
  size = 38,
  iconSize = 20,
  color = BrandPalette.ink,
  accentColor = BrandPalette.vermilion,
  backgroundColor = '#FFFFFF',
}: {
  icon: GlucoIconName;
  size?: number;
  iconSize?: number;
  color?: string;
  accentColor?: string;
  backgroundColor?: string;
}) {
  return (
    <View
      style={[
        styles.badgeCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
        },
      ]}>
      <GlucoIcon name={icon} size={iconSize} color={color} accentColor={accentColor} />
    </View>
  );
}

const styles = StyleSheet.create({
  badgeCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
