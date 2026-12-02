module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
    // react-native-worklets/plugin must be listed LAST.
    // (Reanimated 4 / New Architecture uses the worklets plugin.)
    plugins: ["react-native-worklets/plugin"],
  };
};
