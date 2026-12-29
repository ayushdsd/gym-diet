/**
 * Gym tab. The top belongs to the member's gym (its colour, logo, membership pass, front desk
 * announcements and upcoming events, see components/gym/GymHub.tsx); below it is the gym
 * board: weekly consistency points, 10 a day you log, +5 when you hit protein.
 * The board never shows weight or what anyone ate.
 * Solo members (signed up without a gym) see the Solo league: the same board for
 * everyone training on their own, and nothing else (no hub).
 */
import React, { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LiftScrollView } from "../../components/fun/LiftScrollView";
import { useFocusEffect } from "expo-router";
import { colors, fonts, palette } from "../../constants/theme";
import { apiService, Board, BoardRow, GymHub } from "../../services/api";
import { useProfile } from "../../store/useProfile";
import { useUI } from "../../store/useUI";
import { Avatar, Btn, Card, ScreenHead } from "../../components/launch/Kit";
import { MemberAvatar } from "../../components/launch/MemberAvatar";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui";
import { FistBump } from "../../components/fun/FistBump";
import { Announcements, EventsRail, GymBrandCard, MembershipPass } from "../../components/gym/GymHub";
import { Overline } from "../../components/launch/Kit";

const PODIUM = [
  { rank: 2, h: 92, col: palette.pink },
  { rank: 1, h: 122, col: palette.sun },
  { rank: 3, h: 84, col: palette.orange },
];

function Bump({ row, onPress }: { row: BoardRow; onPress: () => void }) {
  return <FistBump name={row.name} bumps={row.bumps} on={row.bumped_by_me} me={row.is_me} onPress={onPress} testID={`bump-${row.user_id}`} />;
}

export default function Gym() {
  const version = useUI((u) => u.dataVersion);
  const profile = useProfile((p) => p.profile);
  const [board, setBoard] = useState<Board | null>(null);
  const [hub, setHub] = useState<GymHub | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    // The hub is extra: if it fails the board still shows. The Solo league has none.
    if (!useProfile.getState().profile?.gym?.is_solo) apiService.getGymHub().then(setHub).catch(() => undefined);
    try {
      setBoard(await apiService.getBoard());
      setError(false);
    } catch {
      setError(true);
    }
  }, []);
  useFocusEffect(useCallback(() => void load(), [version]));

  const bump = async (row: BoardRow) => {
    if (!board) return;
    const flip = (r: BoardRow) => (r.user_id === row.user_id ? { ...r, bumped_by_me: !r.bumped_by_me, bumps: r.bumps + (r.bumped_by_me ? -1 : 1) } : r);
    setBoard({ ...board, rows: board.rows.map(flip), podium: board.podium.map(flip) });
    try {
      const res = await apiService.toggleBump(row.user_id);
      setBoard((b) => b && { ...b, rows: b.rows.map((r) => (r.user_id === row.user_id ? { ...r, ...res } : r)), podium: b.podium.map((r) => (r.user_id === row.user_id ? { ...r, ...res } : r)) });
    } catch {
      load();
    }
  };

  const join = async () => {
    const p = await apiService.updateSettings({ board_opt_out: false });
    useProfile.getState().setProfile(p);
    load();
  };

  const solo = board ? !!board.solo : !!profile?.gym?.is_solo;
  const rest = board ? board.rows.filter((r) => !board.podium.some((p) => p.user_id === r.user_id)) : [];
  return (
    <SafeAreaView style={s.screen} edges={["top"]}>
      <LiftScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }} onRefresh={load}>
        {solo ? (
          <ScreenHead over={board ? `Week ${board.week} · ${board.members} training solo` : "Training solo"} title="Solo league" />
        ) : hub ? (
          <>
            <GymBrandCard hub={hub} />
            <MembershipPass hub={hub} />
            <Announcements hub={hub} />
            <EventsRail hub={hub} />
            <View style={{ marginTop: 8 }}>
              <Overline>{board ? `Week ${board.week} · resets Monday` : "This week"}</Overline>
              <Text accessibilityRole="header" style={s.boardTitle}>
                Gym board
              </Text>
            </View>
          </>
        ) : (
          <ScreenHead over={board?.gym ? `${board.gym.name} · week ${board.week}` : profile?.gym ? profile.gym.name : "Your gym"} title="Gym board" />
        )}
        <Text style={s.sub}>
          {solo ? "Everyone training without a gym, on one board. " : ""}10 points a day you log, +5 when you hit protein. New board every Monday.
        </Text>
        {error && !board ? <ErrorState onAction={load} /> : null}
        {!board && !error ? <Skeleton height={280} radius={16} /> : null}
        {board?.opted_out ? (
          <Card>
            <Text style={s.title}>You’re off the board</Text>
            <Text style={[s.sub, { marginTop: 6 }]}>
              {solo
                ? "You turned the board off. Join to earn points in the Solo league. Others only see points, never weight or meals."
                : "You chose “I train at home”. Join to earn points with your gym. Members only see points, never weight or meals."}
            </Text>
            <Btn title="Join the board" onPress={join} style={{ marginTop: 12 }} />
          </Card>
        ) : null}
        {board && !board.opted_out ? (
          board.rows.length ? (
            <>
              <View style={s.podium} accessibilityLabel="Top three this week">
                {PODIUM.map((p, i) => {
                  const r = [board.podium[1], board.podium[0], board.podium[2]][i];
                  if (!r) return <View key={p.rank} style={{ flex: 1 }} />;
                  return (
                    <View key={p.rank} style={s.podCol} accessible accessibilityLabel={`Rank ${r.rank}: ${r.name}, ${r.points} points${r.is_me ? ", you" : ""}`}>
                      <MemberAvatar url={r.avatar_url} initials={r.initials} bg={colors.surface} fg={colors.text} size={p.rank === 1 ? 60 : 48} border={colors.line} testID={`podium-avatar-${r.user_id}`} />
                      <Text style={s.podName} numberOfLines={1}>
                        {r.is_me ? "You" : r.name}
                      </Text>
                      <View style={[s.podBlock, { height: p.h }]}>
                        <View style={{ height: 8, backgroundColor: p.col, alignSelf: "stretch" }} />
                        <Text style={[s.podRank, { color: p.col }]}>{r.rank}</Text>
                        <Text style={s.podPts}>{r.points} pts</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
              {rest.length ? (
                <Card pad={6}>
                  <View style={{ gap: 4 }}>
                    {rest.map((r) => {
                      const me = r.is_me;
                      const fg = me ? palette.ink : colors.text;
                      return (
                        <View key={r.user_id} style={[s.row, me ? s.meRow : null]} testID={me ? "board-me" : undefined}>
                          <Text style={[s.rank, { color: fg }]}>{r.rank}</Text>
                          <MemberAvatar url={r.avatar_url} initials={r.initials} bg={palette.ink} fg={palette.chalk} size={40} testID={`board-avatar-${r.user_id}`} />
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={[s.name, { color: fg }]} numberOfLines={1}>
                              {me ? `${r.name.split(" ")[0]} (you)` : r.name}
                            </Text>
                            <Text style={[s.win, { color: me ? palette.ink : colors.textMuted }]} numberOfLines={1}>
                              {r.win}
                            </Text>
                          </View>
                          <Text style={[s.pts, { color: fg }]}>{r.points}</Text>
                          <Bump row={r} onPress={() => bump(r)} />
                        </View>
                      );
                    })}
                  </View>
                </Card>
              ) : null}
              {board.podium.some((p) => !p.is_me) ? (
                <View style={s.bumpRow}>
                  {board.podium.filter((p) => !p.is_me).map((p) => (
                    <View key={p.user_id} style={s.bumpPod}>
                      <Text style={s.win} numberOfLines={1}>
                        {p.name}
                      </Text>
                      <Bump row={p} onPress={() => bump(p)} />
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          ) : (
            <EmptyState title="No points yet this week" message="Log a meal to get on the board. 10 points a day, +5 when you hit protein." />
          )
        ) : null}
        {board && !solo ? (
          <View style={s.tip}>
            <Avatar initials={board.coach.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()} bg={palette.sun} fg={palette.ink} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={[s.tipHead, { color: colors.onViolet }]}>{board.coach.name.toUpperCase()} · TIP</Text>
              <Text style={[s.tipText, { color: colors.onViolet }]}>{board.coach.tip}</Text>
            </View>
          </View>
        ) : null}
      </LiftScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  sub: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.textMuted, marginTop: -4 },
  boardTitle: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, textTransform: "uppercase", color: colors.text, marginTop: 4 },
  title: { fontFamily: fonts.display, fontSize: 22, textTransform: "uppercase", color: colors.text },
  podium: { flexDirection: "row", alignItems: "flex-end", gap: 8, borderBottomWidth: 2, borderBottomColor: colors.line },
  podCol: { flex: 1, alignItems: "center", gap: 6 },
  podName: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  podBlock: { alignSelf: "stretch", borderTopLeftRadius: 14, borderTopRightRadius: 14, backgroundColor: colors.hero, overflow: "hidden", alignItems: "center" },
  podRank: { fontFamily: fonts.display, fontSize: 44, lineHeight: 50, marginTop: 4 },
  podPts: { fontFamily: fonts.bold, fontSize: 13, color: palette.chalk },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 14 },
  meRow: { backgroundColor: palette.orange, borderWidth: 2, borderBottomWidth: 5, borderColor: palette.ink },
  rank: { width: 22, fontFamily: fonts.display, fontSize: 24 },
  name: { fontFamily: fonts.bold, fontSize: 16 },
  win: { fontFamily: fonts.medium, fontSize: 13, color: colors.textMuted },
  pts: { fontFamily: fonts.display, fontSize: 22, marginRight: 2 },
  bump: { height: 48, minWidth: 64, paddingHorizontal: 10, borderRadius: 14, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.background, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  bumpText: { fontFamily: fonts.bold, fontSize: 15 },
  bumpRow: { flexDirection: "row", gap: 8 },
  bumpPod: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6, paddingLeft: 10, borderRadius: 14, backgroundColor: colors.surface2 },
  tip: { flexDirection: "row", gap: 12, alignItems: "flex-start", paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.violet, borderWidth: 2, borderBottomWidth: 6, borderColor: colors.line, borderBottomColor: colors.shadowEdge },
  tipHead: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.3 },
  tipText: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, marginTop: 4 },
});
