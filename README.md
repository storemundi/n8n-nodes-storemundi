# n8n-nodes-storemundi

[n8n](https://n8n.io) nodes for [StoreMundi](https://storemundi.eu): over a million European webshops with their
platform, tools, agency, products, brands, traffic, revenue, company and contact details, and every platform switch.

Use it to enrich a lead list, build prospect lists by technology, or start a workflow the moment a webshop in your
ideal customer profile switches platform, adds a tool or goes live. The node also works as a tool for the n8n AI Agent.

- [Installation](#installation)
- [Credentials](#credentials)
- [Operations](#operations)
- [Trigger](#trigger)
- [Example workflows](#example-workflows)
- [Usage and limits](#usage-and-limits)

## Installation

Follow the [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/):
in n8n open **Settings → Community Nodes → Install** and enter `n8n-nodes-storemundi`.

## Credentials

1. Sign in on [storemundi.eu](https://storemundi.eu). No plan yet? The free 7-day trial includes API access.
2. Open **Account → API** and make a key. It starts with `sr_`.
3. In n8n, create a **StoreMundi API** credential and paste the key. n8n tests it against your account.

The key is sent as `Authorization: Bearer sr_...`. See the [API docs](https://storemundi.eu/api-docs/).

## Operations

### StoreMundi node

| Resource  | Operation       | What it does                                                                                    | Counts? |
| --------- | --------------- | ----------------------------------------------------------------------------------------------- | ------- |
| Shop      | Get             | Everything about one webshop by its domain                                                      | 1       |
| Shop      | Lookup          | Enrich the domain of every input item, 100 per request. Unknown domains get their status        | per hit |
| Shop      | Search          | The filters of Find webshops: country, platform, tools used and not used, brand, revenue, ...   | per row |
| Shop      | Find Lookalikes | Webshops like your customers (up to 100 customer domains) that are not in your list             | per row |
| Shop      | Get History     | Platform periods, tool, agency and range changes, yearly snapshots and monthly figures          | free    |
| Change    | Get Many        | Platform switches, tools added or removed and agency switches, by country, kind, tool or domain | free    |
| Selection | Create          | Save search filters as a selection (an ideal customer profile) to watch                         | free    |
| Selection | Get Many        | Your saved selections                                                                           | free    |
| Selection | Get New Matches | Webshops that newly match a selection since the previous run                                    | per row |
| Tool      | Get / Get Many  | Tools and platforms with their slugs, webshops per country, tools seen alongside                | free    |
| Agency    | Get / Get Many  | Agencies behind webshops and their clients                                                      | free    |
| Account   | Get             | Your plan, limits and the webshops left this month                                              | free    |

**Simplify** (on by default) returns the main fields: domain, name, country, platform, tools, industry, size,
visits, merchant size, revenue, brands, city, company name, email, phone, marketplaces and URL. Turn it off for every
field.

**Get New Matches** remembers its position per selection between runs of an active workflow, so a Schedule Trigger
with this operation gives only the webshops that are new since the run before. Manual test runs do not move the
position. Turn **Remember Position** off to pass a cursor yourself; each webshop then carries `next_cursor`.

Tool slugs for **Uses** and **Does Not Use** come from Tool → Get Many (for example `klaviyo`, `mollie`, `gorgias`).

## Trigger

**StoreMundi Trigger** starts the workflow when a webshop in one of your saved selections:

- switches platform (`platform_switch`)
- adds or removes a tool (`added`, `removed`)
- switches agency (`agency_switch`)
- goes live (`went_live`)
- starts running ads (`ads_started`)

When you activate the workflow, the node registers a webhook on StoreMundi; when you deactivate it, the webhook is
deleted. Every delivery is signed with the `StoreMundi-Signature` header (HMAC-SHA256), and the node refuses
deliveries without a valid signature. Each event becomes one item, with `selection_id` and `selection_name` added, or
choose **One Item per Delivery**.

Webhooks are part of the Pro (3 webhooks) and Business (10 webhooks) plans, and need an n8n that is reachable on a
public https address (n8n Cloud, or a self-hosted n8n with `WEBHOOK_URL` set). On other plans, use a Schedule
Trigger with Selection → Get New Matches or Change → Get Many.

## Example workflows

**Enrich new CRM leads.** HubSpot Trigger (new company) → StoreMundi, Shop → Lookup with the domain
`{{ $json.properties.domain }}` → HubSpot, Update Company with platform, tools and revenue.

**Weekly prospect list.** Schedule Trigger (Monday 8:00) → StoreMundi, Selection → Get New Matches → Google Sheets,
Append Row → Slack, Send Message with the count.

**Switch alerts to sales.** StoreMundi Trigger (selection "Magento NL", event Platform Switch) → Filter (`after` is
Shopify) → Instantly or HeyReach, Add Lead.

**AI research agent.** AI Agent with the StoreMundi node as a tool: "Find 20 Dutch Shopify fashion shops with
Klaviyo and over € 1 million revenue, and write a first line for each."

## Usage and limits

Webshops returned by Shop → Get, Lookup, Search, Find Lookalikes and Selection → Get New Matches count against your
plan's webshops of the month; everything else is free. When the month's webshops are spent the API says so and the
node shows that message. See [storemundi.eu/pricing](https://storemundi.eu/pricing/).

## Development

```sh
npm install
npm run lint
npm test     # builds, then runs the tests in test/
npm run dev  # starts n8n with this node loaded on http://localhost:5678
```

## License

MIT for this code. The data is licensed under the [StoreMundi terms](https://storemundi.eu/terms-of-sale/).
