const database = () => new Promise((resolve, reject) => {
  const request = indexedDB.open('lmtls-local-azure', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('assets');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export async function azureAsset(file) {
  // Safari may reject persisting File/Blob objects; structured-clone raw bytes instead.
  const record = file ? { bytes: await file.arrayBuffer(), name: file.name, type: file.type } : null;
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('assets', file ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('assets');
      const request = file ? store.put(record, 'carla') : store.get('carla');
      transaction.oncomplete = () => {
        const saved = request.result;
        resolve(file || (saved?.bytes ? new File([saved.bytes], saved.name, { type: saved.type }) : saved || null));
      };
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}
