# Economy Mod for 0 A.D. (work in progress)

An overhaul mod for **0 A.D. Alpha 28** (0.28.0) that adds a real economy to the game while keeping the classic rules intact: with money you get shortcuts and strategic advantages.

**Status: early work in progress (0.0.115).** Tested mainly in single player with the Athenians; network play is only lightly tested. Expect bugs; saved games from other versions may not load.

## Playing against the computer
Since 0.0.111 the mod includes a computer opponent that **uses the economy**: choose the AI **"Petra Economy (uses denarii)"** in the match setup. It pays and feeds its people, sets taxes, keeps a food reserve, sells its surplus and buys what it needs at the market, hires mercenaries and bribes wounded enemies. Since 0.0.112 it keeps people on stone and metal, reaches the town phase before training more soldiers, may use merchants at Very Easy too, attacks with larger groups and calls its armies home when its civic centre is in danger. It does not use dragons, workshops' special orders, offices, ambassadors or bombs yet. It is based on Petra and on *petrabot_economia* by Felix LilyPoppy (GPL).

The standard **Petra Bot** still plays the classic game: every economy rule is switched off for it (no wages, no hunger), so that match is not balanced.

Other bots can opt in: send the command `{ "type": "economia-bot" }` once at the start of the match (`Engine.PostCommand(PlayerID, { "type": "economia-bot" })`).

In a network game with an AI, a player who drops and rejoins may go out of sync (the original Petra has the same limit in our tests).

## Features
- Denarii as a resource: a treasury, a purse for every unit, daily pay, food and wood consumption, taxes by category.
- Cities with their own prices and storages, automatic merchants and caravans, buying and selling at markets.
- Workshops and shops: artisans make bread, tools, clothes, jewellery and weapons at four quality levels.
- Nobles (bought or appointed), fiefs, subjects, guards, slaves, a King, offices (treasurer, general, judge) and laws. Since 0.0.115 each of them has a portrait of their own and a separate tile when you select many units.
- Recruiting at the civic centre for denarii: workers, soldiers and, since 0.0.115, every champion of your civilization, once the normal game would let you train it.
- Morale with faces above units, soldiers fight better or worse by mood, a Morale tab.
- The Ambassador (200 denarii, civic centre, from the first phase): neutral in enemy land, he offers or asks for denarii near the enemy civic centre; both sides must accept. He can be expelled, and with one click he can betray his neutrality.
- Automatic selling of workshop goods (on by default, Trade tab, Alt+R): choose what to sell first and how many items to keep for your men.
- Autopilot for each city (civic centre panel): houses, fields, shops, workers and soldiers up to your limits; since 0.0.112 it also researches the town phase and, when you have markets in two cities, trains merchants. Since 0.0.115 it keeps growing after that: it changes what the workshops make according to prices and stocks (workshops you set by hand are left alone), buys missing materials when the treasury is full, builds a temple, towers, a second forge and a barracks, and researches the city phase. Without a noble in the city it still works, but three times slower and without researching upgrades.
- Priests that enchant wild animals and create dragons, hidden bombs, planted trees, mines you build with money.
- One "Kingdom" window: Alt+E treasury, Alt+R trade, Alt+O production, Alt+U people (Alt+P person card), Politics and Morale tabs.
- **Play from the ground** (since 0.0.113): select any of your units and press **I** (from above, over the shoulder, through their eyes). **WASD** walks, **Shift** runs while they have stamina, **click** does the right action for what is under the crosshair (attack, gather, build; Ctrl+click garrisons), **hold the right button** to look around, **R** straightens the view, **Shift+I** goes back. While you control somebody, the autopilot and the automatic jobs leave that person alone.
- **Fight from the ground** (since 0.0.114): **hold the click** on an enemy and release it for a heavy blow (up to double damage, once) or, with ranged units, an aimed shot (more accurate, up to +50% damage); **hold Space** to parry: blows from the front do 60% less damage, missiles 40% less. Both cost stamina, and the rules are the same for every player.
- **Field orders** (since 0.0.114): while you control the King, the general or another noble, keys **1-4** (or the buttons at the top) command the free soldiers nearby: **Follow me, Hold, Charge, Retreat**. Soldiers who are gathering or working stay at their job.
- Other hotkeys: Alt+N gift, Alt+J loyalty, Alt+H fire, Alt+Q/Z/M shares, Alt+I faces mode, Alt+A faces category, I close-up view.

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
