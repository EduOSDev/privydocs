// src/components/app-root.js
import { chromeAI } from "../ai/chromeAI.js";
import { db } from "../utils/db.js";
import { chunkText } from "../utils/text.js";
import { detectEntities, redactAll, redactSpecific } from "../utils/redact.js";
import { exportPDF, exportDOCX } from "../utils/exporter.js";

/**
 * AppRoot Web Component (Phase 6)
 * Adds:
 *  - Redaction detection (highlight & click-to-redact via selection list)
 *  - Redact All (replace all detected PII with [REDACTED])
 *  - Export to PDF / DOCX (with graceful fallback)
 *
 * Keep the UX minimal and consistent with earlier phases.
 */

class AppRoot extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });

    // Base layout + toolbar extended with new buttons
    this.shadowRoot.innerHTML = `
      <style>
        :host { font-family: system-ui, sans-serif; display:block; height:100vh; background:#fff; color:#111; }
        header { background:#0d9488; color:#fff; padding:0.75rem 1rem; display:flex; justify-content:space-between; align-items:center; }
        header h1 { margin:0; font-size:1.05rem; }
        #toolbar { display:flex; gap:0.5rem; padding:0.6rem; background:#f6f7f8; border-bottom:1px solid #e6e6e6; align-items:center; flex-wrap:wrap; }
        button, input[type="file"], .toggle { height:36px; border-radius:6px; border:1px solid #ddd; padding:0 10px; cursor:pointer; background:#1a73e8; color:white; }
        button[disabled] { opacity:0.5; cursor:not-allowed; }
        .toggle { background:#fff; color:#333; display:flex; align-items:center; gap:8px; }
        main { display:grid; grid-template-columns:1fr 1fr; gap:1rem; padding:1rem; height:calc(100vh - 140px); box-sizing:border-box; }
        textarea { width:100%; height:100%; padding:1rem; box-sizing:border-box; font-size:1rem; border-radius:8px; border:1px solid #ccc; resize:none; }
        #output { width:100%; height:100%; padding:1rem; box-sizing:border-box; border-radius:8px; border:1px solid #eaeaea; background:#fafafa; overflow:auto; white-space:pre-wrap; }
        #side { display:flex; flex-direction:column; gap:0.5rem; }
        #entityList { background:#fff; border:1px solid #ddd; border-radius:6px; padding:0.5rem; max-height:200px; overflow:auto; }
        .entityItem { padding:0.25rem; cursor:pointer; color:#1a73e8; text-decoration:underline; }
        .entityMeta { font-size:0.8rem; color:#666; }
        #progressBar { height:8px; background:#e6e6e6; border-radius:8px; overflow:hidden; margin-top:0.5rem; }
        #progressFill { width:0%; height:100%; background:#0d9488; transition:width 300ms linear; }
        #status { font-size:0.9rem; color:#333; padding:0.5rem 0; }
        footer { text-align:center; padding:0.5rem; color:#666; font-size:0.85rem; }
      </style>

      <header>
        <h1>🧠 PrivyDocs — Offline AI Assistant</h1>
        <div>Offline • Local models when available</div>
      </header>

      <div id="toolbar">
        <input id="fileInput" type="file" accept=".txt,.md,.jpg,.png,.jpeg,.mp3,.wav" />
        <button id="summarizeBtn">Summarize</button>
        <button id="proofreadBtn">Proofread</button>
        <button id="rewriteBtn">Rewrite</button>
        <button id="chainBtn">Chain</button>
        <label class="toggle" title="Auto save after AI action">
          <input id="autoSaveToggle" type="checkbox" /> Auto-save
        </label>
        <button id="saveBtn">Save</button>
        <button id="openBtn">Open</button>
        <button id="resetBtn">Clear</button>
        <!-- Redaction buttons -->
        <button id="detectBtn">Detect PII</button>
        <button id="redactAllBtn">Redact All</button>
        <!-- Export buttons -->
        <button id="exportPdfBtn">Export PDF</button>
        <button id="exportDocxBtn">Export DOCX</button>
      </div>

      <main>
        <textarea id="editor" placeholder="Paste confidential text or upload a document..."></textarea>
        <div id="side">
          <div id="status">Idle</div>
          <div id="progressBar" aria-hidden="true"><div id="progressFill"></div></div>

          <div id="output" role="region" aria-live="polite"></div>

          <div>
            <h4 style="margin:8px 0 4px 0;">Detected Entities</h4>
            <div id="entityList"><small>No entities detected yet.</small></div>
          </div>
        </div>
      </main>

      <footer>Privacy-first • On-device AI when available • Repo: (add your GitHub)</footer>
    `;

    this.processing = false;
  }

  connectedCallback() {
    // wire elements
    this.editor = this.shadowRoot.querySelector("#editor");
    this.output = this.shadowRoot.querySelector("#output");
    this.fileInput = this.shadowRoot.querySelector("#fileInput");
    this.status = this.shadowRoot.querySelector("#status");
    this.progressFill = this.shadowRoot.querySelector("#progressFill");
    this.entityList = this.shadowRoot.querySelector("#entityList");

    this.summarizeBtn = this.shadowRoot.querySelector("#summarizeBtn");
    this.proofreadBtn = this.shadowRoot.querySelector("#proofreadBtn");
    this.rewriteBtn = this.shadowRoot.querySelector("#rewriteBtn");
    this.chainBtn = this.shadowRoot.querySelector("#chainBtn");
    this.saveBtn = this.shadowRoot.querySelector("#saveBtn");
    this.openBtn = this.shadowRoot.querySelector("#openBtn");
    this.resetBtn = this.shadowRoot.querySelector("#resetBtn");
    this.autoSaveToggle = this.shadowRoot.querySelector("#autoSaveToggle");

    this.detectBtn = this.shadowRoot.querySelector("#detectBtn");
    this.redactAllBtn = this.shadowRoot.querySelector("#redactAllBtn");
    this.exportPdfBtn = this.shadowRoot.querySelector("#exportPdfBtn");
    this.exportDocxBtn = this.shadowRoot.querySelector("#exportDocxBtn");

    // restore auto-save pref
    this.autoSaveToggle.checked = localStorage.getItem("privydocs_auto_save") === "1";
    this.autoSaveToggle.addEventListener("change", (e) => localStorage.setItem("privydocs_auto_save", e.target.checked ? "1" : "0"));

    // Bind events (AI buttons & file input re-used from Phase 5)
    this._bindBaseEvents();

    // Bind redaction & export events
    this._bindRedactionAndExport();

    // Restore last doc (previous implementation)
    this._restoreLastDoc().catch((err) => console.warn("Restore failed:", err));
  }

  /* ---------------------------
     Base events (from Phase 5): File handling + AI actions
     --------------------------- */
  _bindBaseEvents() {
    this.fileInput.addEventListener("change", async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const type = f.type || "";

      if (type.startsWith("text/") || f.name.endsWith(".md")) {
        this.editor.value = await f.text();
        this._setStatus("Loaded text file.");
        return;
      }

      if (type.startsWith("image/")) {
        await this._runOnce(async () => {
          this._setStatus("Extracting text from image...");
          const blob = new Blob([await f.arrayBuffer()], { type });
          const extracted = await chromeAI.extractFromImage(blob);
          this.output.textContent = extracted;
          this._setStatus("Image extracted.");
          if (this.autoSaveToggle.checked) await this._saveAuto();
        });
        return;
      }

      if (type.startsWith("audio/")) {
        await this._runOnce(async () => {
          this._setStatus("Transcribing audio...");
          const blob = new Blob([await f.arrayBuffer()], { type });
          const transcript = await chromeAI.transcribeAudio(blob);
          this.output.textContent = transcript;
          this._setStatus("Audio transcribed.");
          if (this.autoSaveToggle.checked) await this._saveAuto();
        });
        return;
      }

      alert("Unsupported file type.");
    });

    // AI action bindings (delegates to Phase 5 methods)
    this.summarizeBtn.addEventListener("click", () => this._wrapAIAction(() => this._summarizeAction()));
    this.proofreadBtn.addEventListener("click", () => this._wrapAIAction(() => this._proofreadAction()));
    this.rewriteBtn.addEventListener("click", () => this._wrapAIAction(() => this._rewriteAction()));
    this.chainBtn.addEventListener("click", () => this._wrapAIAction(() => this._chainAction()));

    this.saveBtn.addEventListener("click", () => this._saveManual());
    this.openBtn.addEventListener("click", () => this._openModalForDocs());
    this.resetBtn.addEventListener("click", () => { this.editor.value = ""; this.output.textContent = ""; this.entityList.innerHTML = "<small>No entities detected yet.</small>"; this._setStatus("Cleared."); });
  }

  /* ---------------------------
     Redaction & export events
     --------------------------- */
  _bindRedactionAndExport() {
    // Detect PII-like entities and populate a clickable list in the sidebar
    this.detectBtn.addEventListener("click", () => {
      const text = this.editor.value || "";
      const entities = detectEntities(text);
      this._renderEntityList(entities);
      this._setStatus(`Detected ${entities.length} entity(ies).`);
    });

    // Redact all detected entities
    this.redactAllBtn.addEventListener("click", () => {
      const text = this.editor.value || "";
      const { redacted, replacements } = redactAll(text);
      this.editor.value = redacted;
      this._renderEntityList([]); // clear list
      this._setStatus(`Redacted ${replacements.length} items.`);
    });

    // Export PDF
    this.exportPdfBtn.addEventListener("click", async () => {
      const text = this.editor.value || "";
      if (!text) return alert("Nothing to export.");
      const title = prompt("Export title (filename):", "PrivyDocs_document");
      if (!title) return;
      this._setStatus("Exporting PDF...");
      try {
        await exportPDF(title, text);
        this._setStatus("PDF export triggered (check downloads).");
      } catch (err) {
        console.error("Export PDF error:", err);
        this._setStatus("Export failed.");
      }
    });

    // Export DOCX
    this.exportDocxBtn.addEventListener("click", async () => {
      const text = this.editor.value || "";
      if (!text) return alert("Nothing to export.");
      const title = prompt("Export title (filename):", "PrivyDocs_document");
      if (!title) return;
      this._setStatus("Exporting DOCX...");
      try {
        await exportDOCX(title, text);
        this._setStatus("DOCX export triggered (check downloads).");
      } catch (err) {
        console.error("Export DOCX error:", err);
        this._setStatus("Export failed.");
      }
    });
  }

  /* ---------------------------
     Helpers: entity list rendering and click-to-redact
     --------------------------- */

  /**
   * Render detected entities in the side panel as clickable items.
   * Clicking an entity will redact only that occurrence.
   */
  _renderEntityList(entities = []) {
    if (!entities.length) {
      this.entityList.innerHTML = "<small>No entities detected yet.</small>";
      return;
    }

    // Build clickable list
    this.entityList.innerHTML = "";
    for (const ent of entities) {
      const div = document.createElement("div");
      div.className = "entityItem";
      div.innerHTML = `<strong>${ent.type}</strong>: ${escapeHtml(ent.match)} <div class="entityMeta">[pos: ${ent.start}-${ent.end}]</div>`;
      div.addEventListener("click", async () => {
        // On click, redact that specific occurrence in the editor
        const current = this.editor.value || "";
        const newText = redactSpecific(current, ent);
        this.editor.value = newText;
        // Remove that entity visually from the list
        this._setStatus(`Redacted one "${ent.type}" occurrence.`);
        // Re-run detection to update list (handles offsets)
        const updated = detectEntities(newText);
        this._renderEntityList(updated);
      });
      this.entityList.appendChild(div);
    }
  }

  /* ---------------------------
     Utility & base methods (Status / Progress / Wrappers)
     --------------------------- */

  _setStatus(msg) {
    this.status.textContent = msg;
  }

  _setProgress(frac) {
    const pct = Math.max(0, Math.min(1, frac)) * 100;
    this.progressFill.style.width = `${pct}%`;
  }

  async _wrapAIAction(fn) {
    if (this.processing) return alert("AI is already running. Please wait.");
    this.processing = true;
    this._setStatus("Processing...");
    this._setProgress(0);
    this._setButtonsDisabled(true);
    try {
      await fn();
    } catch (err) {
      console.error("AI action failed:", err);
      this._setStatus("Error: " + (err.message || err));
    } finally {
      this.processing = false;
      this._setButtonsDisabled(false);
      this._setProgress(1);
      setTimeout(() => this._setProgress(0), 500);
    }
  }

  _setButtonsDisabled(disabled) {
    const buttons = Array.from(this.shadowRoot.querySelectorAll("button"));
    buttons.forEach(b => {
      if (b.id === "detectBtn" || b.id === "exportPdfBtn" || b.id === "exportDocxBtn" || b.id === "redactAllBtn") {
        // allow export/redaction actions even when AI processing is done — but if disabled is true, keep them disabled
        b.disabled = !!disabled;
      } else {
        b.disabled = !!disabled;
      }
    });
  }

  /* ---------------------------
     AI actions (same logic as Phase 5, slightly trimmed)
     --------------------------- */

  async _summarizeAction() {
    const text = this.editor.value.trim();
    if (!text) return alert("Please enter or upload text first.");
    const MAX_TOKENS = 1500;
    const chunks = chunkText(text, MAX_TOKENS);
    this._setStatus(`Summarizing ${chunks.length} chunk(s)...`);
    const chunkSummaries = [];
    for (let i = 0; i < chunks.length; i++) {
      this._setProgress(i / (chunks.length + 1));
      const s = await chromeAI.summarize(chunks[i]);
      chunkSummaries.push(s);
    }
    let final = chunkSummaries.length === 1 ? chunkSummaries[0] : await chromeAI.summarize(chunkSummaries.join("\n\n"));
    this.output.textContent = `Summary:\n\n${final}`;
    this._setStatus("Summarization complete.");
    if (this.autoSaveToggle.checked) await this._saveAuto();
  }

  async _proofreadAction() {
    const text = this.editor.value.trim();
    if (!text) return alert("Please enter or upload text first.");
    this._setStatus("Proofreading...");
    const polished = await chromeAI.proofread(text);
    this.output.textContent = `Proofread Result:\n\n${polished}`;
    this._setStatus("Proofreading complete.");
    if (this.autoSaveToggle.checked) await this._saveAuto();
  }

  async _rewriteAction() {
    const text = this.editor.value.trim();
    if (!text) return alert("Please enter or upload text first.");
    this._setStatus("Rewriting text...");
    const rewritten = await chromeAI.rewrite(text, "simplified");
    this.output.textContent = `Rewritten:\n\n${rewritten}`;
    this._setStatus("Rewrite complete.");
    if (this.autoSaveToggle.checked) await this._saveAuto();
  }

  async _chainAction() {
    // chain: summarize -> proofread -> rewrite (same as Phase 5)
    const text = this.editor.value.trim();
    if (!text) return alert("Please enter or upload text first.");
    this._setStatus("Chain: Summarize → Proofread → Rewrite ...");
    const MAX_TOKENS = 1200;
    const chunks = chunkText(text, MAX_TOKENS);
    const sums = [];
    for (let i = 0; i < chunks.length; i++) {
      this._setProgress(i / (chunks.length * 2));
      const s = await chromeAI.summarize(chunks[i]);
      sums.push(s);
    }
    const merged = sums.length === 1 ? sums[0] : await chromeAI.summarize(sums.join("\n\n"));
    this._setProgress(0.6);
    const proofed = await chromeAI.proofread(merged);
    this._setProgress(0.8);
    const rewritten = await chromeAI.rewrite(proofed, "simplified");
    this.output.textContent = `Chain Result:\n\nOriginal summary:\n${merged}\n\nProofread:\n${proofed}\n\nRewritten:\n${rewritten}`;
    this._setStatus("Chain complete.");
    this._setProgress(1);
    if (this.autoSaveToggle.checked) await this._saveAuto();
  }

  /* ---------------------------
     Persistence Helpers (same as Phase 5)
     --------------------------- */

  async _saveManual() {
    const text = this.editor.value.trim();
    if (!text) return alert("Cannot save empty document.");
    const title = prompt("Document title:", new Date().toLocaleString());
    if (!title) return;
    const id = await db.saveDoc(title, text);
    this._setStatus(`Saved document "${title}" (id=${id}).`);
    localStorage.setItem("privydocs_last_doc_id", id.toString());
  }

  async _saveAuto() {
    try {
      const text = this.editor.value.trim();
      if (!text) return;
      const title = `Auto-save ${new Date().toLocaleString()}`;
      const id = await db.saveDoc(title, text);
      localStorage.setItem("privydocs_last_doc_id", id.toString());
      this._setStatus("Auto-saved document.");
    } catch (err) {
      console.warn("Auto-save failed:", err);
    }
  }

  async _restoreLastDoc() {
    const lastId = localStorage.getItem("privydocs_last_doc_id");
    if (!lastId) { this._setStatus("No local documents found."); return; }
    try {
      const doc = await db.loadDoc(Number(lastId));
      if (doc && doc.content) {
        this.editor.value = doc.content;
        this._setStatus(`Restored last document: ${doc.title}`);
      }
    } catch (err) {
      console.warn("Could not restore last doc:", err);
    }
  }

  /* ---------------------------
     Document List modal (simple prompt-based)
     --------------------------- */

  async _openModalForDocs() {
    const docs = await db.listDocs();
    if (!docs.length) { alert("No saved documents found."); return; }
    const choices = docs.map(d => `${d.id}: ${d.title} (${new Date(d.updatedAt).toLocaleString()})`).join("\n");
    const pick = prompt(`Select document id to load:\n\n${choices}`);
    if (!pick) return;
    const id = Number(pick.split(":")[0]);
    if (!id) return alert("Invalid selection.");
    const doc = await db.loadDoc(id);
    if (doc && doc.content) {
      this.editor.value = doc.content;
      this._setStatus(`Loaded: ${doc.title}`);
      localStorage.setItem("privydocs_last_doc_id", id.toString());
    }
  }
}

/* ---------------------------
   Utility function used in entity rendering
   --------------------------- */
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
}

// register custom element
customElements.define("app-root", AppRoot);
