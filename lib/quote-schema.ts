import { z } from 'zod';
import { safePath } from './analytics';
import { isCampaignToken } from './attribution';
const short=z.string().trim().max(160).default('');
export const quoteSchema=z.object({
 id:z.string().uuid(),name:z.string().trim().min(2).max(100),email:z.string().trim().email().max(254).transform(v=>v.toLowerCase()),phone:short,company:short,
 zip:z.union([z.literal(''),z.string().regex(/^\d{5}(-\d{4})?$/)]).default(''),region:z.enum(['Washington','Idaho','Oregon','Montana','Other']).default('Other'),
 interest:z.enum(['quote','trade','samples','technical']).default('quote'),role:z.enum(['Homeowner','Architect / designer','Builder / installer','Other']).default('Other'),
 pattern:short,finish:z.enum(['Not sure yet','White','Grey','Other']).default('Not sure yet'),quantity:short,
 application:z.enum(['Interior','Sheltered exterior','Exposed exterior','Not sure yet']).default('Not sure yet'),timing:short,
 siteType:z.enum(['Residential','Commercial','Construction site','Not sure yet']).default('Not sure yet'),unloading:z.enum(['Not sure yet','Loading dock','Forklift','Liftgate requested']).default('Not sure yet'),
 notes:z.string().trim().max(2000).default(''),drawingUrl:z.union([z.literal(''),z.string().url().max(1000).refine(v=>v.startsWith('https://'))]).default(''),
 website:z.string().max(200).default('')
});
export const attributionSchema=z.object({
  first:z.object({source:z.string().refine(isCampaignToken),medium:z.string().refine(isCampaignToken),campaign:z.string().refine(isCampaignToken),content:z.string().refine(isCampaignToken),term:z.string().refine(isCampaignToken),landing:z.string().regex(/^\/[a-z0-9/-]{0,100}$/).refine(v=>safePath(v)===v),referrer:z.string().regex(/^[a-z0-9.-]{0,100}$/),acquiredAt:z.number().int().refine(v=>v<=Date.now()+300000&&v>=Date.now()-90*86400000)}),
  latest:z.object({source:z.string().refine(isCampaignToken),medium:z.string().refine(isCampaignToken),campaign:z.string().refine(isCampaignToken),content:z.string().refine(isCampaignToken),term:z.string().refine(isCampaignToken),landing:z.string().regex(/^\/[a-z0-9/-]{0,100}$/).refine(v=>safePath(v)===v),referrer:z.string().regex(/^[a-z0-9.-]{0,100}$/),acquiredAt:z.number().int().refine(v=>v<=Date.now()+300000&&v>=Date.now()-90*86400000)}).optional(),
  clientId:z.string().regex(/^\d{1,12}\.\d{1,12}$/).optional(),sessionId:z.string().regex(/^\d{1,15}$/).optional()
 }).partial();
export type QuoteSubmission=z.infer<typeof quoteSchema> & {attribution?:z.infer<typeof attributionSchema>};
export function parseQuoteSubmission(input:unknown){
 const core=quoteSchema.safeParse(input);
 if(!core.success)return core;
 const optional=input&&typeof input==='object'&&!Array.isArray(input)?(input as Record<string,unknown>).attribution:undefined;
 const parsed=attributionSchema.safeParse(optional);
 const data:QuoteSubmission={...core.data};
 if(parsed.success&&parsed.data.first)data.attribution=parsed.data;
 return {success:true as const,data};
}
