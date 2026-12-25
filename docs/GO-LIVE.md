# Going live

## 1. Website (once)

1. **Hostinger** > Domains > customercareone.com > DNS records > add: Type `CNAME`, Name `shiftroster`, Target `coderaming84.github.io`.
2. **GitHub** > this repository > Settings > Pages > Source: **GitHub Actions**. Custom domain: `shiftroster.customercareone.com`. Tick **Enforce HTTPS** when it becomes available (up to a day).
3. Actions > Publish website > Run workflow.
4. **Zoho Mail**: make sure support@customercareone.com exists, or change the address on the admin page.

## 2. Admin page

The admin page is not on this website. It has its own private address on Cloudflare; its code and the notes on how it works are in the private repository `shiftroster-admin`. Open it and follow the steps there once. Then open the **Login** tab and turn on password login: from then on the password alone opens the page on every device. The GitHub key needs access to `shiftroster` and the private `shiftroster-admin`, with Contents, Issues, Pull requests and Actions: Read and write. The link on the page fills this in.
Give the key an end date. When it expires, make a new one, choose "Forgot the password, or use a new key", and change the password on the Login tab.

The key is kept in `content/admin-login.json`, encrypted with the password the page made (20 random characters). If the password may be known to someone, delete the key in GitHub: the file is then useless.

## 3. Google and Bing

1. search.google.com/search-console > Add property > Domain > `customercareone.com`. Add the TXT record it gives you at Hostinger. This covers every subdomain.
2. Sitemaps > add `https://shiftroster.customercareone.com/sitemap.xml` and `https://customercareone.com/sitemap.xml`.
3. URL inspection > enter the home page address > Request indexing.
4. bing.com/webmasters > Import from Google Search Console. ChatGPT search and Copilot draw on Bing's index.

## 4. AdSense

1. AdSense > Sites > New site > `customercareone.com`. AdSense accepts whole domains only; the approval covers `shiftroster.` too.
2. Verify with **Ads.txt snippet**. The file is live at `https://customercareone.com/ads.txt` (repository `crunch-studio-site`). Its `pub-` number must match the AdSense account.
3. Request review. It usually takes a few days, sometimes 2 to 4 weeks. Keep the adverts switched off until then.
4. AdSense > Privacy & messaging: publish the European consent message.
5. After approval: put the publisher ID (`ca-pub-…`) on the admin page > Adverts, create display ad units, enter their numbers and switch the adverts on.

Never click your own adverts and never ask others to.
