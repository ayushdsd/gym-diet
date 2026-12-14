import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Platform-aware secure storage
 * - iOS/Android: Uses SecureStore (Keychain/EncryptedSharedPreferences)
 * - Web: Falls back to AsyncStorage (localStorage)
 */

const isWeb = Platform.OS === "web";

export const secureStorage = {
  async setItem(key: string, value: string): Promise<void> {
    try {
      if (isWeb) {
        // Web fallback to AsyncStorage
        await AsyncStorage.setItem(key, value);
      } else {
        // Native: Use SecureStore
        await SecureStore.setItemAsync(key, value);
      }
    } catch (error) {
      console.error(`Error saving ${key}:`, error);
      throw error;
    }
  },

  async getItem(key: string): Promise<string | null> {
    try {
      if (isWeb) {
        // Web fallback to AsyncStorage
        return await AsyncStorage.getItem(key);
      } else {
        // Native: Use SecureStore
        return await SecureStore.getItemAsync(key);
      }
    } catch (error) {
      console.error(`Error reading ${key}:`, error);
      return null;
    }
  },

  async deleteItem(key: string): Promise<void> {
    try {
      if (isWeb) {
        // Web fallback to AsyncStorage
        await AsyncStorage.removeItem(key);
      } else {
        // Native: Use SecureStore
        await SecureStore.deleteItemAsync(key);
      }
    } catch (error) {
      console.error(`Error deleting ${key}:`, error);
      throw error;
    }
  },
};
