/**
 * db.js
 * IndexedDB helper module for PrivyDocs
 * Provides simple CRUD operations for storing confidential documents locally
 * Works entirely offline — no network, no external dependencies
 */

const DB_NAME = "PrivyDocsDB";
const STORE_NAME = "documents";
const DB_VERSION = 1;

export const db = {
  /**
   * Initialize IndexedDB database
   * - Creates "documents" object store if it doesn't exist
   */
  async initDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id", autoIncrement: true });
        }
      };

      request.onsuccess = (event) => resolve(event.target.result);
      request.onerror = (event) => reject(event.target.error);
    });
  },

  /**
   * Save or update a document
   * @param {string} title - User-defined document title
   * @param {string} content - The text content to store
   */
  async saveDoc(title, content) {
    const dbConn = await this.initDB();
    return new Promise((resolve, reject) => {
      const tx = dbConn.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const doc = { title, content, updatedAt: new Date().toISOString() };
      const req = store.add(doc);
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  },

  /**
   * Load a single document by ID
   * @param {number} id - Document ID
   */
  async loadDoc(id) {
    const dbConn = await this.initDB();
    return new Promise((resolve, reject) => {
      const tx = dbConn.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  },

  /**
   * List all saved documents
   * Returns array of { id, title, updatedAt }
   */
  async listDocs() {
    const dbConn = await this.initDB();
    return new Promise((resolve, reject) => {
      const tx = dbConn.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const docs = [];
      const cursor = store.openCursor();

      cursor.onsuccess = (event) => {
        const cur = event.target.result;
        if (cur) {
          docs.push({ id: cur.value.id, title: cur.value.title, updatedAt: cur.value.updatedAt });
          cur.continue();
        } else {
          resolve(docs);
        }
      };

      cursor.onerror = (e) => reject(e.target.error);
    });
  },

  /**
   * Delete a document by ID
   * @param {number} id
   */
  async deleteDoc(id) {
    const dbConn = await this.initDB();
    return new Promise((resolve, reject) => {
      const tx = dbConn.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = (e) => reject(e.target.error);
    });
  }
};
