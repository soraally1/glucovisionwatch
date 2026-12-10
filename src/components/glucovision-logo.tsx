import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, View } from 'react-native';

const LOGO_MARK = require('../../assets/images/logo-mark.png');
const LOGO_WORDMARK = require('../../assets/images/logo-wordmark.png');

interface GlucoVisionLogoProps {
  variant?: 'mark' | 'wordmark';
  size?: number;
  width?: number;
}

export function GlucoVisionLogo({
  variant = 'mark',
  size = 48,
  width,
}: GlucoVisionLogoProps) {
  if (variant === 'wordmark') {
    const resolvedW = width ?? Math.round(size * 3.8);
    const resolvedH = Math.round(resolvedW * (460 / 1980));
    return (
      <View style={[styles.wordmarkWrap, { width: resolvedW, height: resolvedH }]}>
        <Image
          source={LOGO_WORDMARK}
          style={{ width: resolvedW, height: resolvedH }}
          contentFit="contain"
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.markWrap,
        { width: size, height: size, borderRadius: size * 0.24 },
      ]}>
      <Image
        source={LOGO_MARK}
        style={{ width: size * 0.94, height: size * 0.94 }}
        contentFit="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  markWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  wordmarkWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
