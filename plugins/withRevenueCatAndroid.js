const { withAndroidManifest } = require("@expo/config-plugins");

module.exports = function withRevenueCatAndroid(config) {
  return withAndroidManifest(config, (result) => {
    const application = result.modResults.manifest.application?.[0];
    const activities = application?.activity ?? [];
    const mainActivity = activities.find((activity) =>
      (activity["intent-filter"] ?? []).some((filter) =>
        (filter.action ?? []).some((action) => action.$?.["android:name"] === "android.intent.action.MAIN")
      )
    );
    if (mainActivity?.$) mainActivity.$["android:launchMode"] = "singleTop";
    return result;
  });
};
