// Mod economia: finestra delle officine e delle merci (tasto Alt+O).
const ECONOMIA_NOMI_MERCI = { "pane": "Bread", "attrezzi": "Tools", "spada": "Swords", "lancia": "Spears", "scudo": "Shields", "arco": "Bows",
	"vino": "Wine", "ceramiche": "Pottery", "medicine": "Medicine", "vestiti": "Clothes", "gioielli": "Jewellery" };
// Nomi degli oggetti della finestra e dei contatori (spade, scudi e archi hanno il plurale).
const ECONOMIA_OGGETTO_MERCE = { "pane": "pane", "attrezzi": "attrezzi", "spada": "spade", "lancia": "lance", "scudo": "scudi", "arco": "archi",
	"vino": "vino", "ceramiche": "ceramiche", "medicine": "medicine", "vestiti": "vestiti", "gioielli": "gioielli" };
const ECONOMIA_NOMI_RISORSE = { "food": "cibo", "wood": "legna", "metal": "metallo", "stone": "pietra" };
const ECONOMIA_EFFETTI_MERCI = {
	"pane": "Anyone with a purse: happiness +6.",
	"attrezzi": "Civilians: work and build 15% faster.",
	"spada": "Deal more damage (from +10% to +70% by level). Worn.",
	"lancia": "Deal more melee damage (from +10% to +70% by level). Worn.",
	"scudo": "Soldiers: take less damage (from -10% to -34% by level). Worn.",
	"arco": "Archers: deal more ranged damage (from +10% to +70% by level). Worn.",
	"vino": "Bought when someone is unhappy: happiness +10 for 3 days.",
	"ceramiche": "Bought when someone is unhappy: happiness +8 for 10 days.",
	"medicine": "Bought when someone is wounded (below 60% health): heals 40% at once.",
	"vestiti": "Worn: from +4 to +16 happiness by level, for 20-40 days (bought by those with money to spare).",
	"gioielli": "Worn: from +6 to +22 happiness by level, for 40-80 days (bought by those with money to spare)."
};

if (!Engine.ConfigDB_GetValue("user", "hotkey.economia.officine"))
{
	Engine.ConfigDB_CreateValue("user", "hotkey.economia.officine", "Alt+O");
	Engine.ReloadHotkeys();
}

function economiaRicetta(ricetta)
{
	return Object.keys(ricetta).map(k => ricetta[k] + " " + ECONOMIA_NOMI_RISORSE[k]).join(" + ");
}

/** Il dettaglio per citta' di una merce, una riga per citta'. */
function economiaMerceInCitta(dati)
{
	return dati.perCitta && dati.perCitta.length ?
		"\nPer city: " + dati.perCitta.map(c => c.nome + " " + c.pezzi + (c.dettaglio ? " (" + c.dettaglio + ")" : "")).join(", ") : "\nNo city has any in storage.";
}

let g_EconomiaContatoriQuando = 0;

/** Il dettaglio dei livelli di un tipo di oggetto (spade, scudi, archi), una riga per livello. */
function economiaLivelliEquip(dati)
{
	return dati.livelli.map((l, i) => (i + 1) + ". " + l.nome + ": " + l.pezzi + " in storage, price " + l.prezzo +
		", recipe " + economiaRicetta(l.ricetta) + " (" + l.secondi + " s), " +
		(l.umore ? "happiness +" + l.umore + " for " + l.durata + " days" : "manutenzione " + l.manutenzione + " per day")).join("\n");
}

/** I contatori delle merci sotto la barra in alto, sempre al loro posto come le materie prime. */
function economiaAggiornaContatori()
{
	if (Date.now() - g_EconomiaContatoriQuando < 500)
		return;
	g_EconomiaContatoriQuando = Date.now();
	const stato = g_ViewedPlayer > 0 && Engine.GuiInterfaceCall("EconomiaMerci");
	Engine.GetGUIObjectByName("economiaFascia").hidden = !stato;
	if (!stato)
		return;
	for (const merce in ECONOMIA_NOMI_MERCI)
	{
		const dati = stato.merci[merce];
		const oggetto = ECONOMIA_OGGETTO_MERCE[merce];
		Engine.GetGUIObjectByName("economiaConta_" + oggetto).caption = "" + dati.scorta;
		Engine.GetGUIObjectByName("economiaContaSotto_" + oggetto).caption = coloredText("" + dati.prezzo, "gold");
		Engine.GetGUIObjectByName("economiaBottone_" + oggetto).tooltip =
			setStringTags(ECONOMIA_NOMI_MERCI[merce], CounterManager.ResourceTitleTags) +
			"\n" + ECONOMIA_EFFETTI_MERCI[merce] +
			"\nIn storage (total of all cities): " + dati.scorta + "   Travelling with merchants: " + dati.inViaggio +
			economiaMerceInCitta(dati) +
			(dati.equip ? "\n" + economiaLivelliEquip(dati) + "\nWorn by your men: " : "\nIn use by your men: ") + dati.inUso +
			"   Produced so far: " + dati.prodotte +
			"\nBest price in your markets (in gold" + (dati.equip ? ", level 1" : "") + "): " + dati.prezzo +
			"\nArtisans: " + stato.artigiani + ", working now: " + stato.alLavoro + ". Click: opens Trade (Alt+R). Alt+O: Production.";
	}
}

function economiaAggiornaMerci()
{
	if (Engine.GetGUIObjectByName("economiaMagazzino").hidden)
		return;
	const stato = Engine.GuiInterfaceCall("EconomiaMerci");
	const mio = !!stato && Engine.GetPlayerID() > 0;
	Engine.GetGUIObjectByName("economiaMerciSotto").caption = !stato ? "" :
		"Artisans: " + stato.artigiani + ", working now: " + stato.alLavoro;
	g_EconomiaLavoroAuto = !stato || stato.lavoroAuto;
	const lavoro = Engine.GetGUIObjectByName("economiaLavoroAuto");
	lavoro.caption = "Automatic work for idle civilians: " + (g_EconomiaLavoroAuto ? "yes" : "no");
	lavoro.enabled = mio;
	lavoro.tooltip = "If on, every 10 seconds idle civilians go to work as artisans in shops with a free place (within 220 metres).\nClick to change.";
	for (const merce in ECONOMIA_NOMI_MERCI)
	{
		const dati = stato && stato.merci[merce];
		const oggetto = ECONOMIA_OGGETTO_MERCE[merce];
		const riga = Engine.GetGUIObjectByName("economiaMerce_" + oggetto);
		const quanti = stato && stato.perMerce[merce] || 0;
		riga.caption = !dati ? "" : ECONOMIA_NOMI_MERCI[merce] + "\n" + dati.scorta + " in storage, " +
			quanti + (quanti === 1 ? " artisan" : " artisans");
		riga.tooltip = !dati ? "" : (dati.equip ? economiaLivelliEquip(dati) + "\nWorn by your men: " + dati.inUso :
			"Recipe for one piece: " + economiaRicetta(dati.ricetta) + "\nPrice: " + dati.prezzo +
			(dati.prezzo < dati.pieno ? " (full " + dati.pieno + ")" : "")) +
			"\nPieces made so far: " + dati.prodotte + economiaMerceInCitta(dati);
		const miei = Engine.GetGUIObjectByName("economiaAiMiei_" + oggetto);
		miei.caption = "For my men: " + (dati && dati.aiMiei ? "yes" : "no");
		miei.enabled = mio;
		miei.tooltip = !dati ? "" : dati.equip && dati.uso === "sempre" ?
			"If yes, your men buy it themselves, inside the border of one of your cities, from that city's storage, with their own purse: " +
			"they take the highest level available that they can afford, keeping at least 40 denarii aside. When it runs out they buy another.\n" +
			ECONOMIA_EFFETTI_MERCI[merce] : dati.equip ?
			"If yes, your men buy it themselves, inside the border of one of your cities, from that city's storage, with their own purse: " +
			"they take the highest level available that they can afford, keeping 5 days of upkeep aside.\n" +
			"Upkeep of pieces they bought themselves is paid by their purse; if it runs out, the bonus is suspended and after 5 days the piece is lost.\n" +
			"Even if it is \"no\" you can give pieces with the button in the left panel: in that case they come from storage and the treasury pays upkeep.\n" +
			ECONOMIA_EFFETTI_MERCI[merce] :
			"If yes, your men buy it, inside the border of one of your cities, from that city's storage, with their own purse: about " + dati.interno + " denarii (the price follows the city's price) " +
			(dati.riparazione ? "only once; then they pay " + dati.riparazione + " denarii of repairs every " + dati.durata + " days, without using pieces from storage" :
			"(lasts " + dati.durata + " days)") + ".\n" +
			ECONOMIA_EFFETTI_MERCI[merce] + (dati.uso === "sempre" ? "\nOnly those who keep at least 40 denarii aside afterwards buy it." :
				dati.uso ? "\nBought only when needed, and only by those who keep at least 10 denarii afterwards." : "\nOnly those who keep at least 10 denarii afterwards buy it.");
	}
	Engine.GetGUIObjectByName("economiaMerciNota").caption =
		"To produce: select some civilians and press \"Become an artisan\". You need a farmstead (bread, wine, medicine), a forge (tools and weapons), a house opened as a shop (pottery, clothes) or an open market (jewellery).\n\n" +
		"\"For my men: yes\" means they buy it themselves with their own purse. The finished piece stays in the city's storage: to sell it go to Trade (Alt+R).\n\n" +
		"Hover over a good for details.";
}

function economiaArtigiano(azione)
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-artigiano", "azione": azione, "entities": unita });
}

// Menu della bottega: il bottone Bottega mostra la scelta di cosa produrre; niente e' automatico.
var g_EconomiaMenuBottega = 0;      // l'edificio per cui il menu e' aperto (0 = chiuso)
var g_EconomiaScelteBottega = [];   // i gruppi scelti dai bottoni del menu, nell'ordine

function economiaCambiaProdotto()
{
	const edificio = g_Selection.toList();
	if (Engine.GetPlayerID() < 1 || !edificio.length)
		return;
	g_EconomiaMenuBottega = g_EconomiaMenuBottega === edificio[0] ? 0 : edificio[0];
	economiaDisponiComandi();
	const stato = GetEntityState(edificio[0]);
	if (stato)
		displaySingle(stato);
}

/** Scelta nel menu: numero del bottone (1...) oppure 0 per chiudere la bottega. */
function economiaScegliProdotto(numero)
{
	const edificio = g_Selection.toList();
	if (Engine.GetPlayerID() < 1 || !edificio.length)
		return;
	const gruppo = numero === 0 ? "chiudi" : g_EconomiaScelteBottega[numero - 1];
	if (gruppo)
		Engine.PostNetworkCommand({ "type": "economia-produce", "gruppo": gruppo, "entities": edificio });
	g_EconomiaMenuBottega = 0;
}

function economiaOrdineMerci(azione, merce, quanti)
{
	if (Engine.GetPlayerID() > 0)
		Engine.PostNetworkCommand({ "type": "economia-merci", "azione": azione, "merce": merce, "quanti": quanti });
}
