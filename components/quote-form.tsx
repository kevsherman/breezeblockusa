'use client';
import { useEffect, useRef, useState } from 'react';
import { captureAttribution, readAttribution } from '@/lib/attribution';
import { category, knownProduct, patternValue, track } from '@/lib/analytics';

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

 useEffect(() => {
  requestId.current = crypto.randomUUID();
  const params = new URLSearchParams(location.search);
  const f = form.current;
  if (!f) return;
  const interest = params.get('interest');
  if (interest && ['quote', 'trade', 'samples', 'technical'].includes(interest)) (f.elements.namedItem('interest') as HTMLInputElement).value = interest;
  for (const key of ['pattern', 'finish', 'region', 'quantity']) {
   const value = params.get(key);
   const input = f.elements.namedItem(key) as HTMLInputElement | null;
   if (input && value) input.value = value.slice(0, 160);
  }
  setContext(params.get('pattern')?.slice(0, 160) || '');
 }, []);
 useEffect(() => { if (saved) success.current?.focus(); }, [saved]);

 async function submit(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (busy) return;
  setBusy(true);
  setError('');
  const data = Object.fromEntries(new FormData(event.currentTarget));
  if (trade) {
   data.interest = 'trade';
   data.notes = `City / State: ${data.location}\nProfession: ${data.profession}\nWebsite: ${data.companyWebsite}\n\n${data.notes}`;
  }
  captureAttribution();
  const attribution = readAttribution();
  const leadType = category(data.interest, ['quote','trade','samples','technical']) || 'quote';
  const product = knownProduct(data.pattern);
  try {
   const response = await fetch('/api/quotes', {
    method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, id: requestId.current, ...(attribution.first ? { attribution } : {}) }),
   });
   const result = await response.json() as { id?: string; error?: string };
   if (!response.ok) throw new Error(result.error || 'Please try again.');
   if (!result.id) throw new Error('We could not confirm your message. Please retry.');
   setSaved(result.id);
   let previouslyTracked = false;
   try { const ids = JSON.parse(sessionStorage.getItem('bb_tracked_leads') || '[]') as string[]; previouslyTracked = ids.includes(result.id); if (!previouslyTracked) sessionStorage.setItem('bb_tracked_leads', JSON.stringify([...ids.slice(-49), result.id])); } catch {}
   if (!converted.current && !previouslyTracked) {
    converted.current = true;
    try { window.dispatchEvent(new CustomEvent('breezeblock:quote-saved', { detail: { id: result.id, interest: leadType } }));
     track('generate_lead', { lead_type: leadType, form_type: trade ? 'trade' : 'contact', product_pattern: patternValue(data.pattern), product_size: product?.size, product_finish: category(data.finish, ['White','Grey']), project_region: category(data.region, ['Washington','Oregon','Idaho','Montana','Other']) }); } catch {}
   }
  } catch (reason) {
   track('form_error', { form_type: trade ? 'trade' : 'contact', lead_type: leadType, error_type: reason instanceof Error && reason.name === 'TimeoutError' ? 'timeout' : 'submission' });
   setError(reason instanceof Error && reason.name === 'TimeoutError' ? 'The connection took too long. Please retry; your message reference will prevent duplicates.' : reason instanceof Error ? reason.message : 'Please try again. Your message has not been confirmed.');
  } finally { setBusy(false); }
 }

 if (saved) return <div className="success" ref={success} tabIndex={-1} role="status"><p className="eyebrow">Message received</p><h2>Thank you for reaching out.</h2><p>Your message has been saved. We’ll reply by email to discuss the next steps.</p><p className="fine-print">Reference: {saved}</p></div>;
 return <form className="quote-form simple-contact-form" ref={form} onSubmit={submit} onInvalidCapture={() => track('form_error', { form_type: trade ? 'trade' : 'contact', error_type: 'validation' })} onChange={event => { if (!started.current && (event.target as unknown as HTMLInputElement).name !== 'website') { started.current = true; track('form_start', { form_type: trade ? 'trade' : 'contact', lead_type: trade ? 'trade' : 'quote' }); } }}>
  <input type="hidden" name="interest" defaultValue={trade ? 'trade' : 'quote'}/><input type="hidden" name="pattern"/><input type="hidden" name="finish" defaultValue="Not sure yet"/><input type="hidden" name="region" defaultValue="Other"/><input type="hidden" name="quantity"/>
  {context && <p className="contact-context">Regarding: {context}</p>}
  <div className="fields">
   <label className="field">{trade ? 'Full name *' : 'Name'}<input name="name" autoComplete="name" required minLength={2} maxLength={100}/></label>
   {trade && <label className="field">Company name *<input name="company" autoComplete="organization" required maxLength={160}/></label>}
   <label className="field">Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
   {trade && <>
    <label className="field">Website (optional)<input name="companyWebsite" placeholder="https://" autoComplete="url" maxLength={200}/></label>
    <label className="field">City / State *<input name="location" autoComplete="address-level2" required maxLength={160}/></label>
    <label className="field">Profession *<select name="profession" required><option value="">Select your profession</option>{['Architect', 'Interior designer', 'Landscape designer', 'Builder / contractor', 'Other design or construction professional'].map(value => <option key={value}>{value}</option>)}</select></label>
   </>}
   <label className="field full">{trade ? 'Tell us about your current projects (optional)' : 'How can we help?'}<textarea name="notes" required={!trade} maxLength={trade ? 1400 : 2000} rows={trade ? 4 : 5} placeholder="Tell us a little about your project or question…"/></label>
   {!trade && <label className="field full">Phone <span className="optional-label">(optional)</span><input name="phone" type="tel" autoComplete="tel" maxLength={160}/></label>}
  </div>
  <div className="honeypot" aria-hidden="true"><label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
  {error && <div role="alert" className="form-error"><p>{error}</p><p>Your message is still here. You can also <a href="mailto:hello@breezeblockusa.com?subject=US%20project%20enquiry">email us directly</a>.</p></div>}
  <button className="button" type="submit" disabled={busy}>{busy ? 'Sending…' : trade ? 'Apply for trade access' : 'Send message'}<span aria-hidden="true">↗</span></button>
 </form>;
}
