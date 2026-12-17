const profileNameCollator=new Intl.Collator("vi",{numeric:true,sensitivity:"base"});
const profileFolderCollator=new Intl.Collator("vi",{sensitivity:"base"});
const runtimeIdCollator=new Intl.Collator("en",{numeric:true});
﻿const state = {
  folders: [],
  profiles: [],
  duplicates: { duplicateUids: [], duplicateProfileIds: [], details: [] },
  selectedFolderId: "all",
  selectedIds: new Set(),
  selectedNotificationIds: new Set(),
  selectedCheckOrderIds: new Set(),
  selectedFullIds: new Set(),
  selectedLoginIds: new Set(),
  selectedPostIds: new Set(),
  selectedPost4VIds: new Set(),
  selectedInteractionIds: new Set(),
  selectedPageIds: new Set(),
  selectedAvatarIds: new Set(),
  selectedPasswordIds: new Set(),
  selectedProxyIds: new Set(),
  notificationBatchIds: [],
  checkOrderBatchIds: [],
  linkOrderBatchIds: [],
  fullBatchIds: [],
  loginBatchIds: [],
  postBatchIds: [],
  post4VBatchIds: [],
  interactionBatchIds: [],
  pageBatchIds: [],
  avatarBatchIds: [],
  passwordBatchIds: [],
  proxyStatus: null,
  stateProxyStatus: null,
  stateProxyStatusTimer: null,
  stateProxyApplyRunning: false,
  stateProxyCheckTimer: null,
  proxyStatusTimer: null,
  activeModule: "profiles",
  notificationSearchQuery: "",
  notificationBulkSearchQuery: "",
  notificationProgressFilter: "all",
  notificationResultFilter: "all",
  checkOrderSearchQuery: "",
  checkOrderBulkSearchQuery: "",
  fullSearchQuery: "",
  fullBulkSearchQuery: "",
  loginSearchQuery: "",
  loginBulkSearchQuery: "",
  fullProgressFilter: "all",
  fullResultFilter: "all",
  postSearchQuery: "",
  postBulkSearchQuery: "",
  postProgressFilter: "all",
  postResultFilter: "all",
  post4VSearchQuery: "",
  post4VBulkSearchQuery: "",
  interactionSearchQuery: "",
  interactionBulkSearchQuery: "",
  interactionProgressFilter: "all",
  interactionResultFilter: "all",
  pageSearchQuery: "",
  pageBulkSearchQuery: "",
  pageProgressFilter: "all",
  pageResultFilter: "all",
  avatarSearchQuery: "",
  avatarBulkSearchQuery: "",
  avatarProgressFilter: "all",
  avatarResultFilter: "all",
  passwordSearchQuery: "",
  passwordBulkSearchQuery: "",
  logs: [],
  logSearchQuery: "",
  logTypeFilter: "all",
  logToolFilter: "all",
  marketplaceCheckSheetLinks: [],
  config: null,
  sheetRegistryRevision: 0,
  sheetRegistrySavedRevision: 0,
  searchQuery: "",
  bulkSearchQuery: "",
  sortKey: "name",
  sortDir: "asc",
  lastSignature: "",
  lastAutoSyncAt: 0,
  toolStatusTimer: null,
  loginTwofaTimer: null,
  hideRefreshTimer: null,
  currentHideAccount: null,
  currentSpreadsheetId: "",
  runtimeJobsById: new Map(),
  runtimeScrollPausedUntil: new WeakMap(),
  runtimeAutoScrollUntil: 0,
  runtimeLastFollow: { profileId: "", at: 0 },
  isLoading: false,
  isSyncing: false
};

const $ = (id) => document.getElementById(id);

function formatLoginTwofaCountdown(endsAt) {
  const remainingSeconds = Math.max(0, Math.ceil((Number(endsAt || 0) - Date.now()) / 1000));
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function refreshLoginTwofaCountdowns() {
  const timers = [...document.querySelectorAll("[data-login-twofa-ends-at]")];
  if (!timers.length) {
    if (state.loginTwofaTimer) window.clearInterval(state.loginTwofaTimer);
    state.loginTwofaTimer = null;
    return;
  }
  for (const timer of timers) {
    const endsAt = Number(timer.dataset.loginTwofaEndsAt || 0);
    timer.textContent = endsAt ? formatLoginTwofaCountdown(endsAt) : "";
  }
  if (!state.loginTwofaTimer) {
    state.loginTwofaTimer = window.setInterval(refreshLoginTwofaCountdowns, 1000);
  }
}

function normalizeMarketplaceSheetLinks(values) {
  const seen = new Set();
  const result = [];
  for (const value of Array.isArray(values) ? values : []) {
    const text = String(value || "").trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    result.push(text);
  }
  return result;
}

function currentMarketplaceSheetLinks() {
  const list = $("marketplaceCheckSheetList");
  if (!list) return normalizeMarketplaceSheetLinks(state.marketplaceCheckSheetLinks);
  const links = [...list.querySelectorAll("input[data-marketplace-sheet]")].map((input) => input.value);
  state.marketplaceCheckSheetLinks = normalizeMarketplaceSheetLinks(links);
  return state.marketplaceCheckSheetLinks;
}

function renderMarketplaceCheckSheetList(values = state.marketplaceCheckSheetLinks) {
  const list = $("marketplaceCheckSheetList");
  if (!list) return;
  // Keep blank rows while the user is entering several Sheet links. The
  // normalized list is still used only when saving/running the tool.
  const displayValues = (Array.isArray(values) ? values : [])
    .map((value) => String(value || "").trim());
  state.marketplaceCheckSheetLinks = normalizeMarketplaceSheetLinks(displayValues);
  if (!displayValues.length) displayValues.push("");
  list.replaceChildren();
  displayValues.forEach((value, index) => {
    const row = document.createElement("div");
    row.className = "link-order-sheet-row";
    const label = document.createElement("span");
    label.className = "link-order-sheet-label";
    label.textContent = `Sheet ${index + 1}`;
    const input = document.createElement("input");
    input.type = "text";
    input.value = value;
    input.dataset.marketplaceSheet = "true";
    input.placeholder = "https://docs.google.com/spreadsheets/d/.../edit?gid=0";
    input.addEventListener("input", () => {
      const liveValues = [...list.querySelectorAll("input[data-marketplace-sheet]")].map((item) => item.value);
      state.marketplaceCheckSheetLinks = normalizeMarketplaceSheetLinks(liveValues);
    });
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "ghost-btn small-btn";
    edit.textContent = "Sửa";
    edit.addEventListener("click", () => {
      input.focus();
      input.select();
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "ghost-btn small-btn danger-btn";
    remove.textContent = "Xóa";
    remove.addEventListener("click", () => {
      const remaining = [...list.querySelectorAll("input[data-marketplace-sheet]")]
        .filter((item) => item !== input)
        .map((item) => item.value);
      renderMarketplaceCheckSheetList(remaining);
    });
    row.append(label, input, edit, remove);
    list.append(row);
  });
}

function addMarketplaceCheckSheet() {
  const list = $("marketplaceCheckSheetList");
  const liveValues = list
    ? [...list.querySelectorAll("input[data-marketplace-sheet]")].map((input) => input.value)
    : [...state.marketplaceCheckSheetLinks];
  renderMarketplaceCheckSheetList([...liveValues, ""]);
  const inputs = $("marketplaceCheckSheetList")?.querySelectorAll("input[data-marketplace-sheet]");
  inputs?.[inputs.length - 1]?.focus();
}

function setStatus(message, isError = false) {
  $("statusText").textContent = message;
  $("statusText").className = isError ? "error" : "";
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await response.json();
  if (!data.ok) throw new Error(data.error || "Có lỗi xảy ra");
  return data;
}

function currentEngineKey() {
  return String(state.config?.browserApiProvider || $("browserApiProvider")?.value || "gpm").trim().toLowerCase() === "hide" ? "hide" : "gpm";
}

function currentEngineLabel() {
  return currentEngineKey() === "hide" ? "HideMyAcc" : "GPM";
}

function updateEngineUi() {
  const key = currentEngineKey();
  const label = currentEngineLabel();
  if ($("browserApiProvider")) $("browserApiProvider").value = key;
  if ($("engineBadge")) $("engineBadge").textContent = label;
  if ($("engineLiveText")) $("engineLiveText").textContent = label;
  if ($("linkCheckEngineText")) $("linkCheckEngineText").textContent = label;
  if ($("engineHeroText")) $("engineHeroText").textContent = label;
  if ($("refreshEngineText")) $("refreshEngineText").textContent = `Tải từ ${label}`;
  if ($("syncEngineText")) $("syncEngineText").textContent = `Cập nhật ${label} → Sheet`;
  if ($("profileEngineMenuLabel")) $("profileEngineMenuLabel").textContent = `${label} + Sheet`;
  if ($("proxyEngineMenuLabel")) $("proxyEngineMenuLabel").textContent = `9Proxy + ${label}`;
  if ($("engineSwitchGpm")) $("engineSwitchGpm").classList.toggle("active", key === "gpm");
  if ($("engineSwitchHide")) $("engineSwitchHide").classList.toggle("active", key === "hide");
  document.body.dataset.engine = key;
}
async function switchEngine(engine) {
  const nextEngine = String(engine || "").toLowerCase() === "hide" ? "hide" : "gpm";
  if (!state.config) state.config = {};
  if (currentEngineKey() === nextEngine) {
    updateEngineUi();
    return;
  }
  changeBankSelected.clear();
  if ($("changeBankAuthorized")) $("changeBankAuthorized").checked = false;
  state.config = { ...state.config, browserApiProvider: nextEngine };
  if ($("browserApiProvider")) $("browserApiProvider").value = nextEngine;
  state.currentHideAccount = null;
  state.currentSpreadsheetId = "";
  state.folders = [];
  state.profiles = [];
  state.lastSignature = "";
  updateEngineUi();
  renderSpreadsheetList();
  setStatus(`Đang chuyển sang ${currentEngineLabel()}...`);
  await saveConfig();
  await refreshHide({ silent: false });
}
async function loadConfig() {
  const { config } = await api("/api/config");
  state.config = config;
  renderSpreadsheetList();
  if ($("browserApiProvider")) $("browserApiProvider").value = String(config.browserApiProvider || "gpm") === "hide" ? "hide" : "gpm";
  $("gpmBaseUrl").value = config.gpmBaseUrl || "http://127.0.0.1:9495/api/v1";
  if ($("hideBaseUrl")) $("hideBaseUrl").value = config.hideBaseUrl || "http://127.0.0.1:2268";
  updateEngineUi();
  $("credentialsPath").value = config.credentialsPath || "";
  if ($("credentialSourceSpreadsheetId")) $("credentialSourceSpreadsheetId").value = config.credentialSourceSpreadsheetId || "";
  $("sellerSpreadsheetId").value = config.sellerSpreadsheetId || "";
  $("fullPostEnabled").checked = config.fullPostEnabled === true;
  $("fullPostFields").classList.toggle("hidden", !$("fullPostEnabled").checked);
  for (const field of document.querySelectorAll("[id^=fullPost_]")) {
    field.value = config.fullPostSettings?.[field.id.slice(9)] ?? field.value;
  }
  $("fullDataRoot").value = config.fullDataRoot || "E:\\dangbai";
  $("fullPriceMin").value = config.fullPriceMin || "";
  $("fullPriceMax").value = config.fullPriceMax || "";
  if ($("postSellerSpreadsheetId")) $("postSellerSpreadsheetId").value = config.sellerSpreadsheetId || "";
  if ($("postDataRoot")) $("postDataRoot").value = config.fullDataRoot || "E:\\dangbai";
  if ($("postPriceMin")) $("postPriceMin").value = config.fullPriceMin || "";
  if ($("postPriceMax")) $("postPriceMax").value = config.fullPriceMax || "";
  if ($("postSuccessPrefix")) $("postSuccessPrefix").value = config.postSuccessPrefix || "";
  if ($("postCondition")) $("postCondition").value = config.postCondition || "Used - Like New";
  if ($("fourVPostCondition")) $("fourVPostCondition").value = config.fourVPostCondition || "Used - Like New";
  if ($("postCheckBarsOnly")) $("postCheckBarsOnly").checked = config.postCheckBarsOnly === true;
  if ($("postThreeVFull")) $("postThreeVFull").checked = config.postThreeVFull === true;
  if ($("fourVPostDataRoot")) $("fourVPostDataRoot").value = config.fourVPostDataRoot || config.fullDataRoot || "E:\\dangbai";
  if ($("fourVPostSpreadsheetId")) $("fourVPostSpreadsheetId").value = config.fourVPostSpreadsheetId || "";
  if ($("fourVPostPriceMin")) $("fourVPostPriceMin").value = config.fourVPostPriceMin || 20;
  if ($("fourVPostPriceMax")) $("fourVPostPriceMax").value = config.fourVPostPriceMax || 25;
  if ($("fourVPostPackageWeight")) $("fourVPostPackageWeight").value = config.fourVPostPackageWeight || "2-5 lbs";
  if ($("fourVPostSuccessPrefix")) $("fourVPostSuccessPrefix").value = config.fourVPostSuccessPrefix || "";
  if ($("checkConcurrency")) $("checkConcurrency").value = config.checkConcurrency || 4;
  if ($("checkOrderSpreadsheetId")) $("checkOrderSpreadsheetId").value = config.checkOrderSpreadsheetId || "";
  if ($("checkOrderSheetName")) $("checkOrderSheetName").value = config.checkOrderSheetName || "check order";
  if ($("checkOrderConcurrency")) $("checkOrderConcurrency").value = config.checkOrderConcurrency || 1;
  renderMarketplaceCheckSheetList(config.marketplaceCheckSpreadsheetIds?.length
    ? config.marketplaceCheckSpreadsheetIds
    : [config.marketplaceCheckSpreadsheetId || ""]);
  if ($("marketplaceCheckSheetName")) $("marketplaceCheckSheetName").value = config.marketplaceCheckSheetName || "";
  if ($("marketplaceCheckNick1Id")) $("marketplaceCheckNick1Id").value = config.marketplaceCheckNick1Id || "";
  if ($("marketplaceCheckNick2Id")) $("marketplaceCheckNick2Id").value = config.marketplaceCheckNick2Id || "";
  if ($("linkCheckExtraNicks")) {
    $("linkCheckExtraNicks").replaceChildren();
    for (const id of config.marketplaceCheckExtraNickIds || []) addLinkCheckNick(id);
  }
  if ($("marketplaceCheckTabsPerNick")) $("marketplaceCheckTabsPerNick").value = config.marketplaceCheckTabsPerNick || 1;
  if ($("marketplaceCheckZoomPercent")) $("marketplaceCheckZoomPercent").value = config.marketplaceCheckZoomPercent || 50;
  if ($("marketplaceCheckTimeoutMs")) $("marketplaceCheckTimeoutMs").value = config.marketplaceCheckTimeoutMs || 30000;
  if ($("fullConcurrency")) $("fullConcurrency").value = config.fullConcurrency || 4;
  if ($("loginConcurrency")) $("loginConcurrency").value = config.loginConcurrency || 4;
  if ($("loginZoomPercent")) $("loginZoomPercent").value = config.loginZoomPercent ?? 50;
  if ($("loginUnknownRetryCount")) $("loginUnknownRetryCount").value = Math.max(0, Math.min(3, Number(config.loginUnknownRetryCount ?? 1)));
  if ($("loginThreeVFull")) {
    $("loginThreeVFull").checked = config.loginThreeVFull === true;
    $("loginComboConfig").classList.toggle("hidden", !$("loginThreeVFull").checked);
    for (const field of $("loginComboConfig").querySelectorAll("[id^=loginCombo_]")) {
      if (!field.dataset.initialized) field.value = config.loginComboSettings?.[field.id.slice(11)] ?? config[field.id.slice(11)] ?? field.value;
      field.dataset.initialized = "true";
    }
  }
  if ($("loginWaitForManualCaptcha")) $("loginWaitForManualCaptcha").checked = config.loginWaitForManualCaptcha === true;
  if ($("fullUnknownRetryCount")) $("fullUnknownRetryCount").value = Math.max(0, Math.min(3, Number(config.fullUnknownRetryCount ?? 1)));
  if ($("postConcurrency")) $("postConcurrency").value = config.postConcurrency || 4;
  if ($("postUnknownRetryCount")) $("postUnknownRetryCount").value = Math.max(0, Math.min(3, Number(config.postUnknownRetryCount ?? 1)));
  if ($("fourVPostUnknownRetryCount")) $("fourVPostUnknownRetryCount").value = Math.max(0, Math.min(3, Number(config.fourVPostUnknownRetryCount ?? 1)));
  if ($("interactionConcurrency")) $("interactionConcurrency").value = config.interactionConcurrency || 4;
  if ($("pageConcurrency")) $("pageConcurrency").value = config.pageConcurrency || 4;
  if ($("avatarConcurrency")) $("avatarConcurrency").value = Math.max(1, Math.min(2, Number(config.avatarConcurrency || 2)));
  if ($("avatarImagePath")) $("avatarImagePath").value = config.avatarImagePath || "";
  if ($("avatarReplaceExisting")) $("avatarReplaceExisting").checked = Boolean(config.avatarReplaceExisting);
  if ($("nineProxyBaseUrl")) $("nineProxyBaseUrl").value = config.nineProxyBaseUrl || "http://127.0.0.1:22999";
  if ($("nineProxyToken")) $("nineProxyToken").value = config.nineProxyToken || "";
  if ($("nineProxyHost")) $("nineProxyHost").value = config.nineProxyHost || "127.0.0.1";
  if ($("nineProxyPortStart")) $("nineProxyPortStart").value = config.nineProxyPortStart || 7000;
  if ($("nineProxyPortCount")) $("nineProxyPortCount").value = Math.max(1, Math.min(10, Number(config.nineProxyPortCount || 10)));
  if ($("nineProxyState")) $("nineProxyState").value = config.nineProxyState || "CA";
  if ($("nineProxyIsp")) $("nineProxyIsp").value = config.nineProxyIsp || "T-Mobile";
  if ($("nineProxyPingLimitMs")) $("nineProxyPingLimitMs").value = config.nineProxyPingLimitMs || 50;
  if ($("nineProxyMinGoodPorts")) $("nineProxyMinGoodPorts").value = config.nineProxyMinGoodPorts || 5;
  if ($("nineProxyMaxIpAgeMinutes")) $("nineProxyMaxIpAgeMinutes").value = config.nineProxyMaxIpAgeMinutes || 60;
  if ($("nineProxyPingUrl")) $("nineProxyPingUrl").value = config.nineProxyPingUrl || "http://api.ipify.org?format=json";
  if ($("stateProxyEnabled")) $("stateProxyEnabled").checked = Boolean(config.stateProxyEnabled);
  if ($("stateProxyProvider")) $("stateProxyProvider").value = ["proxypanel", "nineproxy"].includes(config.stateProxyProvider) ? config.stateProxyProvider : "clipproxy";
  if ($("nineCloudLocalHost")) $("nineCloudLocalHost").value = config.nineCloudLocalHost || "127.0.0.1";
  if ($("nineCloudApiPort")) $("nineCloudApiPort").value = config.nineCloudApiPort || 10100;
  if ($("nineCloudProxyPortStart")) $("nineCloudProxyPortStart").value = config.nineCloudProxyPortStart || 24584;
  if ($("nineCloudPoolSize")) $("nineCloudPoolSize").value = config.nineCloudPoolSize || 1;
  if ($("nineCloudMaxUse")) $("nineCloudMaxUse").value = config.nineCloudMaxUse || 10;
  if ($("nineCloudMaxAgeMinutes")) $("nineCloudMaxAgeMinutes").value = config.nineCloudMaxAgeMinutes || 60;
  if ($("nineCloudGoodPingMs")) $("nineCloudGoodPingMs").value = config.nineCloudGoodPingMs || 1500;
  if ($("nineCloudPingLimitMs")) $("nineCloudPingLimitMs").value = config.nineCloudPingLimitMs || 3000;
  if ($("nineCloudSlowCooldownMinutes")) $("nineCloudSlowCooldownMinutes").value = config.nineCloudSlowCooldownMinutes || 10;
  if ($("nineCloudReserveSize")) $("nineCloudReserveSize").value = config.nineCloudReserveSize ?? 2;
  if ($("nineCloudIsps")) $("nineCloudIsps").value = Array.isArray(config.nineCloudIsps) ? config.nineCloudIsps.join(", ") : String(config.nineCloudIsps || "");
  if ($("nineCloudProtocol")) $("nineCloudProtocol").value = config.nineCloudProtocol || "http";
  if ($("proxyPanelBaseUrl")) $("proxyPanelBaseUrl").value = config.proxyPanelBaseUrl || "https://proxypanel.io/api/v1";
  if ($("proxyPanelApiKey")) $("proxyPanelApiKey").value = config.proxyPanelApiKey || "";
  if ($("proxyPanelProxyId")) $("proxyPanelProxyId").value = config.proxyPanelProxyId || "";
  if ($("proxyPanelCarrier")) $("proxyPanelCarrier").value = config.proxyPanelCarrier === "verizon" ? "verizon" : "tmobile";
  if ($("proxyPanelProtocol")) $("proxyPanelProtocol").value = config.proxyPanelProtocol === "http" ? "http" : "socks5";
  if ($("proxyPanelStateOverride")) $("proxyPanelStateOverride").value = config.proxyPanelStateOverride || "";
  if ($("proxyPanelUsername")) $("proxyPanelUsername").value = config.proxyPanelUsername || "";
  if ($("proxyPanelPassword")) $("proxyPanelPassword").value = config.proxyPanelPassword || "";
  if ($("proxyPanelRotateCooldownSeconds")) $("proxyPanelRotateCooldownSeconds").value = config.proxyPanelRotateCooldownSeconds ?? 60;
  if ($("clipProxyKey")) $("clipProxyKey").value = config.clipProxyKey || "";
  if ($("clipProxyPort")) $("clipProxyPort").value = config.clipProxyPort || 443;
  if ($("clipProxyCountry")) $("clipProxyCountry").value = config.clipProxyCountry || "US";
  if ($("clipProxyMaxUse")) $("clipProxyMaxUse").value = config.clipProxyMaxUse || 10;
  if ($("clipProxyPoolSize")) $("clipProxyPoolSize").value = config.clipProxyPoolSize || 5;
  if ($("clipProxyMaxAgeMinutes")) $("clipProxyMaxAgeMinutes").value = config.clipProxyMaxAgeMinutes || 60;
  if ($("clipProxyGoodPingMs")) $("clipProxyGoodPingMs").value = config.clipProxyGoodPingMs || 1500;
  if ($("clipProxyPingLimitMs")) $("clipProxyPingLimitMs").value = config.clipProxyPingLimitMs || 3000;
  if ($("clipProxySlowCooldownMinutes")) $("clipProxySlowCooldownMinutes").value = config.clipProxySlowCooldownMinutes || 10;
  if ($("clipProxyReserveSize")) $("clipProxyReserveSize").value = config.clipProxyReserveSize ?? 2;
  renderStateProxyConfig(config);
  if ($("interactionHomeTimeMin")) $("interactionHomeTimeMin").value = config.interactionHomeTimeMin || 30;
  if ($("interactionHomeTimeMax")) $("interactionHomeTimeMax").value = config.interactionHomeTimeMax || 60;
  if ($("interactionReelsTotalMin")) $("interactionReelsTotalMin").value = config.interactionReelsTotalMin || 30;
  if ($("interactionReelsTotalMax")) $("interactionReelsTotalMax").value = config.interactionReelsTotalMax || 60;
  if ($("interactionClipViewMin")) $("interactionClipViewMin").value = config.interactionClipViewMin || 5;
  if ($("interactionClipViewMax")) $("interactionClipViewMax").value = config.interactionClipViewMax || 10;
  if ($("interactionMarketPostsMin")) $("interactionMarketPostsMin").value = config.interactionMarketPostsMin || 3;
  if ($("interactionMarketPostsMax")) $("interactionMarketPostsMax").value = config.interactionMarketPostsMax || 5;
  if ($("interactionEnableRandomOrder")) $("interactionEnableRandomOrder").checked = config.interactionEnableRandomOrder !== false;
  if ($("interactionHumanDelayMode")) $("interactionHumanDelayMode").checked = Boolean(config.interactionHumanDelayMode);
  if ($("interactionSlowScrollMode")) $("interactionSlowScrollMode").checked = Boolean(config.interactionSlowScrollMode);
  if ($("interactionEnableRenewListings")) $("interactionEnableRenewListings").checked = Boolean(config.interactionEnableRenewListings);
  if ($("interactionEnableMarkAsSold")) $("interactionEnableMarkAsSold").checked = Boolean(config.interactionEnableMarkAsSold);
  renderSpreadsheetList();
  $("trashSheetName").value = config.trashSheetName || "rác";
}

async function saveConfig() {
  if (!state.config) throw new Error("Cau hinh chua tai xong, vui long cho truoc khi luu.");
  const sheetRevision = state.sheetRegistryRevision;
  const marketplaceCheckSheetLinks = currentMarketplaceSheetLinks();
  const { config } = await api("/api/config", {
    method: "POST",
    body: JSON.stringify({
      browserApiProvider: $("browserApiProvider")?.value || "gpm",
      gpmBaseUrl: $("gpmBaseUrl").value,
      hideBaseUrl: $("hideBaseUrl")?.value || "http://127.0.0.1:2268",
      spreadsheetIds: state.config?.spreadsheetIds || [],
      accountSheets: state.config?.accountSheets || {},
      editSpreadsheetRegistry: sheetRevision !== state.sheetRegistrySavedRevision,
      credentialsPath: $("credentialsPath").value,
      credentialSourceSpreadsheetId: $("credentialSourceSpreadsheetId")?.value || "",
      sellerSpreadsheetId: $("sellerSpreadsheetId").value,
      fullDataRoot: $("fullDataRoot").value,
      fullPostEnabled: $("fullPostEnabled").checked,
      fullPostSettings: Object.fromEntries(Array.from(document.querySelectorAll("[id^=fullPost_]"),
        field => [field.id.slice(9), field.value.trim()])),
      fullPriceMin: $("fullPriceMin").value,
      fullPriceMax: $("fullPriceMax").value,
      fourVPostDataRoot: $("fourVPostDataRoot")?.value || "",
      fourVPostSpreadsheetId: $("fourVPostSpreadsheetId")?.value || "",
      fourVPostPriceMin: Math.max(1, Number($("fourVPostPriceMin")?.value || 20)),
      fourVPostPriceMax: Math.max(1, Number($("fourVPostPriceMax")?.value || 25)),
      fourVPostPackageWeight: $("fourVPostPackageWeight")?.value || "2-5 lbs",
      fourVPostSuccessPrefix: $("fourVPostSuccessPrefix")?.value || "",
      postSuccessPrefix: $("postSuccessPrefix")?.value || "",
      postCondition: $("postCondition")?.value || "Used - Like New",
      fourVPostCondition: $("fourVPostCondition")?.value || "Used - Like New",
      postThreeVFull: $("postThreeVFull")?.checked === true,
      postCheckBarsOnly: $("postCheckBarsOnly")?.checked === true,
      checkConcurrency: Number($("checkConcurrency")?.value || 4),
      checkOrderSpreadsheetId: $("checkOrderSpreadsheetId")?.value || "",
      checkOrderSheetName: $("checkOrderSheetName")?.value || "check order",
      checkOrderConcurrency: Math.max(1, Math.min(4, Number($("checkOrderConcurrency")?.value || 1))),
      marketplaceCheckSpreadsheetId: marketplaceCheckSheetLinks[0] || "",
      marketplaceCheckSpreadsheetIds: marketplaceCheckSheetLinks,
      marketplaceCheckSheetName: $("marketplaceCheckSheetName")?.value || "",
      marketplaceCheckNick1Id: $("marketplaceCheckNick1Id")?.value || "",
      marketplaceCheckNick2Id: $("marketplaceCheckNick2Id")?.value || "",
      marketplaceCheckExtraNickIds: extraLinkCheckNickIds(),
      marketplaceCheckTabsPerNick: Math.max(1, Math.min(20, Number($("marketplaceCheckTabsPerNick")?.value || 1))),
      marketplaceCheckZoomPercent: Math.max(25, Math.min(200, Number($("marketplaceCheckZoomPercent")?.value || 50))),
      marketplaceCheckTimeoutMs: Math.max(10000, Math.min(240000, Number($("marketplaceCheckTimeoutMs")?.value || 30000))),
      loginConcurrency: Number($("loginConcurrency")?.value || 4),
      loginZoomPercent: Math.max(25, Math.min(200, Number($("loginZoomPercent")?.value || 50))),
      loginUnknownRetryCount: Math.max(0, Math.min(3, Number($("loginUnknownRetryCount")?.value || 0))),
      loginThreeVFull: $("loginThreeVFull")?.checked === true,
      loginComboSettings: Object.fromEntries(Array.from(
        $("loginComboConfig")?.querySelectorAll("[id^=loginCombo_]") || [],
        field => [field.id.slice(11), field.value.trim()]
      )),
      loginWaitForManualCaptcha: $("loginWaitForManualCaptcha")?.checked === true,
      fullConcurrency: Number($("fullConcurrency")?.value || 4),
      fullUnknownRetryCount: Math.max(0, Math.min(3, Number($("fullUnknownRetryCount")?.value || 0))),
      postConcurrency: Number($("postConcurrency")?.value || 4),
      postUnknownRetryCount: Math.max(0, Math.min(3, Number($("postUnknownRetryCount")?.value || 0))),
      fourVPostUnknownRetryCount: Math.max(0, Math.min(3, Number($("fourVPostUnknownRetryCount")?.value || 0))),
      interactionConcurrency: Math.max(1, Math.min(4, Number($("interactionConcurrency")?.value || 4))),
      pageConcurrency: Number($("pageConcurrency")?.value || 4),
      avatarConcurrency: Math.max(1, Math.min(2, Number($("avatarConcurrency")?.value || 2))),
      avatarImagePath: $("avatarImagePath")?.value || "",
      avatarReplaceExisting: Boolean($("avatarReplaceExisting")?.checked),
      ...readProxyConfigForm(),
      interactionHomeTimeMin: Number($("interactionHomeTimeMin")?.value || 30),
      interactionHomeTimeMax: Number($("interactionHomeTimeMax")?.value || 60),
      interactionReelsTotalMin: Number($("interactionReelsTotalMin")?.value || 30),
      interactionReelsTotalMax: Number($("interactionReelsTotalMax")?.value || 60),
      interactionClipViewMin: Number($("interactionClipViewMin")?.value || 5),
      interactionClipViewMax: Number($("interactionClipViewMax")?.value || 10),
      interactionMarketPostsMin: Number($("interactionMarketPostsMin")?.value || 3),
      interactionMarketPostsMax: Number($("interactionMarketPostsMax")?.value || 5),
      interactionEnableRandomOrder: Boolean($("interactionEnableRandomOrder")?.checked),
      interactionHumanDelayMode: Boolean($("interactionHumanDelayMode")?.checked),
      interactionSlowScrollMode: Boolean($("interactionSlowScrollMode")?.checked),
      interactionEnableRenewListings: Boolean($("interactionEnableRenewListings")?.checked),
      interactionEnableMarkAsSold: Boolean($("interactionEnableMarkAsSold")?.checked),
      trashSheetName: $("trashSheetName").value
    })
  });
  state.config = config;
  state.sheetRegistrySavedRevision = sheetRevision;
  updateEngineUi();
  renderSpreadsheetList();
  setStatus("Đã lưu cấu hình.");
  if ($("fullStatusText")) $("fullStatusText").textContent = "Đã lưu cấu hình làm full.";
  if ($("interactionStatusText")) $("interactionStatusText").textContent = "Đã lưu cấu hình tương tác.";
  if ($("pageStatusText")) $("pageStatusText").textContent = "Đã lưu cấu hình tạo page.";
  if ($("avatarStatusText")) $("avatarStatusText").textContent = "Đã lưu cấu hình đổi avatar.";
}

async function savePostConfig() {
  if ($("sellerSpreadsheetId") && $("postSellerSpreadsheetId")) $("sellerSpreadsheetId").value = $("postSellerSpreadsheetId").value;
  if ($("fullDataRoot") && $("postDataRoot")) $("fullDataRoot").value = $("postDataRoot").value;
  if ($("fullPriceMin") && $("postPriceMin")) $("fullPriceMin").value = $("postPriceMin").value;
  if ($("fullPriceMax") && $("postPriceMax")) $("fullPriceMax").value = $("postPriceMax").value;
  await saveConfig();
  if ($("postStatusText")) $("postStatusText").textContent = "Đã lưu cấu hình đăng bài.";
}

function readProxyConfigForm() {
  return {
    nineProxyBaseUrl: $("nineProxyBaseUrl")?.value || "",
    nineProxyToken: $("nineProxyToken")?.value || "",
    nineProxyHost: $("nineProxyHost")?.value || "127.0.0.1",
    nineProxyPortStart: Number($("nineProxyPortStart")?.value || 7000),
    nineProxyPortCount: Math.max(1, Math.min(10, Number($("nineProxyPortCount")?.value || 10))),
    nineProxyState: $("nineProxyState")?.value || "CA",
    nineProxyIsp: $("nineProxyIsp")?.value || "T-Mobile",
    nineProxyPingLimitMs: Math.max(1, Number($("nineProxyPingLimitMs")?.value || 50)),
    nineProxyMinGoodPorts: Math.max(1, Math.min(10, Number($("nineProxyMinGoodPorts")?.value || 5))),
    nineProxyMaxIpAgeMinutes: Math.max(1, Number($("nineProxyMaxIpAgeMinutes")?.value || 60)),
    nineProxyPingUrl: $("nineProxyPingUrl")?.value || "http://api.ipify.org?format=json",
    stateProxyEnabled: Boolean($("stateProxyEnabled")?.checked),
    stateProxyProvider: ["proxypanel", "nineproxy"].includes($("stateProxyProvider")?.value) ? $("stateProxyProvider").value : "clipproxy",
    nineCloudLocalHost: $("nineCloudLocalHost")?.value || "127.0.0.1",
    nineCloudApiPort: Math.max(1, Math.min(65535, Number($("nineCloudApiPort")?.value || 10100))),
    nineCloudProxyPortStart: Math.max(1, Math.min(65535, Number($("nineCloudProxyPortStart")?.value || 24584))),
    nineCloudPoolSize: Math.max(1, Math.min(20, Number($("nineCloudPoolSize")?.value || 1))),
    nineCloudMaxUse: Math.max(1, Math.min(100, Number($("nineCloudMaxUse")?.value || 10))),
    nineCloudMaxAgeMinutes: Math.max(1, Math.min(1440, Number($("nineCloudMaxAgeMinutes")?.value || 60))),
    nineCloudGoodPingMs: Math.max(100, Math.min(60000, Number($("nineCloudGoodPingMs")?.value || 1500))),
    nineCloudPingLimitMs: Math.max(100, Math.min(60000, Number($("nineCloudPingLimitMs")?.value || 3000))),
    nineCloudSlowCooldownMinutes: Math.max(1, Math.min(240, Number($("nineCloudSlowCooldownMinutes")?.value || 10))),
    nineCloudReserveSize: Math.max(0, Math.min(20, Number($("nineCloudReserveSize")?.value || 2))),
    nineCloudIsps: $("nineCloudIsps")?.value || "",
    nineCloudProtocol: $("nineCloudProtocol")?.value || "http",
    proxyPanelBaseUrl: $("proxyPanelBaseUrl")?.value || "https://proxypanel.io/api/v1",
    proxyPanelApiKey: $("proxyPanelApiKey")?.value || "",
    proxyPanelProxyId: $("proxyPanelProxyId")?.value || "",
    proxyPanelCarrier: $("proxyPanelCarrier")?.value === "verizon" ? "verizon" : "tmobile",
    proxyPanelStateOverride: $("proxyPanelStateOverride")?.value || "",
    proxyPanelProtocol: $("proxyPanelProtocol")?.value === "http" ? "http" : "socks5",
    proxyPanelUsername: $("proxyPanelUsername")?.value || "",
    proxyPanelPassword: $("proxyPanelPassword")?.value || "",
    proxyPanelRotateCooldownSeconds: Math.max(0, Math.min(600, Number($("proxyPanelRotateCooldownSeconds")?.value || 60))),
    clipProxyKey: $("clipProxyKey")?.value || "",
    clipProxyPort: Number($("clipProxyPort")?.value || 443),
    clipProxyCountry: $("clipProxyCountry")?.value || "US",
    clipProxyType: 2,
    clipProxyAsn: "",
    clipProxyAsns: normalizeClipProxyAsns(state.config?.clipProxyAsns),
    clipProxyFormat: "",
    clipProxyMaxUse: Math.max(1, Number($("clipProxyMaxUse")?.value || 10)),
    clipProxyPoolSize: Math.max(1, Math.min(50, Number($("clipProxyPoolSize")?.value || 5))),
    clipProxyMaxAgeMinutes: Math.max(1, Number($("clipProxyMaxAgeMinutes")?.value || 60)),
    clipProxyGoodPingMs: Math.max(100, Number($("clipProxyGoodPingMs")?.value || 1500)),
    clipProxyPingLimitMs: Math.max(100, Number($("clipProxyPingLimitMs")?.value || 3000)),
    clipProxySlowCooldownMinutes: Math.max(1, Math.min(240, Number($("clipProxySlowCooldownMinutes")?.value || 10))),
    clipProxyReserveSize: Math.max(0, Math.min(20, Number($("clipProxyReserveSize")?.value || 2))),
    stateProxyStates: state.config?.stateProxyStates || []
  };
}

function renderSpreadsheetList() {
  const list = $("spreadsheetList");
  if (!list) return;
  const ids = state.config?.spreadsheetIds || [];
  const accountSheets = state.config?.accountSheets || {};
  const usedBySheet = new Map();
  for (const [accountId, sheetId] of Object.entries(accountSheets)) {
    if (!usedBySheet.has(sheetId)) usedBySheet.set(sheetId, []);
    usedBySheet.get(sheetId).push(accountId);
  }
  if ($("currentSheetInfo")) {
    const accountText = state.currentHideAccount?.email || state.currentHideAccount?.id || `chưa đọc tài khoản ${currentEngineLabel()}`;
    $("currentSheetInfo").textContent = state.currentSpreadsheetId
      ? `${accountText} -> ${state.currentSpreadsheetId}`
      : accountText;
  }
  if (!ids.length) {
    list.innerHTML = `<div class="empty compact">Chưa có Spreadsheet ID. Thêm sheet mới để tool gắn riêng cho từng tài khoản ${currentEngineLabel()}.</div>`;
    return;
  }
  list.innerHTML = "";
  ids.forEach((id, index) => {
    const row = document.createElement("div");
    row.className = "sheet-id-row";
    const owners = usedBySheet.get(id) || [];
    const ownerLabel = owners.length
      ? owners.map((owner) => owner.startsWith("hide:") ? "HideMyAcc" : owner.startsWith("gpm:") ? "GPM" : "account").join(", ")
      : "chưa gắn";
    row.innerHTML = `
      <input class="sheet-id-input" data-index="${index}" value="${escapeAttr(id)}" />
      <span class="sheet-owner">${ownerLabel}</span>
      <button type="button" class="small-btn danger-btn sheet-delete" data-index="${index}">Xóa</button>
    `;
    list.appendChild(row);
  });
  list.querySelectorAll(".sheet-id-input").forEach((input) => {
    input.addEventListener("change", () => updateSpreadsheetIdAt(Number(input.dataset.index), input.value));
  });
  list.querySelectorAll(".sheet-delete").forEach((button) => {
    button.addEventListener("click", () => deleteSpreadsheetIdAt(Number(button.dataset.index)));
  });
}

function updateSpreadsheetIdAt(index, value) {
  const ids = [...(state.config?.spreadsheetIds || [])];
  ids[index] = String(value || "").trim();
  const compact = ids.filter(Boolean);
  const seen = new Set();
  for (const id of compact) {
    if (seen.has(id)) {
      setStatus(`Spreadsheet ID bị trùng: ${id}`, true);
      renderSpreadsheetList();
      return;
    }
    seen.add(id);
  }
  state.config.spreadsheetIds = compact;
  state.sheetRegistryRevision += 1;
  renderSpreadsheetList();
}

function deleteSpreadsheetIdAt(index) {
  const ids = [...(state.config?.spreadsheetIds || [])];
  const [removed] = ids.splice(index, 1);
  state.config.spreadsheetIds = ids;
  state.sheetRegistryRevision += 1;
  const accountSheets = { ...(state.config?.accountSheets || {}) };
  for (const [accountId, sheetId] of Object.entries(accountSheets)) {
    if (sheetId === removed) delete accountSheets[accountId];
  }
  state.config.accountSheets = accountSheets;
  renderSpreadsheetList();
}

function addSpreadsheetId() {
  const input = $("newSpreadsheetId");
  const id = String(input?.value || "").trim();
  if (!id) return;
  const ids = [...(state.config?.spreadsheetIds || [])];
  if (ids.includes(id)) {
    setStatus(`Spreadsheet ID bị trùng: ${id}`, true);
    return;
  }
  ids.push(id);
  state.config.spreadsheetIds = ids;
  state.sheetRegistryRevision += 1;
  input.value = "";
  renderSpreadsheetList();
}

function renderFolders() {
  $("folderCount").textContent = state.folders.length;
  const counts = new Map();
  for (const profile of state.profiles) {
    counts.set(profile.folderId, (counts.get(profile.folderId) || 0) + 1);
  }

  const list = $("folderList");
  list.innerHTML = "";
  list.appendChild(createFolderItem("all", "Tất cả", state.profiles.length));

  for (const folder of state.folders) {
    list.appendChild(createFolderItem(folder.id, folder.name, counts.get(folder.id) || 0));
  }
}

function createFolderItem(id, name, count) {
  const item = document.createElement("div");
  item.className = `folder-item ${state.selectedFolderId === id ? "active" : ""}`;
  item.innerHTML = `<span>${escapeHtml(name)}</span><span class="chip">${count}</span>`;
  item.onclick = () => {
    state.selectedFolderId = id;
    render();
  };
  return item;
}

function parseBulkTerms(text) {
  return String(text || "")
    .split(/\r?\n|,|;/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function profileHaystack(profile, extra = []) {
  return [
    profile.name,
    profile.id,
    profile.uid,
    profile.folderName,
    profile.sheetData?.Tool,
    sheetValue(profile, "trạng thái", "trang thai"),
    sheetValue(profile, "số vạch", "so vach"),
    sheetValue(profile, "chi tiết", "chi tiet"),
    ...extra
  ].join(" ").toLowerCase();
}

function matchesProfileFilters(profile, query, bulkQuery, extra = []) {
  const haystack = profileHaystack(profile, extra);
  const terms = parseBulkTerms([query, bulkQuery].filter(Boolean).join("\n"));
  if (!terms.length) return true;
  return terms.some((term) => haystack.includes(term));
}

function orderProfilesByPastedTerms(profiles, query, bulkQuery) {
  const terms = [...new Set(parseBulkTerms([query, bulkQuery].filter(Boolean).join("\n")))];
  if (terms.length < 2) return profiles;
  const rankByTerm = new Map(terms.map((term, index) => [term, index]));
  return profiles.map((profile, index) => {
    const identifiers = [profile.uid, profile.id, profile.sheetData?.uid].map((value) => String(value || "").trim().toLowerCase());
    let rank = Math.min(...identifiers.map((id) => rankByTerm.get(id) ?? Infinity));
    if (rank === Infinity) {
      const haystack = profileHaystack(profile);
      const matched = terms.findIndex((term) => haystack.includes(term));
      if (matched >= 0) rank = matched;
    }
    return { profile, index, rank };
  }).sort((a, b) => a.rank - b.rank || a.index - b.index).map((item) => item.profile);
}

function updateSelectionSummary(summaryId, buttonId, selectedCount) {
  const summary = $(summaryId);
  if (summary) {
    summary.textContent = `Đang chọn ${selectedCount} con.`;
  }
  const button = $(buttonId);
  if (button) {
    button.textContent = selectedCount > 0 ? `Bỏ chọn (${selectedCount})` : "Bỏ chọn";
  }
}

function primeToolProgress(profileIds, liveStatus, batchKey = "generic") {
  if (batchKey === "notifications") state.notificationBatchIds = [...(profileIds || [])];
  if (batchKey === "full") state.fullBatchIds = [...(profileIds || [])];
  if (batchKey === "login") state.loginBatchIds = [...(profileIds || [])];
  if (batchKey === "post") state.postBatchIds = [...(profileIds || [])];
  if (batchKey === "interaction") state.interactionBatchIds = [...(profileIds || [])];
  if (batchKey === "pages") state.pageBatchIds = [...(profileIds || [])];
  if (batchKey === "avatar") state.avatarBatchIds = [...(profileIds || [])];
  if (batchKey === "passwords") state.passwordBatchIds = [...(profileIds || [])];
  const jobs = (profileIds || []).map((profileId, index) => ({
    profileId,
    status: index === 0 ? "running" : "queued",
    liveStatus: index === 0 ? liveStatus : "đã xếp hàng chờ chạy"
  }));
  renderToolProgress({
    running: jobs.length > 0,
    jobs,
    logs: state.logs || []
  });
}

function orderProfileIdsTopDown(profileIds, rowsId) {
  const requested = [...new Set((profileIds || []).map((id) => String(id || "").trim()).filter(Boolean))];
  const wanted = new Set(requested);
  const paging=profileTablePages.get(rowsId);
  if(paging){const ordered=paging.profiles.map(profile=>profile.id).filter(id=>wanted.has(id));const seen=new Set(ordered);return [...ordered,...requested.filter(id=>!seen.has(id))];}
  const rows = $(rowsId);
  const visibleOrder = rows
    ? [...rows.querySelectorAll("tr")]
      .map((row) => row.querySelector("[data-id]")?.dataset.id || "")
      .filter((id) => wanted.has(id))
    : [];
  const seen = new Set(visibleOrder);
  return [...visibleOrder, ...requested.filter((id) => !seen.has(id))];
}

function visibleProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);

  profiles = profiles.filter((profile) => matchesProfileFilters(profile, state.searchQuery, state.bulkSearchQuery));

  profiles.sort((a, b) => compareProfiles(a, b));
  return orderProfilesByPastedTerms(profiles, state.searchQuery, state.bulkSearchQuery);
}

function compareProfiles(a, b) {
  const dir = state.sortDir === "desc" ? -1 : 1;
  const av = sortValue(a, state.sortKey);
  const bv = sortValue(b, state.sortKey);
  return profileNameCollator.compare(av,bv) * dir;
}

function sortValue(profile, key) {
  if (key === "uid") return profile.uid || "";
  if (key === "folderName") return profile.folderName || "";
  if (key === "tool") return profile.sheetData?.Tool || "";
  if (key === "sheetStatus") return sheetValue(profile, "trạng thái", "trang thai") || "";
  return profile.name || "";
}

const profileTablePages=new Map();
function pageProfileTable(profiles,body,renderRows){
  const key=JSON.stringify([state.selectedFolderId,...Object.entries(state).filter(([name])=>/Query$|Filter$|^sort/.test(name))]);
  let paging=profileTablePages.get(body.id);
  if(!paging||paging.key!==key){paging={key,page:0};profileTablePages.set(body.id,paging);}
  paging.profiles=profiles;paging.render=renderRows;paging.body=body;
  const size=100,totalPages=Math.max(1,Math.ceil(profiles.length/size));
  paging.page=Math.min(paging.page,totalPages-1);
  let controls=document.getElementById(body.id+"Pager");
  if(!controls){controls=document.createElement("div");controls.id=body.id+"Pager";controls.className="profile-table-pager";const wrap=body.closest(".table-wrap")||body.closest("table");wrap.before(controls);}
  const start=paging.page*size;
  controls.innerHTML=`<span>Hiển thị ${profiles.length?start+1:0}–${Math.min(start+size,profiles.length)} / ${profiles.length} profile · Trang ${paging.page+1}/${totalPages}</span><button type="button" class="ghost-btn small-btn" data-page="prev" ${paging.page===0?"disabled":""}>Trước</button><button type="button" class="ghost-btn small-btn" data-page="next" ${paging.page>=totalPages-1?"disabled":""}>Sau</button><small>Chọn tất cả áp dụng toàn bộ danh sách đã lọc.</small>`;
  controls.onclick=event=>{const button=event.target.closest("button[data-page]");if(!button||button.disabled)return;paging.page+=button.dataset.page==="next"?1:-1;paging.render();syncRuntimeProfileRows();};
  return profiles.slice(start,start+size);
}
let lastUiInteraction=0,passiveRenderTimer=null;
for(const event of ["pointerdown","wheel","keydown"]){document.addEventListener(event,()=>{lastUiInteraction=performance.now();},{capture:true,passive:true});}
function renderPassiveUpdate(){
 if(performance.now()-lastUiInteraction<800){clearTimeout(passiveRenderTimer);passiveRenderTimer=setTimeout(renderPassiveUpdate,850);return;}
 render();
}

function renderRows() {
  const rows = $("profileRows");
  const profiles = visibleProfiles();
  $("statVisible").textContent = profiles.length;
  $("statSelected").textContent = state.selectedIds.size;
  updateSelectionSummary("profileSelectionSummary", "clearSelectionBtn", state.selectedIds.size);

  const pageProfiles=pageProfileTable(profiles,rows,renderRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="10" class="empty">Không có profile phù hợp.</td></tr>`;
    updateSelectAllState();
    return;
  }

  const existing=new Map([...rows.querySelectorAll("tr[data-profile-id]")].map(row=>[row.dataset.profileId,row]));
  if(!existing.size)rows.replaceChildren();
  const wanted=new Set(pageProfiles.map(profile=>profile.id));
  for(const [id,row] of existing)if(!wanted.has(id))row.remove();
  let position=0;
  const duplicateIds = new Set(state.duplicates.duplicateProfileIds || []);
  for (const profile of pageProfiles) {
    const tr = existing.get(profile.id)||document.createElement("tr");
    tr.dataset.profileId=profile.id;
    const signature=JSON.stringify([profile,state.selectedIds.has(profile.id),duplicateIds.has(profile.id)]);
    if(tr.dataset.renderSignature!==signature){
    tr.dataset.renderSignature=signature;
    tr.classList.toggle("duplicate-row",duplicateIds.has(profile.id));
    const action = profile.isRunning ? "Stop" : "Run";
    tr.innerHTML = `
      <td><input class="row-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedIds.has(profile.id) ? "checked" : ""} /></td>
      <td><button class="run-btn ${profile.isRunning ? "stop-btn" : ""}" data-id="${escapeAttr(profile.id)}" data-action="${action.toLowerCase()}">${action}</button></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(profile.sheetData?.Tool || "")}</td>
      <td>${escapeHtml(sheetValue(profile, "trạng thái", "trang thai"))}</td>
      <td>${escapeHtml(sheetValue(profile, "số vạch", "so vach"))}</td>
      <td>${escapeHtml(sheetValue(profile, "chi tiết", "chi tiet"))}</td>
      <td>${escapeHtml(profile.folderName)}</td>
    `;
    }
    if(rows.children[position]!==tr)rows.insertBefore(tr,rows.children[position]||null);
    position++;
  }

  rows.onclick=event=>{const button=event.target.closest(".run-btn");if(button)toggleProfile(button.dataset.id,button.dataset.action,button);};
  rows.onchange=event=>{const checkbox=event.target.closest(".row-check");if(!checkbox)return;if(checkbox.checked)state.selectedIds.add(checkbox.dataset.id);else state.selectedIds.delete(checkbox.dataset.id);$("statSelected").textContent=state.selectedIds.size;updateSelectAllState();};
  updateSelectAllState();
}

function renderActiveModule() {
  if (state.activeModule === "profiles") renderRows();
  if (state.activeModule === "notifications") renderNotificationRows();
  if (state.activeModule === "checkorder") renderCheckOrderRows();
  if (state.activeModule === "full") renderFullRows();
  if (state.activeModule === "login") renderLoginRows();
  if (state.activeModule === "changebank") renderChangeBankRows();
  if (state.activeModule === "post") renderPostRows();
  if (state.activeModule === "post4v") renderPost4VRows();
  if (state.activeModule === "interaction") renderInteractionRows();
  if (state.activeModule === "pages") renderPageRows();
  if (state.activeModule === "avatar") renderAvatarRows();
  if (state.activeModule === "passwords") renderPasswordRows();
  if (state.activeModule === "states") renderStateFillRows();
  if (state.activeModule === "proxy") renderProxyRows();
  syncRuntimeProfileRows();
}

function render() {
  $("statFolders").textContent = state.folders.length;
  $("statProfiles").textContent = state.profiles.length;
  $("statDuplicate").textContent = state.duplicates.duplicateUids?.length || 0;
  renderFolders();
  renderDuplicateStats();
  renderActiveModule();
}

function passwordProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  profiles = profiles.filter((profile) =>
    matchesProfileFilters(profile, state.passwordSearchQuery, state.passwordBulkSearchQuery, [
      sheetValue(profile, "mật khẩu", "mat khau"),
      sheetValue(profile, "2fa"),
      sheetValue(profile, "cookie")
    ])
  );
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return orderProfilesByPastedTerms(profiles, state.passwordSearchQuery, state.passwordBulkSearchQuery);
}

function passwordMissing(profile) {
  return !String(sheetValue(profile, "mật khẩu", "mat khau") || "").trim();
}

function proxyProfiles() {
  const profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return profiles;
}

function formatAge(seconds) {
  if (seconds === null || seconds === undefined) return "-";
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}p`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}p`;
}

function renderProxyStatus() {
  const data = state.proxyStatus;
  if (!data) return;
  if ($("proxyGoodCount")) $("proxyGoodCount").textContent = data.goodCount || 0;
  if ($("proxyPortTotal")) $("proxyPortTotal").textContent = data.ports?.length || 0;
  if ($("proxyWarningText")) {
    $("proxyWarningText").textContent = data.warning || "Proxy pool đang đạt điều kiện.";
    $("proxyWarningText").className = data.warning ? "error" : "";
  }
  const rows = $("proxyPortRows");
  if (!rows) return;
  rows.innerHTML = "";
  for (const port of data.ports || []) {
    const tr = document.createElement("tr");
    tr.className = port.healthy ? "" : "warning-row";
    tr.innerHTML = `
      <td>${escapeHtml(String(port.port))}</td>
      <td>${escapeHtml(port.ip || "-")}</td>
      <td>${port.online === null ? "-" : port.online ? "online" : "offline"}</td>
      <td>${port.pingMs === null || port.pingMs === undefined ? "-" : `${port.pingMs}ms`}</td>
      <td>${formatAge(port.ageSeconds)}</td>
      <td>${escapeHtml(port.lastProfileId || "-")}</td>
      <td>${escapeHtml(port.lastError || "")}</td>
    `;
    rows.appendChild(tr);
  }
}

function updateStateProxyMetrics(config = state.config || {}) {
  const states = config.stateProxyStates || [];
  const proxies = state.stateProxyStatus?.proxies || [];
  const inUse = proxies.filter((proxy) => proxy.inUse).length;
  if ($("stateProxyStateCount")) $("stateProxyStateCount").textContent = states.length;
  if ($("stateProxyPoolCount")) $("stateProxyPoolCount").textContent = proxies.length;
  if ($("stateProxyInUseCount")) $("stateProxyInUseCount").textContent = inUse;
}

function normalizeClipProxyAsn(value) {
  const text = String(value || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!text) return "";
  const digits = text.replace(/^AS/, "");
  return /^\d+$/.test(digits) ? `AS${digits}` : "";
}

function normalizeClipProxyAsns(input) {
  const source = Array.isArray(input) ? input : String(input || "").split(/[\n,;]+/);
  const seen = new Set();
  const result = [];
  for (const item of source) {
    const asn = normalizeClipProxyAsn(item);
    if (!asn || seen.has(asn)) continue;
    seen.add(asn);
    result.push(asn);
  }
  return result.length ? result : ["AS21928", "AS22773", "AS11351", "AS7922", "AS5650"];
}

function renderStateProxyConfig(config = state.config || {}) {
  const enabled = Boolean(config.stateProxyEnabled);
  const provider = ["proxypanel", "nineproxy"].includes(config.stateProxyProvider) ? config.stateProxyProvider : "clipproxy";
  document.querySelectorAll(".ninecloud-field").forEach((el) => { el.style.display = provider === "nineproxy" ? "" : "none"; });
  if ($("checkStateProxyBtn")) $("checkStateProxyBtn").textContent = provider === "nineproxy" ? "Check pool" : "Check ping";
  if ($("applyStateProxyBtn")) $("applyStateProxyBtn").style.display = provider === "nineproxy" ? "none" : "";
  if ($("createNineProxyBtn")) $("createNineProxyBtn").style.display = "none";
  if ($("stateProxyPanel")) $("stateProxyPanel").classList.toggle("enabled", enabled);
  if ($("stateProxyProvider")) $("stateProxyProvider").value = provider;
  document.querySelectorAll(".proxypanel-field").forEach((el) => {
    el.style.display = provider === "proxypanel" ? "" : "none";
  });
  [
    "clipProxyKey",
    "clipProxyPort",
    "clipProxyCountry",
    "clipProxyAsnList",
    "newClipProxyAsn",
    "clipProxyMaxUse",
    "clipProxyPoolSize",
    "clipProxyGoodPingMs",
    "clipProxyPingLimitMs",
    "clipProxySlowCooldownMinutes",
    "clipProxyReserveSize"
  ].forEach((id) => {
    const label = $(id)?.closest("label");
    if (label) label.style.display = provider === "clipproxy" ? "" : "none";
  });
  if ($("stateProxySummary")) {
    $("stateProxySummary").textContent = enabled
      ? provider === "proxypanel"
        ? "ProxyPanel lấy bang từ Sheet. Login, Làm Full và Đăng bài chạy theo nhóm tối đa 4 profile chung một IP."
        : "Bật ClipProxy - mỗi profile lấy proxy theo cột bang trước khi mở browser"
      : "Tắt - tool chạy theo proxy hiện có của profile";
    if (provider === "nineproxy") {
      const apiStatus = state.stateProxyStatus?.config?.stateProxyProvider === "nineproxy" ? state.stateProxyStatus.api : null;
      $("stateProxySummary").textContent = apiStatus?.lastError || (apiStatus?.checkedAt
        ? `9Proxy local: ${state.stateProxyStatus?.proxies?.length || 0} proxy trong pool`
        : "9Proxy local: proxy sẽ được lấy khi tool chạy tới profile");
    }
  }
  const asnList = $("clipProxyAsnList");
  if (asnList) {
    const asns = normalizeClipProxyAsns(config.clipProxyAsns || config.clipProxyAsn);
    asnList.innerHTML = asns.map((asn, index) => `
      <span class="state-chip editable-chip">
        <span>${escapeHtml(asn)}${asn === "AS21928" ? " ưu tiên" : ""}</span>
        <button type="button" data-action="edit-clip-asn" data-index="${index}">Sửa</button>
        <button type="button" data-action="delete-clip-asn" data-index="${index}">Xóa</button>
      </span>
    `).join("");
  }
  const list = $("stateProxyStateList");
  if (list) {
    const states = config.stateProxyStates || [];
    list.innerHTML = states.length
      ? states.map((item) => `<span class="state-chip">${escapeHtml(item)}</span>`).join("")
      : `<span class="muted">Chưa có bang.</span>`;
  }
  updateStateProxyMetrics(config);
  renderStateProxyStatus(config);
}

function renderStateProxyStatus(config = state.config || {}) {
  const data = state.stateProxyStatus;
  const pool = $("stateProxyPool");
  updateStateProxyMetrics(config);
  if (!pool) return;
  const proxies = data?.proxies || [];
  if (!proxies.length) {
    pool.innerHTML = config.stateProxyProvider === "nineproxy"
      ? `<div class="muted">Chưa có proxy 9Proxy local trong pool. Proxy sẽ được lấy khi tool chạy tới profile.</div>`
      : `<div class="muted">Chưa có proxy trong pool. Tool sẽ lấy proxy khi chạy tới profile; Check ping chỉ kiểm tra proxy đã có.</div>`;
    return;
  }
  pool.innerHTML = proxies.map((proxy) => {
    const progress = proxy.progress || null;
    const isWorking = Boolean(progress && (progress.message || progress.secondsLeft));
    const hasProxyError = !isWorking && (proxy.alive === false || Boolean(proxy.lastError));
    const quality = hasProxyError ? "bad" : proxy.cooling ? "cold" : proxy.pingQuality || "good";
    const progressText = progress
      ? `${progress.message || "Đang áp dụng"}${progress.secondsLeft ? ` · còn ${progress.secondsLeft}s` : ""}`
      : "";
    const qualityText = isWorking ? "đang đổi" : hasProxyError ? "lỗi" : proxy.inUse ? "đang dùng" : quality === "cold" ? `nghỉ ${Math.ceil((proxy.coldSeconds || 0) / 60)}p` : quality === "warm" ? "ấm" : quality === "slow" ? "chậm" : "tốt";
    const useText = proxy.maxUse
      ? `lượt ${proxy.usageCount || 0}/${proxy.maxUse}`
      : `lượt ${proxy.usageCount || 0}`;
    return `
    <div class="proxy-mini-row ${quality === "bad" ? "bad" : isWorking || proxy.inUse ? "active" : quality === "cold" ? "cold" : quality === "warm" ? "warm" : ""}">
      <div class="proxy-mini-head">
        <strong>${escapeHtml(proxy.state)}</strong>
        <span>${qualityText} · ${proxy.ipinfoPingMs === null || proxy.ipinfoPingMs === undefined ? (proxy.pingMs === null || proxy.pingMs === undefined ? "-" : `tcp ${proxy.pingMs}ms`) : `${proxy.ipinfoPingMs}ms`}</span>
      </div>
      <code>${escapeHtml(proxy.raw || `${proxy.host}:${proxy.port}`)}</code>
      <div class="proxy-mini-meta">
        <span>IP: ${escapeHtml(proxy.exitIp || "-")}${proxy.ipinfoSource ? ` (${escapeHtml(proxy.ipinfoSource)})` : ""}</span>
        <span>TCP: ${proxy.pingMs === null || proxy.pingMs === undefined ? "-" : `${proxy.pingMs}ms`}</span>
        <span>Region: ${escapeHtml(proxy.region || "-")}</span>
        <span>Org: ${escapeHtml(proxy.org || "-")}</span>
      </div>
      ${(progressText || proxy.cooling || !proxy.exitIp || proxy.lastError) ? `<small class="proxy-mini-error">${escapeHtml(progressText || proxy.coldReason || proxy.lastError || "chưa có dữ liệu ipinfo, bấm Check ping sau khi reset backend")}</small>` : ""}
      <div class="proxy-mini-foot">
        <span>${proxy.inUse ? `đang dùng ${escapeHtml(proxy.assignedProfileId || "")}` : useText}</span>
        <span>${escapeHtml(proxy.lastError || formatAge(proxy.ageSeconds))}</span>
      </div>
    </div>
  `;
  }).join("");
}

function toggleStateProxyPanel() {
  const panel = $("stateProxyPanel");
  if (!panel) return;
  const collapsed = panel.classList.toggle("collapsed");
  if ($("toggleStateProxyPanelBtn")) {
    $("toggleStateProxyPanelBtn").textContent = collapsed ? "Mở rộng" : "Thu gọn";
  }
}

async function refreshStateProxyStatus() {
  try {
    const { data } = await api("/api/state-proxy/status");
    state.stateProxyStatus = data;
    renderStateProxyConfig(data.config || state.config || {});
  } catch (error) {
    if ($("stateProxySummary")) $("stateProxySummary").textContent = error.message;
  }
}

async function saveStateProxyConfig() {
  const { config, data } = await api("/api/state-proxy/save", {
    method: "POST",
    body: JSON.stringify(readProxyConfigForm())
  });
  state.config = config;
  state.stateProxyStatus = data;
  renderStateProxyConfig(config);
  setStatus("Đã lưu proxy theo bang.");
}

async function addStateProxyState() {
  const input = $("newStateProxyState");
  const value = String(input?.value || "").trim();
  if (!value) return;
  const { config, data } = await api("/api/state-proxy/add-state", {
    method: "POST",
    body: JSON.stringify({ ...readProxyConfigForm(), state: value })
  });
  if (input) input.value = "";
  state.config = config;
  state.stateProxyStatus = data;
  renderStateProxyConfig(config);
}

async function saveClipProxyAsns(asns) {
  state.config = { ...(state.config || {}), clipProxyAsns: normalizeClipProxyAsns(asns), clipProxyAsn: "" };
  await saveStateProxyConfig();
}

async function addClipProxyAsn() {
  const input = $("newClipProxyAsn");
  const asn = normalizeClipProxyAsn(input?.value);
  if (!asn) return;
  const asns = normalizeClipProxyAsns(state.config?.clipProxyAsns);
  if (!asns.includes(asn)) asns.push(asn);
  if (input) input.value = "";
  await saveClipProxyAsns(asns);
}

async function editClipProxyAsn(index) {
  const asns = normalizeClipProxyAsns(state.config?.clipProxyAsns);
  const current = asns[index] || "";
  const next = normalizeClipProxyAsn(prompt("Sửa ASN ClipProxy", current));
  if (!next) return;
  asns[index] = next;
  await saveClipProxyAsns(asns);
}

async function deleteClipProxyAsn(index) {
  const asns = normalizeClipProxyAsns(state.config?.clipProxyAsns);
  asns.splice(index, 1);
  await saveClipProxyAsns(asns);
}

async function checkStateProxyPool(options = {}) {
  if (state.stateProxyCheckRunning) return;
  state.stateProxyCheckRunning = true;
  try {
    if ($("stateProxySummary") && !options.silent) $("stateProxySummary").textContent = "Đang check ping các proxy đã có...";
    const { data } = await api("/api/state-proxy/check", {
      method: "POST",
      body: JSON.stringify(readProxyConfigForm())
    });
    state.stateProxyStatus = data.status;
    renderStateProxyConfig(data.status?.config || state.config || {});
    const proxyCount = Array.isArray(data.status?.proxies) ? data.status.proxies.length : 0;
    const checkedAttempts = Number(data.checkedAttempts || data.checked || 0);
    const removed = Number(data.removed || 0);
    const errorCount = Array.isArray(data.errors) ? data.errors.length : 0;
    if ($("stateProxySummary")) {
      $("stateProxySummary").textContent = data.status?.config?.stateProxyProvider === "nineproxy"
        ? data.errors?.[0] || (proxyCount
          ? `9Proxy local: đã kiểm tra ${proxyCount} proxy trong pool.`
          : "9Proxy local: chưa có proxy trong pool; proxy sẽ được lấy khi tool chạy tới profile.")
        : removed
        ? `Đã check ${checkedAttempts} proxy, xóa ${removed} proxy chết, còn ${proxyCount}.`
        : errorCount
          ? `Đã check ${checkedAttempts} proxy, còn ${proxyCount}, ${errorCount} lỗi.`
          : `Đã check ${proxyCount} proxy đã có.`;
    }
  } finally {
    state.stateProxyCheckRunning = false;
  }
}

async function createNineProxyConnections() {
  await checkStateProxyPool();
}

async function applyStateProxyNow() {
  if (state.stateProxyApplyRunning) return;
  state.stateProxyApplyRunning = true;
  const button = $("applyStateProxyBtn");
  if (button) {
    button.disabled = true;
    button.textContent = "Đang áp dụng...";
  }
  const applyRefreshTimer = setInterval(() => {
    refreshStateProxyStatus().catch(() => {});
  }, 2500);
  const currentProxy = state.stateProxyStatus?.proxies?.[0] || {};
  const wantedState = String($("proxyPanelStateOverride")?.value || currentProxy.state || $("newStateProxyState")?.value || state.config?.stateProxyStates?.[0] || "").trim();
  if ($("stateProxySummary")) $("stateProxySummary").textContent = "Đang áp dụng ProxyPanel theo bang/nhà mạng đã chọn...";
  try {
    const { config, data } = await api("/api/state-proxy/apply", {
      method: "POST",
      body: JSON.stringify({ ...readProxyConfigForm(), state: wantedState })
    });
    state.config = config;
    state.stateProxyStatus = data.status;
    renderStateProxyConfig(data.status?.config || config);
    await refreshStateProxyStatus();
    const proxy = state.stateProxyStatus?.proxies?.[0] || data.status?.proxies?.[0] || {};
    if ($("stateProxySummary")) {
      $("stateProxySummary").textContent = proxy.exitIp
        ? `Đã áp dụng ${proxy.region || wantedState}: ${proxy.exitIp} · ${proxy.org || ""}`
        : "Đã áp dụng ProxyPanel.";
    }
  } finally {
    clearInterval(applyRefreshTimer);
    state.stateProxyApplyRunning = false;
    if (button) {
      button.disabled = false;
      button.textContent = "Áp dụng ngay";
    }
  }
}

function scheduleStateProxyRealtime() {
  if (state.stateProxyStatusTimer) clearInterval(state.stateProxyStatusTimer);
  if (state.stateProxyCheckTimer) clearInterval(state.stateProxyCheckTimer);
  state.stateProxyStatusTimer = setInterval(() => {
    refreshStateProxyStatus().catch((error) => {
      if ($("stateProxySummary")) $("stateProxySummary").textContent = error.message;
    });
  }, 3000);
  state.stateProxyCheckTimer = setInterval(() => {
    if (!$('stateProxyEnabled')?.checked) return;
    checkStateProxyPool({ silent: true }).catch((error) => {
      if ($("stateProxySummary")) $("stateProxySummary").textContent = error.message;
    });
  }, 10000);
}

function renderProxyRows() {
  if (!$("proxyRows")) return;
  const profiles = proxyProfiles();
  $("proxyTotal").textContent = profiles.length;
  $("proxySelected").textContent = state.selectedProxyIds.size;
  updateSelectionSummary("proxySelectionSummary", "clearProxySelectionBtn", state.selectedProxyIds.size);
  const rows = $("proxyRows");
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="6" class="empty">Không có profile phù hợp.</td></tr>`;
    return;
  }
  rows.innerHTML = "";
  for (const profile of profiles) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input class="proxy-row-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedProxyIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td>${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(sheetValue(profile, "bang") || sheetValue(profile, "proxy") || "")}</td>
      <td>${escapeHtml(profile.folderName)}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".proxy-row-check").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedProxyIds.add(checkbox.dataset.id);
      else state.selectedProxyIds.delete(checkbox.dataset.id);
      renderProxyRows();
    });
  });
  const selectAll = $("selectAllProxyRows");
  if (selectAll) {
    const selectedCount = profiles.filter((profile) => state.selectedProxyIds.has(profile.id)).length;
    selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
    selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
  }
  renderProxyStatus();
}

async function refreshProxyStatus() {
  try {
    const { data } = await api("/api/proxy-tool/status");
    state.proxyStatus = data;
    renderProxyStatus();
  } catch (error) {
    if ($("proxyStatusText")) $("proxyStatusText").textContent = error.message;
  }
}

async function checkProxyPorts() {
  try {
    if ($("proxyStatusText")) $("proxyStatusText").textContent = "Đang check online/ping các port...";
    const { data } = await api("/api/proxy-tool/check", {
      method: "POST",
      body: JSON.stringify(readProxyConfigForm())
    });
    state.proxyStatus = data;
    renderProxyStatus();
    if ($("proxyStatusText")) $("proxyStatusText").textContent = "Đã check xong proxy pool.";
  } catch (error) {
    if ($("proxyStatusText")) $("proxyStatusText").textContent = error.message;
  }
}

async function prepareProxyPorts() {
  try {
    if ($("proxyStatusText")) $("proxyStatusText").textContent = "Đang lấy IP mới cho proxy pool...";
    const { data } = await api("/api/proxy-tool/prepare", {
      method: "POST",
      body: JSON.stringify({
        ...readProxyConfigForm(),
        count: Number($("nineProxyPortCount")?.value || 10)
      })
    });
    state.proxyStatus = data.status;
    renderProxyStatus();
    if ($("proxyStatusText")) $("proxyStatusText").textContent = `Đã chuẩn bị ${data.slots?.length || 0} port.`;
  } catch (error) {
    if ($("proxyStatusText")) $("proxyStatusText").textContent = error.message;
  }
}

async function assignProxyToSelected() {
  const profileIds = [...state.selectedProxyIds];
  if (!profileIds.length) {
    if ($("proxyStatusText")) $("proxyStatusText").textContent = "Chưa chọn profile để gán proxy.";
    return;
  }
  try {
    $("assignProxyBtn").disabled = true;
    if ($("proxyStatusText")) $("proxyStatusText").textContent = `Đang gán proxy cho ${profileIds.length} profile...`;
    const { data } = await api("/api/proxy-tool/assign", {
      method: "POST",
      body: JSON.stringify({
        ...readProxyConfigForm(),
        profileIds
      })
    });
    state.proxyStatus = data.status;
    renderProxyStatus();
    if ($("proxyStatusText")) $("proxyStatusText").textContent = [
      `Đã gán proxy cho ${data.assigned} profile.`,
      ...(data.warnings || [])
    ].join(" ");
    await refreshHide({ silent: true });
  } catch (error) {
    if ($("proxyStatusText")) $("proxyStatusText").textContent = error.message;
  } finally {
    $("assignProxyBtn").disabled = false;
  }
}

function renderPasswordRows() {
  if (!$("passwordRows")) return;
  const all = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  const profiles = passwordProfiles();
  $("passwordTotal").textContent = all.length;
  $("passwordBlank").textContent = all.filter((profile) => passwordMissing(profile)).length;
  $("passwordFilled").textContent = all.filter((profile) => !passwordMissing(profile)).length;
  $("passwordVisible").textContent = profiles.length;
  updateSelectionSummary("passwordSelectionSummary", "clearPasswordSelectionBtn", state.selectedPasswordIds.size);
  const folderName = state.selectedFolderId === "all"
    ? "Tất cả folder"
    : state.folders.find((folder) => folder.id === state.selectedFolderId)?.name || "Folder hiện tại";
  $("passwordStatusText").textContent = `Đang xem ${folderName}. Tool chỉ điền dòng đang trống mật khẩu.`;
  const rows = $("passwordRows");
  const pageProfiles=pageProfileTable(profiles,rows,renderPasswordRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="8" class="empty">Không có profile phù hợp.</td></tr>`;
    updatePasswordSelectAllState();
    return;
  }
  rows.innerHTML = "";
  for (const profile of pageProfiles) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input class="password-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedPasswordIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(sheetValue(profile, "mật khẩu", "mat khau"))}</td>
      <td>${escapeHtml(sheetValue(profile, "2fa"))}</td>
      <td>${escapeHtml(sheetValue(profile, "cookie"))}</td>
      <td>${escapeHtml(profile.folderName)}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".password-check").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedPasswordIds.add(checkbox.dataset.id);
      else state.selectedPasswordIds.delete(checkbox.dataset.id);
      updatePasswordSelectAllState();
    });
  });
  updatePasswordSelectAllState();
}

function updatePasswordSelectAllState() {
  const selectAll = $("selectAllPasswordRows");
  if (!selectAll) return;
  const profiles = passwordProfiles();
  const selectedCount = profiles.filter((profile) => state.selectedPasswordIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
  selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
}

async function startFillPasswords(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "passwordRows");
  if (!profileIds.length) {
    $("passwordStatusText").textContent = "Bạn cần chọn ít nhất một profile để điền dữ liệu.";
    return;
  }
  try {
    $("runPasswordSelectedBtn").disabled = true;
    $("runPasswordFolderBtn").disabled = true;
    $("runPasswordTodoBtn").disabled = true;
    await saveConfig();
    const { data } = await api("/api/tools/dien-mat-khau", {
      method: "POST",
      body: JSON.stringify({
        profileIds,
        sourceSpreadsheetId: $("credentialSourceSpreadsheetId")?.value || ""
      })
    });
    primeToolProgress(profileIds, "bắt đầu: đối chiếu UID", "passwords");
    $("passwordStatusText").textContent = `Đã bắt đầu điền dữ liệu ${data.started} profile từ sheet nguồn ${data.sourceSheetTitle || ""}.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("passwordStatusText").textContent = error.message;
  } finally {
    $("runPasswordSelectedBtn").disabled = false;
    $("runPasswordFolderBtn").disabled = false;
    $("runPasswordTodoBtn").disabled = false;
  }
}

function setActiveModule(moduleName) {
  state.activeModule = moduleName;
  document.querySelectorAll(".module-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.module === moduleName);
  });
  $("profileModule").classList.toggle("hidden", moduleName !== "profiles");
  $("notificationModule").classList.toggle("hidden", moduleName !== "notifications");
  $("checkOrderModule").classList.toggle("hidden", moduleName !== "checkorder");
  $("linkOrderModule")?.classList.toggle("hidden", moduleName !== "linkorder");
  $("fullModule").classList.toggle("hidden", moduleName !== "full");
  $("loginModule")?.classList.toggle("hidden", moduleName !== "login");
  $("changeBankModule")?.classList.toggle("hidden", moduleName !== "changebank");
  $("changeBankModule")?.classList.toggle("active", moduleName === "changebank");
  $("postModule").classList.toggle("hidden", moduleName !== "post");
  $("post4vModule")?.classList.toggle("hidden", moduleName !== "post4v");
  $("interactionModule").classList.toggle("hidden", moduleName !== "interaction");
  $("pageModule").classList.toggle("hidden", moduleName !== "pages");
  $("avatarModule").classList.toggle("hidden", moduleName !== "avatar");
  $("passwordModule").classList.toggle("hidden", moduleName !== "passwords");
  $("stateFillModule")?.classList.toggle("hidden",moduleName!=="states");
  $("stateFillModule")?.classList.toggle("active",moduleName==="states");
  $("proxyModule").classList.toggle("hidden", moduleName !== "proxy");
  $("logsModule").classList.toggle("hidden", moduleName !== "logs");
  $("profileModule").classList.toggle("active", moduleName === "profiles");
  $("notificationModule").classList.toggle("active", moduleName === "notifications");
  $("checkOrderModule").classList.toggle("active", moduleName === "checkorder");
  $("linkOrderModule")?.classList.toggle("active", moduleName === "linkorder");
  $("fullModule").classList.toggle("active", moduleName === "full");
  $("loginModule")?.classList.toggle("active", moduleName === "login");
  $("postModule").classList.toggle("active", moduleName === "post");
  $("post4vModule")?.classList.toggle("active", moduleName === "post4v");
  $("interactionModule").classList.toggle("active", moduleName === "interaction");
  $("pageModule").classList.toggle("active", moduleName === "pages");
  $("avatarModule").classList.toggle("active", moduleName === "avatar");
  $("passwordModule").classList.toggle("active", moduleName === "passwords");
  $("proxyModule").classList.toggle("active", moduleName === "proxy");
  $("logsModule").classList.toggle("active", moduleName === "logs");
  render();
  if(state.lastToolStatus)renderToolProgress(state.lastToolStatus);
  renderLogs();
  if (moduleName === "proxy") refreshProxyStatus();
  if (moduleName === "logs") refreshToolStatus();
}

function updateSelectAllState() {
  const selectAll = $("selectAllRows");
  if (!selectAll) return;
  const profiles = visibleProfiles();
  const selectedCount = profiles.filter((profile) => state.selectedIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
  selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
}

function renderDuplicateStats() {
  const box = $("duplicateStats");
  const list = $("duplicateList");
  const details = state.duplicates.details || [];
  $("duplicateTotal").textContent = details.length;
  if (!details.length) {
    box.classList.add("hidden");
    list.innerHTML = "";
    return;
  }

  box.classList.remove("hidden");
  list.innerHTML = "";
  for (const item of details.slice(0, 80)) {
    const row = document.createElement("div");
    row.className = "duplicate-item";
    const folders = item.folders
      .map((folder) => `${folder.folderName}: ${folder.count}`)
      .join(", ");
    row.innerHTML = `
      <strong>${escapeHtml(item.uid)}</strong>
      <span>${item.count} profile</span>
      <span class="duplicate-folders">${escapeHtml(folders)}</span>
    `;
    list.appendChild(row);
  }
}

function makeSignature(data) {
  return JSON.stringify({
    folders: data.folders.map((folder) => [folder.id, folder.name]),
    profiles: data.profiles.map((profile) => [
      profile.id,
      profile.name,
      profile.uid,
      profile.folderId,
      profile.status,
      profile.sheetData?.Tool,
      sheetValue(profile, "trạng thái", "trang thai"),
      sheetValue(profile, "số vạch", "so vach"),
      sheetValue(profile, "chi tiết", "chi tiet"),
      sheetValue(profile, "mật khẩu", "mat khau"),
      sheetValue(profile, "2fa"),
      sheetValue(profile, "cookie")
    ]),
    duplicates: data.duplicates
  });
}

async function refreshHide({ silent = false, syncOnChange = false } = {}) {
  if (state.isLoading) return;
  state.isLoading = true;
  if (!silent) toggleBusy(true);
  try {
    updateEngineUi();
    if (!silent) setStatus(`Đang tải group/profile từ ${currentEngineLabel()}...`);
    const { data } = await api("/api/preview");
    const signature = makeSignature(data);
    const changed = signature !== state.lastSignature;
    state.currentHideAccount = data.hideAccount || null;
    state.currentSpreadsheetId = data.spreadsheetId || "";
    if (state.currentHideAccount?.id && state.currentSpreadsheetId && state.config) {
      state.config.accountSheets = {
        ...(state.config.accountSheets || {}),
        [state.currentHideAccount.id]: state.currentSpreadsheetId
      };
      if (!state.config.spreadsheetIds?.includes(state.currentSpreadsheetId)) {
        state.config.spreadsheetIds = [...(state.config.spreadsheetIds || []), state.currentSpreadsheetId];
      }
    }
    state.folders = data.folders;
    state.profiles = data.profiles;
    state.profileUidById=new Map(state.profiles.map(profile=>[String(profile.id),profile.uid]));
    state.duplicates = data.duplicates || { duplicateUids: [], duplicateProfileIds: [], details: [] };
    state.lastSignature = signature;
    if (!silent) render();
    else if(changed)renderPassiveUpdate();
    renderSpreadsheetList();
    if (!silent || changed) {
      const duplicateText = state.duplicates.duplicateUids.length ? `, ${state.duplicates.duplicateUids.length} UID trùng` : "";
      setStatus(`Đã cập nhật ${data.totals.profiles} profile từ ${data.totals.folders} ${currentEngineKey() === "hide" ? "folder" : "group"}${duplicateText}.`);
    }
  } catch (error) {
    if (!silent) setStatus(error.message, true);
  } finally {
    state.isLoading = false;
    if (!silent) toggleBusy(false);
  }
}

function getHideRefreshIntervalMs() {
  const configuredSeconds = Math.max(Number(state.config?.autoRefreshSeconds || 2), 1);
  const profileCount = state.profiles.length;
  if (document.hidden) return Math.max(configuredSeconds, 10) * 1000;
  if (profileCount >= 1000) return Math.max(configuredSeconds, 8) * 1000;
  if (profileCount >= 500) return Math.max(configuredSeconds, 5) * 1000;
  if (state.activeModule !== "profiles") return Math.max(configuredSeconds, 4) * 1000;
  return configuredSeconds * 1000;
}

function scheduleHideRefresh() {
  if (state.hideRefreshTimer) window.clearTimeout(state.hideRefreshTimer);
  state.hideRefreshTimer = window.setTimeout(async () => {
    try {
      await refreshHide({ silent: true });
    } finally {
      scheduleHideRefresh();
    }
  }, getHideRefreshIntervalMs());
}

function canAutoSync() {
  const intervalMs = Math.max(Number(state.config?.autoSyncSeconds || 30), 10) * 1000;
  return Boolean(
    (state.config?.spreadsheetIds || []).length &&
      state.config?.credentialsPath &&
      !state.isSyncing &&
      Date.now() - state.lastAutoSyncAt >= intervalMs
  );
}

async function syncSheet({ silent = false } = {}) {
  if (state.isSyncing) return;
  state.isSyncing = true;
  if (!silent) toggleBusy(true);
  try {
    if (!silent) setStatus(`Đang cập nhật ${currentEngineLabel()} vào Google Sheet...`);
    const { data } = await api("/api/sync", { method: "POST", body: "{}" });
    state.lastAutoSyncAt = Date.now();
    setStatus(`Cập nhật ${currentEngineLabel()} -> Sheet xong: ${data.updated} profile, chuyển rác ${data.movedToTrash} dòng, UID trùng ${data.duplicateUids}.`);
    if (!silent) await refreshHide({ silent: true });
  } catch (error) {
    if (!silent) setStatus(error.message, true);
  } finally {
    state.isSyncing = false;
    if (!silent) toggleBusy(false);
  }
}

async function reloadSheetCache() {
  if (state.isSyncing) return;
  state.isSyncing = true;
  toggleBusy(true);
  try {
    setStatus("Đang nạp lại cache Sheet từ Google Sheets...");
    const { data } = await api("/api/sheet-cache/refresh", { method: "POST", body: "{}" });
    state.lastAutoSyncAt = Date.now();
    await refreshHide({ silent: true });
    const loadedAt = data.loadedAt ? new Date(data.loadedAt).toLocaleTimeString("vi-VN") : "";
    setStatus(`Đã nạp lại cache Sheet: ${data.rowCount} dòng / ${data.sheetCount} trang, thêm ${data.added}, bỏ ${data.removed}, cập nhật ${data.mergedQueuedRows || 0} dòng đang chờ${loadedAt ? ` lúc ${loadedAt}` : ""}.`);
  } catch (error) {
    setStatus(error.message || "Không nạp lại được cache Sheet.", true);
  } finally {
    state.isSyncing = false;
    toggleBusy(false);
  }
}

async function toggleProfile(profileId, action, button) {
  const oldText = button.textContent;
  button.disabled = true;
  button.textContent = "...";
  try {
    const endpoint = action === "stop" ? "stop" : "run";
    const { data } = await api(`/api/${endpoint}/${encodeURIComponent(profileId)}`, { method: "POST", body: "{}" });
    const port = data?.port || data?.data?.port || "";
    setStatus(
      endpoint === "run"
        ? port
          ? `Đã chạy profile ${profileId}, port ${port}.`
          : `Đã gửi lệnh chạy profile ${profileId}.`
        : `Đã dừng profile ${profileId}.`
    );
    updateProfileStatus(profileId, endpoint === "run");
    window.setTimeout(() => refreshHide({ silent: true }), 1500);
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    button.disabled = false;
    button.textContent = oldText;
  }
}

function updateProfileStatus(profileId, isRunning) {
  state.profiles = state.profiles.map((profile) => {
    if (profile.id !== profileId) return profile;
    return {
      ...profile,
      isRunning,
      status: isRunning ? "running" : "ready"
    };
  });
  render();
}

function sheetValue(profile, ...keys) {
  const data = profile?.sheetData || {};
  for (const key of keys) {
    if (data[key] !== undefined && data[key] !== null) return data[key];
  }
  return "";
}

function toggleBusy(isBusy) {
  $("refreshBtn").disabled = isBusy;
  $("syncBtn").disabled = isBusy;
  if ($("reloadSheetCacheBtn")) $("reloadSheetCacheBtn").disabled = isBusy;
  $("saveConfig").disabled = isBusy;
  if ($("saveFullConfig")) $("saveFullConfig").disabled = isBusy;
}

function isNotificationDone(profile) {
  const value = String(profile.sheetData?.Tool || "").trim().toLowerCase();
  return Boolean(value);
}

function notificationResultKind(profile) {
  const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim().toLowerCase();
  const detail = String(sheetValue(profile, "chi tiết", "chi tiet") || "").trim().toLowerCase();
  if (status === "loi") return "loi";
  if (detail.includes("pause")) return "pause";
  if (detail.includes("order")) return "order";
  return isNotificationDone(profile) ? "ok" : "all";
}

function notificationProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  if (state.notificationProgressFilter === "todo") {
    profiles = profiles.filter((profile) => !isNotificationDone(profile));
  } else if (state.notificationProgressFilter === "done") {
    profiles = profiles.filter((profile) => isNotificationDone(profile));
  }
  if (state.notificationResultFilter !== "all") {
    profiles = profiles.filter((profile) => notificationResultKind(profile) === state.notificationResultFilter);
  }
  profiles = profiles.filter((profile) => matchesProfileFilters(profile, state.notificationSearchQuery, state.notificationBulkSearchQuery));
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return orderProfilesByPastedTerms(profiles, state.notificationSearchQuery, state.notificationBulkSearchQuery);
}

function renderNotificationRows() {
  if (!$("notificationRows")) return;
  const all = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  const folderName = state.selectedFolderId === "all"
    ? "Tất cả folder"
    : state.folders.find((folder) => folder.id === state.selectedFolderId)?.name || "Folder đang chọn";
  if (!toolRuntimeIsVisible()) {
    $("notificationStatusText").textContent = `Đang xem: ${folderName}.`;
  }
  $("ntfTotal").textContent = all.length;
  $("ntfTodo").textContent = all.filter((profile) => !isNotificationDone(profile)).length;
  $("ntfDone").textContent = all.filter((profile) => isNotificationDone(profile)).length;
  $("ntfError").textContent = all.filter((profile) => String(sheetValue(profile, "trạng thái", "trang thai") || "").trim().toLowerCase() === "loi").length;

  const profiles = notificationProfiles();
  $("ntfVisible").textContent = profiles.length;
  updateSelectionSummary("notificationSelectionSummary", "clearNotificationSelectionBtn", state.selectedNotificationIds.size);
  const rows = $("notificationRows");
  const pageProfiles=pageProfileTable(profiles,rows,renderNotificationRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="8" class="empty">Không có profile phù hợp.</td></tr>`;
    updateNotificationSelectAllState();
    return;
  }
  rows.innerHTML = "";
  for (const profile of pageProfiles) {
    const tr = document.createElement("tr");
    const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim();
    if (status.toLowerCase() === "loi") tr.classList.add("duplicate-row");
    tr.innerHTML = `
      <td><input class="notification-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedNotificationIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(profile.sheetData?.Tool || "")}</td>
      <td>${escapeHtml(status)}</td>
      <td>${escapeHtml(sheetValue(profile, "chi tiết", "chi tiet"))}</td>
      <td>${escapeHtml(profile.folderName)}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".notification-check").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedNotificationIds.add(checkbox.dataset.id);
      else state.selectedNotificationIds.delete(checkbox.dataset.id);
      updateNotificationSelectAllState();
    });
  });
  updateNotificationSelectAllState();
}

function toolRuntimeIsVisible() {
  return !$("toolProgressPanel")?.classList.contains("hidden");
}

function updateNotificationSelectAllState() {
  const selectAll = $("selectAllNotificationRows");
  if (!selectAll) return;
  const profiles = notificationProfiles();
  const selectedCount = profiles.filter((profile) => state.selectedNotificationIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
  selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
}

async function startCheckNotifications(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "notificationRows");
  if (!profileIds.length) {
    $("notificationStatusText").textContent = "Bạn cần chọn ít nhất một profile để chạy.";
    return;
  }
  try {
    $("runNotificationSelectedBtn").disabled = true;
    $("runNotificationTodoBtn").disabled = true;
    await saveConfig();
    const concurrency = Math.max(1, Math.min(4, Number($("checkConcurrency")?.value || 4)));
    const { data } = await api("/api/tools/check-notifications", {
      method: "POST",
      body: JSON.stringify({ profileIds, concurrency })
    });
    primeToolProgress(profileIds, "bắt đầu: kiểm tra thông báo", "notifications");
    $("notificationStatusText").textContent = `Đã bắt đầu xem thông báo ${data.started} profile với ${data.concurrency || 1} luồng.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("notificationStatusText").textContent = error.message;
  } finally {
    $("runNotificationSelectedBtn").disabled = false;
    $("runNotificationTodoBtn").disabled = false;
  }
}

function checkOrderProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  profiles = profiles.filter((profile) => matchesProfileFilters(profile, state.checkOrderSearchQuery, state.checkOrderBulkSearchQuery));
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return orderProfilesByPastedTerms(profiles, state.checkOrderSearchQuery, state.checkOrderBulkSearchQuery);
}

function renderCheckOrderRows() {
  if (!$("checkOrderRows")) return;
  const all = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  const profiles = checkOrderProfiles();
  $("checkOrderTotal").textContent = all.length;
  $("checkOrderSelected").textContent = state.selectedCheckOrderIds.size;
  $("checkOrderVisible").textContent = profiles.length;
  updateSelectionSummary("checkOrderSelectionSummary", "clearCheckOrderSelectionBtn", state.selectedCheckOrderIds.size);
  const folderName = state.selectedFolderId === "all"
    ? "Tất cả folder"
    : state.folders.find((folder) => folder.id === state.selectedFolderId)?.name || "Folder hiện tại";
  if ($("checkOrderStatusText") && !state.checkOrderBatchIds.length) $("checkOrderStatusText").textContent = `Đang xem ${folderName}.`;
  const rows = $("checkOrderRows");
  const pageProfiles=pageProfileTable(profiles,rows,renderCheckOrderRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="6" class="empty">Không có profile phù hợp.</td></tr>`;
    updateCheckOrderSelectAllState();
    return;
  }
  rows.innerHTML = "";
  for (const profile of pageProfiles) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input class="check-order-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedCheckOrderIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(profile.folderName)}</td>
      <td>${escapeHtml(sheetValue(profile, "trạng thái", "trang thai"))}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".check-order-check").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedCheckOrderIds.add(checkbox.dataset.id);
      else state.selectedCheckOrderIds.delete(checkbox.dataset.id);
      updateCheckOrderSelectAllState();
    });
  });
  updateCheckOrderSelectAllState();
}

function updateCheckOrderSelectAllState() {
  const selectAll = $("selectAllCheckOrderRows");
  if (!selectAll) return;
  const profiles = checkOrderProfiles();
  const selectedCount = profiles.filter((profile) => state.selectedCheckOrderIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
  selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
  if ($("checkOrderSelected")) $("checkOrderSelected").textContent = state.selectedCheckOrderIds.size;
}

async function startCheckOrder(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "checkOrderRows");
  if (!profileIds.length) {
    $("checkOrderStatusText").textContent = "Bạn cần chọn ít nhất một profile để chạy.";
    return;
  }
  try {
    $("runCheckOrderSelectedBtn").disabled = true;
    $("runCheckOrderFolderBtn").disabled = true;
    await saveConfig();
    const concurrency = Math.max(1, Math.min(4, Number($("checkOrderConcurrency")?.value || 1)));
    const { data } = await api("/api/tools/check-order", {
      method: "POST",
      body: JSON.stringify({
        profileIds,
        concurrency,
        checkOrderSpreadsheetId: $("checkOrderSpreadsheetId")?.value || "",
        checkOrderSheetName: $("checkOrderSheetName")?.value || "check order"
      })
    });
    state.checkOrderBatchIds = [...profileIds];
    primeToolProgress(profileIds, "bắt đầu: check order", "checkorder");
    $("checkOrderStatusText").textContent = `Đã bắt đầu check order ${data.started} profile với ${data.concurrency || 1} luồng.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("checkOrderStatusText").textContent = error.message;
  } finally {
    $("runCheckOrderSelectedBtn").disabled = false;
    $("runCheckOrderFolderBtn").disabled = false;
  }
}

function extraLinkCheckNickIds() {
  return Array.from(document.querySelectorAll("[data-link-check-nick]")).map((input) => input.value.trim()).filter(Boolean);
}
function addLinkCheckNick(value = "") {
  const row = document.createElement("div");
  const input = document.createElement("input");
  input.dataset.linkCheckNick = "1";
  input.placeholder = "ID GPM/HideMyAcc nick check";
  input.setAttribute("aria-label", "ID nick check bổ sung");
  input.value = value;
  const remove = document.createElement("button");
  remove.type = "button"; remove.textContent = "Xóa nick";
  remove.addEventListener("click", () => row.remove());
  row.append(input, remove); $("linkCheckExtraNicks")?.append(row);
  return input;
}
$("addLinkCheckNick")?.addEventListener("click", () => addLinkCheckNick().focus());

async function startLinkOrder() {
  const nick1 = $("marketplaceCheckNick1Id")?.value.trim() || "";
  const nick2 = $("marketplaceCheckNick2Id")?.value.trim() || "";
  const marketplaceCheckSheetLinks = currentMarketplaceSheetLinks();
  const extraNicks = extraLinkCheckNickIds();
  if (!nick1 && !nick2 && !extraNicks.length) {
    $("linkOrderStatusText").textContent = "Bạn cần nhập ít nhất một ID profile để check.";
    return;
  }
  if (!marketplaceCheckSheetLinks.length) {
    $("linkOrderStatusText").textContent = "Bạn cần thêm ít nhất một link Sheet.";
    return;
  }
  try {
    $("runLinkOrderBtn").disabled = true;
    await saveConfig();
    const body = {
      marketplaceCheckSpreadsheetId: marketplaceCheckSheetLinks[0] || "",
      marketplaceCheckSpreadsheetIds: marketplaceCheckSheetLinks,
      marketplaceCheckSheetName: $("marketplaceCheckSheetName")?.value || "",
      marketplaceCheckNick1Id: nick1,
      marketplaceCheckNick2Id: nick2,
      marketplaceCheckExtraNickIds: extraNicks,
      marketplaceCheckTabsPerNick: Math.max(1, Math.min(20, Number($("marketplaceCheckTabsPerNick")?.value || 1))),
      marketplaceCheckZoomPercent: Math.max(25, Math.min(200, Number($("marketplaceCheckZoomPercent")?.value || 50))),
      marketplaceCheckTimeoutMs: Math.max(10000, Math.min(240000, Number($("marketplaceCheckTimeoutMs")?.value || 30000)))
    };
    const { data, config } = await api("/api/tools/check-link-order", {
      method: "POST",
      body: JSON.stringify(body)
    });
    state.config = config || state.config;
    state.linkOrderBatchIds = data.profileIds || [nick1, nick2, ...extraNicks].filter(Boolean);
    primeToolProgress(state.linkOrderBatchIds, "bắt đầu: check link order", "linkorder");
    $("linkOrderStatusText").textContent = `Đã bắt đầu ${data.started} nick × ${data.tabsPerNick || body.marketplaceCheckTabsPerNick} trang = ${data.windows || data.started * body.marketplaceCheckTabsPerNick} cửa sổ ${data.providerLabel || currentEngineLabel()}, tự chia đều màn hình. Cửa sổ rảnh sẽ nhận link tiếp theo; ${data.sheets || 1} Sheet chạy tuần tự.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("linkOrderStatusText").textContent = error.message;
  } finally {
    $("runLinkOrderBtn").disabled = false;
  }
}

function isFullDone(profile) {
  return String(profile.sheetData?.Tool || "").trim().toLowerCase().includes("full");
}

function fullResultKind(profile) {
  const status = String(sheetValue(profile, "trạng thái", "trang thai")).trim().toLowerCase();
  const bar = String(sheetValue(profile, "số vạch", "so vach")).trim().toLowerCase();
  const detail = String(sheetValue(profile, "chi tiết", "chi tiet")).trim().toLowerCase();
  if (status === "loi") return "loi";
  if (bar === "2v" || detail === "2v") return "2v";
  if (bar === "4v" || detail === "4v") return "4v";
  if (bar === "3v" || detail.includes("submit")) return "3v";
  return isFullDone(profile) ? "ok" : "all";
}

function fullProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  if (state.fullProgressFilter === "todo") {
    profiles = profiles.filter((profile) => !isFullDone(profile));
  } else if (state.fullProgressFilter === "done") {
    profiles = profiles.filter((profile) => isFullDone(profile));
  }
  if (state.fullResultFilter !== "all") {
    profiles = profiles.filter((profile) => fullResultKind(profile) === state.fullResultFilter);
  }
  profiles = profiles.filter((profile) => matchesProfileFilters(profile, state.fullSearchQuery, state.fullBulkSearchQuery));
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return orderProfilesByPastedTerms(profiles, state.fullSearchQuery, state.fullBulkSearchQuery);
}

function renderFullRows() {
  if (!$("fullRows")) return;
  const all = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  const folderName = state.selectedFolderId === "all"
    ? "Tất cả folder"
    : state.folders.find((folder) => folder.id === state.selectedFolderId)?.name || "Folder đang chọn";
  if (!toolRuntimeIsVisible()) $("fullStatusText").textContent = `Đang xem: ${folderName}.`;
  $("fullTotal").textContent = all.length;
  $("fullTodo").textContent = all.filter((profile) => !isFullDone(profile)).length;
  $("fullDone").textContent = all.filter((profile) => isFullDone(profile)).length;
  $("fullError").textContent = all.filter((profile) => String(sheetValue(profile, "trạng thái", "trang thai")).trim().toLowerCase() === "loi").length;

  const profiles = fullProfiles();
  $("fullVisible").textContent = profiles.length;
  updateSelectionSummary("fullSelectionSummary", "clearFullSelectionBtn", state.selectedFullIds.size);
  const rows = $("fullRows");
  const pageProfiles=pageProfileTable(profiles,rows,renderFullRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="9" class="empty">Không có profile phù hợp.</td></tr>`;
    updateFullSelectAllState();
    return;
  }
  rows.innerHTML = "";
  for (const profile of pageProfiles) {
    const tr = document.createElement("tr");
    const status = String(sheetValue(profile, "trạng thái", "trang thai")).trim();
    if (status.toLowerCase() === "loi") tr.classList.add("duplicate-row");
    tr.innerHTML = `
      <td><input class="full-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedFullIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(profile.sheetData?.Tool || "")}</td>
      <td>${escapeHtml(status)}</td>
      <td>${escapeHtml(sheetValue(profile, "số vạch", "so vach"))}</td>
      <td>${escapeHtml(sheetValue(profile, "chi tiết", "chi tiet"))}</td>
      <td>${escapeHtml(profile.folderName)}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".full-check").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedFullIds.add(checkbox.dataset.id);
      else state.selectedFullIds.delete(checkbox.dataset.id);
      updateFullSelectAllState();
    });
  });
  updateFullSelectAllState();
}

function updateFullSelectAllState() {
  const selectAll = $("selectAllFullRows");
  if (!selectAll) return;
  const profiles = fullProfiles();
  const selectedCount = profiles.filter((profile) => state.selectedFullIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
  selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
}

async function startLamFull(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "fullRows");
  if (!profileIds.length) {
    $("fullStatusText").textContent = "Bạn cần chọn ít nhất một profile để chạy.";
    return;
  }
  try {
    $("runFullSelectedBtn").disabled = true;
    $("runFullTodoBtn").disabled = true;
    const fullPostEnabled = $("fullPostEnabled").checked;
    const authorized = $("fullPostAuthorized").checked;
    if (fullPostEnabled && !authorized) throw new Error("Cần xác nhận quyền liên kết bank.");
    if (fullPostEnabled) $("fullPostAuthorized").checked = false;
    await saveConfig();
    const concurrency = Math.max(1, Math.min(4, Number($("fullConcurrency")?.value || 4)));
    const { data } = await api("/api/tools/lam-full", {
      method: "POST",
      body: JSON.stringify({
        profileIds,
        concurrency,
        fullPostEnabled, authorized,
        fullUnknownRetryCount: Math.max(0, Math.min(3, Number($("fullUnknownRetryCount")?.value || 0)))
      })
    });
    primeToolProgress(profileIds, "bắt đầu: lấy seller info", "full");
    $("fullStatusText").textContent = `Đã bắt đầu làm full ${data.started} profile với ${data.concurrency || 1} luồng.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("fullStatusText").textContent = error.message;
  } finally {
    $("runFullSelectedBtn").disabled = false;
    $("runFullTodoBtn").disabled = false;
  }
}

function isLoginDone(profile) {
  return String(profile.sheetData?.Tool || "").trim().toLowerCase().includes("tool login");
}

function loginProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  profiles = profiles.filter((profile) => matchesProfileFilters(profile, state.loginSearchQuery, state.loginBulkSearchQuery));
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return orderProfilesByPastedTerms(profiles, state.loginSearchQuery, state.loginBulkSearchQuery);
}

function renderLoginRows() {
  if (!$("loginRows")) return;
  const all = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  if (!toolRuntimeIsVisible()) $("loginStatusText").textContent = "Chọn profile rồi chạy Tool Login.";
  $("loginTotal").textContent = all.length;
  $("loginDone").textContent = all.filter((profile) => isLoginDone(profile)).length;
  $("loginError").textContent = all.filter((profile) => String(sheetValue(profile, "trạng thái", "trang thai")).trim().toLowerCase() === "loi").length;
  const profiles = loginProfiles();
  $("loginVisible").textContent = profiles.length;
  updateSelectionSummary("loginSelectionSummary", "clearLoginSelectionBtn", state.selectedLoginIds.size);
  const rows = $("loginRows");
  const pageProfiles=pageProfileTable(profiles,rows,renderLoginRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="9" class="empty">Không có profile phù hợp.</td></tr>`;
    updateLoginSelectAllState();
    return;
  }
  rows.innerHTML = "";
  for (const profile of pageProfiles) {
    const status = String(sheetValue(profile, "trạng thái", "trang thai")).trim();
    const tr = document.createElement("tr");
    if (status.toLowerCase() === "loi") tr.classList.add("duplicate-row");
    tr.innerHTML = `
      <td><input class="login-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedLoginIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td><td>${escapeHtml(profile.id)}</td><td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(profile.sheetData?.Tool || "")}</td><td>${escapeHtml(status)}</td>
      <td>${escapeHtml(sheetValue(profile, "số vạch", "so vach"))}</td><td>${escapeHtml(sheetValue(profile, "chi tiết", "chi tiet"))}</td><td>${escapeHtml(profile.folderName)}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".login-check").forEach((checkbox) => checkbox.addEventListener("change", () => {
    if (checkbox.checked) state.selectedLoginIds.add(checkbox.dataset.id);
    else state.selectedLoginIds.delete(checkbox.dataset.id);
    updateLoginSelectAllState();
  }));
  updateLoginSelectAllState();
}

function updateLoginSelectAllState() {
  const selectAll = $("selectAllLoginRows");
  if (!selectAll) return;
  const profiles = loginProfiles();
  const selected = profiles.filter((profile) => state.selectedLoginIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selected === profiles.length;
  selectAll.indeterminate = selected > 0 && selected < profiles.length;
}

async function startToolLogin(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "loginRows");
  if (!profileIds.length) {
    $("loginStatusText").textContent = "Bạn cần chọn ít nhất một profile để chạy.";
    return;
  }
  try {
    const combo = $("loginThreeVFull").checked;
    const comboOptions = {};
    if (combo) {
      if (!$("loginComboAuthorized").checked) throw new Error("Cần xác nhận quyền liên kết bank.");
      for (const field of $("loginComboConfig").querySelectorAll("[id^=loginCombo_]")) {
        comboOptions[field.id.slice(11)] = field.value.trim();
      }
      comboOptions.authorized = true;
      $("loginComboAuthorized").checked = false;
    }
    $("runLoginSelectedBtn").disabled = true;
    $("runLoginAllBtn").disabled = true;
    await saveConfig();
    const concurrency = Math.max(1, Math.min(6, Number($("loginConcurrency")?.value || 4)));
    const { data } = await api("/api/tools/login", {
      method: "POST",
      body: JSON.stringify({
        profileIds,
        concurrency,
        loginZoomPercent: Math.max(25, Math.min(200, Number($("loginZoomPercent")?.value || 50))),
        loginUnknownRetryCount: Math.max(0, Math.min(3, Number($("loginUnknownRetryCount")?.value || 0))),
        loginThreeVFull: combo,
        ...comboOptions,
        loginWaitForManualCaptcha: $("loginWaitForManualCaptcha")?.checked === true
      })
    });
    primeToolProgress(profileIds, "bắt đầu: đăng nhập Facebook", "login");
    $("loginStatusText").textContent = `Đã bắt đầu Tool Login ${data.started} profile với ${data.concurrency || 1} luồng.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("loginStatusText").textContent = error.message;
  } finally {
    $("runLoginSelectedBtn").disabled = false;
    $("runLoginAllBtn").disabled = false;
  }
}

function isPostDone(profile) {
  const tool = String(profile.sheetData?.Tool || "").trim().toLowerCase();
  return tool.includes("đã đăng bài") || tool.includes("da dang bai") || tool.includes("đã làm full") || tool.includes("da lam full");
}

function postResultKind(profile) {
  const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim().toLowerCase();
  const bar = String(sheetValue(profile, "số vạch", "so vach") || "").trim().toLowerCase();
  const tool = String(profile.sheetData?.Tool || "").trim().toLowerCase();
  if (status === "loi") return "loi";
  if (tool.includes("đã đăng bài") || tool.includes("da dang bai")) return "2v";
  if (bar === "4v") return "4v";
  if (tool.includes("đã làm full") || tool.includes("da lam full") || bar === "3v") return "3v";
  if (bar === "2v") return "2v";
  return isPostDone(profile) ? "ok" : "all";
}

function postProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  if (state.postProgressFilter === "todo") {
    profiles = profiles.filter((profile) => !isPostDone(profile));
  } else if (state.postProgressFilter === "done") {
    profiles = profiles.filter((profile) => isPostDone(profile));
  }
  if (state.postResultFilter !== "all") {
    profiles = profiles.filter((profile) => postResultKind(profile) === state.postResultFilter);
  }
  profiles = profiles.filter((profile) => matchesProfileFilters(profile, state.postSearchQuery, state.postBulkSearchQuery));
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return orderProfilesByPastedTerms(profiles, state.postSearchQuery, state.postBulkSearchQuery);
}

function renderPostRows() {
  if (!$("postRows")) return;
  const all = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  const folderName = state.selectedFolderId === "all"
    ? "Tất cả folder"
    : state.folders.find((folder) => folder.id === state.selectedFolderId)?.name || "Folder đang chọn";
  if (!toolRuntimeIsVisible()) $("postStatusText").textContent = `Đang xem: ${folderName}.`;
  $("postTotal").textContent = all.length;
  $("postTodo").textContent = all.filter((profile) => !isPostDone(profile)).length;
  $("postDone").textContent = all.filter((profile) => isPostDone(profile)).length;
  $("postError").textContent = all.filter((profile) => String(sheetValue(profile, "trạng thái", "trang thai")).trim().toLowerCase() === "loi").length;
  const profiles = postProfiles();
  $("postVisible").textContent = profiles.length;
  updateSelectionSummary("postSelectionSummary", "clearPostSelectionBtn", state.selectedPostIds.size);
  const rows = $("postRows");
  const pageProfiles=pageProfileTable(profiles,rows,renderPostRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="9" class="empty">Không có profile phù hợp.</td></tr>`;
    updatePostSelectAllState();
    return;
  }
  rows.innerHTML = "";
  for (const profile of pageProfiles) {
    const tr = document.createElement("tr");
    const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim();
    if (status.toLowerCase() === "loi") tr.classList.add("duplicate-row");
    tr.innerHTML = `
      <td><input class="post-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedPostIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(profile.sheetData?.Tool || "")}</td>
      <td>${escapeHtml(status)}</td>
      <td>${escapeHtml(sheetValue(profile, "số vạch", "so vach"))}</td>
      <td>${escapeHtml(sheetValue(profile, "chi tiết", "chi tiet"))}</td>
      <td>${escapeHtml(profile.folderName)}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".post-check").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedPostIds.add(checkbox.dataset.id);
      else state.selectedPostIds.delete(checkbox.dataset.id);
      updatePostSelectAllState();
    });
  });
  updatePostSelectAllState();
}

function updatePostSelectAllState() {
  const selectAll = $("selectAllPostRows");
  if (!selectAll) return;
  const profiles = postProfiles();
  const selectedCount = profiles.filter((profile) => state.selectedPostIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
  selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
}

async function startDangBai(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "postRows");
  if (!profileIds.length) {
    $("postStatusText").textContent = "Bạn cần chọn ít nhất một profile để chạy.";
    return;
  }
  try {
    $("runPostSelectedBtn").disabled = true;
    $("runPostTodoBtn").disabled = true;
    const postCheckBarsOnly = $("postCheckBarsOnly")?.checked === true;
    await savePostConfig();
    const concurrency = Math.max(1, Math.min(4, Number($("postConcurrency")?.value || 4)));
    const { data } = await api("/api/tools/dang-bai", {
      method: "POST",
      body: JSON.stringify({
        profileIds,
        concurrency,
        postCheckBarsOnly,
        postUnknownRetryCount: Math.max(0, Math.min(3, Number($("postUnknownRetryCount")?.value || 0)))
      })
    });
    const action = postCheckBarsOnly ? "check vạch" : "đăng bài";
    primeToolProgress(profileIds, `bắt đầu: ${action}`, "post");
    $("postStatusText").textContent = `Đã bắt đầu ${action} ${data.started} profile với ${data.concurrency || 1} luồng.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("postStatusText").textContent = error.message;
  } finally {
    $("runPostSelectedBtn").disabled = false;
    $("runPostTodoBtn").disabled = false;
  }
}

function post4VProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  profiles = profiles.filter((profile) => matchesProfileFilters(profile, state.post4VSearchQuery, state.post4VBulkSearchQuery));
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return orderProfilesByPastedTerms(profiles, state.post4VSearchQuery, state.post4VBulkSearchQuery);
}

function isPost4VError(profile) {
  const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim().toLowerCase();
  return status === "loi" || status === "lỗi" || status.startsWith("lỗi ");
}

function isMarked4V(profile) {
  return String(sheetValue(profile, "số vạch", "so vach") || "").trim().toLowerCase() === "4v";
}

function renderPost4VRows() {
  if (!$("post4vRows")) return;
  const all = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  const folderName = state.selectedFolderId === "all"
    ? "Tất cả folder"
    : state.folders.find((folder) => folder.id === state.selectedFolderId)?.name || "Folder đang chọn";
  if (!toolRuntimeIsVisible()) $("post4vStatusText").textContent = `Đang xem: ${folderName}. Chỉ profile có 4v mới đăng bài.`;
  $("post4vTotal").textContent = all.length;
  $("post4vSelected").textContent = state.selectedPost4VIds.size;
  $("post4vMarked4v").textContent = all.filter(isMarked4V).length;
  $("post4vError").textContent = all.filter(isPost4VError).length;
  const profiles = post4VProfiles();
  $("post4vVisible").textContent = profiles.length;
  updateSelectionSummary("post4vSelectionSummary", "clearPost4VSelectionBtn", state.selectedPost4VIds.size);
  const rows = $("post4vRows");
  const pageProfiles=pageProfileTable(profiles,rows,renderPost4VRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="9" class="empty">Không có profile phù hợp.</td></tr>`;
    updatePost4VSelectAllState();
    return;
  }
  rows.innerHTML = "";
  for (const profile of pageProfiles) {
    const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim();
    const tr = document.createElement("tr");
    if (isPost4VError(profile)) tr.classList.add("duplicate-row");
    tr.innerHTML = `
      <td><input class="post4v-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedPost4VIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(profile.sheetData?.Tool || "")}</td>
      <td>${escapeHtml(status)}</td>
      <td>${escapeHtml(sheetValue(profile, "số vạch", "so vach"))}</td>
      <td>${escapeHtml(sheetValue(profile, "chi tiết", "chi tiet"))}</td>
      <td>${escapeHtml(profile.folderName)}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".post4v-check").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedPost4VIds.add(checkbox.dataset.id);
      else state.selectedPost4VIds.delete(checkbox.dataset.id);
      $("post4vSelected").textContent = state.selectedPost4VIds.size;
      updatePost4VSelectAllState();
    });
  });
  updatePost4VSelectAllState();
}

function updatePost4VSelectAllState() {
  const selectAll = $("selectAllPost4VRows");
  if (!selectAll) return;
  const profiles = post4VProfiles();
  const selectedCount = profiles.filter((profile) => state.selectedPost4VIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
  selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
}

async function savePost4VConfig({ quiet = false } = {}) {
  await saveConfig();
  if (!quiet && $("post4vStatusText")) $("post4vStatusText").textContent = "Đã lưu cấu hình đăng bài 4v.";
}

async function startDangBai4V(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "post4vRows");
  if (!profileIds.length) {
    $("post4vStatusText").textContent = "Bạn cần chọn ít nhất một profile để kiểm tra 4v.";
    return;
  }
  const fullPlus4v = $("fullPlus4vMode")?.checked === true;
  const authorized = $("fullPlus4vAuthorized")?.checked === true;
  const sellerSpreadsheetId = $("fullPlus4vSellerSheet")?.value.trim();
  if (fullPlus4v && (!authorized || !sellerSpreadsheetId)) {
    $("post4vStatusText").textContent = "Nhập Seller Info Spreadsheet ID và xác nhận quyền liên kết bank.";
    return;
  }
  if (fullPlus4v) $("fullPlus4vAuthorized").checked = false;
  try {
    $("runPost4VSelectedBtn").disabled = true;
    $("runPost4VAllBtn").disabled = true;
    await savePost4VConfig({ quiet: true });
    const concurrency = Math.max(1, Math.min(4, Number($("postConcurrency")?.value || 4)));
    const { data } = await api("/api/tools/dang-bai-4v", {
      method: "POST",
      body: JSON.stringify({ profileIds, concurrency, fullPlus4v, authorized,
        ...(fullPlus4v ? { sellerSpreadsheetId } : {}),
        fourVPostUnknownRetryCount: Math.max(0, Math.min(3, Number($("fourVPostUnknownRetryCount")?.value || 0)))
      })
    });
    state.post4VBatchIds = [...profileIds];
    primeToolProgress(profileIds, "bắt đầu: kiểm tra 4v", "post4v");
    $("post4vStatusText").textContent = `Đã bắt đầu kiểm tra và đăng bài 4v cho ${data.started} profile với ${data.concurrency || 1} luồng.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("post4vStatusText").textContent = error.message;
  } finally {
    $("runPost4VSelectedBtn").disabled = false;
    $("runPost4VAllBtn").disabled = false;
  }
}

function isInteractionDone(profile) {
  const tool = String(profile.sheetData?.Tool || "").trim().toLowerCase();
  return tool.includes("tuong tac") || tool.includes("tương tác");
}

function interactionResultKind(profile) {
  const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim().toLowerCase();
  if (status === "loi") return "loi";
  return isInteractionDone(profile) ? "ok" : "all";
}

function interactionProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  if (state.interactionProgressFilter === "todo") {
    profiles = profiles.filter((profile) => !isInteractionDone(profile));
  } else if (state.interactionProgressFilter === "done") {
    profiles = profiles.filter((profile) => isInteractionDone(profile));
  }
  if (state.interactionResultFilter !== "all") {
    profiles = profiles.filter((profile) => interactionResultKind(profile) === state.interactionResultFilter);
  }
  profiles = profiles.filter((profile) => matchesProfileFilters(profile, state.interactionSearchQuery, state.interactionBulkSearchQuery));
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return orderProfilesByPastedTerms(profiles, state.interactionSearchQuery, state.interactionBulkSearchQuery);
}

function renderInteractionRows() {
  if (!$("interactionRows")) return;
  const all = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  const folderName = state.selectedFolderId === "all"
    ? "Tất cả folder"
    : state.folders.find((folder) => folder.id === state.selectedFolderId)?.name || "Folder đang chọn";
  if ($("interactionStatusText")) $("interactionStatusText").textContent = `Đang xem: ${folderName}.`;
  $("interactionTotal").textContent = all.length;
  $("interactionTodo").textContent = all.filter((profile) => !isInteractionDone(profile)).length;
  $("interactionDone").textContent = all.filter((profile) => isInteractionDone(profile)).length;
  $("interactionError").textContent = all.filter((profile) => String(sheetValue(profile, "trạng thái", "trang thai")).trim().toLowerCase() === "loi").length;

  const profiles = interactionProfiles();
  $("interactionVisible").textContent = profiles.length;
  updateSelectionSummary("interactionSelectionSummary", "clearInteractionSelectionBtn", state.selectedInteractionIds.size);
  const rows = $("interactionRows");
  const pageProfiles=pageProfileTable(profiles,rows,renderInteractionRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="8" class="empty">Không có profile phù hợp.</td></tr>`;
    updateInteractionSelectAllState();
    return;
  }
  rows.innerHTML = "";
  for (const profile of pageProfiles) {
    const tr = document.createElement("tr");
    const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim();
    if (status.toLowerCase() === "loi") tr.classList.add("duplicate-row");
    tr.innerHTML = `
      <td><input class="interaction-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedInteractionIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(profile.sheetData?.Tool || "")}</td>
      <td>${escapeHtml(status)}</td>
      <td>${escapeHtml(sheetValue(profile, "chi tiết", "chi tiet"))}</td>
      <td>${escapeHtml(profile.folderName)}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".interaction-check").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedInteractionIds.add(checkbox.dataset.id);
      else state.selectedInteractionIds.delete(checkbox.dataset.id);
      updateInteractionSelectAllState();
    });
  });
  updateInteractionSelectAllState();
}

function updateInteractionSelectAllState() {
  const selectAll = $("selectAllInteractionRows");
  if (!selectAll) return;
  const profiles = interactionProfiles();
  const selectedCount = profiles.filter((profile) => state.selectedInteractionIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
  selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
}

async function startInteraction(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "interactionRows");
  if (!profileIds.length) {
    $("interactionStatusText").textContent = "Bạn cần chọn ít nhất một profile để chạy.";
    return;
  }
  try {
    $("runInteractionSelectedBtn").disabled = true;
    $("runInteractionTodoBtn").disabled = true;
    await saveConfig();
    const concurrency = Math.max(1, Math.min(4, Number($("interactionConcurrency")?.value || 4)));
    const { data } = await api("/api/tools/tuong-tac", {
      method: "POST",
      body: JSON.stringify({ profileIds, concurrency })
    });
    primeToolProgress(profileIds, "bắt đầu: tương tác", "interaction");
    $("interactionStatusText").textContent = `Đã bắt đầu tương tác ${data.started} profile với ${data.concurrency || 1} luồng.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("interactionStatusText").textContent = error.message;
  } finally {
    $("runInteractionSelectedBtn").disabled = false;
    $("runInteractionTodoBtn").disabled = false;
  }
}
async function startRenewStandalone(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "renewStandaloneRows");
  if (!profileIds.length) {
    $("interactionStatusText").textContent = "Bạn cần chọn ít nhất một profile để chạy Renew độc lập.";
    return;
  }
  try {
    if ($("runRenewStandaloneBtn")) $("runRenewStandaloneBtn").disabled = true;
    $("runInteractionSelectedBtn").disabled = true;
    $("runInteractionTodoBtn").disabled = true;
    await saveConfig();
    const concurrency = Math.max(1, Math.min(4, Number($("interactionConcurrency")?.value || 1)));
    const { data } = await api("/api/tools/renew-doc-lap", {
      method: "POST",
      body: JSON.stringify({ profileIds, concurrency })
    });
    primeToolProgress(profileIds, "bắt đầu: Renew độc lập", "interaction");
    $("interactionStatusText").textContent = `Đã bắt đầu Renew độc lập ${data.started} profile với ${data.concurrency || 1} luồng.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("interactionStatusText").textContent = error.message;
  } finally {
    if ($("runRenewStandaloneBtn")) $("runRenewStandaloneBtn").disabled = false;
    $("runInteractionSelectedBtn").disabled = false;
    $("runInteractionTodoBtn").disabled = false;
  }
}

function pageCount(profile) {
  const raw = String(sheetValue(profile, "số lượng page", "so luong page", "page count", "so page") || "").trim();
  const parsed = Math.floor(Number(raw.replace(/[^\d.-]/g, "")));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function isPageDone(profile) {
  const tool = String(profile.sheetData?.Tool || "").trim().toLowerCase();
  return tool.includes("tạo page") || tool.includes("tao page") || pageCount(profile) > 0;
}

function pageResultKind(profile) {
  const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim().toLowerCase();
  if (status === "loi") return "loi";
  return isPageDone(profile) ? "ok" : "all";
}

function pageProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  if (state.pageProgressFilter === "todo") {
    profiles = profiles.filter((profile) => !isPageDone(profile));
  } else if (state.pageProgressFilter === "done") {
    profiles = profiles.filter((profile) => isPageDone(profile));
  }
  if (state.pageResultFilter !== "all") {
    profiles = profiles.filter((profile) => pageResultKind(profile) === state.pageResultFilter);
  }
  profiles = profiles.filter((profile) => matchesProfileFilters(profile, state.pageSearchQuery, state.pageBulkSearchQuery));
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return orderProfilesByPastedTerms(profiles, state.pageSearchQuery, state.pageBulkSearchQuery);
}

function renderPageRows() {
  if (!$("pageRows")) return;
  const all = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  const folderName = state.selectedFolderId === "all"
    ? "Tất cả folder"
    : state.folders.find((folder) => folder.id === state.selectedFolderId)?.name || "Folder đang chọn";
  if ($("pageStatusText")) $("pageStatusText").textContent = `Đang xem: ${folderName}.`;
  $("pageTotal").textContent = all.length;
  $("pageTodo").textContent = all.filter((profile) => !isPageDone(profile)).length;
  $("pageDone").textContent = all.filter((profile) => isPageDone(profile)).length;
  $("pageError").textContent = all.filter((profile) => String(sheetValue(profile, "trạng thái", "trang thai")).trim().toLowerCase() === "loi").length;

  const profiles = pageProfiles();
  $("pageVisible").textContent = profiles.length;
  updateSelectionSummary("pageSelectionSummary", "clearPageSelectionBtn", state.selectedPageIds.size);
  const rows = $("pageRows");
  const visibleProfiles = pageProfileTable(profiles, rows, renderPageRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="9" class="empty">Không có profile phù hợp.</td></tr>`;
    updatePageSelectAllState();
    return;
  }
  rows.innerHTML = "";
  for (const profile of visibleProfiles) {
    const tr = document.createElement("tr");
    const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim();
    if (status.toLowerCase() === "loi") tr.classList.add("duplicate-row");
    tr.innerHTML = `
      <td><input class="page-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedPageIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(profile.sheetData?.Tool || "")}</td>
      <td>${escapeHtml(status)}</td>
      <td>${escapeHtml(sheetValue(profile, "số lượng page", "so luong page"))}</td>
      <td>${escapeHtml(sheetValue(profile, "chi tiết", "chi tiet"))}</td>
      <td>${escapeHtml(profile.folderName)}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".page-check").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedPageIds.add(checkbox.dataset.id);
      else state.selectedPageIds.delete(checkbox.dataset.id);
      updatePageSelectAllState();
    });
  });
  updatePageSelectAllState();
}

function updatePageSelectAllState() {
  const selectAll = $("selectAllPageRows");
  if (!selectAll) return;
  const profiles = pageProfiles();
  const selectedCount = profiles.filter((profile) => state.selectedPageIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
  selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
}

async function startCreatePage(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "pageRows");
  if (!profileIds.length) {
    $("pageStatusText").textContent = "Bạn cần chọn ít nhất một profile để chạy.";
    return;
  }
  try {
    const accessUid = $("pageAccessUid").value.trim();
    const accessName = $("pageAccessName").value.trim();
    const manualAccess = $("pageManualAccess")?.checked === true;
    const autoAccess = Boolean(accessName || (accessUid && !manualAccess));
    if (autoAccess && (!/^\d{5,25}$/.test(accessUid) || !accessName)) {
      throw new Error("Nhập UID hợp lệ và tên Facebook của người nhận để tự động cấp quyền tác vụ.");
    }
    $("runPageSelectedBtn").disabled = true;
    $("runPageTodoBtn").disabled = true;
    await saveConfig();
    const concurrency = Math.max(1, Math.min(4, Number($("pageConcurrency")?.value || 4)));
    const { data } = await api("/api/tools/tao-page", {
      method: "POST",
      body: JSON.stringify({ profileIds, concurrency, accessUid: autoAccess ? accessUid : "", accessName, manualAccess })
    });
    primeToolProgress(profileIds, "bắt đầu: tạo page", "pages");
    $("pageStatusText").textContent = `Đã bắt đầu tạo page ${data.started} profile với ${data.concurrency || 1} luồng.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("pageStatusText").textContent = error.message;
  } finally {
    $("runPageSelectedBtn").disabled = false;
    $("runPageTodoBtn").disabled = false;
  }
}

function isAvatarDone(profile) {
  const tool = String(profile.sheetData?.Tool || "").trim().toLowerCase();
  const detail = String(sheetValue(profile, "chi tiết", "chi tiet") || "").trim().toLowerCase();
  return tool.includes("avatar") || tool.includes("ảnh đại diện") || tool.includes("anh dai dien")
    || detail.includes("ảnh đại diện") || detail.includes("anh dai dien");
}

function avatarResultKind(profile) {
  const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim().toLowerCase();
  if (status === "loi") return "loi";
  return isAvatarDone(profile) ? "ok" : "all";
}

function avatarProfiles() {
  let profiles = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  if (state.avatarProgressFilter === "todo") {
    profiles = profiles.filter((profile) => !isAvatarDone(profile));
  } else if (state.avatarProgressFilter === "done") {
    profiles = profiles.filter((profile) => isAvatarDone(profile));
  }
  if (state.avatarResultFilter !== "all") {
    profiles = profiles.filter((profile) => avatarResultKind(profile) === state.avatarResultFilter);
  }
  profiles = profiles.filter((profile) => matchesProfileFilters(profile, state.avatarSearchQuery, state.avatarBulkSearchQuery));
  profiles.sort((a, b) => profileFolderCollator.compare(a.folderName||"",b.folderName||"")
    || profileNameCollator.compare(a.name||"",b.name||""));
  return orderProfilesByPastedTerms(profiles, state.avatarSearchQuery, state.avatarBulkSearchQuery);
}

function renderAvatarRows() {
  if (!$("avatarRows")) return;
  const all = state.selectedFolderId === "all"
    ? [...state.profiles]
    : state.profiles.filter((profile) => profile.folderId === state.selectedFolderId);
  const folderName = state.selectedFolderId === "all"
    ? "Tất cả folder"
    : state.folders.find((folder) => folder.id === state.selectedFolderId)?.name || "Folder đang chọn";
  if ($("avatarStatusText")) $("avatarStatusText").textContent = `Đang xem: ${folderName}.`;
  $("avatarTotal").textContent = all.length;
  $("avatarTodo").textContent = all.filter((profile) => !isAvatarDone(profile)).length;
  $("avatarDone").textContent = all.filter((profile) => isAvatarDone(profile)).length;
  $("avatarError").textContent = all.filter((profile) => String(sheetValue(profile, "trạng thái", "trang thai")).trim().toLowerCase() === "loi").length;

  const profiles = avatarProfiles();
  $("avatarVisible").textContent = profiles.length;
  updateSelectionSummary("avatarSelectionSummary", "clearAvatarSelectionBtn", state.selectedAvatarIds.size);
  const rows = $("avatarRows");
  const pageProfiles=pageProfileTable(profiles,rows,renderAvatarRows);
  if (!profiles.length) {
    rows.innerHTML = `<tr><td colspan="8" class="empty">Không có profile phù hợp.</td></tr>`;
    updateAvatarSelectAllState();
    return;
  }
  rows.innerHTML = "";
  for (const profile of pageProfiles) {
    const tr = document.createElement("tr");
    const status = String(sheetValue(profile, "trạng thái", "trang thai") || "").trim();
    if (status.toLowerCase() === "loi") tr.classList.add("duplicate-row");
    tr.innerHTML = `
      <td><input class="avatar-check" type="checkbox" data-id="${escapeAttr(profile.id)}" ${state.selectedAvatarIds.has(profile.id) ? "checked" : ""} /></td>
      <td>${escapeHtml(profile.name)}</td>
      <td>${escapeHtml(profile.id)}</td>
      <td class="uid">${escapeHtml(profile.uid || "")}</td>
      <td>${escapeHtml(profile.sheetData?.Tool || "")}</td>
      <td>${escapeHtml(status)}</td>
      <td>${escapeHtml(sheetValue(profile, "chi tiết", "chi tiet"))}</td>
      <td>${escapeHtml(profile.folderName)}</td>
    `;
    rows.appendChild(tr);
  }
  rows.querySelectorAll(".avatar-check").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedAvatarIds.add(checkbox.dataset.id);
      else state.selectedAvatarIds.delete(checkbox.dataset.id);
      updateAvatarSelectAllState();
    });
  });
  updateAvatarSelectAllState();
}

function updateAvatarSelectAllState() {
  const selectAll = $("selectAllAvatarRows");
  if (!selectAll) return;
  const profiles = avatarProfiles();
  const selectedCount = profiles.filter((profile) => state.selectedAvatarIds.has(profile.id)).length;
  selectAll.checked = profiles.length > 0 && selectedCount === profiles.length;
  selectAll.indeterminate = selectedCount > 0 && selectedCount < profiles.length;
}

async function startAvatar(profileIds) {
  profileIds = orderProfileIdsTopDown(profileIds, "avatarRows");
  if (!profileIds.length) {
    $("avatarStatusText").textContent = "Bạn cần chọn ít nhất một profile để chạy.";
    return;
  }
  try {
    $("runAvatarSelectedBtn").disabled = true;
    $("runAvatarTodoBtn").disabled = true;
    await saveConfig();
    const concurrency = Math.max(1, Math.min(2, Number($("avatarConcurrency")?.value || 2)));
    const { data } = await api("/api/tools/avatar", {
      method: "POST",
      body: JSON.stringify({
        profileIds,
        concurrency,
        avatarImagePath: $("avatarImagePath")?.value || "",
        avatarReplaceExisting: Boolean($("avatarReplaceExisting")?.checked)
      })
    });
    primeToolProgress(profileIds, "bắt đầu: đổi avatar", "avatar");
    $("avatarStatusText").textContent = `Đã bắt đầu đổi avatar ${data.started} profile với ${data.concurrency || 1} luồng, kho ảnh ${data.imageCount || 0} ảnh.`;
    await refreshToolStatus();
    startToolStatusPolling();
  } catch (error) {
    $("avatarStatusText").textContent = error.message;
  } finally {
    $("runAvatarSelectedBtn").disabled = false;
    $("runAvatarTodoBtn").disabled = false;
  }
}

function startToolStatusPolling() {
  if (state.toolStatusTimer) return;
  state.toolStatusTimer = window.setInterval(refreshToolStatus, 1500);
}

function stopToolStatusPolling() {
  if (!state.toolStatusTimer) return;
  window.clearInterval(state.toolStatusTimer);
  state.toolStatusTimer = null;
}

let toolStatusRequestActive=false;
async function refreshToolStatus() {
  if(toolStatusRequestActive)return;
  toolStatusRequestActive=true;
  try {
    const { data } = await api("/api/tools/status");
    renderToolProgress(data);
    if (!data.running && !data.batch?.active) {
      stopToolStatusPolling();
      await refreshHide({ silent: true });
      if ($("fullStatusText")) $("fullStatusText").textContent = "Tool làm full đã chạy xong.";
      if ($("loginStatusText")) $("loginStatusText").textContent = "Tool Login đã chạy xong.";
      if ($("postStatusText")) $("postStatusText").textContent = "Tool đăng bài đã chạy xong.";
      if ($("post4vStatusText")) $("post4vStatusText").textContent = "Tool đăng bài 4v đã chạy xong.";
      if ($("interactionStatusText")) $("interactionStatusText").textContent = "Tool tương tác đã chạy xong.";
      if ($("pageStatusText")) $("pageStatusText").textContent = "Tool tạo page đã chạy xong.";
      if ($("avatarStatusText")) $("avatarStatusText").textContent = "Tool đổi avatar đã chạy xong.";
      if ($("notificationStatusText")) $("notificationStatusText").textContent = "Tool xem thông báo đã chạy xong.";
      if ($("checkOrderStatusText")) $("checkOrderStatusText").textContent = "Tool check order đã chạy xong.";
      if ($("passwordStatusText")) $("passwordStatusText").textContent = "Tool điền mật khẩu đã chạy xong.";
    }
  } catch {
    stopToolStatusPolling();
  } finally { toolStatusRequestActive=false; }
}

function linkOrderProgressPresentation(summary) {
  if (!summary) return null;
  const total = Number(summary.total || 0), completed = Number(summary.completed || 0);
  const pending = Math.max(0, total - completed);
  const speed=summary.speed;
  const duration=ms=>ms == null ? "đang đo" : `${Math.floor(ms/60000)}p ${Math.round(ms%60000/1000)}s`;
  const speedText=speed ? ` · Tốc độ (${speed.processed} lượt check mới): 100 đầu ${duration(speed.first100Ms)} / 100 gần nhất ${duration(speed.last100Ms)} / TB 100 ${duration(speed.average100Ms)}${speed.lastCheckMs == null ? "" : ` · TB/link: đọc trang ${(speed.lastCheckMs/1000).toFixed(1)}s, lưu máy ${(speed.lastSaveMs/1000).toFixed(2)}s`}${speed.recent.length ? ` · Các đợt 100: ${speed.recent.map(item=>`#${item.batch} ${duration(item.durationMs)}`).join("; ")}` : ""}` : "";
  return {
    stateLabel: !summary.running && summary.sheetPending > 0 ? "chờ ghi Sheet" : summary.running ? (summary.pass > 1 ? "đang check lại" : "đang chạy") : pending ? "còn link chưa xong" : "xong",
    countLabel: `Đã check ${summary.checked || 0} / ${total} link`,
    textLabel: `${speedText ? speedText.slice(3)+" · " : ""}Hoàn tất ${completed} · Còn ${pending} · Cần check lại ${Math.max(0, Number(summary.retryable || 0) - Number(summary.manualReview || 0))} · Cần xem tay ${summary.manualReview || 0} · Đang xử lý ${summary.inFlight || 0} link · Nick hoạt động ${summary.activeProfiles || 0}/${summary.profileCount || 0} · Lượt ${summary.pass || 1} · Đã ghi Sheet lượt này ${Number(summary.sheetConfirmed || 0)} · Chờ ghi Sheet ${summary.sheetPending || 0} (gom 100, ghi nốt khi dừng/kết thúc) · Sheet cần đối chiếu ${summary.sheetReview || 0} · Đổi cửa sổ mỗi 100 link tổng: ${summary.rotatedWindows || 0} cửa sổ đã thay${summary.sheetLastWrite ? ` · Ghi gần nhất: ${summary.sheetLastWrite}` : ""}${summary.sheetWriteError ? ` · ${summary.sheetWriteError}` : ""}`,
    percent: total ? Math.max(0, Math.min(100, completed / total * 100)) : 0
  };
}

function renderLinkMetrics(summary) {
  const target=$("linkOrderMetrics");if(!target || target.closest(".module-view.hidden"))return;
  if(!summary){target.innerHTML="<p>Chưa có dữ liệu chạy.</p>";return;}
  const speed=summary.speed || {};
  const duration=ms=>ms == null ? "Đang đo" : `${Math.floor(Math.round(ms/1000)/60)}p ${Math.round(ms/1000)%60}s`;
  const seconds=ms=>ms == null ? "—" : `${(ms/1000).toFixed(2)}s`;
  const groups=[
    ["Tốc độ",[["Lượt check mới",speed.processed||0],["100 link đầu",duration(speed.first100Ms)],["100 link gần nhất",duration(speed.last100Ms)],["Trung bình / 100 link",duration(speed.average100Ms)],["Đọc trang / link",seconds(speed.lastCheckMs)],["Lưu máy / link",seconds(speed.lastSaveMs)]]],
    ["Tiến độ",[["Hoàn tất",summary.completed||0],["Còn lại",Math.max(0,(summary.total||0)-(summary.completed||0))],["Cần check lại",Math.max(0,(summary.retryable||0)-(summary.manualReview||0))],["Cần xem tay",summary.manualReview||0],["Đang xử lý",summary.inFlight||0],["Nick hoạt động",`${summary.activeProfiles||0}/${summary.profileCount||0}`],["Lượt chạy",summary.pass||1],["Cửa sổ đã thay",summary.rotatedWindows||0]]],
    ["Google Sheet",[["Đã ghi lượt này",summary.sheetConfirmed||0],["Chờ ghi (gom 100)",summary.sheetPending||0],["Cần đối chiếu",summary.sheetReview||0]]]
  ];
  const table=(heading,rows)=>`<section class="link-metric-card"><h3>${escapeHtml(heading)}</h3><dl>${rows.map(([label,value])=>`<div class="link-metric-row"><dt>${escapeHtml(String(label))}</dt><dd>${escapeHtml(String(value))}</dd></div>`).join("")}</dl></section>`;
  target.innerHTML=`<div class="link-metric-groups">${[groups[1],groups[0],groups[2]].map(([heading,rows])=>table(heading,rows)).join("")}</div>${speed.recent?.length ? `<div class="link-speed-history">${table("Các đợt 100 link gần nhất",speed.recent.map(item=>[`Đợt ${item.batch}`,duration(item.durationMs)]))}</div>` : ""}<p class="link-write-destination">Ghi gần nhất: ${escapeHtml(summary.sheetLastWrite||"Chưa ghi trong lượt này")}</p>${summary.sheetWriteError ? `<p class="link-write-error">${escapeHtml(summary.sheetWriteError)}</p>` : ""}`;
}

function renderToolProgress(data) {
  state.lastToolStatus=data;
  if(state.activeModule==="states" && data.stateFillProgress){
    const progress=data.stateFillProgress;
    $("stateFillProgressState").textContent=progress.running ? "Đang chạy" : progress.error ? "Có lỗi" : progress.processed<progress.total ? "Đã dừng" : "Hoàn tất";
    $("stateFillProgressBar").style.width=`${progress.total?progress.processed/progress.total*100:0}%`;
    $("stateFillProgressStats").textContent=`Đã xử lý ${progress.processed}/${progress.total} · Đã ghi Sheet ${progress.written} · Chờ ghi ${Math.max(0,progress.updated-progress.written)} · Bỏ qua ${progress.skipped} · Lỗi ${progress.errors}`;
    $("stateFillProgressCurrent").textContent=progress.error || (progress.currentId ? `Đang xử lý: ${progress.currentId}` : "Không có bang trong tên → bỏ qua. Bang có sẵn chỉ được cập nhật khi dùng Điền đã chọn/Điền toàn bộ.");
    for(const id of ["stateFillRunSelected","stateFillRunMissing","stateFillRunAll"])$(id).disabled=progress.running;
    const jobs=new Map((data.jobs||[]).filter(job=>job.tool==="dien bang").map(job=>[job.profileId,job]));
    for(const cell of document.querySelectorAll("#stateFillRows [data-state-fill-result]"))cell.textContent=jobs.get(cell.dataset.stateFillResult)?.liveStatus||"—";
  }
  if($("autoSheetSyncStatus") && data.autoSync){
    const sync=data.autoSync;
    $("autoSheetSyncStatus").textContent=sync.lastError ? `Đồng bộ Sheet lỗi: ${sync.lastError}` : `${sync.isTicking ? "Đang đồng bộ Sheet…" : "Tự đồng bộ Sheet: bật"}${sync.lastSyncedAt ? ` · Gần nhất ${new Date(sync.lastSyncedAt).toLocaleTimeString()}` : ""}${sync.deferredStructure ? " · Folder mới/xóa sẽ cập nhật khi batch kết thúc" : ""}`;
  }
  if ($("toggleLoginPause")) {
    $("toggleLoginPause").textContent = data.loginPaused ? "Tiếp tục tất cả (F8)" : "Tạm dừng tất cả (F8)";
    $("toggleLoginPause").disabled = !data.running || data.currentTool !== "tool login";
  }
  state.logs = data.logs || [];
  state.runtimeJobsById = new Map((data.jobs || []).map((job) => [String(job.profileId || ""), job]));
  renderLogs();
  const allJobs = data.jobs || [];
  const bankJobs = allJobs.filter(job => job.tool === "doi bank");
  const bankDone = bankJobs.filter(job => ["success", "error", "skipped", "stopped"].includes(job.status)).length;
  const bankCount = status => bankJobs.filter(job => job.status === status).length;
  renderToolProgressPanel({
    panelId: "changeBankProgressPanel", stateId: "changeBankProgressState",
    countId: "changeBankProgressCount", textId: "changeBankProgressText",
    barId: "changeBankProgressBar", listId: "changeBankProgressList",
    stateLabel: data.running && data.currentTool === "doi bank" ? "đang chạy" : "đã dừng",
    countLabel: `${bankDone} / ${bankJobs.length} profile`,
    textLabel: `Đang xử lý ${bankCount("running")} · Chờ ${bankCount("queued")} · Thành công ${bankCount("success")} · Bỏ qua ${bankCount("skipped")} · Lỗi ${bankCount("error")} · Đã dừng ${bankCount("stopped")}`,
    percent: bankJobs.length ? bankDone / bankJobs.length * 100 : 0,
    jobs: bankJobs.map(job => ({...job, liveStatus: `${job.workerSlot ? `Luồng ${job.workerSlot}: ` : ""}${job.liveStatus || ""}`}))
  });
  const doneStatuses = new Set(["done", "success", "completed", "error", "stopped", "cancelled", "skipped"]);
  const sortProgressJobs = (jobs) => [...jobs].sort((a, b) => {
    const statusRank = (job) => {
      const status = String(job.status || "").toLowerCase();
      if (["success", "done", "completed", "error", "stopped", "cancelled", "skipped"].includes(status)
        && job.phaseState !== "retry_waiting") return 0;
      if (status === "running") return 1;
      if (status === "queued") return 2;
      if (status === "retry_waiting" || job.phaseState === "retry_waiting") return 3;
      return 2;
    };
    return statusRank(a) - statusRank(b)
      || Number(a.batchOrder ?? 0) - Number(b.batchOrder ?? 0)
      || runtimeIdCollator.compare(String(a.profileId||""),String(b.profileId||""));
  });
  const buildProgress = (batchIds, toolName) => {
    const wanted = new Set((batchIds || []).filter(Boolean));
    const jobs = wanted.size ? sortProgressJobs(allJobs.filter((job) => wanted.has(job.profileId))) : [];
    const total = jobs.length || wanted.size;
    const batch = data.batch?.tool === toolName ? data.batch : null;
    const retryWaiting = jobs.filter((job) => job.phaseState === "retry_waiting" || String(job.status || "").toLowerCase() === "retry_waiting").length;
    const retryRunning = jobs.filter((job) => job.phase === "retry" && String(job.status || "").toLowerCase() === "running").length;
    const completed = jobs.filter((job) => doneStatuses.has(String(job.status || "").toLowerCase()) && job.phaseState !== "retry_waiting").length;
    const active = jobs.filter((job) => !doneStatuses.has(String(job.status || "").toLowerCase()) || job.phaseState === "retry_waiting").length;
    const percent = total ? Math.max(0, Math.min(100, Math.round((completed / total) * 100))) : 0;
    const runningNames = jobs.filter((job) => String(job.status || "").toLowerCase() === "running")
      .map((job) => job.profileId)
      .slice(0, 4);
    let summaryText = total ? `Đã xong ${completed}/${total} profile, còn ${active} profile.` : "Chưa có batch đang chạy.";
    if (batch?.active && batch.phase === "retry_waiting") {
      summaryText = `Lượt đầu đã hoàn tất. Đang chờ chạy lại ${retryWaiting} profile lỗi không xác định.`;
    } else if (batch?.active && batch.phase === "retry") {
      summaryText = `Lượt chạy lại ${batch.attempt}/${batch.maxRetries}: đang chạy ${retryRunning}, còn chờ ${Math.max(0, active - retryRunning)} profile.`;
    } else if (runningNames.length) {
      summaryText += ` Đang xử lý: ${runningNames.join(", ")}${runningNames.length >= 4 ? "..." : ""}.`;
    }
    if (toolName === "tool login") {
      const twofaWaitJob = jobs.find((job) => String(job.status || "").toLowerCase() === "running"
        && String(job.liveStatus || "").startsWith("2FA:"));
      if (twofaWaitJob) summaryText = `${twofaWaitJob.profileId}: ${twofaWaitJob.liveStatus}`;
    }
    return { jobs, total, completed, active, percent, summaryText, batch, retryWaiting, retryRunning };
  };
  const notificationProgress = buildProgress(state.notificationBatchIds, "xem thong bao");
  const checkOrderProgress = buildProgress(state.checkOrderBatchIds, "check order");
  const linkOrderProgress = buildProgress(state.linkOrderBatchIds, "check link order");
  const linkCounters = linkOrderProgressPresentation(data.linkOrderProgress);
  renderToolProgressPanel({
    panelId: "checkOrderToolProgressPanel",
    stateId: "checkOrderToolProgressState",
    countId: "checkOrderToolProgressCount",
    textId: "checkOrderToolProgressText",
    barId: "checkOrderToolProgressBar",
    listId: "checkOrderToolProgressList",
    stateLabel: checkOrderProgress.total ? (checkOrderProgress.batch?.active ? (checkOrderProgress.batch.phase === "retry" ? "đang retry" : "đang chạy") : "xong") : "idle",
    countLabel: `${checkOrderProgress.completed} / ${checkOrderProgress.total}`,
    textLabel: checkOrderProgress.summaryText,
    percent: checkOrderProgress.percent,
    jobs: checkOrderProgress.jobs
  });
  renderToolProgressPanel({
    panelId: "linkOrderToolProgressPanel",
    stateId: "linkOrderToolProgressState",
    countId: "linkOrderToolProgressCount",
    textId: "linkOrderToolProgressText",
    barId: "linkOrderToolProgressBar",
    listId: "linkOrderToolProgressList",
    stateLabel: linkCounters?.stateLabel || (linkOrderProgress.total ? "đang chạy" : "idle"),
    countLabel: linkCounters?.countLabel || `${linkOrderProgress.completed} / ${linkOrderProgress.total}`,
    textLabel: data.linkOrderProgress ? "Thông số chi tiết ở bảng bên dưới." : linkOrderProgress.summaryText,
    percent: linkCounters?.percent ?? linkOrderProgress.percent,
    jobs: linkOrderProgress.jobs
  });
  renderLinkMetrics(data.linkOrderProgress);
  const fullProgress = buildProgress(state.fullBatchIds, "lam full");
  const loginProgress = buildProgress(state.loginBatchIds, "tool login");
  const postProgress = buildProgress(state.postBatchIds, "dang bai");
  const post4VProgress = buildProgress(state.post4VBatchIds, "dang bai 4v");
  const interactionProgress = buildProgress(state.interactionBatchIds, "tuong tac");
  const pageProgress = buildProgress(state.pageBatchIds, "tao page");
  const avatarProgress = buildProgress(state.avatarBatchIds, "doi avatar");
  const passwordProgress = buildProgress(state.passwordBatchIds, "dien mat khau");
  renderToolProgressPanel({
    panelId: "toolProgressPanel",
    stateId: "toolProgressState",
    countId: "toolProgressCount",
    textId: "toolProgressText",
    barId: "toolProgressBar",
    listId: "toolProgressList",
    stateLabel: notificationProgress.total ? (notificationProgress.batch?.active ? (notificationProgress.batch.phase === "retry" ? "đang retry" : "đang chạy") : "xong") : "idle",
    countLabel: `${notificationProgress.completed} / ${notificationProgress.total}`,
    textLabel: notificationProgress.summaryText,
    percent: notificationProgress.percent,
    jobs: notificationProgress.jobs
  });
  renderToolProgressPanel({
    panelId: "fullToolProgressPanel",
    stateId: "fullToolProgressState",
    countId: "fullToolProgressCount",
    textId: "fullToolProgressText",
    barId: "fullToolProgressBar",
    listId: "fullToolProgressList",
    stateLabel: fullProgress.total ? (fullProgress.batch?.active ? (fullProgress.batch.phase === "retry" ? "đang retry" : "đang chạy") : "xong") : "idle",
    countLabel: `${fullProgress.completed} / ${fullProgress.total}`,
    textLabel: fullProgress.summaryText,
    percent: fullProgress.percent,
    jobs: fullProgress.jobs
  });
  renderToolProgressPanel({
    panelId: "loginToolProgressPanel",
    stateId: "loginToolProgressState",
    countId: "loginToolProgressCount",
    textId: "loginToolProgressText",
    barId: "loginToolProgressBar",
    listId: "loginToolProgressList",
    stateLabel: loginProgress.total ? (loginProgress.batch?.active ? (loginProgress.batch.phase === "retry" ? "đang retry" : "đang chạy") : "xong") : "idle",
    countLabel: `${loginProgress.completed} / ${loginProgress.total}`,
    textLabel: loginProgress.summaryText,
    percent: loginProgress.percent,
    jobs: loginProgress.jobs,
    showTimeColumn: true
  });
  renderToolProgressPanel({
    panelId: "postToolProgressPanel",
    stateId: "postToolProgressState",
    countId: "postToolProgressCount",
    textId: "postToolProgressText",
    barId: "postToolProgressBar",
    listId: "postToolProgressList",
    stateLabel: postProgress.total ? (postProgress.batch?.active ? (postProgress.batch.phase === "retry" ? "đang retry" : "đang chạy") : "xong") : "idle",
    countLabel: `${postProgress.completed} / ${postProgress.total}`,
    textLabel: postProgress.summaryText,
    percent: postProgress.percent,
    jobs: postProgress.jobs
  });
  renderRetryErrorPanel({
    panelId: "fullRetryErrorsPanel",
    countId: "fullRetryErrorCount",
    listId: "fullRetryErrorsList",
    jobs: fullProgress.jobs
  });
  renderRetryErrorPanel({
    panelId: "loginRetryErrorsPanel",
    countId: "loginRetryErrorCount",
    listId: "loginRetryErrorsList",
    jobs: loginProgress.jobs
  });
  renderRetryErrorPanel({
    panelId: "postRetryErrorsPanel",
    countId: "postRetryErrorCount",
    listId: "postRetryErrorsList",
    jobs: postProgress.jobs
  });
  renderToolProgressPanel({
    panelId: "post4vToolProgressPanel",
    stateId: "post4vToolProgressState",
    countId: "post4vToolProgressCount",
    textId: "post4vToolProgressText",
    barId: "post4vToolProgressBar",
    listId: "post4vToolProgressList",
    stateLabel: post4VProgress.total ? (post4VProgress.batch?.active ? (post4VProgress.batch.phase === "retry" ? "đang retry" : "đang chạy") : "xong") : "idle",
    countLabel: `${post4VProgress.completed} / ${post4VProgress.total}`,
    textLabel: post4VProgress.summaryText,
    percent: post4VProgress.percent,
    jobs: post4VProgress.jobs
  });
  renderRetryErrorPanel({
    panelId: "post4vRetryErrorsPanel",
    countId: "post4vRetryErrorCount",
    listId: "post4vRetryErrorsList",
    jobs: post4VProgress.jobs
  });
  renderToolProgressPanel({
    panelId: "interactionToolProgressPanel",
    stateId: "interactionToolProgressState",
    countId: "interactionToolProgressCount",
    textId: "interactionToolProgressText",
    barId: "interactionToolProgressBar",
    listId: "interactionToolProgressList",
    stateLabel: interactionProgress.total ? (interactionProgress.batch?.active ? (interactionProgress.batch.phase === "retry" ? "đang retry" : "đang chạy") : "xong") : "idle",
    countLabel: `${interactionProgress.completed} / ${interactionProgress.total}`,
    textLabel: interactionProgress.summaryText,
    percent: interactionProgress.percent,
    jobs: interactionProgress.jobs
  });
  renderToolProgressPanel({
    panelId: "pageToolProgressPanel",
    stateId: "pageToolProgressState",
    countId: "pageToolProgressCount",
    textId: "pageToolProgressText",
    barId: "pageToolProgressBar",
    listId: "pageToolProgressList",
    stateLabel: pageProgress.total ? (pageProgress.batch?.active ? (pageProgress.batch.phase === "retry" ? "đang retry" : "đang chạy") : "xong") : "idle",
    countLabel: `${pageProgress.completed} / ${pageProgress.total}`,
    textLabel: pageProgress.summaryText,
    percent: pageProgress.percent,
    jobs: pageProgress.jobs
  });
  renderToolProgressPanel({
    panelId: "avatarToolProgressPanel",
    stateId: "avatarToolProgressState",
    countId: "avatarToolProgressCount",
    textId: "avatarToolProgressText",
    barId: "avatarToolProgressBar",
    listId: "avatarToolProgressList",
    stateLabel: avatarProgress.total ? (avatarProgress.batch?.active ? (avatarProgress.batch.phase === "retry" ? "đang retry" : "đang chạy") : "xong") : "idle",
    countLabel: `${avatarProgress.completed} / ${avatarProgress.total}`,
    textLabel: avatarProgress.summaryText,
    percent: avatarProgress.percent,
    jobs: avatarProgress.jobs
  });
  renderToolProgressPanel({
    panelId: "passwordToolProgressPanel",
    stateId: "passwordToolProgressState",
    countId: "passwordToolProgressCount",
    textId: "passwordToolProgressText",
    barId: "passwordToolProgressBar",
    listId: "passwordToolProgressList",
    stateLabel: passwordProgress.total ? (passwordProgress.batch?.active ? (passwordProgress.batch.phase === "retry" ? "đang retry" : "đang chạy") : "xong") : "idle",
    countLabel: `${passwordProgress.completed} / ${passwordProgress.total}`,
    textLabel: passwordProgress.summaryText,
    percent: passwordProgress.percent,
    jobs: passwordProgress.jobs
  });
  syncRuntimeProfileRows();
}

const RUNTIME_PROFILE_TABLE_BODIES = [
  "profileRows",
  "notificationRows",
  "checkOrderRows",
  "fullRows",
  "loginRows",
  "postRows",
  "post4vRows",
  "interactionRows",
  "renewStandaloneRows",
  "pageRows",
  "avatarRows",
  "passwordRows", "stateFillRows"
];

function runtimeJobPresentation(job) {
  if (!job) return { label: "-", detail: "", tone: "idle" };
  const status = String(job.status || "queued").toLowerCase();
  const phase = String(job.phase || "").toLowerCase();
  const waiting = job.phaseState === "retry_waiting" || status === "retry_waiting";
  const retrying = phase === "retry";
  const label = waiting
    ? "chờ chạy lại"
    : status === "running"
      ? (retrying ? "đang chạy lại" : "đang chạy")
      : job.phaseState === "retry_failed"
        ? "retry vẫn lỗi"
        : retrying && status === "queued"
          ? "xếp lượt chạy lại"
          : status === "success" || status === "done" || status === "completed"
            ? "thành công"
            : status === "error"
              ? "lỗi"
              : status === "stopped"
                ? "đã dừng"
                : status === "queued"
                  ? "đang chờ"
                  : status;
  const detail = String(job.liveStatus || job.result?.chiTiet || job.result?.["chi tiết"] || job.result?.detail || "").trim();
  return { label, detail, tone: status === "running" ? "running" : status === "error" ? "error" : waiting || retrying ? "retry" : status };
}

function renderRetryErrorPanel({ panelId, countId, listId, jobs }) {
  const panel = $(panelId);
  const count = $(countId);
  const list = $(listId);
  if (!panel || !count || !list) return;
  const retryJobs = (jobs || []).filter((job) => {
    const status = String(job.status || "").toLowerCase();
    const terminalSuccess = ["success", "done", "completed", "stopped", "cancelled", "skipped"].includes(status);
    return Boolean(job.retryEligible || job.retryFinal || job.phaseState === "retry_waiting" || job.phaseState === "retry_failed" || (job.phase === "retry" && !terminalSuccess));
  });
  count.textContent = String(retryJobs.length);
  panel.classList.toggle("hidden", !retryJobs.length);
  list.innerHTML = retryJobs.map((job) => {
    const presentation = runtimeJobPresentation(job);
    const reason = String(job.retryReason || job.liveStatus || job.result?.chiTiet || job.result?.detail || "").trim();
    return `<div class="retry-error-item"><strong>${escapeHtml(job.profileId || "")}</strong><span class="runtime-status runtime-${escapeAttr(presentation.tone)}">${escapeHtml(presentation.label)}</span><span>${escapeHtml(reason || "-")}</span></div>`;
  }).join("");
}

function syncRuntimeProfileRows() {
  if (state.activeModule === "changebank") {
    for (const cell of document.querySelectorAll("#changeBankRows [data-bank-status]")) {
      const job = state.runtimeJobsById?.get(cell.dataset.bankStatus);
      const message = job?.tool === "doi bank" ? job.liveStatus : "—";
      if (cell.textContent !== message) cell.textContent = message;
    }
  }
  const jobs = state.runtimeJobsById || new Map();
  for (const bodyId of RUNTIME_PROFILE_TABLE_BODIES) {
    const body = $(bodyId);
    if (!body || body.closest(".module-view.hidden")) continue;
    const table = body.closest("table");
    const headerRow = table?.querySelector("thead tr");
    if (headerRow && !headerRow.querySelector("[data-runtime-status-column]")) {
      const header = document.createElement("th");
      header.dataset.runtimeStatusColumn = "true";
      header.className = "runtime-status-column";
      header.textContent = "Trạng thái chạy";
      headerRow.appendChild(header);
    }
    for (const row of body.querySelectorAll("tr")) {
      const profileId = row.querySelector("[data-id]")?.dataset.id;
      if (!profileId) {
        const empty = row.querySelector("td.empty");
        if (empty && headerRow) empty.colSpan = headerRow.children.length;
        continue;
      }
      row.dataset.profileId = profileId;
      const presentation = runtimeJobPresentation(jobs.get(profileId));
      let cell = row.querySelector("td[data-runtime-status]");
      if (!cell) {
        cell = document.createElement("td");
        cell.dataset.runtimeStatus = "true";
        cell.className = "runtime-status-cell";
        row.appendChild(cell);
      }
      const statusHtml = `<span class="runtime-status runtime-${escapeAttr(presentation.tone)}">${escapeHtml(presentation.label)}</span>${presentation.detail ? `<small>${escapeHtml(presentation.detail)}</small>` : ""}`;
      if(cell.innerHTML!==statusHtml)cell.innerHTML=statusHtml;
      row.classList.toggle("runtime-running-row", presentation.tone === "running");
    }
  }
  if(performance.now()-lastUiInteraction>800)followRunningProfileRow();
}

function markRuntimeTableUserScroll(target) {
  const tableWrap = target?.closest?.(".table-wrap");
  if (!tableWrap || !tableWrap.querySelector("tbody")) return;
  state.runtimeScrollPausedUntil.set(tableWrap, Date.now() + 10000);
}

function followRunningProfileRow() {
  const now = Date.now();
  const running = [...(state.runtimeJobsById || new Map()).values()]
    .find((job) => String(job.status || "").toLowerCase() === "running");
  if (!running) return;
  const profileId = String(running.profileId || "");
  const row = RUNTIME_PROFILE_TABLE_BODIES
    .map(bodyId=>{const body=$(bodyId);if(!body||body.closest(".module-view.hidden"))return null;return body.querySelector(`tr[data-profile-id="${CSS.escape(profileId)}"]`);})
    .find(Boolean);
  if(!row){
    if(performance.now()-lastUiInteraction<10000)return;
    for(const paging of profileTablePages.values()){
      if(paging.body.closest(".module-view.hidden"))continue;
      const wrap=paging.body.closest(".table-wrap");
      if(wrap&&(state.runtimeScrollPausedUntil.get(wrap)||0)>now)continue;
      const index=paging.profiles.findIndex(profile=>profile.id===profileId);
      if(index>=0&&paging.page!==Math.floor(index/100)){paging.page=Math.floor(index/100);paging.render();syncRuntimeProfileRows();}
      break;
    }
    return;
  }
  if (row.closest(".module-view")?.classList.contains("hidden")) return;
  const tableWrap = row.closest(".table-wrap");
  if (!tableWrap || (state.runtimeScrollPausedUntil.get(tableWrap) || 0) > now) return;
  if (state.runtimeLastFollow.profileId === profileId && now - state.runtimeLastFollow.at < 1000) return;
  const wrapRect = tableWrap.getBoundingClientRect();
  const rowRect = row.getBoundingClientRect();
  const nextTop = tableWrap.scrollTop + (rowRect.top - wrapRect.top) - (tableWrap.clientHeight / 2) + (rowRect.height / 2);
  state.runtimeAutoScrollUntil = now + 400;
  tableWrap.scrollTo({ top: Math.max(0, nextTop), behavior: "smooth" });
  state.runtimeLastFollow = { profileId, at: now };
}

function renderToolProgressPanel({
  panelId,
  stateId,
  countId,
  textId,
  barId,
  listId,
  stateLabel,
  countLabel,
  textLabel,
  percent,
  jobs,
  showTimeColumn = false
}) {
  const panel = $(panelId);
  const list = $(listId);
  const stateNode = $(stateId);
  const countNode = $(countId);
  const textNode = $(textId);
  const barNode = $(barId);
  if (!panel || !list || !stateNode || !countNode || !textNode || !barNode) return;
  if(panel.closest(".module-view.hidden"))return;
  if (!jobs.length) {
    panel.classList.add("hidden");
    list.innerHTML = "";
    barNode.style.width = "0%";
    countNode.textContent = "0 / 0";
    textNode.textContent = "Chưa có batch đang chạy.";
    stateNode.textContent = "idle";
    if (showTimeColumn) refreshLoginTwofaCountdowns();
    return;
  }
  panel.classList.remove("hidden");
  stateNode.textContent = stateLabel;
  countNode.textContent = countLabel;
  textNode.textContent = textLabel;
  barNode.style.width = `${percent}%`;
  const orderedJobs = [...jobs].sort((a, b) => {
    const rank = (job) => {
      const status = String(job.status || "").toLowerCase();
      if (["success", "done", "completed", "error", "stopped", "cancelled", "skipped"].includes(status)
        && job.phaseState !== "retry_waiting") return 0;
      if (status === "running") return 1;
      if (status === "queued") return 2;
      if (status === "retry_waiting" || job.phaseState === "retry_waiting") return 3;
      return 2;
    };
    const bankRank = job => job.status === "running" ? 0 : job.status === "queued" ? 1 : 2;
    if (panelId === "changeBankProgressPanel") return bankRank(a) - bankRank(b) || Number(a.batchOrder ?? 0) - Number(b.batchOrder ?? 0);
    return rank(a) - rank(b) || Number(a.batchOrder ?? 0) - Number(b.batchOrder ?? 0);
  });
  const timeColumnHead = showTimeColumn ? `
    <div class="tool-progress-item tool-progress-column-head has-time-column">
      <span>UID</span><span>Trạng thái</span><span>Time</span><span>Tiến độ</span>
    </div>` : `<div class="tool-progress-item tool-progress-column-head"><span>UID</span><span>Trạng thái</span><span>Tiến độ</span></div>`;
  list.innerHTML = timeColumnHead + orderedJobs.slice(0, 80).map((job) => {
    const rawStatus = String(job.status || "queued").toLowerCase();
    const displayStatus = job.manualHandled ? "đã xử lý thủ công" : job.loginNeedsAttention ? "chờ bạn xử lý" : job.loginPaused ? "tạm dừng" : job.phaseState === "retry_waiting" || rawStatus === "retry_waiting"
      ? "chờ chạy lại"
      : job.phaseState === "retry_failed"
        ? "retry vẫn lỗi"
      : job.phase === "retry" && rawStatus === "queued"
        ? "xếp lượt chạy lại"
        : rawStatus === "running" && job.phase === "retry"
          ? "đang chạy lại"
          : rawStatus === "running"
            ? "đang chạy"
            : rawStatus;
    const phaseText = job.phase === "retry" ? "lượt chạy lại" : "lượt đầu";
    const timerEndsAt = showTimeColumn && !job.loginPaused ? Number(job.twofaCountdownEndsAt || 0) : 0;
    const timeCell = showTimeColumn
      ? `<span class="tool-progress-time"${timerEndsAt ? ` data-login-twofa-ends-at="${escapeAttr(String(timerEndsAt))}"` : ""}>${job.loginPaused && job.twofaCountdownEndsAt ? formatLoginTwofaCountdown(Date.now() + Math.max(0, job.twofaCountdownEndsAt - job.loginPausedAt)) : timerEndsAt ? formatLoginTwofaCountdown(timerEndsAt) : ""}</span>`
      : "";
    const uidValue = String(job.uid || (state.profileUidById?.get(String(job.profileId)) || state.profiles.find((profile) => String(profile.id) === String(job.profileId))?.uid) || "").trim();
    const identityCell = /^\d{5,20}$/.test(uidValue)
      ? `<button type="button" class="copy-login-uid" data-copy-login-uid="${escapeAttr(uidValue)}" title="Bấm để sao chép UID">${escapeHtml(uidValue)}</button>`
      : "—";
    return `
    <div class="tool-progress-item${showTimeColumn ? " has-time-column" : ""}"${job.tool === "tool login" ? ` data-login-profile-row="${escapeAttr(job.profileId)}" tabindex="0"` : ""}>
      <span>${identityCell}</span>
      <span class="job-status ${escapeAttr(rawStatus)}">${escapeHtml(displayStatus)}</span>
      ${timeCell}
      <span>${escapeHtml(`${phaseText}: ${job.liveStatus || ""}`)}
      ${job.tool === "check link order" && job.proxyInfo ? `<br><small>${escapeHtml(`Cổng proxy: ${job.proxyInfo.gateway} · IP kiểm tra: ${job.proxyInfo.exitIp} (${job.proxyInfo.country}) · Facebook qua cổng: ${job.proxyInfo.facebookGateway || "đang kiểm tra"}${job.proxyInfo.browserExitIp ? ` · IP trình duyệt: ${job.proxyInfo.browserExitIp}` : ""}`)}</small>` : ""}
      ${job.tool === "tool login" && ["running", "queued"].includes(rawStatus) && job.loginPauseSupported !== false ? `<button type="button" data-login-pause-id="${escapeAttr(job.profileId)}">${job.loginLocalPaused ? "Tiếp tục nick" : "Tạm dừng nick"}</button>${rawStatus === "running" ? `<button type="button" data-login-retry-id="${escapeAttr(job.profileId)}">Chạy lại (F10)</button>` : ""}${rawStatus === "running" ? `<button type="button" data-login-manual-id="${escapeAttr(job.profileId)}">Sửa tên & đóng (F9)</button>` : ""}` : ""}</span>
    </div>
  `; }).join("");
  if (showTimeColumn) refreshLoginTwofaCountdowns();
}

let loginPauseRequestPending = false;
let selectedLoginProfile = "";
async function copyLoginUid(uid) {
  if (!/^\d{5,20}$/.test(uid)) return;
  const status = $("loginUidCopyStatus");
  try {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(uid);
    } catch {
      const previousFocus = document.activeElement;
      const input = document.createElement("textarea");
      input.value = uid;
      input.style.cssText = "position:fixed;left:-9999px;top:0";
      document.body.append(input);
      try {
        input.select();
        if (!document.execCommand("copy")) throw new Error("Copy failed");
      } finally { input.remove(); previousFocus?.focus({ preventScroll: true }); }
    }
    if (status) status.textContent = `Đã sao chép ${uid}`;
  } catch {
    if (status) status.textContent = "Chưa sao chép được. Bôi chọn UID và nhấn Ctrl+C.";
  }
}
const loginRetryPending = new Set();
async function retryLoginProfile(profileId) {
  if (!profileId) { $("loginStatusText").textContent = "Chọn dòng nick cần chạy lại rồi bấm F10."; return; }
  if (loginRetryPending.has(profileId)) return;
  loginRetryPending.add(profileId);
  try {
    await api("/api/tools/login/retry-profile", { method: "POST", body: JSON.stringify({ profileId }) });
    await refreshToolStatus();
  } catch (error) { $("loginStatusText").textContent = error.message; }
  finally { loginRetryPending.delete(profileId); }
}

function openLoginManualProfile(profileId) {
  if (!profileId) { $("loginStatusText").textContent = "Hãy chọn một dòng profile đang chạy trước khi bấm F9."; return; }
  window.openLoginOperatorDialog(async (input) => {
    const { data } = await api("/api/tools/login/manual-profile", { method: "POST", body: JSON.stringify({ ...input, profileId }) });
    await refreshToolStatus();
    return data;
  });
}
async function toggleLoginPause(profileId = "") {
  if (loginPauseRequestPending) return;
  loginPauseRequestPending = true;
  try {
    await api("/api/tools/login/toggle-pause", { method: "POST", body: JSON.stringify({ profileId }) });
    await refreshToolStatus();
  } catch (error) { $("loginStatusText").textContent = error.message; }
  finally { loginPauseRequestPending = false; }
}
$("toggleLoginPause")?.addEventListener("click", () => toggleLoginPause());
document.addEventListener("click", (event) => {
  const row = event.target.closest?.("[data-login-profile-row]");
  if (row) selectedLoginProfile = row.dataset.loginProfileRow;
  const uid = event.target.closest?.("[data-copy-login-uid]");
  if (uid) void copyLoginUid(uid.dataset.copyLoginUid);
  const retry = event.target.closest?.("[data-login-retry-id]");
  if (retry) void retryLoginProfile(retry.dataset.loginRetryId);
  const manual = event.target.closest?.("[data-login-manual-id]");
  if (manual) openLoginManualProfile(manual.dataset.loginManualId);
  const button = event.target.closest?.("[data-login-pause-id]");
  if (button) void toggleLoginPause(button.dataset.loginPauseId);
});
document.addEventListener("keydown", (event) => {
  if (event.code === "F10" && !event.repeat && !$("toggleLoginPause")?.disabled) {
    event.preventDefault();
    const row = event.target.closest?.("[data-login-profile-row]");
    void retryLoginProfile(row?.dataset.loginProfileRow || selectedLoginProfile);
    return;
  }
  if (event.code === "F9" && !event.repeat && !$("toggleLoginPause")?.disabled) {
    event.preventDefault();
    const row = event.target.closest?.("[data-login-profile-row]");
    openLoginManualProfile(row?.dataset.loginProfileRow || selectedLoginProfile);
    return;
  }
  if (event.code !== "F8" || event.repeat || $("toggleLoginPause")?.disabled) return;
  event.preventDefault();
  void toggleLoginPause();
});

function visibleLogs() {
  const query = state.logSearchQuery.trim().toLowerCase();
  return [...state.logs].reverse().filter((log) => {
    if (state.logTypeFilter !== "all" && String(log.type || "") !== state.logTypeFilter) return false;
    if (state.logToolFilter !== "all" && String(log.tool || "") !== state.logToolFilter) return false;
    if (!query) return true;
    const haystack = [
      log.createdAt,
      log.type,
      log.tool,
      log.step,
      log.profileId,
      log.message
    ].join(" ").toLowerCase();
    return haystack.includes(query);
  });
}

function renderLogs() {
  if(state.activeModule!=="logs"){renderActivityLogs();return;}
  if (!$("logRows")) return;
  const logs = visibleLogs();
  $("logCount").textContent = `${logs.length} dòng`;
  const rows = $("logRows");
  if (!logs.length) {
    rows.innerHTML = `<div class="empty">Chưa có nhật ký phù hợp.</div>`;
    return;
  }
  const logHtml=`<div class="activity-list">${logs.map((log) => renderLogEntry(log)).join("")}</div>`;
  if(rows.innerHTML!==logHtml)rows.innerHTML=logHtml;
  renderActivityLogs();
}

function renderActivityLogs() {
  const logs = [...state.logs].reverse().slice(0, 200);
  renderActivityLogBox("profileActivityLog", logs);
  renderActivityLogBox("notificationActivityLog", logs);
  renderActivityLogBox("checkOrderActivityLog", logs);
  renderActivityLogBox("linkOrderActivityLog", logs);
  if (state.activeModule === "changebank") renderActivityLogBox("changeBankActivityLog", logs.filter((entry) => entry.tool === "doi bank"));
  renderActivityLogBox("fullActivityLog", logs);
  renderActivityLogBox("loginActivityLog", logs);
  renderActivityLogBox("postActivityLog", logs);
  renderActivityLogBox("post4vActivityLog", logs);
  renderActivityLogBox("interactionActivityLog", logs);
  renderActivityLogBox("pageActivityLog", logs);
  renderActivityLogBox("avatarActivityLog", logs);
  renderActivityLogBox("passwordActivityLog", logs);
}

function renderActivityLogBox(id, logs) {
  const box = $(id);
  if (!box || box.closest(".module-view.hidden") || box.closest("details:not([open])")) return;
  const signature=logs.map(log=>log.id||JSON.stringify(log)).join("|");
  if(box.dataset.logSignature===signature)return;
  box.dataset.logSignature=signature;
  if (!logs.length) {
    box.innerHTML = `<div class="empty">Chưa có nhật ký.</div>`;
    return;
  }
  box.innerHTML = `<div class="activity-list">${logs.map((log) => renderLogEntry(log, true)).join("")}</div>`;
}

function renderLogEntry(log, compact = false) {
  const time = escapeHtml(formatLogTime(log.createdAt));
  const type = escapeHtml(log.type || "info");
  const typeClass = escapeAttr(log.type || "info");
  const step = escapeHtml(log.step || "Đang xử lý");
  const tool = escapeHtml(log.tool || "");
  const profileId = escapeHtml(log.profileId || "");
  const detail = escapeHtml(log.detail || "");
  const message = escapeHtml(log.message || "");
  return `
    <article class="activity-entry ${compact ? "compact" : ""}">
      <div class="activity-entry-header">
        <div class="activity-entry-title">
          <span class="activity-entry-time">${time}</span>
          <span class="activity-entry-step">${step}</span>
        </div>
        <div class="activity-entry-tags">
          <span class="activity-tag log-type-${typeClass}">${type}</span>
          ${tool ? `<span class="activity-tag">${tool}</span>` : ""}
          ${profileId ? `<span class="activity-tag">${profileId}</span>` : ""}
        </div>
      </div>
      <div class="activity-entry-body">
        ${message || "Không có nội dung."}
        ${detail && detail !== message ? `<small>${detail}</small>` : ""}
      </div>
    </article>
  `;
}

function formatLogTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value || "");
  return date.toLocaleString("vi-VN", { hour12: false });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}

function ensureReloadUiButton() {
  const refreshBtn = $("refreshBtn");
  if (!refreshBtn || $("reloadUiBtn")) return;
  const button = document.createElement("button");
  button.id = "reloadUiBtn";
  button.className = "ghost-btn";
  button.innerHTML = '<span class="btn-icon">⟳</span><span>Tải lại giao diện</span>';
  refreshBtn.parentElement?.insertBefore(button, refreshBtn);
}

async function restartBackend() {
  const button = $("manualRestartBtn");
  if (button) button.disabled = true;
  try {
    if (!window.confirm("Reset backend ngay bây giờ? Nếu đang có job chạy thì job đó sẽ bị dừng ngay.")) {
      return;
    }
    setStatus("Đang khởi động lại backend...");
    const restartResult = await api("/api/restart-manual", { method: "POST", body: "{}" });
    const previousStartedAt = restartResult?.data?.startedAt || "";
    for (let attempt = 0; attempt < 40; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      try {
        const response = await fetch(`/api/runtime?t=${Date.now()}`, { cache: "no-store" });
        if (!response.ok) continue;
        const payload = await response.json();
        const runtime = payload?.data || {};
        if (runtime.startedAt && runtime.startedAt !== previousStartedAt && !runtime.restarting) {
          window.location.reload();
          return;
        }
      } catch {}
    }
    setStatus("Backend chưa lên lại. Hãy bấm Tải lại giao diện sau vài giây.", true);
  } catch (error) {
    setStatus(error.message || "Không khởi động lại được backend.", true);
  } finally {
    if (button) button.disabled = false;
  }
}

async function updateOnline() {
  const button = $("onlineUpdateBtn");
  const statusNode = $("onlineUpdateStatus");
  if (button) button.disabled = true;
  if (statusNode) {
    statusNode.textContent = "Đang tải bản cập nhật...";
    statusNode.className = "config-note";
  }
  try {
    const { data } = await api("/api/update/online", { method: "POST", body: "{}" });
    const updated = Number(data?.updated || 0);
    const skipped = Number(data?.skipped || 0);
    const version = data?.version || "";
    const message = updated
      ? `Đã cập nhật ${updated} file lên bản ${version}, bỏ qua ${skipped}. Hãy reset backend hoặc tắt mở lại tool.`
      : `Tool đã ở bản mới nhất ${version}. Không có file cần đổi.`;
    if (statusNode) statusNode.textContent = message;
    setStatus(message, false);
  } catch (error) {
    const message = error.message || "Không cập nhật online được.";
    if (statusNode) {
      statusNode.textContent = message;
      statusNode.className = "config-note error";
    }
    setStatus(message, true);
  } finally {
    if (button) button.disabled = false;
  }
}

async function stopCurrentTool() {
  try {
    const { data } = await api("/api/tools/stop", { method: "POST", body: "{}" });
    const toolName = data?.tool || "tool hien tai";
    setStatus(`Đã gửi lệnh dừng hẳn cho ${toolName}.`);
    if ($("changeBankStatus") && state.activeModule === "changebank") $("changeBankStatus").textContent = "Đã yêu cầu dừng. Đang chờ các lần gửi đang xử lý.";
    if ($("fullStatusText") && state.activeModule === "full") $("fullStatusText").textContent = "Đã gửi lệnh dừng hẳn.";
    if ($("postStatusText") && state.activeModule === "post") $("postStatusText").textContent = "Đã gửi lệnh dừng hẳn.";
    if ($("post4vStatusText") && state.activeModule === "post4v") $("post4vStatusText").textContent = "Đã gửi lệnh dừng hẳn.";
    if ($("passwordStatusText") && state.activeModule === "passwords") $("passwordStatusText").textContent = "Đã gửi lệnh dừng hẳn.";
    if ($("notificationStatusText") && state.activeModule === "notifications") $("notificationStatusText").textContent = "Đã gửi lệnh dừng hẳn.";
    if ($("checkOrderStatusText") && state.activeModule === "checkorder") $("checkOrderStatusText").textContent = "Đã gửi lệnh dừng hẳn.";
    if ($("linkOrderStatusText") && state.activeModule === "linkorder") $("linkOrderStatusText").textContent = "Đã gửi lệnh dừng hẳn.";
  } catch (error) {
    setStatus(error.message || "Không gửi được lệnh dừng hẳn.", true);
  }
}

ensureReloadUiButton();
if ($("browserApiProvider")) {
  $("browserApiProvider").addEventListener("change", () => switchEngine($("browserApiProvider").value).catch((error) => setStatus(error.message, true)));
}
if ($("engineSwitchGpm")) $("engineSwitchGpm").addEventListener("click", () => switchEngine("gpm").catch((error) => setStatus(error.message, true)));
if ($("engineSwitchHide")) $("engineSwitchHide").addEventListener("click", () => switchEngine("hide").catch((error) => setStatus(error.message, true)));
$("saveConfig").addEventListener("click", saveConfig);
if ($("saveFullConfig")) $("saveFullConfig").addEventListener("click", saveConfig);
if ($("saveCheckOrderConfig")) $("saveCheckOrderConfig").addEventListener("click", saveConfig);
if ($("saveLinkOrderConfig")) $("saveLinkOrderConfig").addEventListener("click", saveConfig);
if ($("savePostConfig")) $("savePostConfig").addEventListener("click", savePostConfig);
if ($("savePost4VConfig")) $("savePost4VConfig").addEventListener("click", () => savePost4VConfig().catch((error) => {
  $("post4vStatusText").textContent = error.message;
}));
if ($("saveInteractionConfig")) $("saveInteractionConfig").addEventListener("click", saveConfig);
if ($("savePageConfig")) $("savePageConfig").addEventListener("click", saveConfig);
if ($("pageAccessUid")) {
  const recipient = $("pageAccessUid");
  const feedback = $("pageAccessFeedback");
  recipient.value = localStorage.getItem("pageAccessUid") || "";
  recipient.addEventListener("input", () => {
    const uid = recipient.value.trim();
    feedback.textContent = "";
    if (/^\d+$/.test(uid)) localStorage.setItem("pageAccessUid", uid);
    else localStorage.removeItem("pageAccessUid");
  });
  $("copyPageAccessUid").addEventListener("click", async () => {
    const uid = recipient.value.trim();
    if (!/^\d+$/.test(uid)) {
      feedback.textContent = "Nhập UID chỉ gồm chữ số.";
      return;
    }
    try {
      await navigator.clipboard.writeText(uid);
      feedback.textContent = "Đã sao chép UID.";
    } catch {
      recipient.select();
      feedback.textContent = "Nhấn Ctrl+C để sao chép UID.";
    }
  });
}
if ($("saveAvatarConfig")) $("saveAvatarConfig").addEventListener("click", saveConfig);
if ($("saveProxyConfig")) $("saveProxyConfig").addEventListener("click", saveConfig);
if ($("stateProxyEnabled")) $("stateProxyEnabled").addEventListener("change", () => saveStateProxyConfig().catch((error) => setStatus(error.message, true)));
if ($("stateProxyProvider")) $("stateProxyProvider").addEventListener("change", () => {
  const nextConfig = { ...(state.config || {}), ...readProxyConfigForm() };
  renderStateProxyConfig(nextConfig);
  saveStateProxyConfig().catch((error) => setStatus(error.message, true));
});
if ($("saveStateProxyBtn")) $("saveStateProxyBtn").addEventListener("click", () => saveStateProxyConfig().catch((error) => setStatus(error.message, true)));
if ($("applyStateProxyBtn")) $("applyStateProxyBtn").addEventListener("click", () => applyStateProxyNow().catch((error) => {
  if ($("stateProxySummary")) $("stateProxySummary").textContent = error.message;
  setStatus(error.message, true);
  refreshStateProxyStatus().catch(() => {});
}));
if ($("checkStateProxyBtn")) $("checkStateProxyBtn").addEventListener("click", () => checkStateProxyPool().catch((error) => setStatus(error.message, true)));
if ($("createNineProxyBtn")) $("createNineProxyBtn").addEventListener("click", () => createNineProxyConnections().catch((error) => setStatus(error.message, true)));
if ($("toggleStateProxyPanelBtn")) $("toggleStateProxyPanelBtn").addEventListener("click", toggleStateProxyPanel);
if ($("addStateProxyBtn")) $("addStateProxyBtn").addEventListener("click", () => addStateProxyState().catch((error) => setStatus(error.message, true)));
if ($("addClipProxyAsnBtn")) $("addClipProxyAsnBtn").addEventListener("click", () => addClipProxyAsn().catch((error) => setStatus(error.message, true)));
if ($("clipProxyAsnList")) $("clipProxyAsnList").addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const index = Number(button.dataset.index || -1);
  const action = button.dataset.action;
  const task = action === "edit-clip-asn" ? editClipProxyAsn(index) : deleteClipProxyAsn(index);
  task.catch((error) => setStatus(error.message, true));
});
if ($("newClipProxyAsn")) $("newClipProxyAsn").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addClipProxyAsn().catch((error) => setStatus(error.message, true));
  }
});
if ($("newStateProxyState")) $("newStateProxyState").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addStateProxyState().catch((error) => setStatus(error.message, true));
  }
});
if ($("manualRestartBtn")) $("manualRestartBtn").addEventListener("click", restartBackend);
if ($("restoreSheetConfigBtn")) $("restoreSheetConfigBtn").addEventListener("click", async () => {
  const button = $("restoreSheetConfigBtn");
  button.disabled = true;
  try {
    const { config } = await api("/api/config/restore-sheets", { method: "POST", body: "{}" });
    await loadConfig();
    state.currentHideAccount = null;
    state.currentSpreadsheetId = config.spreadsheetId || "";
    state.sheetRegistryRevision = 0;
    state.sheetRegistrySavedRevision = 0;
    renderSpreadsheetList();
    setStatus("Đã khôi phục link Sheet từ bản sao lưu trên máy này.");
  } catch (error) { setStatus(error.message, true); }
  finally { button.disabled = false; }
});
if ($("onlineUpdateBtn")) $("onlineUpdateBtn").addEventListener("click", updateOnline);
$("addSpreadsheetIdBtn").addEventListener("click", addSpreadsheetId);
$("newSpreadsheetId").addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    addSpreadsheetId();
  }
});
if ($("reloadUiBtn")) $("reloadUiBtn").addEventListener("click", () => window.location.reload());
document.addEventListener("wheel", (event) => markRuntimeTableUserScroll(event.target), { passive: true, capture: true });
document.addEventListener("pointerdown", (event) => markRuntimeTableUserScroll(event.target), { passive: true, capture: true });
document.addEventListener("touchstart", (event) => markRuntimeTableUserScroll(event.target), { passive: true, capture: true });
document.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) {
    markRuntimeTableUserScroll(event.target);
  }
}, { capture: true });
$("refreshBtn").addEventListener("click", refreshHide);
$("syncBtn").addEventListener("click", syncSheet);
if ($("reloadSheetCacheBtn")) $("reloadSheetCacheBtn").addEventListener("click", reloadSheetCache);
document.querySelectorAll(".module-item").forEach((button) => {
  button.addEventListener("click", () => setActiveModule(button.dataset.module || "profiles"));
});
if ($("runCheckOrderSelectedBtn")) $("runCheckOrderSelectedBtn").addEventListener("click", () => {
  startCheckOrder([...state.selectedCheckOrderIds]);
});
if ($("runCheckOrderFolderBtn")) $("runCheckOrderFolderBtn").addEventListener("click", () => {
  startCheckOrder(checkOrderProfiles().map((profile) => profile.id));
});
if ($("stopCheckOrderBtn")) $("stopCheckOrderBtn").addEventListener("click", stopCurrentTool);
if ($("runLinkOrderBtn")) $("runLinkOrderBtn").addEventListener("click", startLinkOrder);
if ($("stopLinkOrderBtn")) $("stopLinkOrderBtn").addEventListener("click", stopCurrentTool);
if ($("addMarketplaceSheetBtn")) $("addMarketplaceSheetBtn").addEventListener("click", addMarketplaceCheckSheet);
if ($("checkOrderSearchInput")) $("checkOrderSearchInput").addEventListener("input", (event) => {
  state.checkOrderSearchQuery = event.target.value;
  state.checkOrderBulkSearchQuery = event.target.value;
  renderCheckOrderRows();
});
if ($("clearCheckOrderSelectionBtn")) $("clearCheckOrderSelectionBtn").addEventListener("click", () => {
  state.selectedCheckOrderIds.clear();
  renderCheckOrderRows();
});
if ($("selectAllCheckOrderRows")) $("selectAllCheckOrderRows").addEventListener("change", (event) => {
  for (const profile of checkOrderProfiles()) {
    if (event.target.checked) state.selectedCheckOrderIds.add(profile.id);
    else state.selectedCheckOrderIds.delete(profile.id);
  }
  renderCheckOrderRows();
});
if ($("openLogsFromCheckOrderBtn")) $("openLogsFromCheckOrderBtn").addEventListener("click", () => setActiveModule("logs"));
if ($("openLogsFromLinkOrderBtn")) $("openLogsFromLinkOrderBtn").addEventListener("click", () => setActiveModule("logs"));
$("runNotificationSelectedBtn").addEventListener("click", () => {
  startCheckNotifications([...state.selectedNotificationIds]);
});
if ($("stopNotificationBtn")) $("stopNotificationBtn").addEventListener("click", stopCurrentTool);
$("runNotificationTodoBtn").addEventListener("click", () => {
  const ids = notificationProfiles().filter((profile) => !isNotificationDone(profile)).map((profile) => profile.id);
  startCheckNotifications(ids);
});
$("notificationSearchInput").addEventListener("input", (event) => {
  state.notificationSearchQuery = event.target.value;
  state.notificationBulkSearchQuery = event.target.value;
  renderNotificationRows();
});
$("notificationProgressFilter").addEventListener("change", (event) => {
  state.notificationProgressFilter = event.target.value;
  renderNotificationRows();
});
$("notificationResultFilter").addEventListener("change", (event) => {
  state.notificationResultFilter = event.target.value;
  renderNotificationRows();
});
$("refreshLogsBtn").addEventListener("click", refreshToolStatus);
$("openLogsModuleBtn").addEventListener("click", () => setActiveModule("logs"));
$("openLogsFromNotificationBtn").addEventListener("click", () => setActiveModule("logs"));
$("logSearchInput").addEventListener("input", (event) => {
  state.logSearchQuery = event.target.value;
  renderLogs();
});
$("logTypeFilter").addEventListener("change", (event) => {
  state.logTypeFilter = event.target.value;
  renderLogs();
});
$("logToolFilter").addEventListener("change", (event) => {
  state.logToolFilter = event.target.value;
  renderLogs();
});
$("clearLogFilterBtn").addEventListener("click", () => {
  state.logSearchQuery = "";
  state.logTypeFilter = "all";
  state.logToolFilter = "all";
  $("logSearchInput").value = "";
  $("logTypeFilter").value = "all";
  $("logToolFilter").value = "all";
  renderLogs();
});
$("clearNotificationSelectionBtn").addEventListener("click", () => {
  state.selectedNotificationIds.clear();
  renderNotificationRows();
});
$("selectAllNotificationRows").addEventListener("change", (event) => {
  for (const profile of notificationProfiles()) {
    if (event.target.checked) state.selectedNotificationIds.add(profile.id);
    else state.selectedNotificationIds.delete(profile.id);
  }
  renderNotificationRows();
});
$("runFullSelectedBtn").addEventListener("click", () => {
  startLamFull([...state.selectedFullIds]);
});
if ($("runLoginSelectedBtn")) $("runLoginSelectedBtn").addEventListener("click", () => {
  startToolLogin([...state.selectedLoginIds]);
});
if ($("runLoginAllBtn")) $("runLoginAllBtn").addEventListener("click", () => {
  startToolLogin(loginProfiles().map((profile) => profile.id));
});
if ($("stopLoginBtn")) $("stopLoginBtn").addEventListener("click", stopCurrentTool);
if ($("saveLoginConfig")) $("saveLoginConfig").addEventListener("click", async () => {
  try {
    await saveConfig();
    $("loginStatusText").textContent = "Đã lưu cấu hình Tool Login.";
  } catch (error) {
    $("loginStatusText").textContent = error.message;
  }
});
if ($("loginSearchInput")) $("loginSearchInput").addEventListener("input", (event) => {
  state.loginSearchQuery = event.target.value;
  state.loginBulkSearchQuery = event.target.value;
  renderLoginRows();
});
if ($("clearLoginSelectionBtn")) $("clearLoginSelectionBtn").addEventListener("click", () => {
  state.selectedLoginIds.clear();
  renderLoginRows();
});
if ($("selectAllLoginRows")) $("selectAllLoginRows").addEventListener("change", (event) => {
  for (const profile of loginProfiles()) {
    if (event.target.checked) state.selectedLoginIds.add(profile.id);
    else state.selectedLoginIds.delete(profile.id);
  }
  renderLoginRows();
});
if ($("openLogsFromLoginBtn")) $("openLogsFromLoginBtn").addEventListener("click", () => setActiveModule("logs"));
if ($("stopFullBtn")) $("stopFullBtn").addEventListener("click", stopCurrentTool);
$("runFullTodoBtn").addEventListener("click", () => {
  const ids = fullProfiles().filter((profile) => !isFullDone(profile)).map((profile) => profile.id);
  startLamFull(ids);
});
if ($("runPostSelectedBtn")) $("runPostSelectedBtn").addEventListener("click", () => {
  startDangBai([...state.selectedPostIds]);
});
if ($("stopPostBtn")) $("stopPostBtn").addEventListener("click", stopCurrentTool);
if ($("runPostTodoBtn")) $("runPostTodoBtn").addEventListener("click", () => {
  const ids = postProfiles().filter((profile) => !isPostDone(profile)).map((profile) => profile.id);
  startDangBai(ids);
});
if ($("runPost4VSelectedBtn")) $("runPost4VSelectedBtn").addEventListener("click", () => {
  startDangBai4V([...state.selectedPost4VIds]);
});
if ($("runPost4VAllBtn")) $("runPost4VAllBtn").addEventListener("click", () => {
  startDangBai4V(post4VProfiles().map((profile) => profile.id));
});
if ($("stopPost4VBtn")) $("stopPost4VBtn").addEventListener("click", stopCurrentTool);
if ($("runRenewStandaloneBtn")) $("runRenewStandaloneBtn").addEventListener("click", () => {
  startRenewStandalone([...state.selectedInteractionIds]);
});
if ($("runInteractionSelectedBtn")) $("runInteractionSelectedBtn").addEventListener("click", () => {
  startInteraction([...state.selectedInteractionIds]);
});
if ($("stopInteractionBtn")) $("stopInteractionBtn").addEventListener("click", stopCurrentTool);
if ($("runInteractionTodoBtn")) $("runInteractionTodoBtn").addEventListener("click", () => {
  const ids = interactionProfiles().filter((profile) => !isInteractionDone(profile)).map((profile) => profile.id);
  startInteraction(ids);
});
if ($("runPageSelectedBtn")) $("runPageSelectedBtn").addEventListener("click", () => {
  startCreatePage([...state.selectedPageIds]);
});
if ($("stopPageBtn")) $("stopPageBtn").addEventListener("click", stopCurrentTool);
if ($("runPageTodoBtn")) $("runPageTodoBtn").addEventListener("click", () => {
  const ids = pageProfiles().filter((profile) => !isPageDone(profile)).map((profile) => profile.id);
  startCreatePage(ids);
});
if ($("runAvatarSelectedBtn")) $("runAvatarSelectedBtn").addEventListener("click", () => {
  startAvatar([...state.selectedAvatarIds]);
});
if ($("stopAvatarBtn")) $("stopAvatarBtn").addEventListener("click", stopCurrentTool);
if ($("runAvatarTodoBtn")) $("runAvatarTodoBtn").addEventListener("click", () => {
  const ids = avatarProfiles().filter((profile) => !isAvatarDone(profile)).map((profile) => profile.id);
  startAvatar(ids);
});
if ($("runPasswordSelectedBtn")) $("runPasswordSelectedBtn").addEventListener("click", () => {
  startFillPasswords([...state.selectedPasswordIds]);
});
if ($("stopPasswordBtn")) $("stopPasswordBtn").addEventListener("click", stopCurrentTool);
if ($("runPasswordFolderBtn")) $("runPasswordFolderBtn").addEventListener("click", () => {
  startFillPasswords(passwordProfiles().map((profile) => profile.id));
});
if ($("runPasswordTodoBtn")) $("runPasswordTodoBtn").addEventListener("click", () => {
  startFillPasswords(passwordProfiles().filter((profile) => passwordMissing(profile)).map((profile) => profile.id));
});
if ($("prepareProxyBtn")) $("prepareProxyBtn").addEventListener("click", prepareProxyPorts);
if ($("checkProxyBtn")) $("checkProxyBtn").addEventListener("click", checkProxyPorts);
if ($("assignProxyBtn")) $("assignProxyBtn").addEventListener("click", assignProxyToSelected);
if ($("clearProxySelectionBtn")) $("clearProxySelectionBtn").addEventListener("click", () => {
  state.selectedProxyIds.clear();
  renderProxyRows();
});
if ($("selectAllProxyRows")) $("selectAllProxyRows").addEventListener("change", (event) => {
  for (const profile of proxyProfiles()) {
    if (event.target.checked) state.selectedProxyIds.add(profile.id);
    else state.selectedProxyIds.delete(profile.id);
  }
  renderProxyRows();
});
if ($("passwordSearchInput")) $("passwordSearchInput").addEventListener("input", (event) => {
  state.passwordSearchQuery = event.target.value;
  state.passwordBulkSearchQuery = event.target.value;
  renderPasswordRows();
});
if ($("clearPasswordSelectionBtn")) $("clearPasswordSelectionBtn").addEventListener("click", () => {
  state.selectedPasswordIds.clear();
  renderPasswordRows();
});
if ($("selectAllPasswordRows")) $("selectAllPasswordRows").addEventListener("change", (event) => {
  for (const profile of passwordProfiles()) {
    if (event.target.checked) state.selectedPasswordIds.add(profile.id);
    else state.selectedPasswordIds.delete(profile.id);
  }
  renderPasswordRows();
});
$("pauseFullBtn").addEventListener("click", async () => {
  try {
    await api("/api/tools/lam-full/pause", { method: "POST", body: "{}" });
    $("fullStatusText").textContent = "Đã gửi lệnh dừng tạm.";
  } catch (error) {
    $("fullStatusText").textContent = error.message;
  }
});
$("resumeFullBtn").addEventListener("click", async () => {
  try {
    await api("/api/tools/lam-full/resume", { method: "POST", body: "{}" });
    $("fullStatusText").textContent = "Đã gửi lệnh tiếp tục.";
  } catch (error) {
    $("fullStatusText").textContent = error.message;
  }
});
$("fullSearchInput").addEventListener("input", (event) => {
  state.fullSearchQuery = event.target.value;
  state.fullBulkSearchQuery = event.target.value;
  renderFullRows();
});
$("fullProgressFilter").addEventListener("change", (event) => {
  state.fullProgressFilter = event.target.value;
  renderFullRows();
});
$("fullResultFilter").addEventListener("change", (event) => {
  state.fullResultFilter = event.target.value;
  renderFullRows();
});
$("clearFullSelectionBtn").addEventListener("click", () => {
  state.selectedFullIds.clear();
  renderFullRows();
});
$("selectAllFullRows").addEventListener("change", (event) => {
  for (const profile of fullProfiles()) {
    if (event.target.checked) state.selectedFullIds.add(profile.id);
    else state.selectedFullIds.delete(profile.id);
  }
  renderFullRows();
});
if ($("postSearchInput")) $("postSearchInput").addEventListener("input", (event) => {
  state.postSearchQuery = event.target.value;
  state.postBulkSearchQuery = event.target.value;
  renderPostRows();
});
if ($("postProgressFilter")) $("postProgressFilter").addEventListener("change", (event) => {
  state.postProgressFilter = event.target.value;
  renderPostRows();
});
if ($("postResultFilter")) $("postResultFilter").addEventListener("change", (event) => {
  state.postResultFilter = event.target.value;
  renderPostRows();
});
if ($("clearPostSelectionBtn")) $("clearPostSelectionBtn").addEventListener("click", () => {
  state.selectedPostIds.clear();
  renderPostRows();
});
if ($("selectAllPostRows")) $("selectAllPostRows").addEventListener("change", (event) => {
  for (const profile of postProfiles()) {
    if (event.target.checked) state.selectedPostIds.add(profile.id);
    else state.selectedPostIds.delete(profile.id);
  }
  renderPostRows();
});
if ($("post4vSearchInput")) $("post4vSearchInput").addEventListener("input", (event) => {
  state.post4VSearchQuery = event.target.value;
  state.post4VBulkSearchQuery = event.target.value;
  renderPost4VRows();
});
if ($("clearPost4VSelectionBtn")) $("clearPost4VSelectionBtn").addEventListener("click", () => {
  state.selectedPost4VIds.clear();
  renderPost4VRows();
});
if ($("selectAllPost4VRows")) $("selectAllPost4VRows").addEventListener("change", (event) => {
  for (const profile of post4VProfiles()) {
    if (event.target.checked) state.selectedPost4VIds.add(profile.id);
    else state.selectedPost4VIds.delete(profile.id);
  }
  renderPost4VRows();
});
let post4VConfigSaveTimer = null;
["fourVPostDataRoot", "fourVPostSuccessPrefix", "fourVPostSpreadsheetId", "fourVPostPriceMin", "fourVPostPriceMax", "fourVPostPackageWeight", "fourVPostCondition", "fourVPostUnknownRetryCount"].forEach((id) => {
  $(id)?.addEventListener("change", () => {
    window.clearTimeout(post4VConfigSaveTimer);
    post4VConfigSaveTimer = window.setTimeout(() => {
      savePost4VConfig({ quiet: true }).catch((error) => {
        if ($("post4vStatusText")) $("post4vStatusText").textContent = error.message;
      });
    }, 300);
  });
});
if ($("interactionSearchInput")) $("interactionSearchInput").addEventListener("input", (event) => {
  state.interactionSearchQuery = event.target.value;
  state.interactionBulkSearchQuery = event.target.value;
  renderInteractionRows();
});
if ($("interactionProgressFilter")) $("interactionProgressFilter").addEventListener("change", (event) => {
  state.interactionProgressFilter = event.target.value;
  renderInteractionRows();
});
if ($("interactionResultFilter")) $("interactionResultFilter").addEventListener("change", (event) => {
  state.interactionResultFilter = event.target.value;
  renderInteractionRows();
});
if ($("clearInteractionSelectionBtn")) $("clearInteractionSelectionBtn").addEventListener("click", () => {
  state.selectedInteractionIds.clear();
  renderInteractionRows();
});
if ($("selectAllInteractionRows")) $("selectAllInteractionRows").addEventListener("change", (event) => {
  for (const profile of interactionProfiles()) {
    if (event.target.checked) state.selectedInteractionIds.add(profile.id);
    else state.selectedInteractionIds.delete(profile.id);
  }
  renderInteractionRows();
});
if ($("pageSearchInput")) $("pageSearchInput").addEventListener("input", (event) => {
  state.pageSearchQuery = event.target.value;
  state.pageBulkSearchQuery = event.target.value;
  renderPageRows();
});
if ($("pageProgressFilter")) $("pageProgressFilter").addEventListener("change", (event) => {
  state.pageProgressFilter = event.target.value;
  renderPageRows();
});
if ($("pageResultFilter")) $("pageResultFilter").addEventListener("change", (event) => {
  state.pageResultFilter = event.target.value;
  renderPageRows();
});
if ($("clearPageSelectionBtn")) $("clearPageSelectionBtn").addEventListener("click", () => {
  state.selectedPageIds.clear();
  renderPageRows();
});
if ($("selectAllPageRows")) $("selectAllPageRows").addEventListener("change", (event) => {
  for (const profile of pageProfiles()) {
    if (event.target.checked) state.selectedPageIds.add(profile.id);
    else state.selectedPageIds.delete(profile.id);
  }
  renderPageRows();
});
if ($("avatarSearchInput")) $("avatarSearchInput").addEventListener("input", (event) => {
  state.avatarSearchQuery = event.target.value;
  state.avatarBulkSearchQuery = event.target.value;
  renderAvatarRows();
});
if ($("avatarProgressFilter")) $("avatarProgressFilter").addEventListener("change", (event) => {
  state.avatarProgressFilter = event.target.value;
  renderAvatarRows();
});
if ($("avatarResultFilter")) $("avatarResultFilter").addEventListener("change", (event) => {
  state.avatarResultFilter = event.target.value;
  renderAvatarRows();
});
if ($("clearAvatarSelectionBtn")) $("clearAvatarSelectionBtn").addEventListener("click", () => {
  state.selectedAvatarIds.clear();
  renderAvatarRows();
});
if ($("selectAllAvatarRows")) $("selectAllAvatarRows").addEventListener("change", (event) => {
  for (const profile of avatarProfiles()) {
    if (event.target.checked) state.selectedAvatarIds.add(profile.id);
    else state.selectedAvatarIds.delete(profile.id);
  }
  renderAvatarRows();
});
if ($("openLogsFromPasswordBtn")) $("openLogsFromPasswordBtn").addEventListener("click", () => setActiveModule("logs"));
$("openLogsFromFullBtn").addEventListener("click", () => setActiveModule("logs"));
if ($("openLogsFromPostBtn")) $("openLogsFromPostBtn").addEventListener("click", () => setActiveModule("logs"));
if ($("openLogsFromPost4VBtn")) $("openLogsFromPost4VBtn").addEventListener("click", () => setActiveModule("logs"));
if ($("openLogsFromInteractionBtn")) $("openLogsFromInteractionBtn").addEventListener("click", () => setActiveModule("logs"));
if ($("openLogsFromPageBtn")) $("openLogsFromPageBtn").addEventListener("click", () => setActiveModule("logs"));
if ($("openLogsFromAvatarBtn")) $("openLogsFromAvatarBtn").addEventListener("click", () => setActiveModule("logs"));
$("searchInput").addEventListener("input", (event) => {
  state.searchQuery = event.target.value;
  state.bulkSearchQuery = event.target.value;
  renderRows();
});
$("sortKey").addEventListener("change", (event) => {
  state.sortKey = event.target.value;
  renderRows();
});
$("sortDir").addEventListener("change", (event) => {
  state.sortDir = event.target.value;
  renderRows();
});
$("clearSelectionBtn").addEventListener("click", () => {
  state.selectedIds.clear();
  renderRows();
});
$("selectAllRows").addEventListener("change", (event) => {
  for (const profile of visibleProfiles()) {
    if (event.target.checked) state.selectedIds.add(profile.id);
    else state.selectedIds.delete(profile.id);
  }
  renderRows();
});
document.querySelectorAll(".collapse-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    button.closest(".collapsible")?.classList.toggle("open");
  });
});

loadConfig()
  .then(() => refreshStateProxyStatus())
  .then(() => refreshHide({ silent: false }))
  .then(() => {
    scheduleHideRefresh();
    scheduleStateProxyRealtime();
  })
  .catch((error) => setStatus(error.message, true));

// Populate a collapsed log only when the user opens it.
document.querySelectorAll("details.link-log-sidebar").forEach(panel=>panel.addEventListener("toggle",()=>{if(panel.open)renderActivityLogs();}));

const stateFillSelected=new Set();
function stateFillProfiles(){const query=($("stateFillSearch")?.value||"").trim().toLowerCase();return state.profiles.filter(profile=>(state.selectedFolderId==="all"||profile.folderId===state.selectedFolderId)&&(!query||`${profile.name} ${profile.uid}`.toLowerCase().includes(query))).sort(compareProfiles);}
function renderStateFillRows(){
 const profiles=stateFillProfiles(),rows=$("stateFillRows");if(!rows)return;
 const visible=pageProfileTable(profiles,rows,renderStateFillRows);
 rows.innerHTML=visible.map(profile=>`<tr><td><input type="checkbox" class="state-fill-check" data-id="${escapeAttr(profile.id)}" ${stateFillSelected.has(profile.id)?"checked":""}></td><td>${escapeHtml(profile.name)}</td><td>${escapeHtml(profile.uid||"")}</td><td>${escapeHtml(sheetValue(profile,"bang")||"")}</td><td>${escapeHtml(profile.folderName)}</td><td data-state-fill-result="${escapeAttr(profile.id)}">${escapeHtml(state.runtimeJobsById?.get(profile.id)?.tool==="dien bang" ? state.runtimeJobsById.get(profile.id).liveStatus : "—")}</td></tr>`).join("");
 $("stateFillCount").textContent=`${profiles.length} profile · ${stateFillSelected.size} đã chọn`;
 const selected=profiles.filter(profile=>stateFillSelected.has(profile.id)).length;
 $("stateFillSelectAll").checked=profiles.length>0&&selected===profiles.length;$("stateFillSelectAll").indeterminate=selected>0&&selected<profiles.length;
 rows.onchange=event=>{const input=event.target.closest(".state-fill-check");if(!input)return;if(input.checked)stateFillSelected.add(input.dataset.id);else stateFillSelected.delete(input.dataset.id);$("stateFillCount").textContent=`${profiles.length} profile · ${stateFillSelected.size} đã chọn`;};
}
async function runStateFill(ids,onlyMissing=false){
 if(!ids.length){$("stateFillStatus").textContent="Chọn ít nhất một profile.";return;}
 try{await saveConfig();$("stateFillStatus").textContent="Đang bắt đầu điền bang…";await api("/api/tools/dien-bang",{method:"POST",body:JSON.stringify({profileIds:orderProfileIdsTopDown(ids,"stateFillRows"),onlyMissing})});startToolStatusPolling();await refreshToolStatus();}
 catch(error){$("stateFillStatus").textContent=error.message;}
}
$("stateFillSearch")?.addEventListener("input",renderStateFillRows);
$("stateFillSelectAll")?.addEventListener("change",event=>{for(const profile of stateFillProfiles()){if(event.target.checked)stateFillSelected.add(profile.id);else stateFillSelected.delete(profile.id);}renderStateFillRows();});
$("stateFillRunSelected")?.addEventListener("click",()=>runStateFill([...stateFillSelected]));
$("stateFillRunAll")?.addEventListener("click",()=>runStateFill(stateFillProfiles().map(profile=>profile.id)));
$("stateFillStop")?.addEventListener("click",stopCurrentTool);

$("stateFillRunMissing")?.addEventListener("click",()=>runStateFill(stateFillProfiles().filter(profile=>!String(sheetValue(profile,"bang")||"").trim()).map(profile=>profile.id),true));

const changeBankSelected = new Set();

function changeBankProfiles() {
  const query = $("changeBankSearch").value;
  const terms = parseBulkTerms(query);
  const profiles = state.profiles.filter((profile) => {
    const uid = String(profile.uid || sheetValue(profile, "uid") || "");
    return (state.selectedFolderId === "all" || profile.folderId === state.selectedFolderId)
      && (!terms.length || terms.some((term) => uid.includes(term)));
  });
  return orderProfilesByPastedTerms(profiles.sort(compareProfiles), query, "");
}

function updateChangeBankSelection(profiles) {
  const selected = profiles.filter(({ id }) => changeBankSelected.has(id)).length;
  $("changeBankCount").textContent = `${profiles.length} profile · ${changeBankSelected.size} đã chọn`;
  $("changeBankSelectAll").checked = selected > 0 && selected === profiles.length;
  $("changeBankSelectAll").indeterminate = selected > 0 && selected < profiles.length;
}

function renderChangeBankRows() {
  const rows = $("changeBankRows");
  const profiles = changeBankProfiles();
  const visible = pageProfileTable(profiles, rows, renderChangeBankRows);
  rows.innerHTML = visible.map((profile) => {
    const job = state.runtimeJobsById?.get(profile.id);
    return `<tr>
      <td><input type="checkbox" data-bank-profile="${escapeAttr(profile.id)}" aria-label="Chọn profile" ${changeBankSelected.has(profile.id) ? "checked" : ""}></td>
      <td>${escapeHtml(profile.name)}</td><td>${escapeHtml(profile.uid || sheetValue(profile, "uid") || "")}</td>
      <td>${escapeHtml(profile.folderName || "")}</td>
      <td data-bank-status="${escapeAttr(profile.id)}">${escapeHtml(job?.tool === "doi bank" ? job.liveStatus : "—")}</td>
    </tr>`;
  }).join("");
  updateChangeBankSelection(profiles);
}

async function runChangeBank(retryOnly) {
  const status = $("changeBankStatus");
  const profileIds = orderProfileIdsTopDown([...changeBankSelected], "changeBankRows");
  const sheetLink = $("changeBankSheetLink").value.trim();
  const concurrency = Math.max(1, Math.min(4, Math.floor(Number($("changeBankConcurrency").value) || 1)));
  try { localStorage.setItem("changeBank.concurrency", String(concurrency)); } catch {}
  const authorized = $("changeBankAuthorized").checked;
  if (!profileIds.length) { status.textContent = "Chọn ít nhất một profile."; return; }
  if (!sheetLink) { status.textContent = "Nhập link tab Google Sheet chứa bank."; return; }
  if (!retryOnly && !authorized) { status.textContent = "Xác nhận quyền liên kết bank cho các profile đã chọn."; return; }
  $("changeBankRun").disabled = $("changeBankRetry").disabled = true;
  try {
    await saveConfig();
    const { data } = await api("/api/tools/doi-bank", {
      method: "POST",
      body: JSON.stringify({ profileIds, concurrency, sheetLink, authorized, retryOnly })
    });
    status.textContent = `Đã xếp hàng ${data.started} profile với ${data.concurrency} luồng.`;
    startToolStatusPolling();
    await refreshToolStatus();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    $("changeBankRun").disabled = $("changeBankRetry").disabled = false;
  }
}

$("changeBankSearch")?.addEventListener("input", renderChangeBankRows);
$("changeBankRows")?.addEventListener("change", (event) => {
  const input = event.target.closest("[data-bank-profile]");
  if (!input) return;
  if (input.checked) changeBankSelected.add(input.dataset.bankProfile);
  else changeBankSelected.delete(input.dataset.bankProfile);
  $("changeBankAuthorized").checked = false;
  updateChangeBankSelection(changeBankProfiles());
});
$("changeBankSelectAll")?.addEventListener("change", (event) => {
  for (const { id } of changeBankProfiles()) {
    if (event.target.checked) changeBankSelected.add(id);
    else changeBankSelected.delete(id);
  }
  $("changeBankAuthorized").checked = false;
  renderChangeBankRows();
});
$("changeBankClear")?.addEventListener("click", () => {
  changeBankSelected.clear();
  $("changeBankAuthorized").checked = false;
  renderChangeBankRows();
});
const changeBankSheetLink = $("changeBankSheetLink");
if (changeBankSheetLink) {
  const storageKey = "changeBank.sheetLink";
  try {
    changeBankSheetLink.value = localStorage.getItem(storageKey) || "";
  } catch {}
  changeBankSheetLink.addEventListener("input", () => {
    $("changeBankAuthorized").checked = false;
    try {
      localStorage.setItem(storageKey, changeBankSheetLink.value.trim());
    } catch {
      $("changeBankStatus").textContent = "Không lưu được link Sheet trên thiết bị này.";
    }
  });
}
$("changeBankRun")?.addEventListener("click", () => runChangeBank(false));
$("changeBankRetry")?.addEventListener("click", () => runChangeBank(true));
$("changeBankStop")?.addEventListener("click", stopCurrentTool);

const bankConcurrencyInput = $("changeBankConcurrency");
if (bankConcurrencyInput) {
  const clampBankConcurrency = value => Math.max(1, Math.min(4, Math.floor(Number(value) || 1)));
  try { bankConcurrencyInput.value = clampBankConcurrency(localStorage.getItem("changeBank.concurrency") || bankConcurrencyInput.value); } catch {}
  bankConcurrencyInput.addEventListener("change", () => {
    bankConcurrencyInput.value = clampBankConcurrency(bankConcurrencyInput.value);
    try { localStorage.setItem("changeBank.concurrency", bankConcurrencyInput.value); } catch {}
  });
}

$("fullPlus4vMode")?.addEventListener("change", (event) => {
  $("fullPlus4vConfig").classList.toggle("hidden", !event.target.checked);
  $("fullPlus4vSellerSheet").value ||= $("sellerSpreadsheetId").value;
  $("fullPlus4vAuthorized").checked = false;
});
$("fullPlus4vSellerSheet")?.addEventListener("input", () => { $("fullPlus4vAuthorized").checked = false; });

$("loginThreeVFull")?.addEventListener("change", event => {
  $("loginComboConfig").classList.toggle("hidden", !event.target.checked);
  $("loginComboAuthorized").checked = false;
});
$("loginComboConfig")?.addEventListener("input", event => {
  if (event.target.id !== "loginComboAuthorized") $("loginComboAuthorized").checked = false;
});

$("fullPostEnabled")?.addEventListener("change", event => {
  $("fullPostFields").classList.toggle("hidden", !event.target.checked);
  $("fullPostAuthorized").checked = false;
});
