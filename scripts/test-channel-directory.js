const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
const compile = (s) =>
  ts.transpileModule(s, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
const flush = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
function flat(node, rows = []) {
  if (Array.isArray(node)) node.forEach((child) => flat(child, rows));
  else if (node?.props) {
    rows.push(node);
    flat(node.props.children, rows);
  }
  return rows;
}
(async () => {
  let actor = "owner",
    switchDuring = false,
    error = false;
  const calls = [];
  const service = {
    exports: {},
    require: () => ({
      resolveChannelPhoto:async value=>value??"",
      channelClient: async (expected) => {
        assert.equal(actor, expected);
        return {
          rpc: async (name, args) => {
            calls.push(args);
            if (switchDuring) actor = "other";
            return {
              error: error ? Error("offline") : null,
              data: {
                items: Array.from({ length: 31 }, (_, i) => ({
                  id: `channel-${i}`,
                  created_at: "2026-10-13T00:00:00.123456Z",
                })),
                categories: ["Wellness"],
              },
            };
          },
        };
      },
    }),
  };
  vm.runInNewContext(
    compile(fs.readFileSync("src/services/ChannelDirectoryService.ts", "utf8")),
    service,
  );
  let page = await service.exports.loadChannelDirectory(
    "owner",
    "discover",
    " test ",
    "Wellness",
  );
  assert.equal(page.items.length, 30);
  assert.equal(page.next.id, "channel-29");
  await service.exports.loadChannelDirectory(
    "owner",
    "discover",
    "test",
    "Wellness",
    page.next,
  );
  assert.equal(calls.at(-1).before_time, "2026-10-13T00:00:00.123456Z");
  assert.equal(calls.at(-1).before_id, "channel-29");
  switchDuring = true;
  await assert.rejects(service.exports.loadChannelDirectory("owner", "mine"));
  switchDuring = false;
  actor = "owner";
  error = true;
  await assert.rejects(service.exports.loadChannelDirectory("owner", "mine"));
  let user = { id: "owner" },
    offline = false,
    oldResolve,
    requestedMode;
  const navigation = [],
    slots = [];
  let index = 0,
    effects = [];
  const translate = (key, args) => (args?.count ? `${key}:${args.count}` : key);
  const jsx = (type, props) => ({ type, props });
  const context = {
    exports: {},
    require: () => ({ jsx, jsxs: jsx }),
    setTimeout,
    clearTimeout,
    s: {},
    useTranslation: () => ({ t: translate }),
    useAuth: () => ({ user }),
    useNavigation: () => ({
      navigate: (...args) => navigation.push(args),
      goBack: () => {},
      canGoBack: () => true,
    }),
    useRoute: () => ({ params: { focusSearch: true } }),
    subscribeChannelManagement: () => () => {},
    loadChannelDirectory: async (account, mode, search, category, cursor) => {
      requestedMode = mode;
      if (search === "old")
        return new Promise((resolve) => (oldResolve = resolve));
      if (offline) throw Error("offline");
      return {
        items: [
          {
            id: cursor ? "second" : "first",
            title: search || "Channel",
            handle: "@channel",
            category: "Wellness",
            members: 3,
            status: "pending",
          },
        ],
        categories: ["Wellness"],
        next: cursor ? undefined : { id: "first", created_at: "time" },
      };
    },
  };
  context.useState = (initial) => {
    const i = index++;
    slots[i] ??= { value: typeof initial === "function" ? initial() : initial };
    return [
      slots[i].value,
      (value) =>
        (slots[i].value =
          typeof value === "function" ? value(slots[i].value) : value),
    ];
  };
  context.useRef = (initial) => {
    const i = index++;
    return (slots[i] ??= { current: initial });
  };
  context.useCallback = (fn, deps) => {
    const i = index++,
      old = slots[i];
    if (!old || deps.some((v, j) => v !== old.deps[j]))
      slots[i] = { deps, value: fn };
    return slots[i].value;
  };
  context.useFocusEffect = (fn) => {
    const i = index++,
      old = slots[i];
    if (!old || fn !== old.fn)
      effects.push(() => {
        old?.cleanup?.();
        slots[i] = { fn, cleanup: fn() };
      });
  };
  const path = "src/screens/ChannelDirectoryScreen.tsx",
    source = ts.createSourceFile(
      path,
      fs.readFileSync(path, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    ),
    declaration = source.statements.find(
      (n) =>
        ts.isFunctionDeclaration(n) && n.name.text === "ChannelDirectoryScreen",
    );
  function tags(node) {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      ts.isIdentifier(node.tagName)
    )
      context[node.tagName.text] ??= node.tagName.text;
    ts.forEachChild(node, tags);
  }
  tags(declaration);
  vm.runInNewContext(compile("export " + declaration.getText(source)), context);
  const render = () => {
    index = 0;
    effects = [];
    const rows = flat(context.exports.ChannelDirectoryScreen());
    effects.forEach((fn) => fn());
    return rows;
  };
  const list = () => render().find((row) => row.type === "FlatList"),
    search = () => render().find((row) => row.type === "TextInput"),
    wait = async () => {
      await new Promise((resolve) => setTimeout(resolve, 230));
      await flush();
    };
  render();
  await wait();
  assert.equal(requestedMode, "discover");
  assert.equal(search().props.autoFocus, true);
  assert.equal(list().props.data[0].status, "pending");
  const row = flat(list().props.renderItem({ item: list().props.data[0] }));
  assert.ok(row.some((node) => node.props.children === "channelMenu.pending"));
  row.find((node) => node.type === "Pressable").props.onPress();
  assert.equal(navigation.at(-1)[0], "ChannelDetail");
  flat(list().props.ListFooterComponent)
    .find((node) => node.type === "Pressable")
    .props.onPress();
  await flush();
  assert.equal(list().props.data.length, 2);
  search().props.onChangeText("old");
  render();
  await wait();
  search().props.onChangeText("new");
  render();
  await wait();
  oldResolve({ items: [{ id: "old", title: "Old" }], categories: [] });
  await flush();
  assert.equal(list().props.data[0].title, "new");
  offline = true;
  list().props.onRefresh();
  await flush();
  assert.equal(list().props.data[0].title, "new");
  assert.ok(
    render().some((row) => row.props.children === "channelDirectory.failed"),
  );
  offline = false;
  list().props.onRefresh();
  await flush();
  assert.equal(
    render().some((row) => row.props.children === "channelDirectory.failed"),
    false,
  );
  user = { id: "other" };
  assert.equal(list().props.data.length, 0);
  slots.forEach((slot) => slot?.cleanup?.());
  const catalogs = Object.fromEntries(
    ["en", "de", "es", "fr", "hi", "it", "ko", "pl", "ru", "tr", "zh"].map(
      (lang) => [
        lang,
        JSON.parse(
          fs.readFileSync("src/data/translations/" + lang + ".json", "utf8"),
        ).channelDirectory,
      ],
    ),
  );
  const { createInstance } = require("i18next"),
    i18n = createInstance();
  await i18n.init({
    lng: "en",
    resources: Object.fromEntries(
      Object.entries(catalogs).map(([lang, copy]) => [
        lang,
        { translation: { channelDirectory: copy } },
      ]),
    ),
  });
  for (const [lang, copy] of Object.entries(catalogs)) {
    for (const key of Object.keys(catalogs.en)) assert.ok(copy[key]);
    await i18n.changeLanguage(lang);
    for (const count of [0, 1, 2, 5, 21]) {
      const result = i18n.t("channelDirectory.memberCount", { count });
      assert.ok(result.includes(String(count)));
      assert.ok(!result.includes("{{"));
    }
  }
  const hub = fs.readFileSync("src/screens/HubScreen/index.tsx", "utf8");
  assert.ok(
    hub.includes(
      'onSearch={()=>navigation.navigate("Channels",{focusSearch:true})}',
    ),
  );
  const hubSource = ts.createSourceFile(
      "hub",
      hub,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    ),
    panel = hubSource.statements.find(
      (node) =>
        ts.isFunctionDeclaration(node) && node.name.text === "ChannelsPanel",
    );
  tags(panel);
  context.styles = {};
  context.colors = { primary: "purple", secondary: "green" };
  context.Animated = { View: "View" };
  context.FadeInUp = { duration: () => null };
  const panelContext = { ...context, exports: {} };
  vm.runInNewContext(compile(panel.getText(hubSource)), panelContext);
  let searched = 0,
    created = 0,
    browsed = 0;
  const controls = flat(
    panelContext.ChannelsPanel({
      channels: [
        {
          id: "real",
          title: "Channel",
          memberCount: 3,
          avatarImage: "avatar.jpg",
        },
      ],
      onSearch: () => searched++,
      onCreate: () => created++,
      onBrowse: () => browsed++,
      onOpen: () => {},
    }),
  );
  controls
    .find((node) => node.props.accessibilityLabel === "channelDirectory.search")
    .props.onPress();
  controls
    .filter((node) => node.type === "PressScale")
    .forEach((node) => node.props.onPress());
  assert.equal(searched, 1);
  assert.equal(created, 1);
  assert.equal(browsed, 1);
  assert.equal(
    controls.find((node) => node.type === "ChannelAvatar").props.uri,
    "avatar.jpg",
  );
  const screens = fs.readFileSync("src/screens/ChannelScreens.tsx", "utf8");
  const createSource = ts.createSourceFile(
    "create",
    screens,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const createFunction = createSource.statements.find(
    (node) =>
      ts.isFunctionDeclaration(node) &&
      node.name.text === "CreateChannelScreen",
  );
  tags(createFunction);
  slots.length = 0;
  let createFailed = true,
    createdChannel,
    openedChannel;
  const createContext = {
    ...context,
    exports: {},
    newChannelId:()=>"stable-channel",
    Platform: { OS: "android" },
    Alert: { alert: () => {} },
    useNavigation: () => ({
      goBack: () => {},
      replace: (_, params) => (openedChannel = params.channelId),
    }),
    createChannel: async (input) => {
      createdChannel = input;
      if (createFailed) throw Error("offline");
      return { id: "created" };
    },
  };
  vm.runInNewContext(
    compile(createFunction.getText(createSource)),
    createContext,
  );
  const createRender = () => {
    index = 0;
    return flat(createContext.CreateChannelScreen());
  };
  const input = (label) =>
    createRender().find(
      (row) =>
        row.type === "TextInput" && row.props.accessibilityLabel === label,
    );
  createRender().find(row=>row.type==="ChannelPhotoPicker").props.onBusyChange(true);assert.equal(createRender().find(row=>row.type==="ActionPill").props.disabled,true);createRender().find(row=>row.type==="ChannelPhotoPicker").props.onBusyChange(false);
  const selectedPhoto={uri:"documents://photo.jpg",id:"photo",mimeType:"image/jpeg",extension:"jpg"};
  createRender().find(row=>row.type==="ChannelPhotoPicker").props.onChange(selectedPhoto);
  input("channelManagement.title").props.onChangeText("My private channel");
  input("channelManagement.description").props.onChangeText(
    "Retained description",
  );
  createRender()
    .find((row) => row.props.label === "channelManagement.private")
    .props.onPress();
  createRender()
    .find((row) => row.type === "Switch")
    .props.onValueChange(true);
  await createRender()
    .find((row) => row.type === "ActionPill")
    .props.onPress();
  assert.equal(
    createdChannel.visibility,
    "private",
    "Approval switch must not make a private channel public",
  );
  assert.equal(
    input("channelManagement.description").props.value,
    "Retained description",
  );
  assert.equal(openedChannel, undefined);
  assert.equal(createdChannel.id,"stable-channel");assert.equal(createdChannel.photo,selectedPhoto);assert.equal(createRender().find(row=>row.type==="ChannelPhotoPicker").props.value,selectedPhoto);
  createFailed = false;
  await createRender()
    .find((row) => row.type === "ActionPill")
    .props.onPress();
  assert.equal(openedChannel, "created");
  assert.ok(
    !screens.includes("Story setup") && !screens.includes("Live setup"),
  );
  console.log(
    "PASS production channel directory: lookahead/precise cursors, authentication changes, discover search entry, pending status, navigation, pagination, stale search rejection, retained retry, account isolation and eleven-language member counts.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
