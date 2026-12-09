# Public research feed

After Jekyll builds the site, `bundle exec ruby _scripts/research_feed.rb _site`
writes `/research-records.json`. It contains only public catalogue records. It
does not contain relationships, proposal documents, or user data.

- Edit talks and papers in their collections and other events in `_data/events.yml`. A talk linked again from Public Engagement is still one record.
- Changing a title or date does not change the identifier. When renaming a collection permalink, retain its original path as the first `redirect_from`, or preserve an existing `timeline_id`.
- `timeline_precision: year` distinguishes a year-only publication date from a full date used for sorting. An event with multiple sessions can specify its first day in `timeline_date`.
- Projects and media are read from the rendered public lists. Keep the primary source link stable. For media without an article URL, use a permanent inline `<span id="..."></span>` anchor. A project without an external link needs a stable page anchor.

## Public co-author directory

Edit `coauthors/directory.json`, then run `node _scripts/prepare-coauthors.mjs` before building or serving Jekyll. This validates the public data and generates the profile pages and navigation from one snapshot. After a build, `bundle exec ruby _scripts/check-coauthor-pages.rb _site` checks every person's links and shared publications.

Add only public professional accounts with evidence of identity (for example a link from the researcher's own website or a self-identified account with a corroborating affiliation). Leave uncertain matches blank. An optional `contact` links to the researcher's published professional contact page. Do not export addresses, permissions, invitations or other private workspace fields.
