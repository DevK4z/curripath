import { createApp } from './app.js';

const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '127.0.0.1';
// Below Render's 30 s between SIGTERM and SIGKILL.
const SHUTDOWN_TIMEOUT_MS = Number(process.env.SHUTDOWN_TIMEOUT_MS || 25_000);

const server = createApp().listen(port, host, () => {
  console.log(`CodeLens Backend running on http://${host}:${port}`);
});

let stopping = false;
function shutdown(signal: string) {
  if (stopping) process.exit(1); // a second Ctrl+C does not wait
  stopping = true;
  console.log(`${signal}: finishing the requests in progress…`);
  // Takes no new connections and closes idle ones; runs in progress still get their answer.
  server.close(() => process.exit(0));
  setTimeout(() => {
    console.error('Some requests did not finish in time; exiting anyway.');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
