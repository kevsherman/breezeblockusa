'use client';
import { useEffect, useRef, useState } from 'react';
import { readAttribution } from '@/lib/attribution';
import { category, customerType, knownProduct, leadTypeForForm, oncePerTask, patternValue, reserveLeadEvent, track } from '@/lib/analytics';

const leadTypes = ['quote','trade','samples','technical'] as const;
const regions = ['Washington','Oregon','Idaho','Montana','Other'] as const;
const roles = ['Homeowner','Architect / designer','Builder / installer','Other'] as const;
const professions = ['Architect', 'Interior designer', 'Landscape designer', 'Builder / contractor', 'Other design or construction professional'] as const;
const tradeRole = (profession: unknown) => profession === 'Builder / contractor' ? 'Builder / installer' : professions.slice(0,3).includes(profession as typeof professions[number]) ? 'Architect / designer' : 'Other';

export default function QuoteForm({ trade = false }: { trade?: boolean }) {
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState('');
 const [saved, setSaved] = useState('');
 const [context, setContext] = useState('');
 const form = useRef<HTMLFormElement>(null);
 const success = useRef<HTMLDivElement>(null);
 const requestId = useRef('');
 const started = useRef(false);
 const converted = useRef(false);
 const validationGate = useRef<(() => void) | null>(null);
 const leadType = () => leadTypeForForm((form.current?.elements.namedItem('interest') as HTMLInputElement | null)?.value, trade);

 useEffect(() => {
  requestId.current = crypto.randomUUID();
  const params = new URLSearchParams(location.search);
  const f = form.current;
  if (!f) return;
  const interest = category(params.get('interest'), leadTypes);
  if (interest && !trade) (f.elements.namedItem('interest') as HTMLInputElement).value = interest;
  for (const key of ['pattern', 'finish', 'region', 'quantity']) {
   const value = params.get(key);
   const input = f.elements.namedItem(key) as HTMLInputElement | HTMLSelectElement | null;
   if (input && value && (key !== 'region' || regions.includes(value as typeof regions[number]))) input.value = value.slice(0, 160);
  }
  setContext(patternValue(params.get('pattern')) || '');
 }, [trade]);
 useEffect(() => { if (saved) success.current?.focus(); }, [saved]);

 async function submit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (busy) return;
  setBusy(true);
  setError('');
  const data = Object.fromEntries(new FormData(event.currentTarget));
  if (!data.region) delete data.region;
  if (!data.role) delete data.role;
  if (trade) {
   data.interest = 'trade';
   data.role = tradeRole(data.profession);
   data.notes = `City / State: ${data.location}\nProfession: ${data.profession}\nWebsite: ${data.companyWebsite}\n\n${data.notes}`;
  }
  const type = leadTypeForForm(data.interest, trade);
  const product = knownProduct(data.pattern);
  // Analytics state is optional. A storage or Google failure must never stop the D1 request.
  let attribution = {};
  try { attribution = readAttribution(); } catch {}
  try {
   const response = await fetch('/api/quotes', {
    method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, id: requestId.current, ...('first' in attribution ? { attribution } : {}) }),
   });
   const result = await response.json() as { id?: string; error?: string };
   if (!response.ok) throw new Error(result.error || 'Please try again.');
   if (!result.id) throw new Error('We could not confirm your message. Please retry.');
   setSaved(result.id);
   if (!converted.current) {
    converted.current = true;
    try { window.dispatchEvent(new CustomEvent('breezeblock:quote-saved', { detail: { id: result.id, interest: type } })); } catch {}
    try { if (reserveLeadEvent(result.id)) track('generate_lead', { lead_type: type, form_type: trade ? 'trade' : 'contact', product_pattern: patternValue(data.pattern), product_size: product?.size, product_finish: category(data.finish, ['White','Grey']), project_region: category(data.region, regions), customer_type: customerType(data.role, data.profession) }); } catch {}
   }
  } catch (reason) {
   try { track('form_error', { form_type: trade ? 'trade' : 'contact', lead_type: type, error_type: reason instanceof Error && reason.name === 'TimeoutError' ? 'timeout' : 'submission' }); } catch {}
   setError(reason instanceof Error && reason.name === 'TimeoutError' ? 'The connection took too long. Please retry; your message reference will prevent duplicates.' : reason instanceof Error ? reason.message : 'Please try again. Your message has not been confirmed.');
  } finally { setBusy(false); }
 }
 function reportValidation() {
  validationGate.current ||= oncePerTask(() => { try { track('form_error', { form_type: trade ? 'trade' : 'contact', lead_type: leadType(), error_type: 'validation' }); } catch {} });
  validationGate.current();
 }
 function start(event: React.ChangeEvent<HTMLFormElement>) {
  const target = event.target as unknown as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  if (started.current || target.name === 'website' || target.type === 'hidden') return;
  started.current = true;
  try { track('form_start', { form_type: trade ? 'trade' : 'contact', lead_type: leadType() }); } catch {}
 }

 if (saved) return <div className="success" ref={success} tabIndex={-1} role="status"><p className="eyebrow">Message received</p><h2>Thank you for reaching out.</h2><p>Your message has been saved. We’ll reply by email to discuss the next steps.</p><p className="fine-print">Reference: {saved}</p></div>;
 return <form className="quote-form simple-contact-form" ref={form} onSubmit={submit} onInvalidCapture={reportValidation} onChange={start}>
  <input type="hidden" name="interest" defaultValue={trade ? 'trade' : 'quote'}/><input type="hidden" name="pattern"/><input type="hidden" name="finish" defaultValue="Not sure yet"/><input type="hidden" name="quantity"/>
  {context && <p className="contact-context">Regarding: {context}</p>}
  <div className="fields">
   <label className="field">{trade ? 'Full name *' : 'Name'}<input name="name" autoComplete="name" required minLength={2} maxLength={100}/></label>
   {trade && <label className="field">Company name *<input name="company" autoComplete="organization" required maxLength={160}/></label>}
   <label className="field">Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
   {trade && <>
    <label className="field">Website (optional)<input name="companyWebsite" placeholder="https://" autoComplete="url" maxLength={200}/></label>
    <label className="field">City / State *<input name="location" autoComplete="address-level2" required maxLength={160}/></label>
    <label className="field">Profession *<select name="profession" required><option value="">Select your profession</option>{professions.map(value => <option key={value}>{value}</option>)}</select></label>
   </>}
   <label className="field">Project state <span className="optional-label">(optional)</span><select name="region" defaultValue=""><option value="">Select a state</option>{regions.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
   {!trade && <label className="field">I’m a… <span className="optional-label">(optional)</span><select name="role" defaultValue=""><option value="">Select one</option>{roles.map(value => <option key={value} value={value}>{value}</option>)}</select></label>}
   <label className="field full">{trade ? 'Tell us about your current projects (optional)' : 'How can we help?'}<textarea name="notes" required={!trade} maxLength={trade ? 1400 : 2000} rows={trade ? 4 : 5} placeholder="Tell us a little about your project or question…"/></label>
   {!trade && <label className="field full">Phone <span className="optional-label">(optional)</span><input name="phone" type="tel" autoComplete="tel" maxLength={160}/></label>}
  </div>
  <div className="honeypot" aria-hidden="true"><label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
  {error && <div role="alert" className="form-error"><p>{error}</p><p>Your message is still here. You can also <a href="mailto:hello@breezeblockusa.com?subject=US%20project%20enquiry">email us directly</a>.</p></div>}
  <button className="button" type="submit" disabled={busy}>{busy ? 'Sending…' : trade ? 'Apply for trade access' : 'Send message'}<span aria-hidden="true">↗</span></button>
 </form>;
}
