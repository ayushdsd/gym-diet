import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { colors, fonts, palette } from "../../constants/theme";
import { apiService } from "../../services/api";
import { useAuth } from "../../store/useAuth";
import { useOnboarding } from "../../store/useOnboarding";
import { useProfile } from "../../store/useProfile";
import { Ic } from "../../components/launch/Ic";
import { OnbShell } from "../../components/launch/OnbShell";

type GymRow = { id: number; name: string; location: string };

export default function FindGym() {
  const gymId = useAuth((s) => s.gymId);
  const [gyms, setGyms] = useState<GymRow[]>([]);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<number | null>(gymId);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const p = await useProfile.getState().load();
      try {
        // Gyms in the member's area first, topped up with the rest so there is always a choice
        const near = await apiService.getGyms(p?.gym?.location);
        const all = near.length < 3 ? await apiService.getGyms().catch(() => []) : [];
        setGyms([...near, ...all.filter((g) => !near.some((n) => n.id === g.id))]);
      } catch {
        try {
          setGyms(await apiService.getGyms());
        } catch {
          setErr("Couldn't load gyms. You can carry on with the one you picked.");
        }
      }
    })();
  }, []);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = t ? gyms.filter((g) => g.name.toLowerCase().includes(t) || g.location.toLowerCase().includes(t)) : gyms;
    return list.slice(0, 6);
  }, [gyms, q]);
  const chosen = gyms.find((g) => g.id === sel);

  const join = async () => {
    setErr(null);
    useOnboarding.getState().set({ trainsAtHome: false });
    if (sel && sel !== gymId) {
      setBusy(true);
      try {
        const r = await apiService.changeGym(sel);
        const { userId, onboardingCompleted } = useAuth.getState();
        await useAuth.getState().saveAuthData(r.access_token, r.gym_id, userId || 0, onboardingCompleted);
      } catch (e) {
        setErr(/gym_locked/.test(String(e)) ? "Your meals are saved with your first gym, so it can't change now." : "Couldn't switch gym. Try again.");
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    router.push("/(onboarding)/about");
  };

  return (
    <OnbShell
      step={2}
      title="Find your gym"
      sub="Join its weekly board. Members see your consistency points, never your weight or meals."
      cta={chosen ? `Join ${chosen.name}` : "Continue"}
      onCta={join}
      loading={busy}
      error={err}
      cta2="I train at home"
      onCta2={() => {
        useOnboarding.getState().set({ trainsAtHome: true });
        router.push("/(onboarding)/about");
      }}
    >
      <View style={{ gap: 10 }}>
        <View style={s.search}>
          <Ic name="search" color={colors.text} size={22} sw={2.4} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search gyms" placeholderTextColor={colors.textMuted} style={s.input} accessibilityLabel="Search gyms" />
        </View>
        {shown.map((g) => {
          const on = g.id === sel;
          const fg = on ? palette.ink : colors.text;
          return (
            <Pressable key={g.id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${g.name}, ${g.location}`} onPress={() => setSel(g.id)} style={[s.row, { backgroundColor: on ? palette.sun : colors.surface }]}>
              <View style={s.logo}>
                <Ic name="dumbbell" color={palette.sun} size={22} sw={2.4} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[s.name, { color: fg }]} numberOfLines={1}>
                  {g.name}
                </Text>
                <Text style={[s.meta, { color: on ? palette.ink : colors.textMuted }]} numberOfLines={1}>
                  {g.location}
                  {g.id === gymId ? " · your gym" : ""}
                </Text>
              </View>
              {on ? <Ic name="check" color={palette.ink} size={24} sw={3} /> : null}
            </Pressable>
          );
        })}
      </View>
    </OnbShell>
  );
}

const s = StyleSheet.create({
  search: { flexDirection: "row", alignItems: "center", gap: 10, height: 56, paddingHorizontal: 14, borderRadius: 16, borderWidth: 2, borderColor: colors.text, backgroundColor: colors.field },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 18, color: colors.text, height: 52 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 2, borderBottomWidth: 5, borderColor: colors.line, borderBottomColor: colors.shadowEdge },
  logo: { width: 44, height: 44, borderRadius: 12, backgroundColor: palette.ink, alignItems: "center", justifyContent: "center" },
  name: { fontFamily: fonts.bold, fontSize: 17 },
  meta: { fontFamily: fonts.medium, fontSize: 14 },
});
