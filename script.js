if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js")
    .catch(error => {
      console.error("Service Worker registration failed:", error);
    });
}

const STORAGE_KEY = "nekoStudyLite";
const FOOTPRINT_KEY = "nekoFootprintsLite";

let viewArchived = false;

function loadItems() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch (error) {
    alert("学びデータを読み込めませんでした。バックアップを確認してください。");
    return [];
  }
}

function saveItems(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch (error) {
    alert("学びデータを保存できませんでした。ブラウザの保存容量を確認してください。");
    return false;
  }
}

function drawTree() {
  const canvas = document.getElementById("tree-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0,0,300,300);

  const items = loadItems().filter(i => !i.archived);
  const count = items.length;

  ctx.fillStyle = "#8b5a2b";
  ctx.fillRect(140, 200, 20, 80);

  ctx.fillStyle = "#4caf50";
  for (let i=0; i<count; i++) {
    ctx.beginPath();
    ctx.arc(100 + Math.random()*100, 80 + Math.random()*120, 10, 0, Math.PI*2);
    ctx.fill();
  }
}

function loadFootprints() {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  try {
    const raw = localStorage.getItem(FOOTPRINT_KEY);

    if (!raw) return { date: today, count: 0 };

    const data = JSON.parse(raw);

    if (
      !data ||
      typeof data.date !== "string" ||
      !Number.isInteger(data.count) ||
      data.count < 0
    ) {
      return { date: today, count: 0 };
    }

    return data.date === today
      ? data
      : { date: today, count: 0 };

  } catch (error) {
    return { date: today, count: 0 };
  }
}

function saveFootprints(count) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  try {
    localStorage.setItem(
      FOOTPRINT_KEY,
      JSON.stringify({ date: today, count })
    );
    return true;
  } catch (error) {
    alert("足あとデータを保存できませんでした。");
    return false;
  }
}

function renderFootprints() {
  const fp = loadFootprints();
  const element = document.getElementById("footprints");
  if (!element) return;
  element.textContent = "🐾".repeat(Math.min(fp.count, 1000));
}

function clearForm() {
  document.getElementById("input-url").value = "";
  document.getElementById("input-title").value = "";
  document.getElementById("input-series").value = "";
  document.getElementById("input-tag").value = "";
  document.getElementById("input-total").value = "";
  document.getElementById("input-current").value = "";
  document.getElementById("input-note").value = "";
  document.getElementById("auto-tag-hint").textContent = "";
}

document.getElementById("input-url").addEventListener("change", () => {
  const url = document.getElementById("input-url").value.trim();
  if (!url) return;

  const autoTags = [];

  if (url.includes("youtube.com") || url.includes("youtu.be")) {
    autoTags.push("動画");

    fetch(`https://noembed.com/embed?url=${url}`)
      .then(r => r.json())
      .then(data => {
        if (data.title) document.getElementById("input-title").value = data.title;
        if (data.author_name) document.getElementById("input-series").value = data.author_name;
        if (data.duration) document.getElementById("input-total").value = Math.round(data.duration / 60);

                autoTags.push(...guessContentTags(data.title || ""));
                showAutoTags(autoTags);
              })
              .catch(() => showAutoTags(autoTags));

    return;
  }

  if (url.includes("note.com")) autoTags.push("記事");
  if (url.includes("nhk.or.jp")) autoTags.push("ニュース");
  if (url.includes("twitter.com") || url.includes("x.com") || url.includes("instagram.com")) autoTags.push("SNS");

  fetch(url)
    .then(r => r.text())
    .then(html => {
      const match = html.match(/<title>(.*?)<\/title>/i);
      if (match) {
        const title = match[1];
        document.getElementById("input-title").value = title;
        autoTags.push(...guessContentTags(title));
      }
      showAutoTags(autoTags);
    })
    .catch(()=>showAutoTags(autoTags));
});

function guessContentTags(text) {
  const t = text.toLowerCase();
  const tags = [];
  if (t.includes("健康") || t.includes("health")) tags.push("健康");
  if (t.includes("行動") || t.includes("behavior")) tags.push("行動");
  if (t.includes("多頭") || t.includes("multi")) tags.push("多頭");
  if (t.includes("防災") || t.includes("disaster")) tags.push("防災");
  if (t.includes("医療") || t.includes("medical")) tags.push("医療");
  if (t.includes("食事") || t.includes("food") || t.includes("ごはん")) tags.push("食事");
  if (t.includes("しつけ") || t.includes("training")) tags.push("しつけ");
  return tags;
}

function showAutoTags(tags) {
  const uniq = [...new Set(tags)].filter(Boolean);
  const hint = document.getElementById("auto-tag-hint");
  hint.textContent = uniq.length ? "自動タグ候補: " + uniq.join(", ") : "";
}

function toMMSS(value) {
  const m = Math.floor(value);
  const s = Math.round((value - m) * 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function addItem() {
  const url = document.getElementById("input-url").value.trim();
  const title = document.getElementById("input-title").value.trim();
  const series = document.getElementById("input-series").value.trim();
  const manualTag = document.getElementById("input-tag").value.trim();

  const totalRaw = document.getElementById("input-total").value.trim();
  let total;

if (totalRaw.includes(":")) {
  const parts = totalRaw.split(":");

  if (
    parts.length !== 2 ||
    !/^\d+$/.test(parts[0]) ||
    !/^\d+$/.test(parts[1]) ||
    Number(parts[1]) >= 60
  ) {
    alert("時間は「分:秒」の形式で入力してください。");
    return;
  }

  const [m, s] = parts.map(Number);
  total = m + (s / 60);
} else {
  total = Number(totalRaw);
}

  const currentRaw = document.getElementById("input-current").value.trim();
  let current = 0;

if (currentRaw.includes(":")) {
  const parts = currentRaw.split(":");

  if (
    parts.length !== 2 ||
    !/^\d+$/.test(parts[0]) ||
    !/^\d+$/.test(parts[1]) ||
    Number(parts[1]) >= 60
  ) {
    alert("現在位置は「分:秒」の形式で入力してください。");
    return;
  }

  const [m, s] = parts.map(Number);
  current = m + (s / 60);
} else {
  current = Number(currentRaw || 0);
}

  const note = document.getElementById("input-note").value.trim();

  if (!url && !title) {
    alert("URLかタイトルのどちらかは必要です");
    return;
  }

if (url && safeURL(url) === "#") {
  alert("URLは https:// または http:// から始まる形式で入力してください。");
  return;
}

if (!Number.isFinite(total) || total <= 0) {
  alert("総量は0より大きい数値で入力してください。");
  return;
}

if (!Number.isFinite(current) || current < 0 || current > total) {
  alert("現在位置は0以上、総量以下で入力してください。");
  return;
}

  const autoHint = document.getElementById("auto-tag-hint").textContent.replace("自動タグ候補: ","");
  const autoTags = autoHint ? autoHint.split(",").map(t=>t.trim()).filter(Boolean) : [];

  const tags = [];
  if (manualTag) tags.push(manualTag);
  tags.push(...autoTags);

  const items = loadItems();
  const now = new Date().toISOString();

  items.push({
    id: Date.now(),
    url, title, series,
    tags,
    total, current, note,
    favorite: false,
    done: false,
    archived: false,
    createdAt: now,
    updatedAt: now
  });

if (!saveItems(items)) {
  return;
}

const fp = loadFootprints();
if (!saveFootprints(fp.count + 1)) {
  return;
}

  clearForm();
  renderList();
  drawTree();
  renderFootprints();
}

function updateProgress(id) {
  const items = loadItems();
  const item = items.find(i => i.id === id);
  if (!item) return;
  const input = document.getElementById(`edit-${id}`);
  if (!input) return;
  const raw = input.value.trim();
  let current;

  if (raw.includes(":")) {
    const parts = raw.split(":");

    if (
      parts.length !== 2 ||
      !/^\d+$/.test(parts[0]) ||
      !/^\d+$/.test(parts[1]) ||
      Number(parts[1]) >= 60
    ) {
      alert("現在位置は「分:秒」の形式で入力してください。");
      return;
    }

    const [m, s] = parts.map(Number);
    current = m + (s / 60);
  } else {
    current = Number(raw || 0);
  }

  if (!Number.isFinite(current) || current < 0 || current > item.total) {
    alert("現在位置は0以上、総量以下で入力してください。");
    return;
  }

  item.current = current;
  item.updatedAt = new Date().toISOString();

  if (!saveItems(items)) return;
  renderList();
}

function resetProgress(id) {
  const items = loadItems();
  const item = items.find(i => i.id === id);

  if (!item) return;

  item.current = 0;
  item.updatedAt = new Date().toISOString();

  if (!saveItems(items)) return;
  renderList();
}

function confirmDelete(id) {
  if (confirm("この学びを削除しますか？\n（アーカイブに移動されます）")) {
    archiveItem(id);
  }
}

function archiveItem(id) {
  const items = loadItems();
  const item = items.find(i => i.id === id);

  if (!item) return;

  item.archived = true;
  item.updatedAt = new Date().toISOString();

  if (!saveItems(items)) return;

  renderList();
  drawTree();
  renderFootprints();
}

function restoreItem(id) {
  const items = loadItems();
  const item = items.find(i => i.id === id);

  if (!item) return;

  item.archived = false;
  item.updatedAt = new Date().toISOString();

  if (!saveItems(items)) return;

  renderList();
  drawTree();
}

function switchToActive() {
  viewArchived = false;
  renderList();
}

function switchToArchived() {
  viewArchived = true;
  renderList();
}

function renderList() {
  const list = document.getElementById("list");
  const switchArea = document.getElementById("archive-switch");

  const items = loadItems();  // ← ここで1回だけ宣言
  const archivedCount = items.filter(i => i.archived).length;

  // 切り替えボタン（list の外に描画）
  switchArea.innerHTML = `
    <button onclick="switchToActive()" class="${viewArchived ? '' : 'btn-primary'}">
      学び一覧
    </button>
    <button onclick="switchToArchived()" class="${viewArchived ? 'btn-primary' : ''}">
      アーカイブ一覧（${archivedCount}件）
    </button>
  `;

  list.innerHTML = "";

  const keyword = document.getElementById("search").value.trim().toLowerCase();
  const sortType = document.getElementById("sort").value;

  let filtered = items
    .filter(i => viewArchived ? i.archived : !i.archived)
    .filter(i => {
      const tagsText = (i.tags || []).join(" ").toLowerCase();
      return (i.title || "").toLowerCase().includes(keyword) ||
             (i.series || "").toLowerCase().includes(keyword) ||
             tagsText.includes(keyword);
    });

  if (sortType === "new") filtered.sort((a,b)=>b.id-a.id);
  if (sortType === "old") filtered.sort((a,b)=>a.id-b.id);
  if (sortType === "progress") filtered.sort((a,b)=>(b.current/b.total)-(a.current/a.total));

  filtered.forEach(item => {
    const card = document.createElement("div");
    card.className = "item-card";
    card.id = `item-${item.id}`;

    const progress = Math.round(item.current/item.total*100);
    const bg = item.done ? "#e8f5e9" : "#ffffff";
    card.style.background = bg;

    card.innerHTML = `
      <button class="delete-btn" onclick="confirmDelete(${item.id})">×</button>

      <div class="item-title">
        <a href="${escapeHTML(safeURL(item.url))}" target="_blank" rel="noopener noreferrer">${escapeHTML(item.title || "(タイトル未入力)")}</a>
      </div>

      ${item.series ? `<div>${escapeHTML(item.series)}</div>` : ""}

      <div class="tags-row">
        ${(item.tags || []).map(t=>`<span class="tag">${escapeHTML(t)}</span>`).join("")}
      </div>

      <div class="progress-row">
        <div class="progress-wrap"><div class="progress-bar" style="width:${progress}%;"></div></div>
        <div>${progress}%</div>
      </div>

      <div class="pos-row">
        <div class="pos-text">
          位置：${toMMSS(item.current)} / ${toMMSS(item.total)}
        </div>

        <input type="text" id="edit-${item.id}" value="${toMMSS(item.current)}" class="edit-pos">

        <button onclick="updateProgress(${item.id})">更新</button>
        <button onclick="resetProgress(${item.id})">リセット</button>
      </div>

      <div class="btn-row">
        <button onclick="toggleFavorite(${item.id})">${item.favorite ? "★お気に入り" : "☆お気に入り"}</button>
        <button onclick="toggleDone(${item.id})">${item.done ? "未完了に戻す" : "完了にする"}</button>
        <button onclick="editItem(${item.id})">編集</button>
      </div>
    `;

    list.appendChild(card);
  });
}

function toggleFavorite(id) {
  const items = loadItems();
  const item = items.find(i => i.id === id);

  if (!item) return;

  item.favorite = !item.favorite;
  item.updatedAt = new Date().toISOString();

  if (!saveItems(items)) return;
  renderList();
}

function editItem(id) {
  const items = loadItems();
  const item = items.find(i => i.id === id);

  const card = document.getElementById(`item-${id}`);
    if (!item || !card) return;

  card.innerHTML = `
    <div class="edit-row">
      <label>タイトル</label>
      <input id="edit-title-${id}" value="${escapeHTML(item.title)}" class="edit-input">
    </div>

    <div class="edit-row">
      <label>シリーズ</label>
      <input id="edit-series-${id}" value="${escapeHTML(item.series || "")}" class="edit-input">
    </div>

    <div class="edit-row">
      <label>URL</label>
      <input id="edit-url-${id}" value="${escapeHTML(item.url || "")}" class="edit-input">
    </div>

    <div class="edit-row">
      <label>総量</label>
      <input id="edit-total-${id}" value="${toMMSS(item.total)}" class="edit-input">
    </div>

    <div class="edit-row">
      <label>タグ（カンマ区切り）</label>
      <input id="edit-tags-${id}" value="${escapeHTML((item.tags || []).join(", "))}" class="edit-input">
    </div>

    <div class="edit-row">
      <label>メモ</label>
      <textarea id="edit-note-${id}" class="edit-textarea">${escapeHTML(item.note || "")}</textarea>
    </div>

    <div class="edit-btn-row">
      <button class="edit-save-btn" onclick="saveEdit(${id})">保存</button>
      <button class="edit-cancel-btn" onclick="renderList()">キャンセル</button>

      ${item.archived
        ? `<button class="edit-restore-btn" onclick="restoreItem(${id})">復元</button>`
        : `<button class="edit-archive-btn" onclick="archiveItem(${id})">アーカイブ</button>`
      }
    </div>
  `;
}

function saveEdit(id) {
  const items = loadItems();
  const item = items.find(i => i.id === id);

  if (!item) return;

  const totalRaw = document.getElementById(`edit-total-${id}`).value.trim();
  let total;

  if (totalRaw.includes(":")) {
    const parts = totalRaw.split(":");

    if (
      parts.length !== 2 ||
      !/^\d+$/.test(parts[0]) ||
      !/^\d+$/.test(parts[1]) ||
      Number(parts[1]) >= 60
    ) {
      alert("総量は「分:秒」の形式で入力してください。");
      return;
    }

    const [m, s] = parts.map(Number);
    total = m + (s / 60);
  } else {
    total = Number(totalRaw);
  }

  if (!Number.isFinite(total) || total <= 0) {
    alert("総量は0より大きい数値で入力してください。");
    return;
  }

  if (item.current > total) {
    alert("総量は現在位置以上の値にしてください。");
    return;
  }

  item.title = document.getElementById(`edit-title-${id}`).value.trim();
  item.series = document.getElementById(`edit-series-${id}`).value.trim();
  const url = document.getElementById(`edit-url-${id}`).value.trim();

if (url && safeURL(url) === "#") {
  alert("URLは https:// または http:// から始まる形式で入力してください。");
  return;
}

item.url = url;

  item.total = total;

  const tagsRaw = document.getElementById(`edit-tags-${id}`).value.trim();
  item.tags = tagsRaw ? tagsRaw.split(",").map(t => t.trim()).filter(Boolean) : [];

  item.note = document.getElementById(`edit-note-${id}`).value.trim();
  item.updatedAt = new Date().toISOString();

  if (!saveItems(items)) return;
  renderList();
}

function saveBackup() {
  const data = {};

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    data[key] = localStorage.getItem(key);
  }

  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "neko-manabi-lite-backup.json";
  a.click();

  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function loadBackup(file) {
  if (!file) return;

  const reader = new FileReader();

  reader.onload = function(event) {
    try {
      const data = JSON.parse(event.target.result);

      if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) ||
        typeof data[STORAGE_KEY] !== "string"
      ) {
        throw new Error("Invalid backup");
      }

      const items = JSON.parse(data[STORAGE_KEY]);

      if (!Array.isArray(items)) {
        throw new Error("Invalid items");
      }

      for (const item of items) {
        if (
          !item ||
          typeof item !== "object" ||
          Array.isArray(item) ||
          !Number.isFinite(item.id) ||
          typeof item.url !== "string" ||
          typeof item.title !== "string" ||
          typeof item.series !== "string" ||
          !Array.isArray(item.tags) ||
          !item.tags.every(tag => typeof tag === "string") ||
          !Number.isFinite(item.total) ||
          item.total <= 0 ||
          !Number.isFinite(item.current) ||
          item.current < 0 ||
          item.current > item.total ||
          typeof item.note !== "string" ||
          typeof item.favorite !== "boolean" ||
          typeof item.done !== "boolean" ||
          typeof item.archived !== "boolean" ||
          typeof item.createdAt !== "string" ||
          typeof item.updatedAt !== "string"
        ) {
          throw new Error("Invalid item data");
        }
      }

      // 足あとデータを検証
      let footprints = null;

      if (data[FOOTPRINT_KEY] !== undefined) {
        if (typeof data[FOOTPRINT_KEY] !== "string") {
          throw new Error("Invalid footprints");
        }

        footprints = JSON.parse(data[FOOTPRINT_KEY]);

        if (
          !footprints ||
          typeof footprints !== "object" ||
          Array.isArray(footprints) ||
          typeof footprints.date !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(footprints.date) ||
          !Number.isInteger(footprints.count) ||
          footprints.count < 0
        ) {
          throw new Error("Invalid footprints");
        }
      }

      if (!confirm("現在の学びデータをバックアップの内容に置き換えますか？")) {
        return;
      }

      localStorage.setItem(STORAGE_KEY, data[STORAGE_KEY]);

      if (footprints !== null) {
        localStorage.setItem(FOOTPRINT_KEY, data[FOOTPRINT_KEY]);
      }

      alert("バックアップを復元しました。");
      location.reload();

    } catch (error) {
      alert("バックアップファイルが正しくないか、読み込めませんでした。");
    }
  };

  reader.onerror = function() {
    alert("ファイルを読み込めませんでした。");
  };

  reader.readAsText(file);
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function safeURL(value) {
  try {
    const url = new URL(value);

    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.href;
    }
  } catch (error) {}

  return "#";
}

function toggleDone(id) {
  const items = loadItems();
  const item = items.find(i => i.id === id);

  if (!item) return;

  item.done = !item.done;
  item.updatedAt = new Date().toISOString();

  if (!saveItems(items)) return;
  renderList();
}

renderList();
drawTree();
renderFootprints();
