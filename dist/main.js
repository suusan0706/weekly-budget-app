"use strict";
/* ===== 定数 ===== */
const WEEKS_PER_MONTH = 4;
const STORAGE_KEY = "weekly-budget-app";
const SETTINGS_KEY = "weekly-budget-settings";
const DEFAULT_MONTH_LIMIT = 10000;
/* ===== util ===== */
function getMonthKey(date = new Date()) {
    return date.toISOString().slice(0, 7);
}
function getWeekIndexInMonth(date = new Date()) {
    return Math.floor((date.getDate() - 1) / 7);
}
function formatDateTime(iso) {
    const d = new Date(iso);
    const pad = (n) => n.toString().padStart(2, "0");
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} `
        + `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/* ===== settings ===== */
function loadSettings() {
    const json = localStorage.getItem(SETTINGS_KEY);
    return json ? JSON.parse(json) : { monthLimit: DEFAULT_MONTH_LIMIT };
}
function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
/* ===== storage ===== */
function loadAll() {
    const json = localStorage.getItem(STORAGE_KEY);
    return json ? JSON.parse(json) : {};
}
function saveAll(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}
/* ===== expense操作 ===== */
function addExpense(amount) {
    const all = loadAll();
    const now = new Date();
    const monthKey = getMonthKey(now);
    all[monthKey] ?? (all[monthKey] = []);
    all[monthKey].push({
        date: now.toISOString().slice(0, 10),
        amount,
        createdAt: now.toISOString()
    });
    saveAll(all);
    render();
}
function undoLastExpense() {
    const all = loadAll();
    const monthKey = getMonthKey();
    const list = all[monthKey];
    if (!list || list.length === 0)
        return;
    for (let i = list.length - 1; i >= 0; i--) {
        if (!list[i].canceled) {
            list[i].canceled = true;
            list[i].canceledAt = new Date().toISOString();
            break;
        }
    }
    saveAll(all);
    render();
}
function getLastExpense() {
    const all = loadAll();
    const monthKey = getMonthKey();
    const list = all[monthKey] ?? [];
    return list.length > 0 ? list[list.length - 1] : null;
}
/* ===== 計算 ===== */
function calcThisWeekTotal() {
    const all = loadAll();
    const monthKey = getMonthKey();
    const weekIndex = getWeekIndexInMonth();
    return (all[monthKey] ?? [])
        .filter(e => !e.canceled &&
        getWeekIndexInMonth(new Date(e.date)) === weekIndex)
        .reduce((sum, e) => sum + e.amount, 0);
}
function calcSpentBeforeThisWeek() {
    const all = loadAll();
    const monthKey = getMonthKey();
    const thisWeek = getWeekIndexInMonth();
    return (all[monthKey] ?? [])
        .filter(e => !e.canceled &&
        getWeekIndexInMonth(new Date(e.date)) < thisWeek)
        .reduce((sum, e) => sum + e.amount, 0);
}
function calcThisWeekBudget() {
    const settings = loadSettings();
    const weekIndex = getWeekIndexInMonth();
    const weekBase = settings.monthLimit / WEEKS_PER_MONTH;
    return weekBase * (weekIndex + 1) - calcSpentBeforeThisWeek();
}
function calcThisWeekRemaining() {
    return calcThisWeekBudget() - calcThisWeekTotal();
}
/* ===== 履歴描画 ===== */
function renderHistory() {
    const historyEl = document.getElementById("history");
    const all = loadAll();
    const monthKey = getMonthKey();
    const list = all[monthKey] ?? [];
    historyEl.innerHTML = "";
    if (list.length === 0) {
        historyEl.textContent = "履歴はありません";
        return;
    }
    for (const e of list) {
        if (!e.createdAt) {
            e.createdAt = new Date(e.date).toISOString();
        }
    }
    const sorted = [...list].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
    for (const e of sorted) {
        const div = document.createElement("div");
        div.textContent =
            `${formatDateTime(e.createdAt)} ¥${e.amount.toLocaleString()}` +
                (e.canceled ? "（取消）" : "");
        historyEl.appendChild(div);
    }
}
/* ===== 描画 ===== */
function render() {
    const totalEl = document.getElementById("total");
    const remainEl = document.getElementById("remain");
    const lastEl = document.getElementById("last");
    const limitEl = document.getElementById("limit");
    const undoBtn = document.getElementById("undo");
    totalEl.textContent =
        `今週使った: ¥ ${calcThisWeekTotal().toLocaleString()}`;
    const remain = calcThisWeekRemaining();
    remainEl.textContent =
        `今週残り: ¥ ${remain.toLocaleString()}`;
    remainEl.style.color = remain < 0 ? "red" : "black";
    const settings = loadSettings();
    limitEl.textContent =
        `月上限: ¥ ${settings.monthLimit.toLocaleString()}`;
    const last = getLastExpense();
    if (last) {
        lastEl.textContent = last.canceled
            ? `入力: ${formatDateTime(last.createdAt)} ¥ ${last.amount.toLocaleString()}
取消: ${formatDateTime(last.canceledAt)}`
            : `入力: ${formatDateTime(last.createdAt)} ¥ ${last.amount.toLocaleString()}`;
        undoBtn.disabled = false;
    }
    else {
        lastEl.textContent = "";
        undoBtn.disabled = true;
    }
    const historyDiv = document.getElementById("history");
    if (historyDiv.style.display === "block") {
        renderHistory();
    }
}
/* ===== イベント ===== */
document.getElementById("add").addEventListener("click", () => {
    const input = document.getElementById("amount");
    const amount = Number(input.value);
    if (amount > 0) {
        addExpense(amount);
        input.value = "";
    }
});
document.getElementById("undo").addEventListener("click", undoLastExpense);
document.getElementById("toggleHistory").addEventListener("click", () => {
    const historyDiv = document.getElementById("history");
    const btn = document.getElementById("toggleHistory");
    const open = historyDiv.style.display === "block";
    historyDiv.style.display = open ? "none" : "block";
    btn.textContent = open ? "履歴を見る" : "履歴を閉じる";
    if (!open)
        renderHistory();
});
document.getElementById("openSettings").addEventListener("click", () => {
    const div = document.getElementById("settings");
    div.style.display = div.style.display === "none" ? "block" : "none";
});
document.getElementById("saveSettings").addEventListener("click", () => {
    const input = document.getElementById("monthLimitInput");
    const value = Number(input.value);
    if (value > 0) {
        saveSettings({ monthLimit: value });
        render();
        alert("保存しました");
    }
});
/* ===== 初期化 ===== */
const settings = loadSettings();
document.getElementById("monthLimitInput").value =
    String(settings.monthLimit);
render();
