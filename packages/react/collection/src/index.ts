'use client';
export { createCollection } from './collection-legacy.js';
export type { CollectionProps } from './collection-legacy.js';

export { createCollection as unstable_createCollection } from './collection.js';
export type {
  CollectionSlotProps as unstable_CollectionSlotProps,
  CollectionDict as unstable_CollectionDict,
} from './collection.js';
