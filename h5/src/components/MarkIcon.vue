<template>
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" :width="size" :height="size">
    <path :d="lines[name]" />
  </svg>
</template>
<script setup>
defineProps({ name: { type: String, required: true }, size: { type: Number, default: 22 } })
const lines = {
  refresh:'M20 10a8 8 0 1 0-1 6M20 4v6h-6',
  edit: 'M12 4H5Q3 4 3 6V19Q3 21 5 21H18Q20 21 20 19V13M9 15l1-4L19 2l3 3-9 9zM17 4l3 3',
  ticket: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM14 8v1m0 3v1m0 3v1',
  right: 'M9 5l7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  feed: 'M3 6h8v8H3zM15 6h6M15 10h6M3 18h18',
  plaza: 'M2 11Q12 -3 22 11Q12 25 2 11Z M15.3 11a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 0 1 6.6 0 M9 21h6',
  tasks: 'M8 4H5q-1 0-1 2v13q0 2 2 2h12q2 0 2-2V6q0-2-2-2h-2M8 3q0-1 1-1h6q1 0 1 1v3H8Z M8 13l3 3 5-6',
  bag: 'M4 8h16l1 11q0 2-2 2H5q-2 0-2-2L4 8Z M8 10V7a4 4 0 0 1 8 0v3 M9 15q3 3 6 0',
  me: 'M16.5 7a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0 M3.5 21c.4-9.2 16.6-9.2 17 0',
  pin: 'M20 10c0 5.4-8 12-8 12S4 15.4 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  plus: 'M4 12h16M12 4v16', close: 'M5 5l14 14M19 5 5 19',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  guide: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17v.1',
  eye: 'M2 12Q12-2 22 12 12 26 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  coin: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM8 12l4-4 4 4-4 4Z',
  camera: 'M2 9q0-2 2-2h3l2-3h6l2 3h3q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM12 7v5l3 2',
  compass: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM16 8l-2 6-6 2 2-6Z',
  store: 'M4 13v7h16v-7M3 9l2-5h14l2 5q0 6-6 2-3 3-6 0-6 4-6-2ZM10 20v-5h4v5',
  check: 'M4 12l5 5L20 6',
}
</script>
