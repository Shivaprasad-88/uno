@import "tailwindcss";

@theme {
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
}

body {
  @apply bg-zinc-900 text-white overflow-hidden;
}

.uno-card {
  @apply relative w-24 h-36 rounded-xl border-4 border-white shadow-lg flex items-center justify-center cursor-pointer transition-transform hover:-translate-y-2 select-none;
}

.uno-card-inner {
  @apply absolute inset-1 rounded-lg flex items-center justify-center overflow-hidden;
}

.uno-oval {
  @apply absolute w-[120%] h-[70%] bg-white rounded-[100%] rotate-[-30deg] flex items-center justify-center;
}

.uno-value-center {
  @apply text-4xl font-black italic rotate-[30deg] drop-shadow-md;
}

.uno-value-corner {
  @apply absolute text-sm font-bold;
}

.card-red { @apply bg-red-600; }
.card-blue { @apply bg-blue-600; }
.card-green { @apply bg-green-600; }
.card-yellow { @apply bg-yellow-500; }
.card-wild { @apply bg-zinc-800; }

.text-red { @apply text-red-600; }
.text-blue { @apply text-blue-600; }
.text-green { @apply text-green-600; }
.text-yellow { @apply text-yellow-500; }

/* Mobile optimizations */
@media (max-width: 640px) {
  .uno-card {
    @apply w-16 h-24 border-2;
  }
  .uno-value-center {
    @apply text-2xl;
  }
  .uno-value-corner {
    @apply text-[10px];
  }
}
