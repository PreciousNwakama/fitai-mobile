const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const { createInstance } = require("i18next");

const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const files = [
  "src/screens/DirectMessagesScreen.tsx", "src/screens/ChatDetailScreen.tsx",
  "src/screens/GroupInfoScreen.tsx", "src/screens/GroupInvitationScreens.tsx", "src/screens/ProfileScannerScreen.tsx",
  "src/screens/GroupHistoryScreen.tsx", "src/screens/GroupManagementScreen.tsx", "src/components/chat/GroupDetailsControls.tsx", "src/components/chat/GroupReportControl.tsx", "src/components/chat/GroupPersonalControls.tsx",
  "src/screens/CommunityChatScreen.tsx", "src/components/chat/ChatModal.tsx", "src/components/chat/ChatCreationSheet.tsx",
  "src/components/chat/LocationPickerModal.tsx", "src/components/chat/LocationMessageCard.tsx",
  "src/components/chat/LocationDropMap.tsx", "src/components/chat/LocationDropMap.web.tsx",
  "src/components/chat/AIChatDrawer.tsx", "src/components/design-system/FloatingAIChatButton.tsx",
  "src/components/AICoachAssistant.tsx", "src/components/chat/ChatVoice.tsx", "src/components/chat/NativeChatVoice.tsx",
  "src/screens/ManageInterestsScreen.tsx", "src/utils/feedExplanation.ts",
  "src/services/MessagingService.ts", "src/services/LocationSharingService.ts"
];
const languageSource = read("src/i18n.ts");
const languages = [...languageSource.matchAll(/import (\w+) from "\.\/data\/translations\/\w+\.json"/g)].map(match => match[1]);
const catalogs = Object.fromEntries(languages.map(lang => [lang, JSON.parse(read(`src/data/translations/${lang}.json`))]));
const get = (object, key) => key.split(".").reduce((value, part) => value?.[part], object);
function flatten(object, prefix = "", result = {}) {
  for (const [key, value] of Object.entries(object)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "object") flatten(value, name, result);
    else result[name] = value;
  }
  return result;
}
const placeholders = value => [...value.matchAll(/{{\s*([^},\s]+)/g)].map(match => match[1]).sort();
const keys = new Set(Object.keys(flatten(catalogs.en.chatUi)).map(key => `chatUi.${key}`));
for (const section of ["directMessages", "chatDetail", "communityChat"]) {
  for (const key of Object.keys(flatten(catalogs.en.newFeatures[section]))) keys.add(`newFeatures.${section}.${key}`);
}
for (const key of Object.keys(flatten(catalogs.en.chat))) keys.add(`chat.${key}`);

for (const file of files) {
  const source = ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true);
  const complain = (node, message) => assert.fail(`${file}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${message}`);
  function visit(node) {
    if (ts.isCallExpression(node) && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
      const name = node.expression.getText(source);
      if (name === "t") keys.add(node.arguments[0].text);
      if (name === "chatT") {
        const key = node.arguments[0].text;
        if (!["unread", "selected", "matching"].includes(key)) keys.add(`chatUi.${key}`);
      }
      if (name === "Alert.alert") complain(node, "Unlocalized dialog title");
    }
    if (ts.isJsxText(node) && /[\p{L}]/u.test(node.text)) complain(node, `Unlocalized visible text: ${node.text.trim()}`);
    if (ts.isJsxAttribute(node) && ["title", "label", "text", "placeholder", "accessibilityLabel", "accessibilityHint"].includes(node.name.getText(source)) && node.initializer && ts.isStringLiteral(node.initializer)) {
      complain(node, `Unlocalized ${node.name.getText(source)}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

// These words are also standard local words or borrowed technical terms.
const borrowed = {
  de: ["Name", "Chats", "Follower", "Spam", "Video", "Creator", "Online", "Live", "Motivation"],
  es: ["Chats", "Spam", "General"],
  fr: ["Notifications", "Conversation", "Photo", "Image", "Message", "Question", "Motivation", "Nutrition", "Coach", "[Photo]"],
  it: ["Private", "Follower", "Spam", "Video", "File", "Creator", "Online", "Cal"],
  pl: ["Spam", "Online"], tr: ["Video"]
};
for (const lang of languages) {
  for (const key of keys) {
    const english = get(catalogs.en, key);
    const value = get(catalogs[lang], key);
    assert.equal(typeof english, "string", `Unknown English key: ${key}`);
    assert.equal(typeof value, "string", `${lang}: missing ${key}`);
    assert.ok(value.trim(), `${lang}: empty ${key}`);
    assert.ok(!/\?{2,}|\uFFFD|[\u00C2\u00C3][\u0080-\u00BF]/u.test(value), `${lang}: corrupt ${key}`);
    assert.deepEqual(placeholders(value), placeholders(english), `${lang}: interpolation mismatch ${key}`);
    if (lang !== "en" && value === english && /[\p{L}]/u.test(value.replace(/{{[^}]+}}/g, ""))) {
      assert.ok((borrowed[lang] ?? []).includes(value.replace(/{{[^}]+}}/g, "").trim()), `${lang}: English fallback at ${key}: ${value}`);
    }
  }
  for (const family of ["unread", "selected", "matching"]) {
    for (const category of new Intl.PluralRules(lang).resolvedOptions().pluralCategories) {
      assert.equal(typeof catalogs[lang].chatUi[`${family}_${category}`], "string", `${lang}: missing ${family}_${category}`);
      assert.deepEqual(placeholders(catalogs[lang].chatUi[`${family}_${category}`]), ["count"], `${lang}: plural interpolation ${family}_${category}`);
    }
  }
}

async function main() {
  const instance = createInstance();
  await instance.init({ resources: Object.fromEntries(languages.map(lang => [lang, { translation: catalogs[lang] }])), lng: "en", fallbackLng: false, interpolation: { escapeValue: false } });
  const compiled = ts.transpileModule(read("src/utils/chatLocalization.ts"), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, { module, exports: module.exports, require: name => name === "../i18n" ? instance : catalogs.en, Intl, Date, Set }, { filename: "chatLocalization.js" });
  const copy = module.exports;
  for (const lang of languages) {
    await instance.changeLanguage(lang);
    for (const count of [0, 1, 2, 5, 11, 21, 22, 25, 101, 1000]) {
      for (const family of ["unread", "selected", "matching"]) {
        const value = copy.chatT(family, { count });
        const suffix = new Intl.PluralRules(lang).select(count);
        const expected = catalogs[lang].chatUi[`${family}_${suffix}`].replace(/{{count, number}}/g, new Intl.NumberFormat(lang).format(count));
        assert.equal(value, expected, `${lang}: wrong ${family} grammar for ${count}`);
      }
      for (const key of ["newFeatures.directMessages.members", "newFeatures.communityChat.membersOnline"]) {
        const category = new Intl.PluralRules(lang).select(count);
        const expected = get(catalogs[lang], `${key}_${category}`).replace(/{{count, number}}/g, new Intl.NumberFormat(lang).format(count));
        assert.equal(instance.t(key, { count }), expected, `${lang}: wrong member grammar for ${count}`);
      }
    }
    for (const key of keys) {
      const value = instance.t(key, { count: 5, total: "5", date: "Oct 10", group: "Fitness", name: "Zoë 王", title: "Alex", label: "Photo.jpg", section: "Test", letter: "A", channel: "Fitness", message: "Hello <3", time: "09:00", action: "Reply", type: "Image", latitude: "1", longitude: "2", coordinates: "1, 2", direction: "North", place: "Park", unread: "5", state: "", preview: "Hi", people: 3, groups: 4, messages: 5, done: 2, failed: 1, skipped: 3, steps: 1000, calories: 2000, goal: "Run", elapsed: "0:12", duration: "1:30", category: "Nutrition", author: "Alex" });
      assert.ok(!value.includes("{{"), `${lang}: unresolved interpolation ${key}`);
    }
    assert.ok(copy.chatT("messageLabel", { name: "Zoë 王", message: "Hello <3", time: "09:00" }).includes("Zoë 王"), `${lang}: user name changed`);
    assert.ok(copy.chatT("messageLabel", { name: "Alex", message: "Hello <3", time: "09:00" }).includes("Hello <3"), `${lang}: user content changed`);
    const date = new Date(2026, 9, 5, 15, 7);
    assert.equal(copy.chatTime(date), date.toLocaleTimeString(lang, { hour: "numeric", minute: "2-digit" }));
    assert.equal(copy.chatDate(date, { month: "long", day: "numeric" }), date.toLocaleDateString(lang, { month: "long", day: "numeric" }));
    assert.equal(copy.chatNumber(1234.5), new Intl.NumberFormat(lang).format(1234.5));
    assert.equal(copy.chatMessageText({ text: "Attachment" }), "Attachment", `${lang}: user-authored English text changed`);
    assert.equal(copy.chatMessageText({ text: "old sample", textKey: "newFeatures.chatDetail.starter.one" }), catalogs[lang].newFeatures.chatDetail.starter.one, `${lang}: sample text did not switch languages`);
    assert.equal(copy.chatMessageText({ text: "old text", recalled: true }), catalogs[lang].chatUi.recalled, `${lang}: recalled status did not switch languages`);
    assert.equal(copy.chatLocationLabel({ precision: "searched", label: "Café 王" }), "Café 王", `${lang}: place name changed`);
    assert.equal(copy.chatLocationLabel({ precision: "dropped", label: "Dropped pin" }), catalogs[lang].chatUi.droppedPin, `${lang}: pin label did not switch languages`);
    assert.equal(copy.chatLocationLabel({ precision: "precise", label: "Current location" }), catalogs[lang].chatUi.currentLocation, `${lang}: current location did not switch languages`);
    const formattedCalories = new Intl.NumberFormat(lang).format(1234);
    assert.ok(instance.t("chat.contextCalories", { calories: formattedCalories }).includes(formattedCalories), `${lang}: preformatted coach calories were changed`);
  }
  await instance.changeLanguage("tr");
  assert.equal(copy.chatDirectoryInitial("ışık"), "I");
  assert.equal(copy.chatDirectoryInitial("İpek"), "İ");
  await instance.changeLanguage("ko");
  assert.equal(copy.chatDirectoryInitial("김민수"), "ㄱ");
  await instance.changeLanguage("ru");
  assert.ok(copy.chatDirectoryLetters(["Я", "А"]).includes("Я"));
  await instance.changeLanguage("zh");
  assert.equal(copy.chatDirectoryInitial("王明"), "王");
  assert.ok(copy.chatDirectoryLetters(["王"]).includes("王"));
  await instance.changeLanguage("hi");
  assert.equal(copy.chatDirectoryInitial("अनिल"), "अ");
  console.log(`PASS Chat localization: ${languages.length} languages, ${keys.size} copy keys, plural grammar, interpolation, locale formatting, language switching, directory indexing, and user-content preservation.`);
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
