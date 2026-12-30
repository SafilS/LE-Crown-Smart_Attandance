<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import L from 'leaflet';

const props = defineProps({
  sites: { type: Array, default: () => [] },
  pins: { type: Array, default: () => [] },
  center: { type: Array, default: null },
  zoom: { type: Number, default: 15 },
  interactivePick: { type: Boolean, default: false },
  heightClass: { type: String, default: 'h-[360px]' },
});

const emit = defineEmits(['pick']);
const mapEl = ref(null);
let map = null;
let layerGroup = null;

function pinIcon(color, kind = 'pin') {
  const html =
    kind === 'site'
      ? `<div style="width:16px;height:16px;border-radius:5px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 3px 10px rgba(20,23,27,.35)"></div>`
      : `<div style="width:14px;height:14px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 3px 10px rgba(20,23,27,.35)"></div>`;
  return L.divIcon({
    html,
    className: '',
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

function renderLayers({ fitView = true } = {}) {
  if (!map || !layerGroup) return;
  layerGroup.clearLayers();

  const bounds = [];
  for (const s of props.sites) {
    if (typeof s.lat !== 'number' || typeof s.lng !== 'number') continue;
    L.circle([s.lat, s.lng], {
      radius: s.radiusMeters || 100,
      color: '#0F5A4E',
      weight: 2,
      fillColor: '#0F5A4E',
      fillOpacity: 0.12,
    }).addTo(layerGroup);
    L.marker([s.lat, s.lng], { icon: pinIcon('#0F5A4E', 'site') })
      .bindTooltip(s.name || 'Site')
      .addTo(layerGroup);
    bounds.push([s.lat, s.lng]);
  }

  for (const p of props.pins) {
    if (typeof p.lat !== 'number' || typeof p.lng !== 'number') continue;
    L.marker([p.lat, p.lng], { icon: pinIcon(p.color || '#059669') })
      .bindTooltip(p.label || '')
      .addTo(layerGroup);
    bounds.push([p.lat, p.lng]);
  }

  if (!fitView) return;
  if (props.center && props.center.length === 2) {
    map.setView(props.center, props.zoom);
  } else if (bounds.length === 1) {
    map.setView(bounds[0], props.zoom);
  } else if (bounds.length > 1) {
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
  } else {
    map.setView([20.5937, 78.9629], 5);
  }
}

onMounted(() => {
  map = L.map(mapEl.value, {
    attributionControl: false,
    center: props.center || [20.5937, 78.9629],
    zoom: props.sites.length || props.pins.length || props.center ? props.zoom : 5,
  });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
  }).addTo(map);
  layerGroup = L.layerGroup().addTo(map);

  if (props.interactivePick) {
    map.on('click', (e) => {
      emit('pick', { lat: e.latlng.lat, lng: e.latlng.lng });
    });
  }

  renderLayers({ fitView: true });
  setTimeout(() => map?.invalidateSize(), 150);
});

watch(
  () => [props.sites, props.pins, props.center],
  () => renderLayers({ fitView: !props.interactivePick }),
  { deep: true },
);

defineExpose({
  moveTo(lat, lng, z = 16) {
    map?.setView([lat, lng], z);
  },
  invalidate() {
    map?.invalidateSize();
  },
});

onBeforeUnmount(() => {
  map?.remove();
  map = null;
});
</script>

<template>
  <div ref="mapEl" :class="[heightClass, 'w-full rounded-2xl overflow-hidden bg-recessed border border-line']" />
</template>
