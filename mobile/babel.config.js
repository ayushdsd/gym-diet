module.exports = function (api) {
  api.cache(true);
  const plugins = [];
  // Strip console.log/info/debug from release builds (keep warnings and errors)
  if (process.env.NODE_ENV === "production" || process.env.BABEL_ENV === "production") {
    plugins.push(["transform-remove-console", { exclude: ["error", "warn"] }]);
  }
  // Reanimated's plugin must be last
  plugins.push("react-native-reanimated/plugin");
  return {
    presets: ["babel-preset-expo"],
    plugins,
  };
};
