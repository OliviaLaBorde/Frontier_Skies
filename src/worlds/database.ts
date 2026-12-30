// Preserve the three historical databases for direct terrain links. A named
// slot keeps all stores in one database so imports can commit in one transaction.
const legacy = { outposts: 'FrontierSkies', surfaces: 'FrontierEarth', journal: 'FrontierSurvey' }
export type Domain = keyof typeof legacy
export const stores = ['worlds', 'outposts', 'surfaces', 'journal']
export function openStorage(id: number | string, domain?: Domain): Promise<IDBDatabase> {
  const original = domain && !String(id).startsWith('slot:')
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(original ? legacy[domain] : 'FrontierWorlds', 1)
    let blocked = false
    req.onupgradeneeded = () => {
      for (const table of original ? [domain] : stores) req.result.createObjectStore(table)
    }
    req.onsuccess = () => {
      const db = req.result
      if (blocked) {
        db.close()
        return
      }
      db.onversionchange = () => db.close()
      resolve(db)
    }
    req.onerror = () => reject(req.error)
    req.onblocked = () => {
      blocked = true
      reject(Error('Storage busy. Close other Frontier Skies tabs and retry.'))
    }
  })
}
export function result<T>(req: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export function commit(tx: IDBTransaction, write: () => void) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? Error('Storage transaction interrupted'))
    try {
      write()
    } catch (e) {
      tx.abort()
      reject(e)
    }
  })
}
