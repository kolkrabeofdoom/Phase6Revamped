import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Die Golden-Master-Läufe brauchen lokal ~4 s; auf langsamen CI-Rechnern reißen sie sonst die 5-s-Grenze
    testTimeout: 30_000,
  },
});
