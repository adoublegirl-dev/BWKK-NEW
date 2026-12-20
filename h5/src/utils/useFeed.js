import { ref, onBeforeUnmount, onMounted } from 'vue'

// The request adapter returns just the data array, without pagination metadata.
// Ignore late responses after a filter change and keep old rows during pull-to-refresh.
export function useFeed(fetchRows, pageSize = 20, immediate = true) {
  const rows = ref([])
  const loading = ref(false)
  const refreshing = ref(false)
  const finished = ref(false)
  const failed = ref(false)
  let cursor = 1
  let revision = 0
  let busy = false
  async function load() {
    if (busy || finished.value) return
    const version = revision
    busy = loading.value = true
    failed.value = false
    try {
      const data = await fetchRows({ page:cursor, pageSize })
      if (version !== revision) return
      const list = Array.isArray(data) ? data : data.list
      const items = new Map((cursor === 1 ? [] : rows.value).map(item => [item.id, item]))
      const previousSize = items.size
      list.forEach(item => items.set(item.id, item))
      rows.value = [...items.values()]
      finished.value = list.length < pageSize || (cursor > 1 && items.size === previousSize)
      cursor++
    } catch {
      if (version === revision) failed.value = true
    } finally {
      if (version === revision) busy = loading.value = refreshing.value = false
    }
  }
  function reset(keep) {
    revision++
    busy = finished.value = false
    cursor = 1
    if (!keep) rows.value = []
    return load()
  }
  if (immediate) onMounted(() => reset(false))
  onBeforeUnmount(() => revision++)
  return { rows, loading, refreshing, finished, failed, onLoad:load, onRefresh:() => reset(true), reset:() => reset(false) }
}
