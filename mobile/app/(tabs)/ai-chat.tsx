import { SparklesIcon, SendIcon, UtensilsIcon, ChartIcon, LightbulbIcon } from "../../components/icons/icons";
import { useGamification } from "../../store/useGamification";
import React, { useState, useRef, useEffect } from "react";
import { View, Text, TextInput, ScrollView, KeyboardAvoidingView, Platform, Keyboard, StyleSheet, Pressable } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ChatMessage } from "../../components/ChatMessage";
import { TypingIndicator } from "../../components/TypingIndicator";
import { MealLoggedCard } from "../../components/MealLoggedCard";
import { MealDraftCard } from "../../components/MealDraftCard";
import { useFoods } from "../../store/useFoods";
import { applyMealSaved } from "../../utils/mealSaved";
import { itemsPayload } from "../../utils/meals";
import type { MealDraft, MealItem, MealType } from "../../services/api";
import { CustomModal } from "../../components/CustomModal";
import { useCustomModal } from "../../hooks/useCustomModal";
import { apiService } from "../../services/api";
import { useAuth } from "../../store/useAuth";
import { useChat } from "../../store/useChat";
import { useMeals } from "../../store/useMeals";
import { haptics } from "../../utils/haptics";
import { colors, spacing, borderRadius, type, gutter, fonts } from "../../constants/theme";
import { ScreenHeader, Skeleton } from "../../components/ui";
import { ScaleTouchable } from "../../components/ScaleTouchable";

type Message = {
  id: string;
  text: string;
  isUser: boolean;
  timestamp?: string;
};

const SUGGESTIONS = [
  { text: "2 roti, dal, thoda chawal aur dahi", label: "Log a meal", Icon: UtensilsIcon },
  { text: "How did I do this week?", label: "Check my week", Icon: ChartIcon },
  { text: "Suggest a high-protein veg dinner", label: "Meal ideas", Icon: LightbulbIcon },
];

export default function AIChat() {
  const router = useRouter();
  const token = useAuth((s) => s.token);
  const { messages: storedMessages, setMessages: setStoredMessages, addMessage: addStoredMessage } = useChat();
  const [draft, setDraft] = useState<MealDraft | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [showMealLogged, setShowMealLogged] = useState(false);
  const [lastMealXp, setLastMealXp] = useState(10);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const errorModal = useCustomModal();

  // Load chat history and the food list (for changing amounts on a draft)
  useEffect(() => {
    loadChatHistory();
    if (token) {
      apiService.setToken(token);
      useFoods.getState().load();
    }
  }, []);

  const logDraft = async (items: MealItem[], mealType: MealType) => {
    if (!token || savingDraft) return;
    setSavingDraft(true);
    haptics.medium();
    try {
      apiService.setToken(token);
      const res = await apiService.logMeal({ items: itemsPayload(items), meal_type: mealType, source: "ai" });
      await applyMealSaved(res);
      setDraft(null);
      setLastMealXp(res.gamification?.xp_awarded ?? 0);
      haptics.success();
      setShowMealLogged(true);
    } catch (error) {
      console.error("Couldn't log AI meal:", error);
      haptics.error();
      errorModal.showModal({
        title: "Couldn't save this meal",
        message: "Check your connection and tap Log meal again.",
        confirmText: "OK",
        cancelText: "",
        type: "default",
      });
    } finally {
      setSavingDraft(false);
    }
  };

  // Convert stored messages to display format
  useEffect(() => {
    if (storedMessages.length > 0) {
      const displayMessages: Message[] = storedMessages.map((msg) => ({
        id: `${msg.sender}-${msg.id}`,
        text: msg.message,
        isUser: msg.sender === "user",
        timestamp: msg.created_at,
      }));
      setMessages(displayMessages);
    } else if (!isLoadingHistory) {
      // Show welcome message only if no history
      setMessages([
        {
          id: "welcome",
          text: "Hi! Tell me what you ate, like \"2 roti, dal, thoda chawal\". I'll split it into foods with macros for you to check and log. You can also ask for meal ideas or how your week is going.",
          isUser: false,
          timestamp: new Date().toISOString(),
        },
      ]);
    }
  }, [storedMessages, isLoadingHistory]);

  const loadChatHistory = async () => {
    if (!token) {
      setIsLoadingHistory(false);
      return;
    }

    try {
      apiService.setToken(token);
      const response = await apiService.getChatHistory();
      
      if (response.messages.length > 0) {
        // Convert ChatMessageResponse to ChatMessage (id: number -> string)
        const convertedMessages = response.messages.map(msg => ({
          ...msg,
          id: msg.id.toString()
        }));
        setStoredMessages(convertedMessages);
      }
    } catch (error) {
      console.error("Failed to load chat history:", error);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages, isTyping, showMealLogged]);

  const sendMessage = async () => {
    
    if (!inputText.trim()) {
      return;
    }
    
    if (!token) {
      errorModal.showModal({
        title: "Session ended",
        message: "Log in again to keep chatting.",
        confirmText: "Log in",
        cancelText: "",
        type: 'default',
        onConfirm: () => router.replace("/(auth)/login"),
      });
      return;
    }

    const messageText = inputText.trim();
    haptics.light();

    // Clear input immediately (and drop an unconfirmed draft)
    setInputText("");
    setDraft(null);
    Keyboard.dismiss();

    // Add user message immediately (optimistic update)
    const tempUserId = `temp-user-${Date.now()}`;
    const userMessage: Message = {
      id: tempUserId,
      text: messageText,
      isUser: true,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);

    // Show typing indicator (cancelled below if the reply comes back first)
    const typingTimer = setTimeout(() => {
      setIsTyping(true);
    }, 300);

    try {
      apiService.setToken(token);
      
      const data = await apiService.sendChatMessage(messageText);
      clearTimeout(typingTimer);
      setIsTyping(true);

      // Simulate thinking time (minimum 800ms for better UX)
      setTimeout(() => {
        setIsTyping(false);
        haptics.selection();

        const aiMessage: Message = {
          id: `ai-${Date.now()}`,
          text: data.reply,
          isUser: false,
          timestamp: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, aiMessage]);

        // Note: Messages are already saved in backend, no need to manually add to store
        // The store will be updated when we reload history or on next app launch

        if (data.intent === "log_meal" && data.draft && data.draft.items?.length) {
          // Show what the AI understood; nothing is saved until the user taps Log
          setDraft(data.draft);
        } else if (data.intent === "log_meal" && data.meal) {
          // Older server: it already logged the meal
          useMeals.getState().refreshToday();
          setLastMealXp(data.gamification?.xp_awarded ?? 10);
          useGamification.getState().fetchGamificationData().catch(() => {});
          haptics.success();
          setTimeout(() => setShowMealLogged(true), 500);
        }
      }, Math.max(800, 0));
    } catch (error) {
      console.error("AI Chat Error:", error);
      clearTimeout(typingTimer);
      setIsTyping(false);
      haptics.error();
      
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        text: String((error as any)?.message || "").includes("429")
          ? "You're sending messages quickly. Give me a minute and try again."
          : "Sorry, I couldn't reach your coach right now. Please check your connection and try again.",
        isUser: false,
        timestamp: new Date().toISOString(),
      };
      
      setMessages((prev) => [...prev, errorMessage]);
    }
  };

  const insets = useSafeAreaInsets();
  const canSend = !!inputText.trim() && !isTyping;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScreenHeader
          title="Log with AI"
          subtitle="Hindi, English or Hinglish. You check before it's saved."
          right={
            <View style={styles.aiBadge}>
              <SparklesIcon size={18} color={colors.onPrimary} filled />
            </View>
          }
        />

        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {isLoadingHistory ? (
            <View style={{ gap: spacing.md }} accessible accessibilityLabel="Loading your chat">
              <Skeleton width="70%" height={64} radius={20} />
              <Skeleton width="50%" height={44} radius={20} style={{ alignSelf: "flex-end" }} />
              <Skeleton width="76%" height={80} radius={20} />
            </View>
          ) : (
            messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg.text} isUser={msg.isUser} delay={0} timestamp={msg.timestamp} />
            ))
          )}

          {isTyping && <TypingIndicator />}

          {draft && !isTyping && (
            <MealDraftCard
              key={JSON.stringify(draft.items.map((i) => i.name))}
              draft={draft}
              saving={savingDraft}
              onLog={logDraft}
              onDismiss={() => setDraft(null)}
              onEdit={(d) => {
                setDraft(null);
                router.push({ pathname: "/(tabs)/log-meal", params: { mealId: "", manual: "", draft: JSON.stringify(d) } });
              }}
            />
          )}

          {showMealLogged && <MealLoggedCard xp={lastMealXp} onComplete={() => setShowMealLogged(false)} />}

          {/* Suggestions on a fresh chat */}
          {!isLoadingHistory && messages.length === 1 && !isTyping && (
            <View style={styles.suggestions}>
              <Text style={styles.suggestionsTitle}>Try one of these</Text>
              {SUGGESTIONS.map(({ text, label, Icon }) => (
                <ScaleTouchable
                  key={label}
                  onPress={() => {
                    setInputText(text);
                    haptics.light();
                  }}
                  style={styles.suggestion}
                  accessibilityRole="button"
                  accessibilityLabel={`${label}: ${text}`}
                  scaleTo={0.98}
                >
                  <Icon size={18} color={colors.primaryText} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.suggestionLabel}>{label}</Text>
                    <Text style={styles.suggestionText} numberOfLines={1}>
                      "{text}"
                    </Text>
                  </View>
                </ScaleTouchable>
              ))}
            </View>
          )}
        </ScrollView>

        {/* Composer */}
        <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
          <View style={styles.inputRow}>
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              placeholder="What did you eat?"
              placeholderTextColor={colors.textTertiary}
              style={styles.input}
              multiline
              maxLength={500}
              onSubmitEditing={sendMessage}
              returnKeyType="send"
              selectionColor={colors.primary}
              accessibilityLabel="Message"
              editable={!isLoadingHistory}
            />
            <Pressable
              onPress={sendMessage}
              disabled={!canSend}
              style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              accessibilityState={{ disabled: !canSend }}
              hitSlop={4}
            >
              <SendIcon size={22} color={canSend ? colors.onPrimary : colors.textTertiary} strokeWidth={2.5} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <CustomModal
        visible={errorModal.visible}
        title={errorModal.config.title}
        message={errorModal.config.message}
        confirmText={errorModal.config.confirmText}
        cancelText={errorModal.config.cancelText}
        type={errorModal.config.type}
        onConfirm={errorModal.handleConfirm}
        onCancel={errorModal.handleCancel}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  aiBadge: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  messagesContainer: { flex: 1 },
  messagesContent: { paddingHorizontal: gutter, paddingTop: spacing.md, paddingBottom: spacing.lg },
  suggestions: { marginTop: spacing.lg, gap: spacing.sm },
  suggestionsTitle: { ...type.overline, color: colors.textTertiary, textTransform: "uppercase", marginBottom: spacing.xs },
  suggestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colors.line,
  },
  suggestionLabel: { ...type.callout, color: colors.textPrimary },
  suggestionText: { ...type.footnote, color: colors.textTertiary },
  composer: {
    paddingHorizontal: gutter - 4,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    backgroundColor: colors.background,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    backgroundColor: colors.surfaceRaised,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingLeft: spacing.lg,
    padding: 4,
  },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 22,
    color: colors.textPrimary,
    maxHeight: 120,
    minHeight: 44,
    paddingTop: 11,
    paddingBottom: 11,
    // @ts-ignore web only
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
  },
  sendButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  sendButtonDisabled: { backgroundColor: colors.surfaceHigh },
});
