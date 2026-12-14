import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Badge } from "../store/useGamification";
import { colors, spacing, borderRadius, type } from "../constants/theme";
import { BadgeIcon } from "./BadgeIcon";
import { LockIcon } from "./icons/icons";

type BadgeGridProps = {
  badges: Badge[];
};

type Tier = "bronze" | "silver" | "gold";

const TIER: Record<Tier, { color: string; title: string }> = {
  bronze: { color: "#D9915B", title: "Bronze" },
  silver: { color: "#C9D1D9", title: "Silver" },
  gold: { color: "#FFD166", title: "Gold" },
};

const formatUnlockDate = (dateString: string | null): string => {
  if (!dateString) return "Unlocked";
  const date = new Date(dateString);
  const diffDays = Math.floor(Math.abs(Date.now() - date.getTime()) / 86400000);
  if (diffDays === 0) return "Unlocked today";
  if (diffDays === 1) return "Unlocked yesterday";
  if (diffDays < 7) return `Unlocked ${diffDays} days ago`;
  if (diffDays < 30) return `Unlocked ${Math.floor(diffDays / 7)} weeks ago`;
  if (diffDays < 365) return `Unlocked ${Math.floor(diffDays / 30)} months ago`;
  return `Unlocked ${Math.floor(diffDays / 365)} years ago`;
};

/** Badges grouped by tier, two per row. Locked badges show the goal and a lock. */
export const BadgeGrid: React.FC<BadgeGridProps> = ({ badges }) => {
  const grouped = badges.reduce(
    (acc, b) => {
      (acc[b.tier] ??= []).push(b);
      return acc;
    },
    { bronze: [], silver: [], gold: [] } as Record<Tier, Badge[]>
  );

  return (
    <View style={{ gap: spacing.xl }}>
      {(["bronze", "silver", "gold"] as Tier[]).map((tier) => {
        const list = grouped[tier];
        if (!list?.length) return null;
        const unlocked = list.filter((b) => b.unlocked).length;
        const t = TIER[tier];
        return (
          <View key={tier}>
            <View style={styles.tierHeader}>
              <View style={[styles.tierDot, { backgroundColor: t.color }]} />
              <Text style={styles.tierTitle}>{t.title}</Text>
              <Text style={styles.tierCount}>
                {unlocked}/{list.length}
              </Text>
            </View>
            <View style={styles.grid}>
              {list.map((item) => (
                <View
                  key={item.id}
                  style={[styles.badgeCard, item.unlocked && { borderColor: t.color + "66" }]}
                  accessible
                  accessibilityLabel={`${item.name}, ${t.title} badge. ${item.unlocked ? formatUnlockDate(item.unlocked_at) : `Locked. ${item.description}`}`}
                >
                  <View style={[styles.iconWrap, item.unlocked ? { backgroundColor: t.color } : styles.iconLocked]}>
                    <BadgeIcon icon={item.icon} size={24} color={item.unlocked ? colors.onPrimary : colors.textTertiary} />
                    {!item.unlocked && (
                      <View style={styles.lock}>
                        <LockIcon size={10} color={colors.textSecondary} strokeWidth={2.5} />
                      </View>
                    )}
                  </View>
                  <Text style={[styles.badgeName, !item.unlocked && { color: colors.textSecondary }]} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.badgeDescription} numberOfLines={3}>
                    {item.unlocked ? formatUnlockDate(item.unlocked_at) : item.description}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  tierHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  tierDot: { width: 10, height: 10, borderRadius: 5 },
  tierTitle: { ...type.overline, color: colors.textSecondary, textTransform: "uppercase", flex: 1 },
  tierCount: { ...type.footnote, color: colors.textTertiary },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm + 2 },
  badgeCard: {
    flexBasis: "47%",
    flexGrow: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    minHeight: 150,
  },
  iconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  iconLocked: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
  lock: {
    position: "absolute",
    right: -6,
    bottom: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.surfaceHigh,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeName: { ...type.headline, color: colors.textPrimary, marginTop: spacing.md },
  badgeDescription: { ...type.footnote, color: colors.textTertiary, marginTop: 2 },
});
