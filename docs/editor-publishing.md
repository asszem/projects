# Enable publishing from your computer

## Start

To start the service and the local preview together, run `./start.sh`
instead. Use the live site when you want to publish.

- **Local preview (`npm run dev`)** lets you try text edits and image
  replacements. Changes stay in your browser tab.

- **Live site (`https://asszem.github.io/projects/`)** lets you edit,
  preview, and publish. Run `npm run editor` on the same computer and
  open the live site with `?edit` at the end of the URL. Each successful
  publish creates one commit on `main` and triggers the GitHub Pages
  deployment.

GitHub Pages hosts the public portfolio. When you edit the live site in a
browser on your computer, the browser connects to a Node.js process on
`127.0.0.1`. That process signs you in through a private GitHub App and
submits your edits to `main`. The existing GitHub Actions workflow rebuilds
and publishes the site. Your computer only needs to run the process while
you edit and submit changes.

# Installation and configuration

## 1. Register a private GitHub App

In GitHub, go to **Settings → Developer settings → GitHub Apps → New GitHub App**.

- Use the live portfolio URL as the homepage, for example
  `https://asszem.github.io/projects/`.
- Set the callback URL to `http://127.0.0.1:8787/auth/callback`.
- Enable expiring user authorization tokens and disable webhooks.
- Under **Repository permissions**, grant **Contents** read/write and
  **Actions** read access.
- Choose **Only on this account** for installation and create the app.
- Copy the app's **Client ID** and generate a **Client secret**. Your GitHub
  account must have permission to publish to `main` under the repository's
  branch rules.

After creating the app, install it on the portfolio repository.

1. Open [Developer settings → GitHub Apps](https://github.com/settings/apps)
   and click **Edit** beside the app you created.
2. Click **Install App** in the sidebar, then click **Install** beside
   `asszem`, the account that owns `asszem/projects`.
3. Choose **Only select repositories**, select **projects**, and click
   **Install**.
4. Confirm the app appears under [Installed GitHub Apps](https://github.com/settings/installations)
   with access to `asszem/projects`.

[GitHub App registration and callbacks](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/about-the-user-authorization-callback-url)

## 2. Configure and start the local service

Install Node.js 24 and create `.env.editor` in the repository root.
This file is ignored by Git. Fill in the placeholders with your own values.

```dotenv
EDITOR_SITE_ORIGIN=https://asszem.github.io
EDITOR_GITHUB_CLIENT_ID=YOUR_GITHUB_APP_CLIENT_ID
EDITOR_GITHUB_CLIENT_SECRET=YOUR_GITHUB_APP_CLIENT_SECRET
EDITOR_GITHUB_USER_ID=YOUR_NUMERIC_GITHUB_USER_ID
EDITOR_REPOSITORY=asszem/projects
EDITOR_REPOSITORY_ID=YOUR_NUMERIC_GITHUB_REPOSITORY_ID
```

Use the origin of the live portfolio for `EDITOR_SITE_ORIGIN`, including
the scheme and host. For a GitHub Pages project site, omit the repository
path. To find the numeric IDs, open
[the GitHub user record](https://api.github.com/users/asszem) and
[the GitHub repository record](https://api.github.com/repos/asszem/projects)
and copy each record's top-level `id`.

Start the service from the repository root.

```sh
npm run editor
```


Open [the local health check](http://127.0.0.1:8787/health). It should return
`{"ok":true}`. Stop the service with **Ctrl+C**.

## 3. Connect GitHub Pages

In the portfolio repository, go to **Settings → Secrets and variables →
Actions → Variables** and create a repository variable named
`PORTFOLIO_EDITOR_URL` with the value `http://127.0.0.1:8787`. This is a
public address for the browser to use. Keep the GitHub App client secret in
`.env.editor` on your computer.

Run the **Deploy portfolio to GitHub Pages** workflow from the **Actions**
tab after these changes are on `main`. The deployed page embeds the
editor's address and the build's commit SHA.

If port 8787 is already in use, add
`EDITOR_SERVICE_ORIGIN=http://127.0.0.1:YOUR_PORT` to `.env.editor` and
use that same port in the GitHub App callback and the repository variable.

## 4. Publish an edit

1. Start the local service and open the live HTTPS portfolio in Chrome on
   the same computer.
2. Add `?edit` to the page URL. Allow the sign-in pop-up
   and authorize the GitHub App with your configured account.
3. Edit a field or replace an image, then apply the change to preview it.
4. Choose **Publish**. Allow **Local Network Access** or **Loopback Network
   Access** if Chrome asks. The toolbar shows the deployment result.

If the browser cannot reach the editor, check the local health URL and
the portfolio's site permissions in Chrome. If the editor reports that
the repository changed, keep a copy of your draft and reload the latest
deployment before applying it again.

If GitHub returns `installation_missing_access`, open [Installed GitHub Apps](https://github.com/settings/installations),
choose **Configure** beside your app, and add the portfolio repository under
**Only select repositories**. If the app is missing from that list, open
the app's settings and use **Install App** to install it on the account that
owns the portfolio repository. Save the settings and sign in again.

[Chrome local network permissions](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)
