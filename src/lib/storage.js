/** localStorage can throw in private mode or when cookies are blocked; callers get null. */

export function readStored(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStored(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* ignore blocked storage */
  }
}
