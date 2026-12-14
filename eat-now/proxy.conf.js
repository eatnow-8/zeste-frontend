/**
 * Dev-server proxy (ng serve / npm start).
 *
 * In development the app calls its own origin (http://localhost:4200, see environment.ts), and the
 * dev server forwards the API paths to the backend below — the same routing nginx does in production.
 * The browser's Origin header is dropped on the way, so the backend's CORS allow-list (which does not
 * include localhost) never rejects local calls.
 *
 * Change the backend for local testing here.
 */
const API_TARGET = 'http://35.154.44.194:5000';
const WS_TARGET = 'http://35.154.44.194:5003';

function stripOrigin(proxy) {
  proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'));
  proxy.on('proxyReqWs', (proxyReq) => proxyReq.removeHeader('origin'));
}

module.exports = [
  {
    context: ['/uam', '/zestecore', '/subscriptioncore', '/communication', '/api/v1/inv'],
    target: API_TARGET,
    secure: false,
    changeOrigin: true,
    configure: stripOrigin,
  },
  {
    context: ['/ws'],
    target: WS_TARGET,
    secure: false,
    changeOrigin: true,
    ws: true,
    configure: stripOrigin,
  },
];
