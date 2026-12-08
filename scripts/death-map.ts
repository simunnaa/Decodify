import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import type { Connect, Plugin } from 'vite';

// One anonymous counter per four tiles. The small snapshot survives server restarts.
export function deathMap(): Plugin {
  const file = process.env.DECODIFY_DEATH_FILE || '.decodify-deaths.json';
  type Counts = Record<string, Record<string, number>>;
  let counts: Counts = {};
  try {
    counts = JSON.parse(readFileSync(file, 'utf8')) || {};
  } catch {
    /* First launch. */
  }
  const handle: Connect.NextHandleFunction = async (req, res, next) => {
    const match = /^\/api\/deaths\/(1-[1-5])$/.exec(req.url ?? '');
    if (!match) return next();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    const buckets = (counts[match[1]] ??= {});
    if (req.method === 'POST') {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 100) {
          res.statusCode = 400;
          return res.end('{}');
        }
      }
      let bucket: unknown;
      try {
        bucket = JSON.parse(body).bucket;
      } catch {
        /* Invalid input. */
      }
      if (typeof bucket !== 'number' || !Number.isInteger(bucket) || bucket < 0 || bucket > 99) {
        res.statusCode = 400;
        return res.end('{}');
      }
      buckets[bucket] = (buckets[bucket] ?? 0) + 1;
      try {
        writeFileSync(file + '.tmp', JSON.stringify(counts));
        renameSync(file + '.tmp', file);
      } catch {
        /* Keep serving in-memory counts on read-only hosts. */
      }
    } else if (req.method !== 'GET') {
      res.statusCode = 405;
      return res.end('{}');
    }
    res.end(JSON.stringify(buckets));
  };
  return {
    name: 'death-map',
    configureServer(s) {
      s.middlewares.use(handle);
    },
    configurePreviewServer(s) {
      s.middlewares.use(handle);
    },
  };
}
