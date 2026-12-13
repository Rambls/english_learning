# Telegram Mini App

The GitHub Pages site also runs inside Telegram. Nothing extra is built or deployed.

## Connect a bot (done once, in Telegram)

1. Open [@BotFather](https://t.me/BotFather), send `/newbot` and follow the questions.
2. Send `/setmenubutton`, choose the bot, send `https://rambls.github.io/english_learning/`,
   then a button name such as `Open`.
3. Open the bot and press the menu button.

The bot token is not needed by the app. Never commit it: this repository is public.

## What differs inside Telegram (`src/lib/telegram.ts`)

- Telegram's script is loaded only there.
- A visitor without a session goes straight to sign-in, with email and password only:
  Google does not allow sign-in from embedded browsers.
- Telegram's back button replaces the browser's.
- Progress export is hidden, because a file cannot be saved.

Not done: signing in with the Telegram account, and notifications from the bot. Both need
a server function that verifies Telegram's signature with the bot token.
