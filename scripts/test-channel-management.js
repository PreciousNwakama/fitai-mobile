const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  vm = require("node:vm"),
  ts = require("typescript");
const compile = (source) =>
  ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
const flush = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
const jsx = (type, props) => ({ type, props });
function flatten(node, rows = []) {
  if (Array.isArray(node)) node.forEach((child) => flatten(child, rows));
  else if (node?.props) {
    rows.push(node);
    flatten(node.props.children, rows);
  }
  return rows;
}
function ui(name, extra) {
  const slots = [];
  let index = 0,
    effects = [];
  const context = {
    exports: {},
    require: () => ({ jsx, jsxs: jsx }),
    setTimeout,
    clearTimeout,
    ...extra,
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
    if (!old || deps.some((value, j) => value !== old.deps[j]))
      slots[i] = { deps, value: fn };
    return slots[i].value;
  };
  context.useFocusEffect = (fn) => {
    const i = index++,
      old = slots[i];
    if (!old || old.fn !== fn)
      effects.push(() => {
        old?.cleanup?.();
        slots[i] = { fn, cleanup: fn() };
      });
  };
  const source = ts.createSourceFile(
    "management",
    fs.readFileSync("src/screens/ChannelManagementScreens.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const funcs = source.statements.filter((node) =>
    ts.isFunctionDeclaration(node),
  );
  for (const fn of funcs) {
    function tags(node) {
      if (
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        ts.isIdentifier(node.tagName)
      )
        context[node.tagName.text] ??= node.tagName.text;
      ts.forEachChild(node, tags);
    }
    tags(fn);
  }
  context.s = {};
  vm.runInNewContext(
    compile(funcs.map((fn) => fn.getText(source)).join("\n")),
    context,
  );
  return {
    render() {
      index = 0;
      effects = [];
      const rows = flatten(context[name]());
      effects.forEach((fn) => fn());
      return rows;
    },
    dispose() {
      slots.forEach((slot) => slot?.cleanup?.());
    },
  };
}
(async () => {
  let actor = "owner",
    flip = false,
    fail = false;
  const calls = [],
    events = [];
  const client = {
    rpc: async (name, args) => {
      calls.push([name, args]);
      if (flip) actor = "other";
      if (fail) return { error: Error("offline") };
      if (name === "channel_member_page")
        return {
          data: Array.from({ length: 31 }, (_, i) => ({
            userId: `id-${i}`,
            rank: i ? 2 : 0,
            sortName: `name-${i}`,
            name: `Name ${i}`,
          })),
        };
      if (name === "channel_request_page")
        return {
          data: Array.from({ length: 31 }, (_, i) => ({
            id: `r-${i}`,
            created_at: "2026-10-13T00:00:00.123456+00:00",
          })),
        };
      return {
        data: name === "review_channel_request" ? "approved" : { members: 3 },
      };
    },
  };
  let removed = 0;
  const channel = {
    on: (kind, filter, notify) => {
      events.push({ filter, notify });
      return channel;
    },
    subscribe: () => channel,
  };
  const service = {
    exports: {},
    setTimeout,
    clearTimeout,
    require: (name) =>
      name.includes("ChannelEngagement")
        ? {
            channelClient: async (expected) => {
              if (expected !== actor) throw Error("account");
              return client;
            },
          }
        : {
            resolveChannelPhoto:async value=>value??"",
            supabase: {
              channel: () => channel,
              removeChannel: () => removed++,
            },
          },
  };
  vm.runInNewContext(
    compile(
      fs.readFileSync("src/services/ChannelManagementService.ts", "utf8"),
    ),
    service,
  );
  const api = service.exports;
  let page = await api.loadChannelMembers("owner", "channel", " name ");
  assert.equal(page.items.length, 30);
  assert.equal(page.next.userId, "id-29");
  await api.loadChannelMembers("owner", "channel", "name", page.next);
  assert.equal(calls.at(-1)[1].after_id, "id-29");
  assert.equal(calls.at(-1)[1].after_rank, 2);
  page = await api.loadChannelRequests("owner", "channel");
  await api.loadChannelRequests("owner", "channel", page.next);
  assert.equal(calls.at(-1)[1].after_time, "2026-10-13T00:00:00.123456+00:00");
  flip = true;
  await assert.rejects(api.loadChannelDashboard("owner", "channel"));
  flip = false;
  actor = "other";
  const count = calls.length;
  await assert.rejects(
    api.reviewChannelRequest("owner", "channel", "request", true),
  );
  assert.equal(calls.length, count);
  actor = "owner";
  fail = true;
  await assert.rejects(
    api.setChannelModerator("owner", "channel", "member", true),
  );
  fail = false;
  let refreshed = 0;
  const stop = api.subscribeChannelManagement(
    "owner",
    "channel",
    () => refreshed++,
  );
  await api.setChannelModerator("owner", "channel", "member", true);
  events.forEach((event) => event.notify());
  await new Promise((resolve) => setTimeout(resolve, 130));
  assert.equal(refreshed, 1);
  assert.equal(
    events.find((event) => event.filter.table === "channels").filter.filter,
    "id=eq.channel",
  );
  stop();
  events.forEach((event) => event.notify());
  await new Promise((resolve) => setTimeout(resolve, 130));
  assert.equal(refreshed, 1);
  assert.equal(removed, 1);
  let user = { id: "owner" },
    isOwner = true,
    role = "member",
    failAction = false,
    failEdit = false;
  const alerts = [],
    navigation = [],
    writes = [];
  const info = {
    id: "channel",
    title: "Real title",
    handle: "@real",
    description: "Description",
    category: "Wellness",
    visibility: "open",
    requiresApproval: false,
    commentsEnabled: true,
    reactionsEnabled: true,
  };
  const photoWrites=[];
  const common = {
    setChannelProfilePhoto:async(...args)=>photoWrites.push(args),
    useAuth: () => ({ user }),
    useTranslation: () => ({ t: (key) => key }),
    useRoute: () => ({ params: { channelId: "channel" } }),
    useNavigation: () => ({
      navigate: (...args) => navigation.push(args),
      goBack: () => navigation.push(["back"]),
    }),
    Platform: { OS: "android" },
    Alert: { alert: (...args) => alerts.push(args) },
    subscribeChannelManagement: () => () => {},
    loadChannelDashboard: async () => ({
      channel: info,
      isOwner,
      members: 3,
      posts: 2,
      pending: 1,
      likes30: 4,
      comments30: 5,
    }),
    loadChannelMembers: async () => ({
      items: [{ userId: "member", name: "Member", role, handle: "@member" }],
    }),
    loadChannelRequests: async () => ({
      items: [
        {
          id: "request",
          userId: "applicant",
          name: "Applicant",
          reason: "Retained request",
        },
      ],
    }),
    reviewChannelRequest: async (...args) => {
      writes.push(args);
      if (failAction) throw Error("offline");
      return "approved";
    },
    setChannelModerator: async (...args) => {
      writes.push(args);
      if (failAction) throw Error("offline");
      role = args[3] ? "moderator" : "member";
    },
    updateChannelInformation: async (...args) => {
      writes.push(args);
      if (failEdit) throw Error("offline");
    },
  };
  let h = ui("ChannelOwnerDashboardScreen", common);
  h.render();
  await flush();
  let rows = h.render();
  assert.ok(
    rows.some((row) => row.type === "Text" && row.props.children === 9),
  );
  assert.ok(rows.some((row) => row.props.label === "channelManagement.edit"));
  rows
    .find((row) => row.props.label === "channelManagement.members")
    .props.onPress();
  assert.equal(navigation.at(-1)[0], "ChannelMembers");
  user = { id: "other" };
  assert.equal(
    h.render().filter((row) => row.props.label === "channelManagement.edit")
      .length,
    0,
  );
  h.dispose();
  user = { id: "owner" };
  isOwner = false;
  h = ui("ChannelOwnerDashboardScreen", common);
  h.render();
  await flush();
  assert.equal(
    h.render().filter((row) => row.props.label === "channelManagement.edit")
      .length,
    0,
  );
  h.dispose();
  isOwner = true;
  h = ui("ChannelRequestsScreen", common);
  h.render();
  await flush();
  rows = h.render();
  assert.ok(rows.some((row) => row.props.name === "Applicant"));
  failAction = true;
  rows
    .find((row) => row.props.label === "channelManagement.approve")
    .props.onPress();
  alerts.at(-1)[2].at(-1).onPress();
  await flush();
  assert.ok(h.render().some((row) => row.props.name === "Applicant"));
  assert.equal(alerts.at(-1)[1], "channelManagement.actionFailed");
  failAction = false;
  h.render()
    .find((row) => row.props.label === "channelManagement.approve")
    .props.onPress();
  const confirmation = alerts.at(-1)[2].at(-1);
  user = { id: "other" };
  h.render();
  const before = writes.length;
  confirmation.onPress();
  await flush();
  assert.equal(writes.length, before);
  h.dispose();
  user = { id: "owner" };
  h = ui("ChannelMembersScreen", common);
  h.render();
  await new Promise((resolve) => setTimeout(resolve, 280));
  await flush();
  rows = h.render();
  rows
    .find((row) => row.props.label === "channelManagement.promote")
    .props.onPress();
  alerts.at(-1)[2].at(-1).onPress();
  await flush();
  assert.ok(
    h.render().some((row) => row.props.label === "channelManagement.demote"),
  );
  h.dispose();
  h = ui("ChannelEditScreen", common);
  h.render();
  await flush();
  rows = h.render();
  rows
    .find(
      (row) =>
        row.type === "TextInput" &&
        row.props.accessibilityLabel === "channelManagement.title",
    )
    .props.onChangeText("Edited title");
  h.render().find(row=>row.type==="ChannelPhotoPicker").props.onBusyChange(true);assert.equal(h.render().find(row=>row.props.label==="common.save").props.disabled,true);h.render().find(row=>row.type==="ChannelPhotoPicker").props.onBusyChange(false);
  const selectedPhoto={uri:"documents://edit.jpg",id:"edit-photo"};
  h.render().find(row=>row.type==="ChannelPhotoPicker").props.onChange(selectedPhoto);
  failEdit = true;
  h.render()
    .find((row) => row.props.label === "common.save")
    .props.onPress();
  await flush();
  assert.equal(
    h
      .render()
      .find(
        (row) =>
          row.type === "TextInput" &&
          row.props.accessibilityLabel === "channelManagement.title",
      ).props.value,
    "Edited title",
  );
  assert.equal(alerts.at(-1)[1], "channelManagement.saveFailed");
  assert.equal(h.render().find(row=>row.type==="ChannelPhotoPicker").props.value,selectedPhoto);
  failEdit = false;
  h.render()
    .find((row) => row.props.label === "common.save")
    .props.onPress();
  await flush();
  assert.equal(writes.at(-1)[2].title, "Edited title");
  assert.equal(writes.at(-1)[2].handle, "real");
  assert.equal(photoWrites.at(-1)[2],selectedPhoto);
  assert.equal(navigation.at(-1)[0], "back");
  h.dispose();
  const english = JSON.parse(
    fs.readFileSync("src/data/translations/en.json", "utf8"),
  ).channelManagement;
  for (const lang of [
    "de",
    "es",
    "fr",
    "hi",
    "it",
    "ko",
    "pl",
    "ru",
    "tr",
    "zh",
  ]) {
    const translated = JSON.parse(
      fs.readFileSync(`src/data/translations/${lang}.json`, "utf8"),
    ).channelManagement;
    for (const key of Object.keys(english)) {
      assert.ok(translated[key]);
      const placeholders = (value) =>
        [...value.matchAll(/{{(\w+)}}/g)].map((match) => match[1]).sort();
      assert.deepEqual(
        placeholders(translated[key]),
        placeholders(english[key]),
      );
    }
  }
  console.log(
    "PASS production channel management services/screens: cursor lookahead, microsecond preservation, expected-account checks, coalesced refresh/cleanup, true 30-day count, moderator dashboard, private account switching, confirmation races, failed-request retention, promotion/demotion, retained edits and 11-language copy.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
