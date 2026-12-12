# You Crossed My Mind ❤️

A small website that counts every time I remember or miss someone.

- Anyone with the link can **see** the counters and history.
- Only **you**, signed in, can add or remove moments.
- Everything is saved in Supabase, so all devices show the same numbers.

## Folder structure

```
you-crossed-my-mind/
├── index.html               the page
├── css/
│   └── style.css            colours, fonts, animations
├── js/
│   ├── config.js            YOUR Supabase details (the only file you must edit)
│   └── app.js               counting, history, sign in
├── supabase/
│   ├── 01_setup.sql         creates the database and security rules
│   └── 02_make_me_owner.sql makes you the only person who can add
└── README.md                this guide
```

You need: a computer, an email address, and about 30 minutes.
Unzip the download first. To edit a file, use Notepad (Windows), TextEdit in
plain-text mode (Mac), or the free VS Code.

---

## Step 1: Create the Supabase project

1. Go to https://supabase.com and click **Start your project**. Sign up (free).
2. If asked, create an **organization**. Choose the **Free** plan.
3. Click **New project** and fill in:
   - **Name:** `you-crossed-my-mind`
   - **Database password:** click Generate, and save it somewhere safe.
   - **Region:** the one closest to you (in India, pick Mumbai).
4. If you see security options: keep **Data API** ON. You can leave
   **Automatically expose new tables** OFF (our SQL grants access itself).
5. Click **Create new project** and wait a minute or two.

## Step 2: Set up the database and your login

**2a. Create the tables and security rules**

1. In the left menu open **SQL Editor** and start a new query.
2. Open `supabase/01_setup.sql`, copy **everything**, paste it, click **Run**.
3. You should see **Success**. (If Supabase warns about a "destructive"
   operation, that is the lines that reset permissions and rules. Confirm it.)

**2b. Create your user**

1. Open **Authentication → Users**.
2. Click **Add user → Create new user**.
3. Enter your email and a **strong password that you use nowhere else**.
4. Tick **Auto Confirm User**, then create. This is your website login.

**2c. Stop strangers from registering**

1. Open **Authentication → Sign In / Providers**.
2. Turn **Allow new users to sign up** OFF and save.
3. Keep the **Email** provider ON.

**2d. Make yourself the owner**

1. Go back to **SQL Editor**, new query.
2. Paste `supabase/02_make_me_owner.sql`.
3. Replace `your-email@example.com` with the email from 2b, then **Run**.
4. The result must show **one row with your email**. If it is empty, the email
   does not match. Fix it and run again.

## Step 3: Connect Supabase to the website

1. **Project URL:** click **Connect** at the top of your Supabase project and
   copy the URL. It looks like `https://abcdefgh.supabase.co`
   (no `/rest/v1` on the end).
2. **Publishable key:** open **Project Settings → API Keys** and copy the
   **Publishable key** (`sb_publishable_...`). If there is none, create it there.
3. Open `js/config.js`, paste both values inside the quotes, and save.

```js
const CONFIG = {
  SUPABASE_URL: "https://abcdefgh.supabase.co",
  SUPABASE_KEY: "sb_publishable_xxxxxxxxxxxx",
};
```

> ⚠️ The publishable key is meant to be public. **Never** put the
> **secret** key (`sb_secret_...`), the `service_role` key, or any password
> in these files.

4. **Try it now:** double-click `index.html`. Click **Owner sign in** at the
   bottom, sign in, and press a button. The number should go up and stay up
   after a refresh.

## Step 4: Upload to GitHub

1. Create a free account at https://github.com.
2. Click **+** (top right) → **New repository**.
3. Name it `you-crossed-my-mind`, choose **Public** (needed for free hosting),
   and click **Create repository**.
4. Click the link **uploading an existing file**.
5. Open your unzipped folder, select **everything inside it** (`index.html`,
   `README.md`, `css`, `js`, `supabase`) and drag it onto the GitHub page.
   Use Chrome or Edge on a computer so the folders are kept.
6. Click **Commit changes**.

Check: `index.html` must be visible on the repository's front page, not
inside another folder.

## Step 5: Turn on GitHub Pages

1. In your repository open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Choose branch **main** and folder **/ (root)**, then click **Save**.
4. Wait a few minutes, then refresh the page.

## Step 6: Get and share your link

The address appears at the top of **Settings → Pages**:

```
https://YOUR-GITHUB-USERNAME.github.io/you-crossed-my-mind/
```

Send that link to your special person. They do not need an account.

On your phone: open the link, sign in once, then use **Add to Home Screen**
(Safari: Share button; Chrome: ⋮ menu) for one-tap access.

---

## Step 7: Check that it really works (do this before sharing)

- [ ] **Saving:** add a moment, refresh. It is still there.
- [ ] **Sync:** open the link on your phone and computer. Add on one; the other
      updates within a few seconds (at most about a minute).
- [ ] **Visitors:** open the link in a private/incognito window. You see the
      counts but no buttons.
- [ ] **Private note:** save a note with "just for me" ticked. It does not
      appear in the private window (the count still includes it).
- [ ] **Security:** in the private window press F12, open **Console**, paste
      this and press Enter:

```js
await db.rpc("add_entry", { p_kind: "miss" })
```

It must return an **error** ("permission denied"), and the count must not change.

## Good to know

- **Privacy:** anyone who has the link can read the dates and every note that
  is **not** ticked "just for me". Links can be forwarded.
- **Free plan pausing:** Supabase pauses a free project after about a week of
  very little activity. Your data is kept. Open the Supabase dashboard and
  click **Resume project**. Using the site regularly helps prevent it.
- **Mistakes:** when signed in, each moment has a **Remove** button.
- **Times** are shown in the time zone of the person looking.
- **Shared computers:** always **Sign out**.
- **Updating the site:** edit a file on GitHub (pencil icon) and commit. The
  site updates in a few minutes.
- **Personalise:** change the words in `index.html` and the colours at the top
  of `css/style.css`.

## Troubleshooting

| What you see | What to do |
|---|---|
| "Add your Supabase details" | `js/config.js` still has the PASTE_ text, or the old file is on GitHub |
| "Couldn't reach the memory box" | Check the URL and key, run `01_setup.sql` again, check the project is not paused |
| "This account is not the owner" | Redo Step 2d with the exact email |
| "Invalid login credentials" | Wrong password, or the user was not created (Step 2b) |
| "Email not confirmed" | Delete the user and add again with **Auto Confirm User** ticked |
| GitHub shows 404 | Wait a few minutes; make sure `index.html` is at the top level |
| Page has no colours | The `css` folder was not uploaded as a folder |
