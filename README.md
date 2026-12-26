# Economy Mod for 0 A.D. (work in progress)

An overhaul mod for **0 A.D. Alpha 28** (0.28.0) that adds a real economy to the game while keeping the classic rules intact: with money you get shortcuts and strategic advantages.

**Status: early work in progress (0.0.110).** Tested mainly in single player with the Athenians; network play is only lightly tested. Expect bugs; saved games from other versions may not load.

## Important: the built-in AI does not use the economy
The standard computer opponent (Petra) does **not** know the new economy system: it plays the classic game and never uses money, markets, nobles or offices. For it, every economy rule is switched off.

Since 0.0.107 a **custom bot can opt in**: a bot that knows the economy sends the command `{ "type": "economia-bot" }` once at the start of the match (`Engine.PostCommand(PlayerID, { "type": "economia-bot" })`). From then on only that bot is treated like a human player (treasury "denari", wages, King, economy commands). Other AIs are not affected. A first example is lilypoppy's *petrabot_economia* (see the forum thread).

The mod is therefore meant to be played:
- **against other human players** (network game, everybody with the same mod version), or
- **against a bot that supports the economy**, or
- **in single player with the AI opponents disabled**, to try the economy.

Playing against the standard AI works, but it will not react to the new mechanics, so the game is not balanced that way.

## Features
- Denarii as a resource: a treasury, a purse for every unit, daily pay, food and wood consumption, taxes by category.
- Cities with their own prices and storages, automatic merchants and caravans, buying and selling at markets.
- Workshops and shops: artisans make bread, tools, clothes, jewellery and weapons at four quality levels.
- Nobles (bought or appointed), fiefs, subjects, guards, slaves, a King, offices (treasurer, general, judge) and laws.
- Morale with faces above units, soldiers fight better or worse by mood, a Morale tab.
- The Ambassador (200 denarii, civic centre, from the first phase): neutral in enemy land, he offers or asks for denarii near the enemy civic centre; both sides must accept. He can be expelled, and with one click he can betray his neutrality.
- Automatic selling of workshop goods (on by default, Trade tab, Alt+R): choose what to sell first and how many items to keep for your men.
- Priests that enchant wild animals and create dragons, hidden bombs, planted trees, mines you build with money.
- One "Kingdom" window: Alt+E treasury, Alt+R trade, Alt+O production, Alt+U people (Alt+P person card), Politics and Morale tabs.
- Other hotkeys: Alt+N gift, Alt+J loyalty, Alt+H fire, Alt+Q/Z/M shares, Alt+I faces mode, Alt+A faces category, I close view.

## Install
1. Download the `.pyromod` file from the Releases page and double-click it (0 A.D. opens its mod installer), **or** copy the `economia_nico` folder into your 0 A.D. user mods folder:
   - macOS: `~/Library/Application Support/0ad/mods/`
   - Linux: `~/.local/share/0ad/mods/`
   - Windows: `Documents\My Games\0ad\mods\`
2. Start 0 A.D., open **Settings > Mod Selection**, enable "Economy Mod", and restart.
All players of a network game must have the same version.

## Languages
The mod is available in English (the `economia_nico_en` package on the Releases page) and in Italian (the original). The English version is generated from the Italian source with `tools/crea_versione_inglese.sh` and the dictionary in `translations/it-en.json`.

## Licence
See `LICENSE.txt` and `CREDITS.md`. Note the open question about the dragon model.

## Feedback
Forum thread: https://wildfiregames.com/forum/topic/170441-wip-economy-mod-money-markets-nobles-trade-caravans-and-dragons-0-ad-028/

## Support the project
If you like this repository, please give it a **star** (the ⭐ Star button at the top right of this page): it helps other players find the mod.

If you enjoy the mod, you can support its development with the **Sponsor** button of this repository (GitHub Sponsors). Thank you!
