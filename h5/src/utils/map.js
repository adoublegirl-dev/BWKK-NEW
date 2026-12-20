// A slow third-party SDK must not hold up browsing, search, or sign-in.
let pending
export function loadMap() {
  if (window.AMap) return Promise.resolve(window.AMap)
  if (pending) return pending
  const source = document.getElementById('map-sdk')?.content.querySelector('script[src]')
  if (!source) return Promise.resolve(null)
  pending = new Promise(resolve => {
    const script = document.createElement('script')
    const timer = setTimeout(finish, 6000)
    function finish() {
      clearTimeout(timer)
      script.onload = script.onerror = null
      if (!window.AMap) script.remove()
      pending = null
      resolve(window.AMap || null)
    }
    script.src = source.src
    script.onload = script.onerror = finish
    document.head.appendChild(script)
  })
  return pending
}
