# BreezeBlock USA analytics

## Architecture

`components/analytics-provider.tsx` is the single browser initializer. It loads GTM-MDG6FWHM only on `breezeblockusa.com` after analytics consent. `lib/analytics.ts` owns typed event names, product mapping, URL allowlisting, consent checks and data-layer clearing. No standalone GA4 script is installed. GA4 Measurement ID is G-HQ2HY4QM83 and reporting currency is USD. The form emits `generate_lead` only after the D1 API confirms a saved enquiry. IDs are deduplicated in the form and session storage. This is a quote-led business; events contain no prices or transaction values.

Every event first pushes `{ecommerce:null, ...cleared parameters}` and then its payload. GTM must use the `ecommerce.items` array for ecommerce events. The item fields come only from `data/catalog.json`: `item_id` is the stable catalogue ID, `item_name` the catalogue title, `item_category` the pattern, and `item_variant` the size and finish. Catalogue list metadata uses `item_list_id` and `item_list_name`.

## Consent and privacy

The first visit presents Accept and Decline. The footer Cookie settings button reopens the preference UI. The decision is stored in `localStorage` as `bb_analytics_consent`. Google Consent Mode defaults to denied before loading GTM; analytics storage is updated only after acceptance. Ad storage, ad user data and ad personalization remain denied. Global Privacy Control overrides an earlier grant. Withdrawal stops site event emission, clears first-party attribution and GA cookies, and reloads the page to unload GTM. Forms work without consent.

Attribution is stored on the visitor device only with consent for up to 90 days; a validated snapshot is retained with a submitted enquiry until that enquiry is deleted. It records first touch and latest non-direct touch: constrained UTM source, medium, campaign, content and term; an allowlisted landing path; referring hostname; and acquisition time. GA client and session IDs are collected from first-party cookies when available. The D1 `enquiries.attribution` column holds the validated snapshot for a successful enquiry. No IP-derived project region or advertising identifiers are used. Apply `drizzle/0002_analytics_attribution.sql` before deploying the new API route. Existing enquiry payloads without attribution continue to work.

The analytics layer sends no form fields, contact values, project notes, raw search queries, arbitrary URLs, or query strings. Page locations use an allowlisted canonical path and page titles use that path. Contact clicks send only `email` or `phone`. Outbound link URLs are not tracked. The catalogue's existing shareable search query remains in the browser URL, so GTM's automatic collection of `page_location`, `page_referrer`, page title, and outbound links must be disabled or overridden as described below.

## Event dictionary

| Event | Trigger | Parameters |
| --- | --- | --- |
| `page_view` | One per consented path navigation | sanitized `page_location`, `page_title` |
| `view_item_list` | Catalogue or pattern grid rendered | `item_list_id`, `item_list_name`, `ecommerce.items` |
| `select_item` | Product link in grid clicked | list metadata, one item |
| `view_item` | Product gallery rendered | product categories, one item |
| `select_variant` | Different size or finish link clicked | selected product categories, one item |
| `view_gallery` | Inspiration page viewed | none |
| `view_shipping` | Delivery page viewed | none |
| `request_quote_click` | Quote or technical enquiry CTA clicked | `lead_type`, `cta_location`, known product categories |
| `sample_request_click` | Sample enquiry CTA clicked | `lead_type`, `cta_location`, known product categories |
| `trade_application_click` | Trade application anchor clicked | `lead_type`, `cta_location` |
| `form_start` | First meaningful form change | `form_type`, `lead_type` |
| `form_error` | Native validation or submission failure | `form_type`, `lead_type`, `error_type` |
| `generate_lead` | D1 persistence confirmed by API | `form_type`, `lead_type`, known product and project categories |
| `contact_click` | Email or telephone link clicked | `contact_type`, `cta_location` |
| `catalog_filter` | Pattern, size, finish or sort changed | `filter_type`, `filter_value` |
| `catalog_search` | At least three characters searched and field blurred | `search_category` (results/no_results) |

## Parameter dictionary

The eleven existing top-level GTM Data Layer Variables are `lead_type`, `product_pattern`, `product_size`, `product_finish`, `project_region`, `customer_type`, `cta_location`, `form_type`, `error_type`, `filter_type`, and `filter_value`. Accepted values: `lead_type` = quote/trade/samples/technical; pattern = catalogue pattern name; size = Small/Large; finish = White/Grey; region = Washington/Oregon/Idaho/Montana/Other; `cta_location` = header/footer/product/catalog/content; `form_type` = contact/trade; `error_type` = validation/timeout/submission; `filter_type` = pattern/size/finish/sort; filter value = the corresponding fixed UI option; customer type is reserved and currently omitted. Additional safe parameters: `contact_type` = email/phone, `search_category` = results/no_results, `item_list_id` = catalog or a known pattern slug, `item_list_name` = Catalogue/Pattern collection, and sanitized `page_location`/`page_title`. Missing values are omitted, never guessed.

Example product selection (preceded by a clearing push):

```js
{ event: 'select_item', currency: 'USD', item_list_id: 'catalog', item_list_name: 'Catalogue', ecommerce: { items: [{ item_id: '9643924881721', item_name: 'Large White Four Leaf Breeze Block', item_category: 'Four Leaf', item_variant: 'Large White' }] } }
```

Example conversion:

```js
{ event: 'generate_lead', currency: 'USD', lead_type: 'quote', form_type: 'contact', product_pattern: 'Four Leaf', product_size: 'Large', product_finish: 'White', project_region: 'Washington' }
```

## Required GTM and GA4 configuration before release

1. Keep the existing base Google Analytics tag and dynamic GA4 event tag. Do not add another GA4 base tag. Set the base tag to require `analytics_storage=granted` and **disable automatic `send_page_view`**. Fire the dynamic event tag only for the named site events, including the manually sent `page_view`, and require analytics consent on every analytics tag.
2. Disable GA4 Enhanced Measurement automatic page views, site search, form interactions and outbound clicks. Disable automatic collection of raw `page_location`/`page_referrer`/page title from the base tag. Map the sanitized `page_location` and `page_title` variables from the data layer for `page_view`. Do not configure any URL, query, link URL, click text, search term or form field variables as event parameters. Do not use user-provided data collection or advertising features.
3. Configure ecommerce items from `ecommerce.items` only for the product events. Verify the clearing push removes prior `ecommerce` and all irrelevant top-level parameters in Tag Assistant. Verify no duplicate `page_view` is emitted by GTM or GA4.
4. In GA4 Admin, register event-scoped custom dimensions for the eleven configured parameters that are used, plus `contact_type` and `search_category` if reporting needs them. Register `item_category` and `item_variant` as item-scoped dimensions only if GA4 reporting requires them. Mark `generate_lead` as a key event. Do not mark CTA clicks or form starts as key events.

## Testing

On a staging or preview setup, use Tag Assistant to inspect the data layer and Network to confirm zero requests to Google before acceptance. Check accept, decline, withdrawal, GPC, navigation, all catalogue/product interactions, errors and a local D1 success. In GA4 DebugView verify one page view per path and one `generate_lead` per saved ID. Inspect request payloads for names, emails, telephone numbers, addresses, notes, search strings, URL queries and referrers. Test on production only with synthetic non-customer traffic after review. For local data-layer debug, run `localStorage.setItem('bb_analytics_debug','true')` on localhost and reload; this never loads GTM. Remove with `localStorage.removeItem('bb_analytics_debug')`.

## Deployment and rollback

Review and publish the GTM settings before app deployment, apply migration `0002` once, then deploy the app. Verify Tag Assistant and DebugView before declaring complete. Rollback the app and GTM workspace version if needed. Leave the nullable attribution column in place on rollback; dropping it would destroy stored acquisition data.

## SEO audit

The sitemap includes public content and all 24 products, but excludes `/privacy/` and `/request-a-quote/`; the latter is intentionally noindex. `robots.txt` blocks the quote page and API. Product pages have unique metadata, canonical URLs and Product schema. `publicLaunch` is currently hard-coded true, so the site exposes index/follow even if launch controls expect private/noindex; the existing smoke test expects noindex and will fail until that policy is reconciled. Canonicals use non-www HTTPS. No explicit HTTP-to-HTTPS or www-to-non-www redirect is in this repository; verify host-level redirects and public indexing settings before launch.

## Future integrations

Join D1 enquiry IDs and consented attribution to HubSpot deals after the CRM data model and retention policy are agreed. Connect Google Search Console to the canonical domain to monitor indexing. Consider Microsoft Clarity only as a separately consent-gated integration with masking and its own privacy review.
