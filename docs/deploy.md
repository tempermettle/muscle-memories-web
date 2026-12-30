# Putting the game online

Do **Part 1** first. Then pick one of the three ways to connect it to your own website, or stop there and share the GitHub address.

## Part 1: publish it on GitHub Pages

You do this once. After that, every push to `main` updates the site by itself.

1. Sign in to GitHub and open **github.com/new**.
2. Name the repository `muscle-memories-web`. Choose **Public**. Leave every "Add..." option off, so it starts empty. Press **Create repository**.
3. Send the code from the project folder:

   ```bash
   git remote add origin https://github.com/tempermettle/muscle-memories-web.git
   ```

   ```bash
   git push -u origin main
   ```

4. On the repository page, open **Settings**, then **Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
5. Open the **Actions** tab. If the first **Check and deploy** run is red because Pages was still off, open it and press **Re-run jobs**, then **Re-run failed jobs**.
6. When `deploy` turns green, the site is at **https://tempermettle.github.io/muscle-memories-web/**.

If a later change breaks a rules test, the site isn't updated and the old version stays up. The **browser** job plays whole duels and reports problems, but doesn't stop an update.

## Part 2: connect it to your website

### Route 1: a subdomain, such as play.yoursite.com (recommended)

Works with any website builder, and saved decks and duels behave normally.

1. Sign in where you bought your domain, and open its **DNS** settings.
2. Add a record:
   - Type: **CNAME**
   - Name or host: `play`
   - Value or target: `tempermettle.github.io`
3. On GitHub, open the repository's **Settings**, then **Pages**. Under **Custom domain**, type `play.yoursite.com` and press **Save**. The check can take from a few minutes to a day.
4. When it appears, tick **Enforce HTTPS**. Offline play needs it.
5. Open **Settings**, then **Secrets and variables**, **Actions**, and the **Variables** tab. Press **New repository variable**. Name it `SITE_URL`, with the value `https://play.yoursite.com/`. This is for the picture people see when you share a link.
6. Open **Actions**, then **Check and deploy**, and press **Run workflow**.
7. Add a link or button to `https://play.yoursite.com` on your website.

Do this before people start playing. Saved decks belong to an address, so they don't move with the site.

### Route 2: upload it to ordinary web hosting

For hosting where you can upload files yourself.

1. Open the **Actions** tab and the newest green **Check and deploy** run.
2. At the bottom, under **Artifacts**, download **site** and unzip it.
3. In your hosting's file manager, make a folder such as `play`.
4. Upload everything inside the unzipped folder into it, keeping the `assets` folder as it is.
5. Open `https://yoursite.com/play/`, with the slash at the end.

Repeat this each time you want to update.

### Route 3: embed it in a page

For website builders with an **Embed** or **Custom HTML** block. Paste this in:

```html
<iframe src="https://tempermettle.github.io/muscle-memories-web/classic/?embed=1" title="Muscle Memories" style="width:100%; height:900px; border:0" allow="clipboard-write"></iframe>
```

This embeds the older app, and `?embed=1` hides its header. To embed the new game, use the address without `classic/?embed=1`.

**Saved data:** some browsers limit or clear what an embedded page can save. Players could lose saved decks, lesson progress or an unfinished duel. A deck's **Share** button gives a code that brings it back anywhere. If you can, link to the full page too.

## Checking it

- Open the address on a phone, and start a duel.
- Share a deck link to another device and open it.
- Open the older app at `classic/`, turn on airplane mode and reload. It should still open. The new game needs a connection.

An update can take a moment to appear: close every tab with the game in it, then open it again.
