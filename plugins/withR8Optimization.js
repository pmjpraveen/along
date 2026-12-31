const { withAppBuildGradle, withGradleProperties } = require("expo/config-plugins");

// Expo's template uses proguard-android.txt, which turns R8 optimisation off.
module.exports = function withR8Optimization(config) {
  config = withAppBuildGradle(config, (c) => {
    const from = 'getDefaultProguardFile("proguard-android.txt")';
    const to = 'getDefaultProguardFile("proguard-android-optimize.txt")';
    const { contents } = c.modResults;
    if (!contents.includes(from) && !contents.includes(to)) {
      throw new Error("withR8Optimization: ProGuard line not found in app/build.gradle");
    }
    c.modResults.contents = contents.replace(from, to);
    return c;
  });
  return withGradleProperties(config, (c) => {
    const key = "android.r8.optimizedResourceShrinking";
    c.modResults = c.modResults.filter((p) => p.key !== key);
    c.modResults.push({ type: "property", key, value: "true" });
    return c;
  });
};
