'use strict';
const http = require('node:http');
const { createHandler } = require('./app');
const port = Number(process.env.PORT || 8080);
const server = http.createServer(createHandler());
server.listen(port, '0.0.0.0', () => console.log(JSON.stringify({ level: 'info', message: 'listening', port })));
function shutdown(signal) {
  console.log(JSON.stringify({ level: 'info', message: 'shutdown', signal }));
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
