self.addEventListener('install', (e) => e.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
// The store must be loaded before the request handlers.
importScripts('i18n.js', 'common.js', 'store.js', 'service.js');
