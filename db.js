/* Lokaler Zwischenspeicher (IndexedDB) – speichert Filmstreifen auf dem Gerät,
   außerhalb der Fotos-App. Überlebt Seiten-Reloads. */
"use strict";
window.FotoDB = {
  _open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("fotobox", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("streifen", { keyPath: "id" });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  },
  async save(blob, id) {
    const key = id || Date.now();
    const db = await this._open();
    return new Promise((res, rej) => {
      const tx = db.transaction("streifen", "readwrite");
      tx.objectStore("streifen").put({ id: key, blob });
      tx.oncomplete = () => res(key);
      tx.onerror = () => rej(tx.error);
    });
  },
  async all() {
    const db = await this._open();
    return new Promise((res, rej) => {
      const rq = db.transaction("streifen").objectStore("streifen").getAll();
      rq.onsuccess = () => res((rq.result || []).sort((a, b) => b.id - a.id));
      rq.onerror = () => rej(rq.error);
    });
  },
  async del(id) {
    const db = await this._open();
    return new Promise((res, rej) => {
      const tx = db.transaction("streifen", "readwrite");
      tx.objectStore("streifen").delete(id);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  },
  async clear() {
    const db = await this._open();
    return new Promise((res, rej) => {
      const tx = db.transaction("streifen", "readwrite");
      tx.objectStore("streifen").clear();
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
  }
};
