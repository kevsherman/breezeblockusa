# BreezeBlock USA analytics

## Architecture

`components/analytics-provider.tsx` is the single browser initializer. `lib/analytics.ts` owns production-host checks, route and referrer sanitization, typed event names, catalogue IDs, categorical values, page-view deduplication and data-layer clearing. GTM-MDG6FWHM loads only on `breezeblockusa.com` unconditionally. Local debug mode records data-layer events without loading GTM. The existing GTM Google tag targets GA4 Measurement ID `G-HQ2HY4QM83`; there is no second standalone GA4 tag. Currency is USD. This is a quote-based business, so no price or transaction value is sent.

Each event is preceded by a data-layer push that clears all prior event parameters and sets `ecommerce: null`. Product events use `ecommerce.items`, with stable IDs from `data/catalog.json`. List events include `item_list_id` and `item_list_name` both at the event level and on each item. The dynamic GA4 event tag must read the event name from the custom event trigger and read ecommerce items from `ecommerce.items`.

## Privacy

Analytics starts on the production domain without a banner, stored consent preference, geographic detection or GPC veto. Before GTM starts, the site queues a static Google consent default with analytics storage granted and all three advertising fields denied. Google signals and ad personalization signals are also disabled globally. This is an advertising restriction, not a visitor consent flow.

Sanitized page and campaign values are set before the `gtm.js` startup event. The manual `page_view` follows startup; product and form events wait for the current route context and flush after that page view. Storage failures cannot stop form submission.

`page_location`, `page_title` and `page_referrer` are sanitized on every site event and set globally for the Google tag before it loads. Known paths retain their canonical path with a trailing slash; query strings and fragments are stripped. Unknown paths become `/other/` for reporting but remain distinct for page-view deduplication. External referrers are reduced to their validated registrable domain and an empty path. Internal referrers use allowlisted paths. No contact details, form values, notes, raw catalogue search terms, click URLs or unrestricted outbound links are sent. The existing catalogue search query can remain in the browser URL for sharing. **The GTM and GA4 configuration checks below are a release gate** because a tag that overrides the global settings or GA4 Enhanced Measurement can still collect browser URLs automatically.

## First-party attribution

A first touch and latest non-direct touch are retained on the visitor device for up to 90 days. Each touch contains validated UTM source, medium, campaign, content and term, an allowlisted landing path, a sanitized referring domain, and an acquisition timestamp. Tokens are converted to slugs, limited to 80 characters, and reject email syntax, URLs and long digit runs. Internal navigation and form submission do not replace the latest non-direct touch. A later visit with a new valid campaign or external referrer updates latest, while first remains unchanged. GA client and session IDs are requested through the documented `gtag('get', 'G-HQ2HY4QM83', 'client_id'/'session_id', callback)` API after initialization and used only if returned and validated. Numeric session IDs are converted to strings before validation; cookie-format parsing is not used. See the [Google tag API](https://developers.google.com/tag-platform/gtagjs/reference).

On a successful enquiry, D1 stores a validated attribution snapshot in nullable `enquiries.attribution`. The API validates the customer enquiry independently of optional attribution. Malformed, invalid, or expired attribution is discarded and the valid enquiry is still saved. Attribution remains with the enquiry until that enquiry is deleted. Existing payloads without attribution are accepted. The site does not infer location from IP addresses or add advertising identifiers. Standard GA4 processing can derive approximate location as described in the privacy notice.

## Event dictionary

| Event | Trigger | Main parameters |
| --- | --- | --- |
| `page_view` | One per route navigation | safe page fields |
| `view_item_list` | Catalogue or pattern grid viewed | list metadata, `ecommerce.items` |
| `select_item` | Product link in a grid clicked | list metadata, selected item |
| `view_item` | Product page viewed | product categories, selected item |
| `select_variant` | Product size or finish link clicked | selected item and categories |
| `view_gallery` | Inspiration page viewed | safe page fields |
| `view_shipping` | Delivery page viewed | safe page fields |
| `request_quote_click` | Quote or technical CTA clicked | lead type, CTA location, known product categories |
| `sample_request_click` | Sample CTA clicked | lead type, CTA location, known product categories |
| `trade_application_click` | Trade application CTA clicked | lead type, CTA location |
| `form_start` | First meaningful form change | form type, actual lead type |
| `form_error` | One native-validation error per attempt, or failed submission | form type, lead type, error category |
| `generate_lead` | D1 save confirmed; once per request ID | lead type, form type, validated product, state and customer categories |
| `contact_click` | Email or telephone link clicked | contact type and CTA location |
| `catalog_filter` | Fixed catalogue filter or sort changed | filter type and value |
| `catalog_search` | Search with at least three characters, on blur | results/no_results category; no search text |

`breezeblock:quote-saved` remains the functional success event. A submit click or rejected API response never produces `generate_lead`. The browser uses in-memory and session deduplication. The D1 API's request-ID idempotency remains authoritative for persistence.

## Parameter and GTM variable dictionary

The existing GTM Data Layer Variables are top-level keys:

| Key | Accepted values |
| --- | --- |
| `lead_type` | quote, trade, samples, technical |
| `product_pattern` | one of the eight catalogue pattern names |
| `product_size` | Small, Large |
| `product_finish` | White, Grey |
| `project_region` | Washington, Oregon, Idaho, Montana, Other (visitor-selected) |
| `customer_type` | homeowner, architect_designer, builder_contractor, other_trade, other |
| `cta_location` | header, footer, product, catalog, content |
| `form_type` | contact, trade |
| `error_type` | validation, timeout, submission |
| `filter_type` | pattern, size, finish, sort |
| `filter_value` | corresponding fixed UI option; never free text |

Create additional Version 2 Data Layer Variables with the **exact** names `contact_type`, `search_category`, `item_list_id`, `item_list_name`, `page_location`, `page_title` and `page_referrer`. Values are `email`/`phone`, `results`/`no_results`, `catalog` or `pattern_<catalogue slug>`, `Catalogue`/`Pattern collection`, canonical safe URL, safe path label, and sanitized referrer origin/path. Configure the dynamic GA4 event tag to map all relevant top-level keys, including these seven, as event parameters. Set Google tag configuration fields for `page_location`, `page_title`, `page_referrer` and `send_page_view=false` from the sanitized variables or equivalent constants. In the event tag, enable ecommerce data from `ecommerce.items`; list metadata is also carried on each item. Do not map raw Page URL, Referrer, Click URL, Search Term, Form, Query or user-provided-data variables.

Example data layer sequence:

```js
{ ecommerce: null, lead_type: undefined, product_pattern: undefined /* all event keys cleared */ }
{ event: 'select_item', currency: 'USD', page_location: 'https://breezeblockusa.com/breeze-blocks/', page_title: '/breeze-blocks/', page_referrer: 'https://google.com/', item_list_id: 'catalog', item_list_name: 'Catalogue', ecommerce: { items: [{ item_id: '9643924881721', item_name: 'Large White Four Leaf Breeze Block', item_category: 'Four Leaf', item_variant: 'Large White', item_list_id: 'catalog', item_list_name: 'Catalogue' }] } }
{ ecommerce: null /* all event keys cleared */ }
{ event: 'generate_lead', currency: 'USD', lead_type: 'quote', form_type: 'contact', product_pattern: 'Four Leaf', product_size: 'Large', product_finish: 'White', project_region: 'Washington', customer_type: 'architect_designer', page_location: 'https://breezeblockusa.com/request-a-quote/', page_title: '/request-a-quote/', page_referrer: 'https://breezeblockusa.com/breeze-blocks/' }
```

## GTM and GA4 release configuration

1. Keep the existing base Google tag and dynamic GA4 event tag; do not add another base tag. Keep advertising features, Google signals, advertising personalization and user-provided-data collection disabled in GTM/GA4. Disable the base tag's automatic `send_page_view`. Map its page fields to sanitized variables; configuration-scope values can override the site's global `gtag('set')` values. Verify this in Tag Assistant.
2. Disable GA4 Enhanced Measurement page views on history changes, site search, form interaction and outbound click collection. Google's [page-view guide](https://developers.google.com/analytics/devguides/collection/ga4/views) notes that history-change page views can continue even when `send_page_view=false`. Only the manual `page_view` should fire. Other automatically collected events must use the same sanitized page fields. No tag may send raw URL query strings or catalogue search text.
3. Map GA4 campaign source, medium, name, content and term only from the validated global campaign fields if needed. Do not create a second source of raw `utm_*` variables. The [Google configuration reference](https://developers.google.com/analytics/devguides/collection/ga4/reference/config) documents these fields and page-field precedence.
4. Register relevant event-scoped custom dimensions in GA4 Admin for the event parameters above, plus item-scoped dimensions only when needed for reporting. Mark `generate_lead` as a key event. Do not mark CTA clicks or form starts as conversions.
5. In Tag Assistant and DebugView verify exactly one page view per navigation, no duplicate event tags, correct item/list arrays, startup ordering, and that every GA4 request has only sanitized page fields. Treat any raw URL or query in an automatic hit as a release blocker.

## Testing and local debug

Run `node scripts/test-analytics.mjs`, `node scripts/test-analytics-persistence.mjs`, `node scripts/test-catalog.mjs`, `node scripts/test-notifications.mjs`, `node scripts/test-smoke.mjs`, `npx tsc --noEmit`, `npm run lint` and `npm run build`. The catalogue and smoke tests need a local Vinext server and local D1 migrations; they use synthetic `.invalid` emails and do not send email. On localhost, set `localStorage.bb_analytics_debug='true'` and reload to inspect the data layer without loading production GTM. Remove that key to disable debug.

Browser QA should cover production startup, preview exclusion, unavailable storage, navigation, catalogue/product/form events, and sanitized network payloads. Tag Assistant should show advertising defaults and safe page context before `gtm.js` and the first `page_view`. DebugView should show one confirmed lead per saved ID. No test enquiries should be sent to production without approval.

The privacy notice describes standard GA4 cookies, pseudonymous IDs, device/browser data and approximate location, and links to [Google's data safeguards](https://support.google.com/analytics/answer/6004245) and [opt-out add-on](https://tools.google.com/dlpage/gaoptout). Applicable privacy-rights requests go to the published contact address.

## Sites D1 deployment and rollback

The tracked [.openai/hosting.json](.openai/hosting.json) binds production D1 as `DB`. The installed Sites storage workflow (`sites/references/storage.md`) states that hosted migrations from `drizzle/` are applied **before the new Worker is uploaded**. Local D1 and hosted D1 are separate. Migration `0002_analytics_attribution.sql` adds a nullable column and has no backfill or destructive statement.

After PR review, the release operator should: (1) verify and publish the GTM settings above; (2) build and package the reviewed commit with the Sites source workflow; (3) save the Site version and deploy it through Sites; (4) confirm migration 0002 applied successfully and the deployment reached succeeded; (5) perform analytics and form smoke checks, Tag Assistant and DebugView. Do not run Wrangler `--remote` manually as a substitute for the Sites release sequence. If migration fails, Sites should not upload the new Worker; inspect the failed deployment and migration state before retrying. The API also has a narrow older-schema fallback: if an insert fails specifically because the attribution column is absent, it saves the enquiry in the existing schema with validated attribution in the legacy payload. This protects enquiry submission if a Worker and migration are briefly out of order.

Rollback the Worker version and GTM workspace version if needed. Leave nullable column 0002 in place; dropping it would delete acquisition data. A failed deployment may already have applied the migration, so inspect status before retrying rather than editing an applied SQL file.

## SEO audit

The sitemap lists public content and all 24 products; it excludes privacy and the intentionally noindex quote page. `robots.txt` blocks the API and quote page. Product pages have unique metadata, canonical URLs and Product schema. The Site is currently public and `publicLaunch=true`, so the smoke test checks `index, follow` on public pages and `noindex` on the quote page. Canonicals use non-www HTTPS. No HTTP-to-HTTPS or www-to-non-www redirect is defined in this repository; verify host-level redirects before release.

## Future integrations

Join D1 enquiry IDs and validated attribution to HubSpot deal and won-revenue records after the CRM data model is agreed. Connect Google Search Console for indexing reports.
