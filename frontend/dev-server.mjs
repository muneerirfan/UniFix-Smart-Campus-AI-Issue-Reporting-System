import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

async function start() {
  const server = await createServer({
    configFile: false,
    plugins: [react()],
    server: {
      port: 3000,
      proxy: {
        '/auth': { target: 'http://127.0.0.1:5000', changeOrigin: true },
        '/issues': { target: 'http://127.0.0.1:5000', changeOrigin: true },
        '/admin': { target: 'http://127.0.0.1:5000', changeOrigin: true },
        '/dept': { target: 'http://127.0.0.1:5000', changeOrigin: true },
        '/meta': { target: 'http://127.0.0.1:5000', changeOrigin: true },
        '/lostfound': { target: 'http://127.0.0.1:5000', changeOrigin: true },
        '/uploads': { target: 'http://127.0.0.1:5000', changeOrigin: true },
      },
    },
  });

  await server.listen();
  server.printUrls();
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
