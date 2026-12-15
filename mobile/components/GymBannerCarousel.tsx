import { MegaphoneIcon, ArrowRightIcon } from "../components/icons/icons";
import { View, Text, ScrollView, StyleSheet, useWindowDimensions, Image, Linking } from "react-native";
import { ScaleTouchable } from "./ScaleTouchable";
import { useState } from "react";
import { GymBanner } from "../store/useGym";
import { colors, spacing, borderRadius, type, gutter } from "../constants/theme";
import { haptics } from "../utils/haptics";
import { EmptyState } from "./ui";

interface GymBannerCarouselProps {
  banners: GymBanner[];
  onBannerPress?: (banner: GymBanner) => void;
}

const ACCENTS = [colors.primary, colors.protein, colors.carbs, colors.fats];

/** Gym announcements as swipeable cards. Only cards with a link look and act tappable. */
export function GymBannerCarousel({ banners, onBannerPress }: GymBannerCarouselProps) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width - gutter * 2 - 28, 420);
  const [activeIndex, setActiveIndex] = useState(0);

  const handleScroll = (event: any) => {
    const index = Math.round(event.nativeEvent.contentOffset.x / (cardWidth + spacing.md));
    if (index !== activeIndex) setActiveIndex(index);
  };

  if (banners.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <EmptyState
          compact
          icon={<MegaphoneIcon size={24} color={colors.textSecondary} />}
          title="No announcements yet"
          message="Your gym's news and challenges will show up here."
        />
      </View>
    );
  }

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={cardWidth + spacing.md}
        snapToAlignment="start"
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
      >
        {banners.map((banner, index) => {
          const accent = ACCENTS[index % ACCENTS.length];
          const linked = !!banner.action_url;
          const body = (
            <>
              {banner.image_url ? <Image source={{ uri: banner.image_url }} style={styles.bannerImage} resizeMode="cover" /> : null}
              <View style={[styles.tag, { backgroundColor: accent + "22" }]}>
                <MegaphoneIcon size={12} color={accent} />
                <Text style={[styles.tagText, { color: accent }]}>Gym news</Text>
              </View>
              <Text style={styles.title} numberOfLines={2}>
                {banner.title}
              </Text>
              {banner.subtitle ? (
                <Text style={styles.subtitle} numberOfLines={3}>
                  {banner.subtitle}
                </Text>
              ) : null}
              {linked && banner.action_button ? (
                <View style={styles.linkRow}>
                  <Text style={[styles.linkText, { color: accent }]}>{banner.action_button}</Text>
                  <ArrowRightIcon size={16} color={accent} />
                </View>
              ) : null}
            </>
          );
          return linked ? (
            <ScaleTouchable
              key={banner.id}
              onPress={() => {
                haptics.light();
                onBannerPress?.(banner);
                Linking.openURL(banner.action_url!).catch(() => {});
              }}
              style={[styles.card, { width: cardWidth }]}
              accessibilityRole="link"
              accessibilityLabel={`${banner.title}. ${banner.subtitle ?? ""}`}
              scaleTo={0.98}
            >
              {body}
            </ScaleTouchable>
          ) : (
            <View key={banner.id} style={[styles.card, { width: cardWidth }]} accessible accessibilityLabel={`${banner.title}. ${banner.subtitle ?? ""}`}>
              {body}
            </View>
          );
        })}
      </ScrollView>

      {banners.length > 1 && (
        <View style={styles.indicators} accessible accessibilityLabel={`Announcement ${activeIndex + 1} of ${banners.length}`}>
          {banners.map((_, index) => (
            <View key={index} style={[styles.indicator, index === activeIndex && styles.indicatorActive]} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  emptyWrap: {
    marginHorizontal: gutter,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.ink,
  },
  scrollContent: { paddingHorizontal: gutter, gap: spacing.md },
  card: {
    minHeight: 168,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.ink,
    padding: spacing.lg + 2,
    overflow: "hidden",
  },
  bannerImage: { ...StyleSheet.absoluteFillObject, opacity: 0.35 },
  tag: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  tagText: { ...type.caption, textTransform: "uppercase", letterSpacing: 0.8 },
  title: { ...type.title2, color: colors.textPrimary, marginTop: spacing.md },
  subtitle: { ...type.subhead, color: colors.textSecondary, marginTop: spacing.xs },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.md },
  linkText: { ...type.callout },
  indicators: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: spacing.md },
  indicator: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.borderStrong },
  indicatorActive: { width: 20, backgroundColor: colors.primary },
});
