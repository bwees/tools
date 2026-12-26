import { defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'tools',
		compatibilityDate: '2026-12-01',
		workersDev: false,
		previewUrls: true,
		observability: { enabled: true }
	}
});
