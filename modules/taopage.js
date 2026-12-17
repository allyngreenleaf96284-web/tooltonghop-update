import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withFacebookLocale, isFacebookCaptchaError } from "./facebook_locale.js";
import { getPasswordValue } from "./dangnhap.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CREATE_PAGE_URL = "https://www.facebook.com/pages/creation/?ref_type=launch_point";
const PAGE_ACCESS_URL = "https://www.facebook.com/settings/?tab=profile_access&utm_source";
const PAGE_STEP_TIMEOUT_MS = 60000;
const PAGE_ACCESS_SETTLE_MS = 1000;
const STABLE_PAGE_CONCURRENCY = 4;
const LOCAL_DATA_DIR = path.resolve(__dirname, "../data");
const PAGE_NAME_FILES = [
  path.join(LOCAL_DATA_DIR, "page_names.txt")
];
const PAGE_CATEGORY_FILES = [
  path.join(LOCAL_DATA_DIR, "page_categories.txt")
];

const DEFAULT_PAGE_NAMES = [
  "James Carter",
  "Michael Anderson",
  "Robert Johnson",
  "William Thompson",
  "David Miller",
  "Jessica Davis",
  "Ashley Moore",
  "Sarah Taylor",
  "Emily White",
  "Amanda Harris"
];

const DEFAULT_PAGE_CATEGORIES = [
  "Digital creator",
  "Gaming video creator",
  "Reel creator",
  "Video creator",
  "Public figure"
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clampToolConcurrency(value, fallback = STABLE_PAGE_CONCURRENCY) {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed)) return Math.max(1, Math.min(4, fallback));
  return Math.max(1, Math.min(4, parsed));
}

function randomItem(items) {
  const values = Array.isArray(items) ? items.filter(Boolean) : [];
  if (!values.length) return "";
  return values[Math.floor(Math.random() * values.length)] || "";
}

function randomDifferentItem(items, current = "") {
  const values = (Array.isArray(items) ? items : []).filter((item) => String(item || "").trim() && String(item || "").trim() !== String(current || "").trim());
  return randomItem(values) || randomItem(items);
}

function ensureTextFile(filePath, defaults) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(filePath)) fs.writeFileSync(filePath, `${defaults.join("\n")}\n`, "utf8");
}

function readLines(paths, defaults) {
  for (const filePath of paths) {
    try {
      ensureTextFile(filePath, defaults);
      const lines = fs.readFileSync(filePath, "utf8")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length) return lines;
    } catch {}
  }
  return [...defaults];
}

function sheetValue(row, ...keys) {
  const wanted = new Set(keys.map((key) => String(key || "").trim().toLowerCase()).filter(Boolean));
  for (const [key, value] of Object.entries(row || {})) {
    if (!wanted.has(String(key || "").trim().toLowerCase())) continue;
    const text = String(value || "").trim();
    if (text) return text;
  }
  return "";
}

function pageCountValue(row) {
  const raw = sheetValue(row, "số lượng page", "so luong page", "page count", "so page");
  const parsed = Math.floor(Number(String(raw || "").replace(/[^\d.-]/g, "")));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function buildStoppedError() {
  const error = new Error("Da nhan lenh dung han, tool tao page dung batch hien tai.");
  error.status = "stopped";
  error.step = "dung han";
  return error;
}

function mapPageError(error) {
  const status = String(error?.status || "").trim().toLowerCase();
  const message = String(error?.message || error || "loi khong ro");
  if (status === "stopped") return { status: "stopped", detail: "Da dung han theo yeu cau." };
  if (isFacebookCaptchaError(error)) return { status: "capcha", detail: message };
  const lower = message.toLowerCase();
  if (lower.includes("login") || lower.includes("logged out") || lower.includes("see more on facebook") || lower.includes("bi out")) {
    return { status: "biout", detail: message };
  }
  if (lower.includes("captcha") || lower.includes("checkpoint") || lower.includes("not a robot")) {
    return { status: "loicapcha", detail: message };
  }
  if (lower.includes("create page") || lower.includes("category") || lower.includes("page name")) {
    return { status: "loi tao page", detail: message };
  }
  return { status: "loi", detail: message };
}

function tileBounds(workerSlot = 0, workerTotal = 1) {
  const total = Math.max(1, Number(workerTotal || 1));
  if (total <= 1) return { left: 0, top: 0, width: 1280, height: 980 };
  if (total === 2) return { left: workerSlot % 2 === 0 ? 0 : 960, top: 0, width: 960, height: 980 };
  if (total === 3) return { left: workerSlot * 640, top: 0, width: 640, height: 980 };
  return {
    left: (workerSlot % 2) * 960,
    top: Math.floor(workerSlot / 2) * 520,
    width: 960,
    height: 520
  };
}

async function readViewportMetrics(page) {
  return page.evaluate(() => ({
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    outerWidth: window.outerWidth,
    outerHeight: window.outerHeight,
    devicePixelRatio: window.devicePixelRatio,
    hidden: document.hidden,
    visibilityState: document.visibilityState
  })).catch(() => null);
}

async function applyStableViewport(page, workerSlot = 0, workerTotal = 1) {
  if (!page || page.isClosed?.()) return null;
  const bounds = tileBounds(workerSlot, workerTotal);
  const viewport = {
    width: Math.max(900, bounds.width - 24),
    height: Math.max(640, bounds.height - 110),
    deviceScaleFactor: 1
  };
  await page.setViewport?.(viewport).catch(() => {});
  await page.evaluate(() => {
    document.documentElement.style.zoom = "";
    if (document.body) document.body.style.zoom = "";
  }).catch(() => {});
  return { ...viewport, zoom: 1, bounds, actual: await readViewportMetrics(page) };
}

function patchStableWindowTiling(manager, workerSlot = 0, workerTotal = 1) {
  const original = manager.maximizeBrowserWindow;
  manager.__toolWorkerSlot = workerSlot;
  manager.__toolWorkerTotal = workerTotal;
  manager.maximizeBrowserWindow = async (browser, page = null) => {
    const targetPage = page || (await browser.pages().catch(() => []))[0];
    if (!targetPage) return original?.call(manager, browser, page);
    const bounds = tileBounds(workerSlot, workerTotal);
    try {
      const session = await targetPage.createCDPSession();
      const windowInfo = await session.send("Browser.getWindowForTarget").catch(() => null);
      if (windowInfo?.windowId !== undefined) {
        await session.send("Browser.setWindowBounds", {
          windowId: windowInfo.windowId,
          bounds: {
            windowState: "normal",
            left: bounds.left,
            top: bounds.top,
            width: bounds.width,
            height: bounds.height
          }
        });
      }
      await session.detach().catch(() => {});
      await applyStableViewport(targetPage, workerSlot, workerTotal);
    } catch {
      await original?.call(manager, browser, page).catch(() => {});
    }
  };
}

async function waitForBody(page, timeout = 30000) {
  await page.waitForSelector("body", { timeout }).catch(() => {});
}

async function gotoWithRetry(manager, page, url, row, attempts = 3) {
  const targetUrl = withFacebookLocale(url);
  if (typeof manager.gotoWithRetry === "function") return manager.gotoWithRetry(page, targetUrl, row, attempts);
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
      await waitForBody(page);
      return true;
    } catch (error) {
      lastError = error;
      await sleep(1500 * attempt);
    }
  }
  throw lastError || new Error(`Khong vao duoc ${targetUrl}`);
}

async function fillByLabel(page, labels, value) {
  const result = await page.evaluate(({ labels, value }) => {
    const normalize = (text) => String(text || "").replace(/\s+/g, " ").trim().toLowerCase();
    const wanted = labels.map(normalize);
    const visible = (element) => {
      if (!(element instanceof HTMLElement)) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    };
    const candidates = Array.from(document.querySelectorAll("input, textarea, [contenteditable='true'], [role='textbox']"))
      .filter((element) => visible(element));
    const scored = candidates.map((element) => {
      const aria = normalize(element.getAttribute("aria-label"));
      const placeholder = normalize(element.getAttribute("placeholder"));
      const text = normalize(element.innerText || element.textContent);
      const parentText = normalize(element.closest("label, div")?.innerText || "");
      const haystack = [aria, placeholder, text, parentText].filter(Boolean).join(" ");
      const score = wanted.some((label) => aria.includes(label) || placeholder.includes(label)) ? 100
        : wanted.some((label) => haystack.includes(label)) ? 50
          : 0;
      return { element, score };
    }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
    const target = scored[0]?.element;
    if (!(target instanceof HTMLElement)) return false;
    target.scrollIntoView({ block: "center", inline: "center" });
    target.focus();
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      target.value = "";
      target.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward", data: null }));
      target.value = value;
      target.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: value }));
      target.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }
    target.textContent = "";
    target.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward", data: null }));
    target.textContent = value;
    target.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: value }));
    return true;
  }, { labels, value }).catch(() => false);
  if (!result) return false;
  await sleep(500);
  return true;
}

async function typeByLabel(page, labels, value) {
  const focused = await page.waitForFunction((labels) => {
    const normalize = (text) => String(text || "").replace(/\s+/g, " ").trim().toLowerCase();
    const wanted = labels.map(normalize);
    const visible = (element) => {
      if (!(element instanceof HTMLElement)) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    };
    const candidates = Array.from(document.querySelectorAll("input, textarea, [contenteditable='true'], [role='textbox']"))
      .filter((element) => visible(element));
    const target = candidates.find((element) => {
      const text = [
        element.getAttribute("aria-label"),
        element.getAttribute("placeholder"),
        element.closest("label, div")?.innerText
      ].map(normalize).join(" ");
      return wanted.some((label) => text.includes(label));
    });
    if (!(target instanceof HTMLElement)) return false;
    target.scrollIntoView({ block: "center", inline: "center" });
    target.focus();
    return true;
  }, { timeout: PAGE_STEP_TIMEOUT_MS }, labels).catch(() => null);
  if (!focused) return false;
  await focused.dispose();
  await page.keyboard.down("Control").catch(() => {});
  await page.keyboard.press("KeyA").catch(() => {});
  await page.keyboard.up("Control").catch(() => {});
  await page.keyboard.press("Backspace").catch(() => {});
  await page.keyboard.type(value, { delay: 35 });
  await sleep(1200);
  return true;
}

async function clickFirstCategorySuggestion(page, category) {
  const suggestion = await page.waitForFunction((category) => {
    const input = document.activeElement;
    if (!input?.matches("input,[role='combobox']")) return null;
    const box = input.closest("label")?.getBoundingClientRect() || input.getBoundingClientRect();
    const text = (node) => String(node.innerText || "").trim().toLowerCase();
    const visible = (node) => node.getClientRects().length && getComputedStyle(node).visibility === "visible";
    const isBelowInput = (node) => {
      const row = node.getBoundingClientRect();
      return visible(node) && row.top >= box.bottom - 2 && row.top <= box.bottom + 350
        && row.left >= box.left - 24 && row.right <= box.right + 32;
    };
    const listId = input.getAttribute("aria-controls") || input.getAttribute("aria-owns");
    const list = listId && document.getElementById(listId);
    const options = Array.from((list || document).querySelectorAll("[role='option'],[role='listbox'] [role='button']"))
      .filter((node) => text(node) && !node.matches("[aria-disabled='true'],:disabled") && isBelowInput(node));
    if (options.length) return options.find((node) => text(node) === category.toLowerCase()) || options[0];
    return Array.from(document.querySelectorAll("button,[role='button'],li,span,div"))
      .find((node) => text(node) === category.toLowerCase() && isBelowInput(node)
        && !Array.from(node.children).some((child) => text(child) === text(node))) || null;
  }, { timeout: PAGE_STEP_TIMEOUT_MS }, category).catch(() => null);
  if (suggestion) {
    try {
      const target = suggestion.asElement();
      const selected = await target.evaluate((node) => node.innerText.trim());
      await target.click();
      const deadline = Date.now() + PAGE_STEP_TIMEOUT_MS;
      while (Date.now() < deadline) {
        if (await createPageButtonEnabled(page)) return selected;
        await sleep(400);
      }
    } finally {
      await suggestion.dispose();
    }
  }
  // Some category pickers expose only keyboard navigation.
  if (!await typeByLabel(page, ["Search category", "Category"], category)) return "";
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await sleep(700);
  return await createPageButtonEnabled(page) ? category : "";
}

async function clickCreatePageButton(page) {
  return clickSetupFooterButton(page, ["Create a Page", "Create Page"]);
}

async function readPageCreationError(page) {
  const message = await page.evaluate(() => {
    const normalize = (text) => String(text || "").replace(/\s+/g, " ").trim();
    const visible = (element) => {
      if (!(element instanceof HTMLElement)) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    };
    const textOf = (element) => normalize(element?.innerText || element?.textContent || "");
    const containers = Array.from(document.querySelectorAll("[role='alert'], [aria-live], div"))
      .filter((element) => visible(element))
      .map((element) => textOf(element))
      .filter(Boolean);
    const error = containers.sort((a, b) => a.length - b.length).find((text) =>
      /attempted to create too many pages|cannot create page|suspicious activity|sms verification|before creating a new page|couldn't create|could not create|try again later|something went wrong|request not completed|temporar/i.test(text)
    );
    if (error) return error;
    const body = textOf(document.body);
    const match = body.match(/We noticed suspicious activity:[\s\S]{0,180}/i)
      || body.match(/Finish SMS verification[\s\S]{0,160}/i)
      || body.match(/Something went wrong[\s\S]{0,120}/i)
      || body.match(/Try again later[\s\S]{0,120}/i);
    return match ? normalize(match[0]) : "";
  }).catch(() => "");
  return String(message || "").trim();
}

async function createPageButtonEnabled(page) {
  return page.evaluate(() => {
    const visible = (element) => {
      if (!(element instanceof HTMLElement)) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    };
    const button = Array.from(document.querySelectorAll("button, [role='button']")).find((element) => {
      const text = String(element.innerText || element.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      return visible(element) && /^create (?:a )?page$/i.test(text);
    });
    if (!(button instanceof HTMLElement)) return false;
    const ariaDisabled = String(button.getAttribute("aria-disabled") || "").toLowerCase() === "true";
    return !ariaDisabled && !button.matches?.(":disabled");
  }).catch(() => false);
}

async function hasPageNameError(page) {
  return page.evaluate(() => {
    const body = String(document.body?.innerText || "").replace(/\s+/g, " ");
    if (/name.*not available|can't use this name|cannot use this name|page name.*invalid|try another name/i.test(body)) return true;
    const fields = Array.from(document.querySelectorAll("input, textarea, [role='textbox']"));
    return fields.some((element) => {
      const text = String([
        element.getAttribute("aria-label"),
        element.getAttribute("aria-invalid"),
        element.closest("div")?.innerText
      ].join(" "));
      return /page name/i.test(text) && (/true/i.test(String(element.getAttribute("aria-invalid") || "")) || /invalid|try another|not available/i.test(text));
    });
  }).catch(() => false);
}

async function selectCreator(page) {
  const handle = await page.waitForFunction(() => {
    const visible = (element) => {
      if (!(element instanceof HTMLElement)) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    };
    const disabled = (element) => {
      const ariaDisabled = String(element.getAttribute("aria-disabled") || "").toLowerCase() === "true";
      return ariaDisabled || element.matches?.(":disabled");
    };
    const nodes = Array.from(document.querySelectorAll("button,[role='button'],label,[role='radio'],h2,h3,span,div"))
      .filter((element) => visible(element) && !disabled(element));
    const target = nodes.find((element) => {
      const text = String(element.getAttribute("aria-label") || element.innerText || "").trim();
      return /^creator(?:\s*$|\s*\n\s*best for content creators)/i.test(text);
    });
    if (!target) return null;
    return target.closest("label,[role='radio'],button,[role='button']") || target;
  }, { timeout: PAGE_STEP_TIMEOUT_MS }).catch(() => null);
  if (!handle) return false;
  try {
    await handle.asElement().click();
    return true;
  } finally {
    await handle.dispose();
  }
}

async function dismissCreatedToast(page) {
  const closed = await page.evaluate(() => {
    const normalize = (text) => String(text || "").replace(/\s+/g, " ").trim().toLowerCase();
    const visible = (element) => {
      if (!(element instanceof HTMLElement)) return false;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden";
    };
    const toastTextMatch = (element) => {
      const text = normalize(element?.innerText || element?.textContent || "");
      return text.includes("was created") || text.includes("now you can add images") || text.includes("you can add images");
    };
    const toasts = Array.from(document.querySelectorAll("[role='alert'], [aria-live], div"))
      .filter((element) => visible(element) && toastTextMatch(element)
        && element.getBoundingClientRect().width <= 480 && element.getBoundingClientRect().height <= 180);
    for (const toast of toasts) {
      const close = Array.from(toast.querySelectorAll("[aria-label='Close'], [role='button'], button, i, svg"))
        .find((button) => visible(button) && /close|x|dismiss/i.test(String(button.getAttribute("aria-label") || button.innerText || button.textContent || "")));
      if (close instanceof HTMLElement) {
        close.click();
        return true;
      }
      const rect = toast.getBoundingClientRect();
      const topRight = document.elementsFromPoint(rect.right - 24, rect.top + rect.height / 2)
        .find((element) => toast.contains(element) && element.closest("[role='button'], button"));
      const clickable = topRight?.closest?.("[role='button'], button") || topRight;
      if (clickable instanceof HTMLElement) {
        clickable.click();
        return true;
      }
    }
    return false;
  }).catch(() => false);
  if (closed) await sleep(350);
}

async function clickSetupFooterButton(page, labels, timeoutMs = PAGE_STEP_TIMEOUT_MS) {
  const wanted = labels.map((label) => String(label || "").trim().toLowerCase()).filter(Boolean);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await dismissCreatedToast(page);
    await page.evaluate(() => {
      const scrollables = Array.from(document.querySelectorAll("div, main, section, aside"))
        .filter((element) => element instanceof HTMLElement && element.scrollHeight > element.clientHeight + 80);
      scrollables.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
      for (const element of scrollables.slice(0, 3)) element.scrollTop = element.scrollHeight;
      window.scrollTo(0, document.body.scrollHeight);
    }).catch(() => {});
    await sleep(350);
    const rect = await page.evaluate((wanted) => {
      const visible = (element) => {
        if (!(element instanceof HTMLElement)) return false;
        const box = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        return box.width > 0 && box.height > 0 && style.display !== "none" && style.visibility !== "hidden";
      };
      const disabled = (element) => {
        const ariaDisabled = String(element.getAttribute("aria-disabled") || "").toLowerCase() === "true";
        return ariaDisabled || element.matches?.(":disabled");
      };
      const candidates = Array.from(document.querySelectorAll("button, [role='button']"))
        .filter((element) => {
          const text = String(element.innerText || element.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
          return visible(element) && !disabled(element) && wanted.includes(text);
        })
        .map((element) => {
          const box = element.getBoundingClientRect();
          const x = box.left + box.width / 2;
          const y = box.top + box.height / 2;
          return element.contains(document.elementFromPoint(x, y)) ? { x, y, text: element.innerText || element.textContent || "" } : null;
        })
        .filter(Boolean)
        .sort((a, b) => wanted.indexOf(a.text.trim().toLowerCase()) - wanted.indexOf(b.text.trim().toLowerCase()) || b.y - a.y);
      return candidates[0] || null;
    }, wanted).catch(() => null);
    if (rect && Number.isFinite(rect.x) && Number.isFinite(rect.y)) {
      await page.mouse.click(rect.x, rect.y, { delay: 90 }).catch(() => {});
      await sleep(1000);
      return true;
    }
    await sleep(700);
  }
  return false;
}

async function waitForCreatePageReady(page) {
  const deadline = Date.now() + PAGE_STEP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const ready = await page.evaluate(() => {
      const body = String(document.body?.innerText || "");
      return /create a page/i.test(body) && /page name/i.test(body) && /category/i.test(body);
    }).catch(() => false);
    if (ready) return true;
    await sleep(1000);
  }
  throw new Error("Khong thay giao dien Create a Page.");
}

async function readPageSetupScreen(page) {
  return page.evaluate(() => {
    const body = String(document.body?.innerText || "").replace(/\s+/g, " ");
    if (/choose page type|your page is created!\s*choose your page type/i.test(body)) return "creator";
    if (!location.pathname.startsWith("/pages/creation") && /manage page|creator dashboard|professional dashboard|add cover photo/i.test(body)) return "managed";
    if (/step 1 of 3\s+page details/i.test(body)) return "details";
    if (/step 2 of 3\s+invite friends/i.test(body)) return "invite";
    if (/step 3 of 3\s+notice/i.test(body)) return "notice";
    if (/finish setting up your page|step \d+ of \d+|success!\s*you'?ve created/i.test(body)) return "legacy";
    return "";
  }).catch(() => "");
}

async function waitAfterCreate(page) {
  const deadline = Date.now() + PAGE_STEP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const screen = await readPageSetupScreen(page);
    if (screen) return screen;
    const error = await readPageCreationError(page);
    if (error) throw new Error(error);
    await sleep(500);
  }
  throw new Error("Chua xac nhan duoc ket qua sau khi bam Create a Page. Kiem tra Facebook truoc khi chay lai.");
}

async function finishCreatorSetup(page, firstScreen) {
  const actions = new Map([
    ["creator", ["Next"]],
    ["details", ["Next"]],
    ["invite", ["Skip", "Next"]],
    ["notice", ["Done"]]
  ]);
  const remaining = new Set(actions.keys());
  let screen = firstScreen;
  while (remaining.delete(screen)) {
    if (screen === "creator" && !await selectCreator(page)) {
      throw new Error("Page da tao, nhung sau 60 giay chua thay lua chon Creator.");
    }
    if (!await clickSetupFooterButton(page, actions.get(screen))) {
      throw new Error("Page da tao, nhung sau 60 giay chua bam duoc nut o buoc " + screen + ".");
    }
    const deadline = Date.now() + PAGE_STEP_TIMEOUT_MS;
    let next = "";
    while (Date.now() < deadline) {
      next = await readPageSetupScreen(page);
      if (next === "managed" || remaining.has(next)) break;
      await sleep(500);
    }
    if (next === "managed") return;
    if (!remaining.has(next)) {
      throw new Error("Page da tao, nhung sau 60 giay Facebook chua chuyen tiep tu buoc " + screen + ".");
    }
    screen = next;
  }
  throw new Error("Page da tao, nhung chua xac nhan duoc man hinh Manage Page.");
}

async function finishPageSetup(page) {
  let sawDone = false;
  const deadline = Date.now() + PAGE_STEP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await dismissCreatedToast(page);
    await sleep(150);
    const done = await clickSetupFooterButton(page, ["Done"], 1);
    if (done) {
      sawDone = true;
      break;
    }
    const next = await clickSetupFooterButton(page, ["Skip", "Next"], 1);
    if (next) continue;
    const state = await page.evaluate(() => {
      const body = String(document.body?.innerText || "").replace(/\s+/g, " ");
      const url = String(location.href || "");
      return {
        manage: /manage page|professional dashboard|add cover photo|what's on your mind/i.test(body),
        urlLooksDone: /profile\.php\?id=|\/pages\/|\/profile\.php/i.test(url)
      };
    }).catch(() => ({}));
    if (state.manage && state.urlLooksDone) return true;
    await sleep(600);
  }
  if (sawDone) {
    const deadline = Date.now() + PAGE_STEP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const complete = await page.evaluate(() => {
        const body = String(document.body?.innerText || "").replace(/\s+/g, " ");
        return /manage page|professional dashboard|add cover photo|what's on your mind/i.test(body);
      }).catch(() => false);
      if (complete) return true;
      await sleep(700);
    }
  }
  throw new Error("Chua xac nhan duoc man hinh tao Page thanh cong.");
}

async function readFacebookIdentity(page) {
  const cookies = await page.cookies(PAGE_ACCESS_URL);
  return {
    pageId: cookies.find((cookie) => cookie.name === "i_user")?.value || "",
    accountId: cookies.find((cookie) => cookie.name === "c_user")?.value || ""
  };
}

function findTaskAccessControl(action, recipient) {
  if (location.origin !== "https://www.facebook.com" || location.pathname.replace(/\/$/, "") !== "/settings"
    || new URLSearchParams(location.search).get("tab") !== "profile_access") return null;
  const normalize = (text) => String(text || "").replace(/\s+/g, " ").trim().toLowerCase();
  const visible = (element) => {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && !element.closest("[aria-hidden='true'],[inert]")
      && getComputedStyle(element).visibility === "visible";
  };
  const all = (root, selector) => Array.from(root.querySelectorAll(selector)).filter(visible);
  const controls = "button,[role='button'],a,[role='option']";
  const enabled = (node) => !node.matches(":disabled,[aria-disabled='true']");
  const named = (nodes, name) => nodes.filter((node) => enabled(node) && normalize(node.innerText || node.getAttribute("aria-label")) === normalize(name));
  const unique = (nodes) => nodes.length === 1 ? nodes[0] : null;
  const dialogs = all(document, "[role='dialog'],dialog[open]");
  const passwordDialogs = dialogs.filter((node) => all(node, "input[type='password']").length);
  const dialog = unique(passwordDialogs.length ? passwordDialogs : dialogs);
  const dialogText = normalize(dialog?.innerText);
  const recipientName = recipient.name;
  if (action === "add") {
    if (dialog) return null;
    const headings = all(document, "h1,h2,h3,h4,[role='heading'],span,div");
    const findAddButton = (title) => {
      const labeled = unique(all(document, controls).filter((node) => enabled(node)
        && normalize(node.getAttribute("aria-label")) === title.replace("people with", "add new person with")));
      if (labeled) return labeled;
      const matchingHeadings = headings.filter((node) => normalize(node.innerText) === title);
      const heading = unique(matchingHeadings.filter((node) => !matchingHeadings.some((other) => other !== node && node.contains(other))));
      if (!heading) return null;
      const bounds = heading.getBoundingClientRect();
      const center = (bounds.top + bounds.bottom) / 2;
      const matches = named(all(document, controls), "Add new").filter((node) => {
        const button = node.getBoundingClientRect();
        return button.left >= bounds.left && Math.abs((button.top + button.bottom) / 2 - center) <= 20;
      });
      return unique(matches.filter((node) => !matches.some((other) => other !== node && node.contains(other))));
    };
    return findAddButton("people with task access") || findAddButton("people with facebook access");
  }
  if (action === "sent" || action === "pending") {
    const pendingPattern = /invite expires in|invitation pending|pending invitation/i;
    const pending = all(document, controls).some((node) => {
      const text = node.innerText || "";
      return !node.closest("[role='dialog']") && normalize(text.split("\n")[0]) === normalize(recipientName)
        && pendingPattern.test(text);
    }) || all(document, "span,div").some((node) => {
      if (normalize(node.innerText) !== normalize(recipientName)) return false;
      for (let row = node.parentElement; row && row !== document.body; row = row.parentElement) {
        if (row.closest("[role='dialog']") || row.getBoundingClientRect().height > 125
          || /people with (?:facebook|task) access|community managers/i.test(row.innerText)) return false;
        if (pendingPattern.test(row.innerText)) return true;
      }
      return false;
    });
    if (action === "pending") return pending;
    return !dialog && (pending || all(document, "[role='alert'],[role='status']").some((node) =>
      /invitation (?:has been )?sent|successfully invited|access granted/i.test(node.innerText)));
  }
  if (!dialog) return null;
  const buttons = all(dialog, controls);
  if (action === "next" && /(?:task|facebook) access means/.test(dialogText)) return unique(named(buttons, "Next"));
  const searching = /who should have (?:task|facebook) access/.test(dialogText);
  if (action === "search" && searching) {
    return unique(all(dialog, "input:not([type='hidden']):not([type='password'])"));
  }
  if (action === "recipient" && searching) {
    const search = unique(all(dialog, "input:not([type='hidden']):not([type='password'])"));
    if (search?.value.trim() !== recipient.uid) return null;
    const results = buttons.filter((node) => enabled(node) && normalize(node.innerText)
      && node.getBoundingClientRect().top >= search.getBoundingClientRect().bottom);
    const match = unique(results.filter((node) => !results.some((other) => other !== node && node.contains(other))));
    const href = match?.closest("a[href]")?.href;
    const matchId = href && new URL(href).searchParams.get("id");
    return !matchId || matchId === recipient.uid ? match : null;
  }
  if (action === "permissions" && ["task", "facebook"].some((kind) =>
    dialogText.includes(`with ${kind} access, ${normalize(recipientName)} can manage`))) {
    const toggles = all(dialog, "[role='switch'],[role='checkbox'],input[type='checkbox']");
    const switches = toggles.filter((node) => !toggles.some((other) => other !== node && node.contains(other)));
    if (!switches.length) return null;
    const unchecked = switches.filter((node) => !node.checked && node.getAttribute("aria-checked") !== "true"
      && node.getAttribute("aria-pressed") !== "true");
    return unchecked.length ? unchecked.find(enabled) : unique(named(buttons, "Give Access"));
  }
  if (action === "password" || action === "confirm") {
    const password = unique(all(dialog, "input[type='password']").filter(enabled));
    const confirm = unique(buttons.filter((node) => normalize(node.innerText) === "confirm"
      || normalize(node.getAttribute("aria-label")) === "confirm password to grant access"));
    if (password && confirm) return action === "password" ? password : enabled(confirm) ? confirm : null;
  }
  return null;
}

async function sendPageAccessInvite(page, row, recipient, previousIdentity, shouldStop) {
  const password = getPasswordValue(row);
  if (!password) return "Sheet thiếu mật khẩu của tài khoản tạo Page.";
  let stage = "xác minh Page vừa tạo";
  try {
    const { pageId, accountId } = await readFacebookIdentity(page);
    if (!previousIdentity || !/^\d+$/.test(pageId) || !accountId || accountId !== previousIdentity.accountId
      || pageId === previousIdentity.pageId || pageId === accountId || (/^\d+$/.test(row.uid) && accountId !== row.uid)) {
      throw new Error();
    }
    await page.goto(withFacebookLocale(PAGE_ACCESS_URL), { waitUntil: "domcontentloaded", timeout: PAGE_STEP_TIMEOUT_MS });
    await sleep(PAGE_ACCESS_SETTLE_MS);

    const useControl = async (action, use) => {
      stage = action;
      const handle = await page.waitForFunction(findTaskAccessControl, { timeout: PAGE_STEP_TIMEOUT_MS }, action, recipient);
      try {
        const current = await readFacebookIdentity(page);
        if (shouldStop() || current.pageId !== pageId || current.accountId !== accountId) throw new Error();
        if (use) await use(handle.asElement());
      } finally {
        await handle.dispose().catch(() => {});
      }
      if (use) await sleep(PAGE_ACCESS_SETTLE_MS);
    };
    const click = (action) => useControl(action, (element) => element.click());
    await click("add");
    await click("next");
    await useControl("search", async (element) => {
      await element.focus();
      await element.evaluate((input) => input.select());
      await page.keyboard.sendCharacter(recipient.uid);
      const entered = await element.evaluate((input) => input.value.trim());
      if (entered !== recipient.uid) throw new Error();
    });
    let recipientName = "";
    await useControl("recipient", async (element) => {
      recipientName = await element.evaluate((node) => node.innerText.replace(/\s+/g, " ").trim());
      await element.click();
    });
    recipient = { ...recipient, name: recipientName };
    const permissionDeadline = Date.now() + PAGE_STEP_TIMEOUT_MS;
    let gaveAccess = false;
    while (!gaveAccess && Date.now() < permissionDeadline) {
      await useControl("permissions", async (element) => {
        gaveAccess = await element.evaluate((node) => !node.matches("[role='switch'],[role='checkbox'],input[type='checkbox']"));
        if (gaveAccess) stage = "Give Access";
        if (gaveAccess) await element.evaluate((node) => node.click());
        else await element.click();
        if (!gaveAccess) {
          const checked = await page.waitForFunction((node) => !node.isConnected || node.checked
            || node.getAttribute("aria-checked") === "true" || node.getAttribute("aria-pressed") === "true",
            { timeout: Math.max(1, permissionDeadline - Date.now()) }, element);
          await checked.dispose();
        }
      });
    }
    if (!gaveAccess) throw new Error();
    await useControl("password", async (element) => {
      await element.click({ clickCount: 3 });
      await element.press("Backspace");
      await element.type(password);
    });
    if (await page.evaluate(findTaskAccessControl, "pending", recipient)) return "Đã có lời mời đang chờ cho tài khoản này.";
    await click("confirm");
    await useControl("sent");
    return "";
  } catch {
    return `Chưa xác minh được lời mời quyền truy cập Page (bước ${stage}). Kiểm tra trong Page access.`;
  }
}

async function runCreatePageFlow(manager, page, row, pageName, category) {
  await gotoWithRetry(manager, page, "https://www.facebook.com/", row, 2);
  await sleep(1500);
  await gotoWithRetry(manager, page, CREATE_PAGE_URL, row, 3);
  await waitForCreatePageReady(page);

  const pageNames = readLines(PAGE_NAME_FILES, DEFAULT_PAGE_NAMES);
  let activePageName = pageName;
  let filledName = await typeByLabel(page, ["Page name (required)", "Page name"], activePageName);
  if (!filledName) throw new Error("Khong dien duoc Page name.");

  const typedCategory = await typeByLabel(page, ["Search category", "Category (required)", "Category"], category);
  if (!typedCategory) throw new Error("Khong dien duoc Category.");
  const pickedCategory = await clickFirstCategorySuggestion(page, category);
  if (!pickedCategory) throw new Error("Khong chon duoc goi y Category dau tien.");

  if (await hasPageNameError(page) || !(await createPageButtonEnabled(page))) {
    const replacementName = randomDifferentItem(pageNames, activePageName);
    if (replacementName && replacementName !== activePageName) {
      activePageName = replacementName;
      filledName = await typeByLabel(page, ["Page name (required)", "Page name"], activePageName);
      if (!filledName) throw new Error("Khong dien lai duoc Page name.");
    }
  }
  if (!await clickCreatePageButton(page)) throw new Error("Khong bam duoc Create a Page.");
  const screen = await waitAfterCreate(page);
  if (screen === "legacy") await finishPageSetup(page);
  else if (screen !== "managed") await finishCreatorSetup(page, screen);
  return { pageName: activePageName, category: pickedCategory };

}

export function createTaoPage({
  getManager,
  dangNhap,
  addRuntimeLog,
  buildToolRow,
  createSheetRowSession,
  stateProxy,
  runtime
}) {
  function log(profileId, step, message, type = "info", detail = "") {
    addRuntimeLog(`[${profileId}] ${message}`, type, profileId, {
      tool: "tao page",
      step,
      detail
    });
  }

  async function step(profileId, job, name, action, options = {}) {
    if (runtime.stopRequested) throw buildStoppedError();
    const timeoutMs = Number(options.timeoutMs || 0);
    if (job) job.liveStatus = name;
    log(profileId, name, `bat dau: ${name}`);
    const startedAt = Date.now();
    let timer;
    try {
      const work = Promise.resolve().then(action);
      const result = timeoutMs > 0
        ? await Promise.race([
            work,
            new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Timeout o buoc "${name}" sau ${timeoutMs}ms.`)), timeoutMs); })
          ])
        : await work;
      if (runtime.stopRequested) throw buildStoppedError();
      log(profileId, name, `xong: ${name} (${Date.now() - startedAt}ms)`, "success");
      return result;
    } catch (error) {
      if (String(error?.status || "").toLowerCase() === "stopped") throw error;
      error.step = error.step || name;
      log(profileId, name, `loi o buoc "${name}": ${error.message || error}`, "error");
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  function expandSheetUpdate(update) {
    const next = { ...update };
    const pairs = [
      ["trangThai", "trạng thái"],
      ["chiTiet", "chi tiết"],
      ["soLuongPage", "số lượng page"]
    ];
    for (const [camelKey, labelKey] of pairs) {
      if (next[camelKey] !== undefined && next[labelKey] === undefined) next[labelKey] = next[camelKey];
      if (next[labelKey] !== undefined && next[camelKey] === undefined) next[camelKey] = next[labelKey];
    }
    return next;
  }

  async function writeSheet(session, profileId, update) {
    await session.updateOne(profileId, expandSheetUpdate(update));
  }

  async function runOne(profileId, sheetRow, config, sheetSession, workerSlot = 0, workerTotal = 1) {
    const manager = getManager({ fresh: true });
    patchStableWindowTiling(manager, workerSlot, workerTotal);
    const row = buildToolRow(profileId, sheetRow);
    const uid = String(row.uid || profileId || "").trim();
    const job = runtime.jobs.get(profileId);
    let browser = null;
    let page = null;
    let proxyLease = null;

    try {
      if (!(runtime.activeManagers instanceof Map)) runtime.activeManagers = new Map();
      runtime.activeManagers.set(profileId, { manager, uid, shouldFinish: () => false });

      const pageName = randomItem(readLines(PAGE_NAME_FILES, DEFAULT_PAGE_NAMES));
      const category = randomItem(readLines(PAGE_CATEGORY_FILES, DEFAULT_PAGE_CATEGORIES));
      if (!pageName) throw new Error("File page_names.txt khong co ten page.");
      if (!category) throw new Error("File page_categories.txt khong co category.");

      proxyLease = await step(profileId, job, "gan proxy bang", async () =>
        stateProxy?.ensureForProfile?.({
          config,
          profileId,
          row,
          log: (stepName, message, type = "info") => log(profileId, stepName, message, type)
        })
      );

      browser = await step(profileId, job, "mo profile HideMyAcc", async () => manager.connectBrowser(profileId), { timeoutMs: 120000 });
      page = await step(profileId, job, "mo tab Facebook", async () => {
        const target = await browser.newPage();
        const pages = await target.browserContext().pages();
        for (const oldPage of pages) {
          if (oldPage !== target && !oldPage.isClosed()) await oldPage.close();
        }
        await target.bringToFront();
        target.on("framenavigated", (frame) => {
          if (frame !== target.mainFrame()) return;
          const match = frame.url().match(/^https:\/\/(?:[\w-]+\.)*facebook\.com\/(login|checkpoint|two_step_verification|logout)(?:[/?#.]|$)/i);
          if (match) log(profileId, "phien Facebook", `Facebook chuyen den /${match[1]} luc ${job?.liveStatus || "mo tab"}`, "warn");
        });
        if (typeof manager.maximizeBrowserWindow === "function") await manager.maximizeBrowserWindow(browser, target).catch(() => {});
        const viewport = await applyStableViewport(target, workerSlot, workerTotal);
        log(profileId, "viewport", `worker ${workerSlot + 1}/${workerTotal} bounds=${viewport?.bounds?.width || ""}x${viewport?.bounds?.height || ""} viewport=${viewport?.width || ""}x${viewport?.height || ""}, zoom=1, actual=${JSON.stringify(viewport?.actual || {})}`);
        return target;
      });

      await step(profileId, job, "dang nhap Facebook", async () => {
        await dangNhap.ensureFacebookLogin(manager, page, row, profileId, (status) => {
          if (job) job.liveStatus = status;
          log(profileId, "dang nhap Facebook", status);
        });
      }, { timeoutMs: 300000 });

      await step(profileId, job, "xac nhan nick chinh truoc tao Page", async () => {
        const identity = await dangNhap.ensureMainFacebookIdentity(manager, page, row, profileId, (status) => {
          if (job) job.liveStatus = status;
          log(profileId, "xac nhan nick chinh", status);
        });
        if (!identity.ok) {
          throw new Error(identity.reason || "Chua xac nhan duoc nick chinh, dung truoc khi tao Page.");
        }
      }, { timeoutMs: 120000 });

      const previousIdentity = config.pageAccessRecipient ? await readFacebookIdentity(page).catch(() => null) : null;
      const result = await step(profileId, job, "tao Page", async () =>
        runCreatePageFlow(manager, page, row, pageName, category)
      , { timeoutMs: 1200000 });

      const nextPageCount = pageCountValue(sheetRow) + 1;
      const finalUpdate = {
        Tool: "đã tạo page",
        trangThai: config.pageAccessRecipient ? "đang cấp quyền" : "thành công",
        chiTiet: `đã tạo page thành công: ${result.pageName} (${result.category})`,
        soLuongPage: String(nextPageCount)
      };
      await writeSheet(sheetSession, profileId, finalUpdate);
      let accessStatus = "";
      let accessWarning = "";
      if (config.pageAccessRecipient && !runtime.stopRequested) {
        if (job) job.liveStatus = "Đang gửi lời mời quyền truy cập Page.";
        const warning = await sendPageAccessInvite(page, row, config.pageAccessRecipient, previousIdentity, () => runtime.stopRequested);
        accessWarning = warning;
        accessStatus = warning || "Đã gửi lời mời quyền truy cập Page.";
        log(profileId, "Page access", accessStatus, warning ? "warn" : "success");
        finalUpdate.chiTiet += ` | ${accessStatus}`;
        finalUpdate.trangThai = warning ? "chưa xác nhận cấp quyền" : "thành công";
        await writeSheet(sheetSession, profileId, { chiTiet: finalUpdate.chiTiet, trangThai: finalUpdate.trangThai }).catch(() => {
          log(profileId, "Page access", "Chưa ghi được trạng thái lời mời vào Sheet. Xem kết quả trong nhật ký.", "warn");
        });
      }
      if (!runtime.stopRequested && !page.isClosed() && browser.isConnected()) await step(profileId, job, "chuyen ve nick chinh sau tao Page", async () => {
        if (typeof dangNhap.ensureMainFacebookIdentity === "function") {
          const identity = await dangNhap.ensureMainFacebookIdentity(manager, page, row, profileId, (status) => {
            if (job) job.liveStatus = status;
            log(profileId, "chuyen ve nick chinh sau tao Page", status);
          }, { preferSecondProfile: true });
          if (!identity.ok && !identity.skipped) {
            throw new Error(`Da tao Page nhung khong chuyen ve duoc nick chinh: ${identity.beforeUrl || identity.reason || ""}`);
          }
        }
      }, { timeoutMs: 120000 }).catch(() => log(profileId, "nick chinh", "Da tao Page, can kiem tra lai nick chinh.", "warn"));

      if (job) {
        job.status = accessWarning ? "error" : "success";
        job.liveStatus = accessStatus ? `Đã tạo Page. ${accessStatus}` : "tao page thanh cong";
        job.result = finalUpdate;
      }
      log(profileId, "ket thuc", accessWarning ? `Đã tạo Page ${result.pageName}. ${accessWarning}`
        : `tao page thanh cong: ${result.pageName}`, accessWarning ? "warn" : "success");
      return finalUpdate;
    } catch (error) {
      if (String(error?.status || "").toLowerCase() === "stopped") {
        if (job) {
          job.status = "stopped";
          job.liveStatus = "da dung han, giu nguyen Sheet";
          job.result = null;
        }
        return { stopped: true };
      }
      const mapped = mapPageError(error);
      const finalUpdate = {
        Tool: "tạo page",
        trangThai: "loi",
        chiTiet: mapped.detail
      };
      await writeSheet(sheetSession, profileId, finalUpdate);
      if (job) {
        job.status = "error";
        job.liveStatus = mapped.detail;
        job.result = finalUpdate;
      }
      return finalUpdate;
    } finally {
      if (runtime.activeManagers instanceof Map) runtime.activeManagers.delete(profileId);
      try { if (page && !page.isClosed()) await page.close({ runBeforeUnload: false }); } catch {}
      try { if (browser) await browser.disconnect(); } catch {}
      try { stateProxy?.release?.(proxyLease); } catch {}
      await manager.stopHideMyAccProfile(profileId).catch(() => {});
      if (job) job.finishedAt = new Date().toISOString();
    }
  }

  async function runQueue(profileIds, config) {
    if (runtime.running) throw new Error("Dang co tool khac chay, vui long doi xong.");
    const ids = [...new Set(profileIds.map((id) => String(id || "").trim()).filter(Boolean))];
    if (!ids.length) throw new Error("Chua chon profile de chay.");
    const sheetSession = await createSheetRowSession(config, ids);
    const concurrency = Math.min(clampToolConcurrency(config.pageConcurrency), ids.length);

    for (const id of ids) {
      runtime.jobs.set(id, {
        profileId: id,
        tool: "tao page",
        status: "queued",
        liveStatus: `dang cho chay ${concurrency} luong`,
        logs: [],
        startedAt: "",
        finishedAt: "",
        result: null,
        sheetWriteError: ""
      });
      log(id, "xep hang", `da xep hang tao page ${concurrency} luong`);
    }

    runtime.running = true;
    runtime.stopRequested = false;
    runtime.currentTool = "tao page";
    setImmediate(async () => {
      try {
        let cursor = 0;
        let activeCount = 0;
        const nextId = () => {
          if (runtime.stopRequested) return "";
          if (cursor >= ids.length) return "";
          const id = ids[cursor];
          cursor += 1;
          return id;
        };
        const workers = Array.from({ length: concurrency }, async (_, workerSlot) => {
          for (;;) {
            const id = nextId();
            if (!id) break;
            const row = sheetSession.rows.get(id);
            const job = runtime.jobs.get(id);
            if (!row) {
              const update = { Tool: "tạo page", trangThai: "loi", chiTiet: "Khong tim thay dong du lieu trong Sheet theo id hide." };
              if (job) {
                job.status = "error";
                job.liveStatus = update.chiTiet;
                job.finishedAt = new Date().toISOString();
                job.result = update;
              }
              await writeSheet(sheetSession, id, update);
              continue;
            }
            if (job) {
              job.status = "running";
              job.startedAt = new Date().toISOString();
              job.liveStatus = `dang bat dau o luong ${workerSlot + 1}/${concurrency}`;
            }
            activeCount += 1;
            log(id, "worker", `worker ${workerSlot + 1}/${concurrency} start, active=${activeCount}, queue_con_lai=${Math.max(0, ids.length - cursor)}`);
            try {
              await runOne(id, row, config, sheetSession, workerSlot, concurrency);
            } finally {
              activeCount = Math.max(0, activeCount - 1);
              log(id, "worker", `worker ${workerSlot + 1}/${concurrency} end, active=${activeCount}, queue_con_lai=${Math.max(0, ids.length - cursor)}`);
            }
          }
        });
        await Promise.all(workers);
        await sheetSession.flushAll();
        if (runtime.stopRequested) {
          for (const id of ids) {
            const job = runtime.jobs.get(id);
            if (job && (job.status === "queued" || job.status === "running")) {
              job.status = "stopped";
              job.liveStatus = "da dung han, giu nguyen Sheet";
              job.finishedAt = new Date().toISOString();
            }
          }
        }
      } catch (error) {
        addRuntimeLog(`Loi queue tao page: ${error.message}`, "error", "", {
          step: "queue tao page",
          tool: "tao page"
        });
      } finally {
        runtime.running = false;
        runtime.stopRequested = false;
        runtime.currentTool = "";
      }
    });
    return { started: ids.length, concurrency };
  }

  return { runQueue };
}
