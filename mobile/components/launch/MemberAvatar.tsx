import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { avatarUri } from '../../utils/avatar';
import { Avatar } from './Kit';

/**
 * A member's photo in a circle, or their initials when they have none (and while the photo
 * loads, or if it can't). Decorative: label the row or button around it.
 */
export function MemberAvatar({
  url,
  initials,
  bg,
  fg,
  size = 40,
  border,
  borderWidth = 2,
  testID,
}: {
  /** `avatar_url` from the API, or a local file while it uploads */
  url?: string | null;
  initials: string;
  bg: string;
  fg: string;
  size?: number;
  border?: string;
  borderWidth?: number;
  testID?: string;
}) {
  const uri = avatarUri(url);
  const [state, setState] = useState<'loading' | 'shown' | 'broken'>('loading');
  useEffect(() => setState('loading'), [uri]);
  // Drop the coloured circle once the photo is up, or it shows as a thin ring around it
  const covered = !!uri && state === 'shown';
  const inner = border ? size - borderWidth * 2 : size;
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: border ? borderWidth : 0, borderColor: border, backgroundColor: covered ? 'transparent' : bg, overflow: 'hidden' }}
    >
      {covered ? null : <Avatar initials={initials} bg={bg} fg={fg} size={inner} />}
      {uri && state !== 'broken' ? (
        <Image
          testID={testID ? `${testID}-photo` : undefined}
          source={{ uri }}
          style={[StyleSheet.absoluteFill, { borderRadius: inner / 2 }]}
          contentFit="cover"
          cachePolicy="memory-disk"
          recyclingKey={uri}
          onLoad={() => setState('shown')}
          onError={() => setState('broken')}
        />
      ) : null}
    </View>
  );
}
