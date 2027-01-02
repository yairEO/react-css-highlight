# Vanilla JavaScript API

Framework-agnostic text highlighting using CSS Custom Highlight API.

## Quick Start

```bash
npm install react-css-highlight
```

```javascript
import { createHighlight } from 'react-css-highlight/vanilla';
import 'react-css-highlight/styles';

const controller = createHighlight(document.getElementById('content'), {
  search: 'JavaScript',
  onHighlightChange: (count) => console.log(`${count} matches`)
});
```

> **Note:** This package requires a bundler (Vite, Webpack, Esbuild, etc.) or module system (Node.js, ES modules). It does not work with plain `<script>` tags. If you need a no-build solution, see the [Full Documentation](../../README.md) for alternatives.

## API

### `createHighlight(element, options)`

Creates a highlight controller for managing text highlights.

**Returns:** `HighlightController`

```javascript
interface HighlightController {
  readonly matchCount: number;
  update(options: Partial<HighlightOptions>): void;
  refresh(): void;
  destroy(): void;
}
```

### Options

```typescript
interface HighlightOptions {
  search: string | string[];           // Required
  highlightName?: string;              // Default: "highlight"
  caseSensitive?: boolean;             // Default: false
  wholeWord?: boolean;                 // Default: false
  maxHighlights?: number;              // Default: 1000
  ignoredTags?: string[];              // Default: []
  onHighlightChange?: (count: number) => void;
  onError?: (error: Error) => void;
}
```

All terms share `maxHighlights`, in the order of the `search` array, so later terms can get no highlight. When the count passed to `onHighlightChange` equals `maxHighlights`, the result may be cut off. See [main README — The `maxHighlights` Limit](../../README.md#the-maxhighlights-limit) for what to do and how to show "1000+".

In `update()`, an option that you leave out keeps its value, and an option that is `undefined` goes back to its default (`search: undefined` clears the highlights). The `update()` of `createCompareHighlight` is different: it ignores `undefined`.

## Examples

### Vue 3

```vue
<script setup>
import { ref, onMounted, watch } from 'vue';
import { createHighlight } from 'react-css-highlight/vanilla';

const searchTerm = ref('');
const contentRef = ref(null);
let controller = null;

onMounted(() => {
  controller = createHighlight(contentRef.value, {
    search: searchTerm.value
  });
});

watch(searchTerm, (term) => controller?.update({ search: term }));
</script>

<template>
  <input v-model="searchTerm">
  <div ref="contentRef">Content here</div>
</template>
```

### Svelte

```svelte
<script>
  import { onMount } from 'svelte';
  import { createHighlight } from 'react-css-highlight/vanilla';

  let searchTerm = '';
  let element;
  let controller;

  onMount(() => {
    controller = createHighlight(element, { search: searchTerm });
  });

  $: controller?.update({ search: searchTerm });
</script>

<input bind:value={searchTerm}>
<div bind:this={element}>Content here</div>
```

### Vanilla JS

```javascript
const input = document.getElementById('search');
const content = document.getElementById('content');

const controller = createHighlight(content, {
  search: '',
  onHighlightChange: (count) => {
    document.getElementById('count').textContent = count;
  }
});

input.addEventListener('input', (e) => {
  controller.update({ search: e.target.value });
});
```

### Dynamic Content

For virtualized lists or dynamically changing content, use `refresh()`:

```javascript
const content = document.getElementById('virtualList');

const controller = createHighlight(content, {
  search: 'keyword'
});

// After DOM changes (virtualization, infinite scroll, etc.)
virtualList.addEventListener('scroll', () => {
  // DOM has changed, re-highlight
  controller.refresh();
});

// Or after programmatic content updates
function updateContent(newItems) {
  renderItems(newItems);
  controller.refresh(); // Re-highlight new DOM
}
```

## Positional compare (`createCompareHighlight`)

Diff **flattened text** between two `HTMLElement`s or compare a **reference string** to one element (string side is not painted). Full API, options, and string-side gotchas (`\r\n`, `<br>`): see [main README — String comparison](../../README.md#string-comparison-positional-diff).

```javascript
import { createCompareHighlight } from 'react-css-highlight/vanilla';
import 'react-css-highlight/styles';

const expected = 'Expected copy';
const live = document.getElementById('live');

const compareCtrl = createCompareHighlight(expected, live, {
  onDiffChange: (count) => console.log('Diff positions:', count),
});

live.addEventListener('input', () => compareCtrl.refresh());
```

## Utility Functions

```javascript
import {
  isHighlightAPISupported,  // Check browser support
  findTextMatches,          // Find matches in DOM
  registerHighlight,        // Register with CSS.highlights
  removeHighlight,          // Remove from CSS.highlights
  normalizeSearchTerms,     // Normalize search input
  DEFAULT_MAX_HIGHLIGHTS,
  IGNORED_TAG_NAMES
} from 'react-css-highlight/vanilla';
```

## Browser Support

- Chrome 105+
- Edge 105+
- Safari 17.2+
- Firefox 140+

Check support at runtime:

```javascript
import { isHighlightAPISupported } from 'react-css-highlight/vanilla';

if (!isHighlightAPISupported()) {
  console.warn('CSS Custom Highlight API not supported');
}
```

Low-level utilities for advanced use cases:

```javascript
import {
  isHighlightAPISupported,  // Check browser support
  findTextMatches,          // Find matches in DOM
  registerHighlight,        // Register with CSS.highlights
  removeHighlight,          // Remove from CSS.highlights
  normalizeSearchTerms,     // Normalize search input
  DEFAULT_MAX_HIGHLIGHTS,   // Default: 1000
  IGNORED_TAG_NAMES,        // Default ignored HTML tags
} from 'react-css-highlight/vanilla';

// Type exports for advanced usage
import type {
  HighlightMatch,           // Match result type (used with findTextMatches)
  HighlightOptions,         // Controller options type
  HighlightController       // Controller interface
} from 'react-css-highlight/vanilla';
```

> **Note:** Most users don't need these utilities directly. Use `createHighlight()` for the recommended high-level API. These are exported for framework integrations and advanced customization.
