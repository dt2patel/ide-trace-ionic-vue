#!/usr/bin/env node
import { startIdeTraceOpenServer } from '../dist/src/open-server.js';

const args = process.argv.slice(2);
const host = readArg(args, '--host') || '127.0.0.1';
const port = Number(readArg(args, '--port') || '51204');

try {
  const started = await startIdeTraceOpenServer({ host, port });
  console.log(`IDE Trace open server listening at ${started.url}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

function readArg(args, name) {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  return args[index + 1];
}
