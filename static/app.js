const messagesEl = document.getElementById("messages");
const chatForm = document.getElementById("chat-form");
const questionInput = document.getElementById("question-input");
const sendBtn = document.getElementById("send-btn");
const clearBtn = document.getElementById("clear-btn");
const sidebarToggleBtn = document.getElementById("sidebar-toggle");
const layoutEl = document.querySelector(".layout");
const SIDEBAR_STATE_KEY = "agentic_rag_sidebar_collapsed";

if (localStorage.getItem(SIDEBAR_STATE_KEY) === "1") {
  layoutEl.classList.add("sidebar-collapsed");
}

sidebarToggleBtn.addEventListener("click", () => {
  const collapsed = layoutEl.classList.toggle("sidebar-collapsed");
  localStorage.setItem(SIDEBAR_STATE_KEY, collapsed ? "1" : "0");
});

const ingestForm = document.getElementById("ingest-form");
const ingestBtn = document.getElementById("ingest-btn");
const ingestStatus = document.getElementById("ingest-status");
const adminKeyInput = document.getElementById("admin-key");
const toggleKeyBtn = document.getElementById("toggle-key");
const fileInput = document.getElementById("doc-file");
const fileLabel = document.getElementById("file-label");
const dropzone = document.getElementById("dropzone");
const healthBadge = document.getElementById("health-badge");
const docsListEl = document.getElementById("docs-list");
const clearKbBtn = document.getElementById("clear-kb-btn");

const ADMIN_KEY_STORAGE = "agentic_rag_admin_key";
const welcomeTemplate = document.getElementById("welcome")?.outerHTML || "";

// Restore admin key from localStorage
const savedKey = localStorage.getItem(ADMIN_KEY_STORAGE);
if (savedKey) adminKeyInput.value = savedKey;

adminKeyInput.addEventListener("input", () => {
  localStorage.setItem(ADMIN_KEY_STORAGE, adminKeyInput.value);
});

toggleKeyBtn.addEventListener("click", () => {
  adminKeyInput.type = adminKeyInput.type === "password" ? "text" : "password";
});

function scrollToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderMarkdown(text) {
  // Strip raw inline bracketed citations like 【1】 from rendered output
  const cleaned = String(text || "").replace(/【[^】]*】/g, "");
  let html = escapeHtml(cleaned);

  // Fenced code blocks
  html = html.replace(/```(?:\w+)?\n([\s\S]*?)```/g, (_, code) => `<pre><code>${code.trim()}</code></pre>`);

  // Inline code
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");

  // Bold & italic
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");

  // Paragraphs, tables & simple lists
  const blocks = html.split(/\n{2,}/);
  return blocks
    .map((block) => {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (
        lines.length >= 2 &&
        lines[0].includes("|") &&
        /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(lines[1])
      ) {
        const parseRow = (line) =>
          line
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((cell) =>
              cell
                .trim()
                .replaceAll("&lt;br&gt;", "<br>")
                .replaceAll("&lt;br/&gt;", "<br>")
                .replaceAll("&lt;br /&gt;", "<br>")
            );
        const headers = parseRow(lines[0]);
        const rows = lines.slice(2).filter((l) => l.includes("|")).map(parseRow);
        const thead = `<thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead>`;
        const tbody = `<tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
          .join("")}</tbody>`;
        return `<div class="table-wrap"><table>${thead}${tbody}</table></div>`;
      }
      if (lines.every((l) => /^[-*]\s+/.test(l))) {
        return `<ul>${lines.map((l) => `<li>${l.replace(/^[-*]\s+/, "")}</li>`).join("")}</ul>`;
      }
      if (lines.every((l) => /^\d+\.\s+/.test(l))) {
        return `<ol>${lines.map((l) => `<li>${l.replace(/^\d+\.\s+/, "")}</li>`).join("")}</ol>`;
      }
      return `<p>${block.replace(/\n/g, "<br>")}</p>`;
    })
    .join("");
}

function sourceBadgeInfo(sourceUsed) {
  if (sourceUsed === "private_kb") return { cls: "badge badge-kb", label: "Private KB" };
  if (sourceUsed === "web_search" || sourceUsed === "web") return { cls: "badge badge-web", label: "Web Search" };
  if (sourceUsed === "direct") return { cls: "badge badge-muted", label: "Direct" };
  return { cls: "badge badge-muted", label: (sourceUsed || "Assistant").replaceAll("_", " ") };
}

function summarizeTrace(trace = []) {
  const parts = [];
  const kbStep = trace.find((s) => s.toLowerCase().includes("kb evidence grade"));
  const webStep = trace.find((s) => s.toLowerCase().includes("web evidence grade"));
  if (kbStep) {
    const grade = kbStep.split("→").pop()?.trim().toLowerCase() || "";
    parts.push(`KB (${grade})`);
  }
  if (webStep) {
    const grade = webStep.split("→").pop()?.trim().toLowerCase() || "";
    parts.push(`Web (${grade})`);
  }
  return parts.join(" → ");
}

function removeWelcome() {
  const welcome = document.getElementById("welcome");
  if (welcome) welcome.remove();
}

function addMessage(role, text, extra = null, isLoading = false) {
  removeWelcome();

  const row = document.createElement("div");
  row.className = `message-row ${role}`;

  const avatar = document.createElement("div");
  avatar.className = `avatar ${role}`;
  avatar.textContent = role === "user" ? "U" : "AI";

  const content = document.createElement("div");
  content.className = "message-content";

  // Top source badge + trace summary pill for assistant messages
  if (extra && role === "assistant" && !isLoading) {
    const topbar = document.createElement("div");
    topbar.className = "message-topbar";
    if (extra.source_used) {
      const info = sourceBadgeInfo(extra.source_used);
      const badge = document.createElement("span");
      badge.className = info.cls;
      badge.textContent = info.label;
      topbar.appendChild(badge);
    }
    const summaryText = summarizeTrace(extra.trace);
    if (summaryText) {
      const pill = document.createElement("span");
      pill.className = "trace-pill";
      pill.textContent = summaryText;
      topbar.appendChild(pill);
    }
    if (topbar.children.length > 0) content.appendChild(topbar);
  }

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  if (isLoading) {
    bubble.innerHTML = `<div class="typing"><span></span><span></span><span></span></div>`;
  } else if (role === "assistant") {
    bubble.innerHTML = renderMarkdown(text);
  } else {
    bubble.textContent = text;
  }
  content.appendChild(bubble);

  if (extra && role === "assistant") {
    if (Array.isArray(extra.citations) && extra.citations.length > 0) {
      const citationsEl = document.createElement("div");
      citationsEl.className = "citations";
      extra.citations.forEach((c) => {
        if (c.url) {
          const a = document.createElement("a");
          a.className = "citation-link";
          a.href = c.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = c.title || c.url;
          citationsEl.appendChild(a);
        } else {
          const span = document.createElement("span");
          span.className = "citation-link";
          span.textContent = c.title || "Private KB";
          citationsEl.appendChild(span);
        }
      });
      content.appendChild(citationsEl);
    }

    if (Array.isArray(extra.trace) && extra.trace.length > 0) {
      const details = document.createElement("details");
      details.className = "trace";
      const summary = document.createElement("summary");
      const summaryText = summarizeTrace(extra.trace);
      summary.textContent = summaryText
        ? `Agent trace (${extra.trace.length} steps) · ${summaryText}`
        : `Agent trace (${extra.trace.length} steps)`;
      details.appendChild(summary);

      const ul = document.createElement("ul");
      extra.trace.forEach((step) => {
        const li = document.createElement("li");
        li.textContent = step;
        ul.appendChild(li);
      });
      details.appendChild(ul);
      content.appendChild(details);
    }
  }

  if (role === "assistant") {
    row.appendChild(avatar);
    row.appendChild(content);
  } else {
    row.appendChild(content);
    row.appendChild(avatar);
  }

  messagesEl.appendChild(row);
  scrollToBottom();
  return row;
}

async function checkHealth() {
  try {
    const res = await fetch("/api/health");
    if (!res.ok) throw new Error("Unhealthy");
    healthBadge.textContent = "Online";
    healthBadge.className = "badge badge-ok";
  } catch {
    healthBadge.textContent = "Offline";
    healthBadge.className = "badge badge-muted";
  }
}

async function loadDocuments() {
  try {
    const res = await fetch("/api/documents");
    if (!res.ok) return;
    const data = await res.json();
    const docs = data.documents || [];
    docsListEl.innerHTML = "";

    if (docs.length === 0) {
      docsListEl.innerHTML = `<li class="docs-empty">No documents indexed yet.</li>`;
      return;
    }

    docs.forEach((doc) => {
      const li = document.createElement("li");
      li.className = "doc-item";
      li.innerHTML = `<span class="doc-name" title="${escapeHtml(doc.filename)}">${escapeHtml(doc.filename)}</span><span class="doc-chunks">${doc.chunks} chunks</span>`;
      docsListEl.appendChild(li);
    });
  } catch {
    // ignore transient error
  }
}

async function sendQuestion(question) {
  addMessage("user", question);
  const thinkingEl = addMessage("assistant", "", null, true);
  sendBtn.disabled = true;

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    const data = await res.json();
    thinkingEl.remove();

    if (!res.ok) {
      addMessage("assistant", `Error: ${data.detail || "Something went wrong"}`);
      return;
    }

    addMessage("assistant", data.answer, data);
  } catch (err) {
    thinkingEl.remove();
    addMessage("assistant", `Network error: ${err.message}`);
  } finally {
    sendBtn.disabled = false;
    questionInput.focus();
  }
}

function bindPromptCards() {
  document.querySelectorAll(".prompt-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      const q = btn.getAttribute("data-q");
      if (q) sendQuestion(q);
    });
  });
}

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = questionInput.value.trim();
  if (q.length < 2) return;
  questionInput.value = "";
  sendQuestion(q);
});

clearBtn.addEventListener("click", () => {
  messagesEl.innerHTML = welcomeTemplate;
  bindPromptCards();
});

clearKbBtn.addEventListener("click", async () => {
  const adminKey = adminKeyInput.value.trim();
  if (!adminKey) {
    ingestStatus.hidden = false;
    ingestStatus.className = "status err";
    ingestStatus.textContent = "Enter your Admin Key above to clear the KB.";
    adminKeyInput.focus();
    return;
  }
  if (!confirm("Delete all vectors from the Pinecone knowledge base?")) return;

  clearKbBtn.disabled = true;
  try {
    const res = await fetch("/api/documents", {
      method: "DELETE",
      headers: { "x-admin-key": adminKey },
    });
    const data = await res.json();
    ingestStatus.hidden = false;
    if (!res.ok) {
      ingestStatus.className = "status err";
      ingestStatus.textContent = data.detail || "Failed to clear KB";
      return;
    }
    ingestStatus.className = "status ok";
    ingestStatus.textContent = "Knowledge base cleared.";
    await loadDocuments();
  } catch (err) {
    ingestStatus.hidden = false;
    ingestStatus.className = "status err";
    ingestStatus.textContent = `Network error: ${err.message}`;
  } finally {
    clearKbBtn.disabled = false;
  }
});

// File upload UX
fileInput.addEventListener("change", () => {
  fileLabel.textContent = fileInput.files[0]?.name || "Drop file or click to browse";
});

["dragenter", "dragover"].forEach((evt) => {
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });
});

["dragleave", "drop"].forEach((evt) => {
  dropzone.addEventListener(evt, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
  });
});

dropzone.addEventListener("drop", (e) => {
  if (e.dataTransfer?.files?.length) {
    fileInput.files = e.dataTransfer.files;
    fileLabel.textContent = fileInput.files[0].name;
  }
});

ingestForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const adminKey = adminKeyInput.value;
  const file = fileInput.files[0];
  if (!file) return;

  localStorage.setItem(ADMIN_KEY_STORAGE, adminKey);
  ingestBtn.disabled = true;
  ingestStatus.hidden = false;
  ingestStatus.className = "status";
  ingestStatus.textContent = "Uploading and indexing...";

  const formData = new FormData();
  formData.append("file", file);

  try {
    const res = await fetch("/api/ingest", {
      method: "POST",
      headers: { "x-admin-key": adminKey },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      ingestStatus.className = "status err";
      ingestStatus.textContent = data.detail || "Upload failed";
      return;
    }
    ingestStatus.className = "status ok";
    ingestStatus.textContent = `Indexed "${data.file}" (${data.chunks} chunks).`;
    fileInput.value = "";
    fileLabel.textContent = "Drop file or click to browse";
    await loadDocuments();
  } catch (err) {
    ingestStatus.className = "status err";
    ingestStatus.textContent = `Network error: ${err.message}`;
  } finally {
    ingestBtn.disabled = false;
  }
});

bindPromptCards();
checkHealth();
loadDocuments();
