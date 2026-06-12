import { describe, expect, it } from 'vitest';
import { annotateVueSfc } from '../src/vite-plugin';

describe('annotateVueSfc', () => {
  it('adds source attributes to Ionic Vue template elements', () => {
    const source = `<template>
  <ion-page>
    <ion-content>
      <ion-button>Save</ion-button>
    </ion-content>
  </ion-page>
</template>
`;

    const result = annotateVueSfc(source, '/workspace/src/views/Orders.vue');

    expect(result).toContain('data-ide-trace-file="/workspace/src/views/Orders.vue"');
    expect(result).toContain('data-ide-trace-line="2"');
    expect(result).toContain('data-ide-trace-line="4"');
    expect(result).toContain('<ion-button data-ide-trace-file="/workspace/src/views/Orders.vue" data-ide-trace-line="4" data-ide-trace-column="7">');
  });

  it('does not annotate non-rendering template control wrappers', () => {
    const source = `<template>
  <template v-if="ready">
    <ion-item>
      <ion-label>Ready</ion-label>
    </ion-item>
  </template>
</template>
`;

    const result = annotateVueSfc(source, '/workspace/src/views/Ready.vue');

    expect(result).toContain('<template v-if="ready">');
    expect(result).toContain('<ion-item data-ide-trace-file="/workspace/src/views/Ready.vue" data-ide-trace-line="3" data-ide-trace-column="5">');
  });

  it('leaves components with existing trace attributes untouched', () => {
    const source = `<template>
  <ion-item data-ide-trace-file="/already.vue">
    <ion-label>Existing</ion-label>
  </ion-item>
</template>
`;

    const result = annotateVueSfc(source, '/workspace/src/views/Existing.vue');

    expect(result.match(/data-ide-trace-file=/g)).toHaveLength(2);
    expect(result).toContain('<ion-item data-ide-trace-file="/already.vue">');
    expect(result).toContain('<ion-label data-ide-trace-file="/workspace/src/views/Existing.vue"');
  });

  it('returns source unchanged when a Vue file has no template', () => {
    const source = `<script setup lang="ts">
const count = 1;
</script>
`;

    expect(annotateVueSfc(source, '/workspace/src/stores/count.vue')).toBe(source);
  });
});
