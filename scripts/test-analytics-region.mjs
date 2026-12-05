import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},resolve:{alias:{'@':process.cwd()}}});
try {
 const {proxy}=await server.ssrLoadModule('/proxy.ts');
 const check=(country,expected)=>{
  const request=new Request('https://breezeblockusa.com/',{headers:{'x-bb-analytics-region':'opt-out'}});
  Object.defineProperty(request,'cf',{value:{country}});
  const response=proxy(request);
  assert.equal(response.headers.get('x-middleware-request-x-bb-analytics-region'),expected);
 };
 check('US','opt-out');
 check('GB',null);
 check('DE',null);
 check(undefined,null);
 console.log('PASS: trusted US opt-out mode, affirmative-consent fallback, and spoofed header removal.');
} finally { await server.close(); }
