import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';
const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false }, resolve: { alias: { '@': process.cwd() } } });
try {
 const { insertEnquiry } = await server.ssrLoadModule('/lib/quote-persistence.ts');
 const { quoteSchema } = await server.ssrLoadModule('/lib/quote-schema.ts');
 const db = new DatabaseSync(':memory:');
 const migrate = name => db.exec(readFileSync(`drizzle/${name}.sql`,'utf8'));
 migrate('0000_flawless_charles_xavier'); migrate('0001_lazy_crusher_hogan');
 const adapter = { prepare(sql) { let args=[]; return { bind(...values) { args=values; return this; }, async run() { const result=db.prepare(sql).run(...args); return { meta: { changes:Number(result.changes) } }; } }; } };
 const touch={source:'google',medium:'organic',campaign:'spring_sale',content:'',term:'',landing:'/breeze-blocks/',referrer:'google.com',acquiredAt:Date.now()};
 const input = id => quoteSchema.parse({id,name:'Local QA',email:`qa-${id}@example.invalid`,attribution:{first:touch}});
 const legacy=input(crypto.randomUUID());
 assert.equal((await insertEnquiry(adapter,legacy)).meta.changes,1,'old-schema fallback saves enquiry');
 assert.equal(JSON.parse(db.prepare('SELECT payload FROM enquiries WHERE id=?').get(legacy.id).payload).attribution.first.source,'google','fallback preserves validated attribution');
 migrate('0002_analytics_attribution');
 const modern=input(crypto.randomUUID());
 assert.equal((await insertEnquiry(adapter,modern)).meta.changes,1,'new-schema insert saves enquiry');
 const row=db.prepare('SELECT attribution,payload FROM enquiries WHERE id=?').get(modern.id);
 assert.equal(JSON.parse(row.attribution).first.source,'google');
 assert.equal(JSON.parse(row.payload).attribution,undefined,'attribution stored once in new schema');
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM enquiries').get().n,2,'migration preserved previous enquiry');
 db.close();
 console.log('PASS: legacy D1 fallback, migration 0002, attribution persistence and existing enquiry preservation.');
} finally { await server.close(); }
