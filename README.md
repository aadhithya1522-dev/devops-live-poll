# DevOps live poll

## Terminal controls

After deploying the updated code, run `node control.js enable` to enable hosted voting, and `node control.js protect` to prevent another vote from a browser that already voted. Enter the presenter password when prompted (it is not echoed). Other commands: `node control.js disable`, `node control.js allow-duplicates`, and `node control.js status`. Set `POLL_URL` to a rehearsal server URL to control a separate instance. Controls reset to the environment defaults on server restart; duplicate protection starts off. Browser identifiers are not identity verification and can be cleared or changed. On Render Free the vote file is ephemeral and votes can be lost on restart or spin-down.

Run a local rehearsal with an isolated database:

```bash
cp .env.example .env # copy values into your shell; Node does not load .env automatically
VOTING_ENABLED=true PUBLIC_POLL_URL=http://localhost:3000 VOTES_DB_PATH=./data/local-votes.json PRESENTER_PASSWORD=your-password npm start
```

Open `http://localhost:3000` for the poll and `http://localhost:3000/dashboard` for the presenter view. The local default password is `devops-demo` only if `PRESENTER_PASSWORD` is not set.

## Host it

Deploy with `npm start` and a persistent writable volume. Set `VOTES_DB_PATH` to a path on that volume, `PRESENTER_PASSWORD` and `SESSION_SECRET` to strong secrets, and `PUBLIC_POLL_URL` to your public **HTTPS** audience URL, such as `https://poll.example.com`. Initially leave `VOTING_ENABLED` unset (or set it to `false`); valid submissions then receive server HTTP 503 and no data is written. The presenter dashboard will create the QR code only when `PUBLIC_POLL_URL` begins with `https://`.

At the talk, set `VOTING_ENABLED=true` in the host environment and redeploy/restart. The same QR and public URL will then accept votes. Deliberately, no duplicate-vote guard exists yet: the browser ID is stable in localStorage, while the server will accept its subsequent vote. This is the planned CI/CD bug for the later segment.

## Verification checklist

- Local: submit a vote, sign into `/dashboard`, and confirm the count.
- Hosted: scan the HTTPS QR on mobile data; the poll should open and selection should work.
- Disabled host: submit and confirm the message plus zero dashboard votes.
- Enabled rehearsal: submit from multiple phones and verify the live dashboard updates.
- In a private/incognito window, visit `/api/results`; it must return 401.
