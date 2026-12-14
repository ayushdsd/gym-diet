const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Add web-specific resolver configuration
config.resolver = {
  ...config.resolver,
  sourceExts: [...(config.resolver?.sourceExts || []), 'mjs'],
};

// Try to load NativeWind, but fallback gracefully if it fails
try {
  const { withNativeWind } = require("nativewind/metro");
  module.exports = withNativeWind(config, { input: "./global.css" });
} catch (error) {
  console.warn("NativeWind metro plugin failed to load:", error.message);
  console.warn("Continuing without NativeWind metro integration");
  module.exports = config;
}
