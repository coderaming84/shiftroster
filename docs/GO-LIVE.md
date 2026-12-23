# Going live

## 1. Website (once)

1. **Hostinger** > Domains > customercareone.com > DNS records > add: Type `CNAME`, Name `shiftroster`, Target `coderaming84.github.io`.
2. **GitHub** > this repository > Settings > Pages > Source: **GitHub Actions**. Custom domain: `shiftroster.customercareone.com`. Tick **Enforce HTTPS** when it becomes available (up to a day).
3. Actions > Publish website > Run workflow.
4. **Zoho Mail**: make sure support@customercareone.com exists, or change the address on the admin page.

## 2. Admin page

Open `/perunna` and follow the steps there once on each device. The GitHub key needs access to this repository only, with Contents: Read and write.
Give the key an end date. When it expires, make a new one and choose "Forgot the password, or use a new key".

## 3. Google and Bing

1. search.google.com/search-console > Add property > Domain > `customercareone.com`. Add the TXT record it gives you at Hostinger. This covers every subdomain.
2. Sitemaps > add `https://shiftroster.customercareone.com/sitemap.xml` and `https://customercareone.com/sitemap.xml`.
3. URL inspection > enter the home page address > Request indexing.
4. bing.com/webmasters > Import from Google Search Console. ChatGPT search and Copilot draw on Bing's index.

## 4. AdSense

1. Wait until the site is indexed. Apply at adsense.google.com with `customercareone.com`.
2. Put the publisher ID (`ca-pub-…`) on the admin page > Adverts, and leave the adverts switched off.
3. The root domain needs `ads.txt` with the same ID (repository `crunch-studio-site`).
4. In AdSense > Privacy & messaging, publish the European consent message.
5. After approval: create display ad units, enter their numbers on the admin page and switch the adverts on.

Never click your own adverts and never ask others to.
