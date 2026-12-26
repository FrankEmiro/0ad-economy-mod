// Mod economia: finestra con il registro della cassa (tasto Alt+E o clic sulla moneta in alto).
const ECONOMIA_TASSE = [0, 0.1, 0.25, 0.4];

const ECONOMIA_VOCI = [
	["Balance at start of day", "inizio", 1],
	["+ food and wood sold to units", "scorte", 1],
	["+ taxes", "tasse", 1],
	["+ market sales", "vendite", 1],
	["+ shares sold", "quote", 1],
	["+ extra from market stalls", "banco", 1],
	["+ extra from notables", "notabili", 1],
	["+ loot put in the treasury", "bottino", 1],
	["+ titles and slaves sold", "titoli", 1],
	["+ workshop goods sold", "merci", 1],
	["+ merchant sales", "commercio", 1],
	["+ denarii taken from men", "prelievi", 1],
	["+ extra from the treasurer", "cariche", 1],
	["- wages", "paghe", -1],
	["- money for new units", "nuove", -1],
	["- market purchases", "acquisti", -1],
	["- income from shares", "rendite", -1],
	["- piecework and trip bonuses", "cottimo", -1],
	["- mercenary hiring", "mercenari", -1],
	["- Civic Center recruits", "reclute", -1],
	["- bribery", "corruzione", -1],
	["- gifts to men and swords", "doni", -1],
	["- harvest of subjects, to lords", "sudditi", -1],
	["- merchant purchases", "carico", -1],
	["- stolen by the treasurer", "ruberie", -1],
	["+/- other", "altro", 1],
	["Balance (now / end of day)", "fine", 1],
	["Spent outside (not from the treasury)", "fuori", 1],
	["Extra food (fields, subjects)", "ciboExtra", 1],
	["Extra materials", "materialiExtra", 1],
	["Loot taken from enemies", "bottinoNemico", 1]
];

// Gli avvisi del mod si vedono solo sullo schermo del giocatore a cui sono rivolti.
g_NotificationsTypes.economia = (notification, player) =>
{
	if (player === Engine.GetPlayerID())
		g_NotificationsTypes.aichat(notification, player);
};

if (!Engine.ConfigDB_GetValue("user", "hotkey.economia.registro"))
{
	Engine.ConfigDB_CreateValue("user", "hotkey.economia.registro", "Alt+E");
	Engine.ReloadHotkeys();
}

const ECONOMIA_GRUPPI_TASSA = [
	["lavoratori", "Workers", "Civilians and artisans"],
	["mercanti", "Merchants", "Those who make trade trips"],
	["guerrieri", "Warriors", "Soldiers, heroes, siege and ships"]];

function economiaScegliTassa(gruppo, indice)
{
	if (Engine.GetPlayerID() > 0)
		Engine.PostNetworkCommand({ "type": "economia-tassa", "gruppo": ECONOMIA_GRUPPI_TASSA[gruppo][0], "aliquota": ECONOMIA_TASSE[indice] });
}

function economiaCambiaVendita()
{
	const cassa = GetSimState().players[g_ViewedPlayer]?.economiaCassa;
	if (cassa && Engine.GetPlayerID() > 0)
		Engine.PostNetworkCommand({ "type": "economia-vendita", "attiva": !cassa.vendita });
}

/** Una colonna del registro. Le entrate sono verdi e le uscite rosse. */
function economiaColonna(titolo, giornata, voci)
{
	const righe = voci.map(([, voce, segno]) =>
	{
		if (!giornata)
			return "-";
		const valore = Math.round(giornata[voce]) * segno || 0;
		if (voce === "inizio" || voce === "fine" || !valore)
			return "" + valore;
		return coloredText((valore > 0 ? "+" : "") + valore, valore > 0 ? "159 217 122" : "238 141 107");
	});
	return [titolo, ...righe].join("\n");
}

function economiaAggiornaRegistro()
{
	if (Engine.GetGUIObjectByName("economiaRegistro").hidden)
		return;
	const giocatore = GetSimState().players[g_ViewedPlayer];
	const cassa = giocatore && giocatore.economiaCassa;

	// Si vedono solo le voci diverse da zero (il saldo c'e' sempre).
	const conta = (giornata, voce) => !!giornata && !!Math.round(giornata[voce] || 0);
	const voci = ECONOMIA_VOCI.filter(([, voce]) => voce === "inizio" || voce === "fine" ||
		cassa && (conta(cassa.oggi, voce) || conta(cassa.ieri, voce)));
	Engine.GetGUIObjectByName("economiaVoci").caption = [" ", ...voci.map(v => v[0].replace(/^(\+\/-|\+|-) /, "").replace(/^./, c => c.toUpperCase()))].join("\n");
	Engine.GetGUIObjectByName("economiaOggi").caption = economiaColonna("Today", cassa && cassa.oggi, voci);
	Engine.GetGUIObjectByName("economiaIeri").caption = economiaColonna("Yesterday", cassa && cassa.ieri, voci);
	const calo = cassa && cassa.ieri ? Math.round(cassa.ieri.inizio - cassa.ieri.fine) : 0;
	Engine.GetGUIObjectByName("economiaNota").caption = !cassa ? "No ledger for this player." :
		calo > 0 ? "Yesterday the treasury dropped by " + calo + "." : "One day lasts one minute of game time.";

	const vendita = Engine.GetGUIObjectByName("economiaVendita");
	vendita.caption = "Automatic selling: " + (cassa && cassa.vendita ? "on" : "off");
	vendita.enabled = !!cassa && Engine.GetPlayerID() === g_ViewedPlayer;
	vendita.tooltip = "With the treasury below 300 denarii the market sells by itself, in lots of 100,\n" +
		"the most plentiful resource, never going below 500. Needs a market.\n" +
		"Workshop goods have their own automatic selling in Trade (Alt+R).";

	ECONOMIA_GRUPPI_TASSA.forEach(([gruppo, , spiega], g) =>
		ECONOMIA_TASSE.forEach((aliquota, i) =>
		{
			const bottone = Engine.GetGUIObjectByName("economiaTassa" + g + "_" + i);
			const scelta = !!cassa && cassa.aliquote[gruppo] === aliquota;
			const testo = Math.round(aliquota * 100) + "%";
			bottone.caption = testo;
			economiaStileTasto(bottone, scelta);
			bottone.enabled = !!cassa && Engine.GetPlayerID() === g_ViewedPlayer;
			bottone.tooltip = spiega + ".\nIt is added to the price of food and wood bought by units, and subtracted from income.\n" +
				"At normal price, from 25% up men no longer save, and at 40% they get poorer.";
		}));
}

for (const [nome, tasto] of [["investi", "Alt+Q"], ["magazzino", "Alt+Z"], ["mercato", "Alt+M"]])
	if (!Engine.ConfigDB_GetValue("user", "hotkey.economia." + nome))
	{
		Engine.ConfigDB_CreateValue("user", "hotkey.economia." + nome, tasto);
		Engine.ReloadHotkeys();
	}

function economiaInvesti(tipo)
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-investi", "tipo": tipo, "entities": unita });
}

function economiaCambiaMestiere(ruolo)
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-mestiere", "ruolo": ruolo, "entities": unita });
}

function economiaArruola(tipo)
{
	const edificio = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && edificio.length)
		Engine.PostNetworkCommand({ "type": "economia-arruola", "tipo": tipo, "entities": edificio });
}

function economiaCorrompi()
{
	const scelti = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && scelti.length)
		Engine.PostNetworkCommand({ "type": "economia-corrompi", "target": scelti[0] });
}

if (!Engine.ConfigDB_GetValue("user", "hotkey.economia.dono"))
{
	Engine.ConfigDB_CreateValue("user", "hotkey.economia.dono", "Alt+N");
	Engine.ReloadHotkeys();
}

function economiaDona()
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-dona", "entities": unita });
}

function economiaSuddito(azione)
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-suddito", "entities": unita, "azione": azione });
}

if (!Engine.ConfigDB_GetValue("user", "hotkey.economia.suddito"))
{
	Engine.ConfigDB_CreateValue("user", "hotkey.economia.suddito", "Alt+J");
	Engine.ReloadHotkeys();
}

function economiaAdottaCentro()
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-adotta-centro", "entities": unita });
}

function economiaRichiama()
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-richiama", "entities": unita });
}

/** Seleziona un gruppo di sudditi del nobile (guardie o schiavi) elencati nei dati della sua scheda. */
function economiaSceglieSudditi(chiave, nome)
{
	// Con piu' nobili scelti si uniscono i loro uomini.
	const elenco = [];
	for (const ent of g_Selection.toList())
	{
		const stato = GetEntityState(ent);
		const lista = stato && stato.economia && stato.economia.sudditi && stato.economia.sudditi[chiave];
		if (lista)
			elenco.push(...lista);
	}
	if (!elenco.length)
		return;
	g_Selection.reset();
	g_Selection.addList(elenco);
}

function economiaCompraTitolo()
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-titolo", "entities": unita });
}

/** Il Re nomina nobile il notabile scelto, senza prezzo. */
function economiaNomina()
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-nomina", "entities": unita });
}

/** Comandi del Re: "convoca" i nobili, chiede il "tributo". */
function economiaRe(azione)
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-re", "azione": azione, "entities": unita });
}

/** Comando "Appiccia fuoco" delle unita' scelte (bottone sul ritratto o Alt+H): poi si clicca sul terreno. */
var g_EconomiaFuocoPronto = false;

function economiaAppiccaFuoco()
{
	if (Engine.GetPlayerID() < 1 || !g_Selection.toList().some(e => GetEntityState(e)?.unitAI))
		return;
	g_EconomiaFuocoPronto = !g_EconomiaFuocoPronto;
	g_EconomiaBombaPronta = false;
	g_EconomiaAlberoPronto = false;
	g_EconomiaIncantaPronto = false;
	economiaFuocoAvviso();
}

function economiaFuocoAvviso()
{
	const b = Engine.GetGUIObjectByName("economiaFuocoBottone_scelto");
	if (b)
		b.hidden = !g_EconomiaFuocoPronto;
	if (g_EconomiaFuocoPronto)
		Engine.SetCursor("action-attack");
}

// Bomba nascosta: bottone Bomba, poi clic sinistro sul terreno; destro o Esc annulla.
var g_EconomiaBombaPronta = false;

function economiaPiazzaBomba()
{
	if (Engine.GetPlayerID() < 1 || !g_Selection.toList().some(e => GetEntityState(e)?.unitAI))
		return;
	g_EconomiaBombaPronta = !g_EconomiaBombaPronta;
	g_EconomiaFuocoPronto = false;
	g_EconomiaAlberoPronto = false;
	g_EconomiaIncantaPronto = false;
	economiaFuocoAvviso();
	const b = Engine.GetGUIObjectByName("economiaBomba_scelto");
	if (b)
		b.hidden = !g_EconomiaBombaPronta;
	if (g_EconomiaBombaPronta)
		Engine.SetCursor("action-attack");
}

function economiaEsplodiBombe()
{
	if (Engine.GetPlayerID() > 0)
		Engine.PostNetworkCommand({ "type": "economia-bomba-esplodi", "entities": [] });
}

// Il clic sinistro successivo sul terreno manda le unita' scelte ad appiccare il fuoco; destro o Esc annulla.
var g_EconomiaAlberoPronto = false;

function economiaPiantaAlbero()
{
	if (Engine.GetPlayerID() < 1 || !g_Selection.toList().some(e => GetEntityState(e)?.economia?.puoPiantare))
		return;
	g_EconomiaAlberoPronto = !g_EconomiaAlberoPronto;
	g_EconomiaIncantaPronto = false;
	g_EconomiaFuocoPronto = false;
	economiaFuocoAvviso();
	const b = Engine.GetGUIObjectByName("economiaAlberoBottone_scelto");
	if (b)
		b.hidden = !g_EconomiaAlberoPronto;
	if (g_EconomiaAlberoPronto)
		Engine.SetCursor("action-gather-tree");
}

var g_EconomiaIncantaPronto = false;
const economiaPreti = () => g_Selection.toList().filter(e => GetEntityState(e)?.identity?.classes?.includes("Healer"));

function economiaIncanta()
{
	if (Engine.GetPlayerID() < 1 || !economiaPreti().length)
		return;
	g_EconomiaIncantaPronto = !g_EconomiaIncantaPronto;
	g_EconomiaAlberoPronto = false;
	g_EconomiaFuocoPronto = false;
	economiaFuocoAvviso();
	const b = Engine.GetGUIObjectByName("economiaIncantaBottone_scelto");
	if (b)
		b.hidden = !g_EconomiaIncantaPronto;
	if (g_EconomiaIncantaPronto)
		Engine.SetCursor("action-heal");
}

// Armate: il bottone sul centro civico, poi un clic sinistro sul terreno manda i soldati della citta' in quel punto; destro o Esc annulla.
var g_EconomiaArmatePronto = false;

function economiaArmate()
{
	if (Engine.GetPlayerID() < 1)
		return;
	g_EconomiaArmatePronto = !g_EconomiaArmatePronto;
	g_EconomiaFuocoPronto = false;
	g_EconomiaBombaPronta = false;
	g_EconomiaAlberoPronto = false;
	g_EconomiaIncantaPronto = false;
	economiaFuocoAvviso();
	const b = Engine.GetGUIObjectByName("economiaArmate_scelto");
	if (b)
		b.hidden = !g_EconomiaArmatePronto;
	if (g_EconomiaArmatePronto)
		Engine.SetCursor("action-attack");
}

function economiaArmateRichiama()
{
	const centri = g_Selection.toList().filter(e => GetEntityState(e)?.economiaPilota);
	if (Engine.GetPlayerID() > 0 && centri.length)
		Engine.PostNetworkCommand({ "type": "economia-armate", "azione": "richiama", "entities": centri });
}

var economiaVecchioInput = handleInputAfterGui;
handleInputAfterGui = function(ev)
{
	if (g_EconomiaArmatePronto && (ev.type == "mousebuttondown" || ev.type == "hotkeypress" && ev.hotkey == "cancel"))
	{
		g_EconomiaArmatePronto = false;
		const b = Engine.GetGUIObjectByName("economiaArmate_scelto");
		if (b)
			b.hidden = true;
		if (ev.type == "mousebuttondown" && ev.button == SDL_BUTTON_LEFT)
		{
			const punto = Engine.GetTerrainAtScreenPoint(ev.x, ev.y);
			const centri = g_Selection.toList().filter(e => GetEntityState(e)?.economiaPilota);
			if (punto && centri.length)
				Engine.PostNetworkCommand({ "type": "economia-armate", "azione": "marcia", "entities": centri, "x": punto.x, "z": punto.z });
		}
		return true;
	}
	// Incantesimo: il clic sinistro su un animale selvatico manda il prete a incantarlo; destro o Esc annulla.
	if (g_EconomiaIncantaPronto && (ev.type == "mousebuttondown" || ev.type == "hotkeypress" && ev.hotkey == "cancel"))
	{
		g_EconomiaIncantaPronto = false;
		const b = Engine.GetGUIObjectByName("economiaIncantaBottone_scelto");
		if (b)
			b.hidden = true;
		if (ev.type == "mousebuttondown" && ev.button == SDL_BUTTON_LEFT)
		{
			const bersaglio = Engine.PickEntityAtPoint(ev.x, ev.y);
			const stato = bersaglio !== INVALID_ENTITY ? GetEntityState(bersaglio) : null;
			const preti = economiaPreti();
			if (stato && stato.player === 0 && stato.identity && stato.identity.classes.includes("Animal") && preti.length)
				Engine.PostNetworkCommand({ "type": "economia-incanta", "entities": preti, "target": bersaglio });
		}
		return true;
	}
	if (g_EconomiaAlberoPronto && (ev.type == "mousebuttondown" || ev.type == "hotkeypress" && ev.hotkey == "cancel"))
	{
		// Con Maiusc premuto si resta in modalita' piantagione e i punti si mettono in coda.
		const coda = ev.type == "mousebuttondown" && ev.button == SDL_BUTTON_LEFT && Engine.HotkeyIsPressed("session.queue");
		if (!coda)
		{
			g_EconomiaAlberoPronto = false;
			const b = Engine.GetGUIObjectByName("economiaAlberoBottone_scelto");
			if (b)
				b.hidden = true;
		}
		else
			Engine.SetCursor("action-gather-tree");
		if (ev.type == "mousebuttondown" && ev.button == SDL_BUTTON_LEFT)
		{
			const punto = Engine.GetTerrainAtScreenPoint(ev.x, ev.y);
			const unita = g_Selection.toList().filter(e => GetEntityState(e)?.economia?.puoPiantare);
			if (punto && unita.length)
				Engine.PostNetworkCommand({ "type": "economia-pianta", "entities": unita, "x": punto.x, "z": punto.z, "coda": Engine.HotkeyIsPressed("session.queue") });
		}
		return true;
	}
	if (g_EconomiaBombaPronta && (ev.type == "mousebuttondown" || ev.type == "hotkeypress" && ev.hotkey == "cancel"))
	{
		g_EconomiaBombaPronta = false;
		const b = Engine.GetGUIObjectByName("economiaBomba_scelto");
		if (b)
			b.hidden = true;
		if (ev.type == "mousebuttondown" && ev.button == SDL_BUTTON_LEFT)
		{
			const punto = Engine.GetTerrainAtScreenPoint(ev.x, ev.y);
			const unita = g_Selection.toList().filter(e => GetEntityState(e)?.unitAI);
			if (punto && unita.length)
				Engine.PostNetworkCommand({ "type": "economia-bomba", "entities": unita, "x": punto.x, "z": punto.z });
		}
		return true;
	}
	if (g_EconomiaFuocoPronto && (ev.type == "mousebuttondown" || ev.type == "hotkeypress" && ev.hotkey == "cancel"))
	{
		g_EconomiaFuocoPronto = false;
		economiaFuocoAvviso();
		if (ev.type == "mousebuttondown" && ev.button == SDL_BUTTON_LEFT)
		{
			const punto = Engine.GetTerrainAtScreenPoint(ev.x, ev.y);
			const unita = g_Selection.toList().filter(e => GetEntityState(e)?.unitAI);
			if (punto && unita.length)
				Engine.PostNetworkCommand({ "type": "economia-appicca", "entities": unita, "x": punto.x, "z": punto.z });
		}
		return true;
	}
	return economiaVecchioInput(ev);
};

if (!Engine.ConfigDB_GetValue("user", "hotkey.economia.fuoco"))
{
	Engine.ConfigDB_CreateValue("user", "hotkey.economia.fuoco", "Alt+H");
	Engine.ReloadHotkeys();
}

/** Spada, scudo o arco: clic sinistro sale di livello, clic destro scende. Vale per tutte le unita' scelte. */
function economiaOrdineSpada(verso, tipo)
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-spada", "verso": verso, "tipo": tipo || "spada", "entities": unita });
}

/** Preleva ("togli") o prende tutta la borsa ("tutto") dalle persone scelte. */
function economiaOrdineSelezione(ordine)
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-persona", "ordine": ordine, "entities": unita });
}

function economiaDrago(modelloGioco)
{
	const preti = economiaPreti();
	if (Engine.GetPlayerID() < 1 || !preti.length)
		return;
	Engine.PostNetworkCommand({ "type": "economia-drago", "entities": preti, "modelloGioco": !!modelloGioco });
}

/** Bottoni Vola / Cammina: per i draghi scelti e per i preti scelti (valgono per i loro draghi). */
function economiaDragoModo(vola)
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-drago-modo", "vola": vola, "entities": unita });
}

/** Pilota automatico: accende o spegne per i centri civici scelti (se tutti sono accesi, spegne). */
function economiaPilotaCambia()
{
	const scelti = g_Selection.toList();
	if (Engine.GetPlayerID() < 1 || !scelti.length)
		return;
	const centri = scelti.map(e => GetEntityState(e)).filter(s => s && s.economiaPilota);
	const spegni = centri.length > 0 && centri.every(s => s.economiaPilota.acceso);
	Engine.PostNetworkCommand({ "type": "economia-pilota", "azione": spegni ? "off" : "on", "entities": scelti });
}

/** Limiti del pilota: "lav" o "guer", segno + o - (un passo di 10). */
function economiaPilotaLimite(chi, segno)
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-pilota", "azione": chi, "delta": 10 * segno, "entities": unita });
}

/** Strategia del pilota: cambia il preset (Equilibrata, Guerra, Mercato, Risorse, Auto). */
function economiaPilotaPreset()
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-pilota", "azione": "preset", "entities": unita });
}

/** Strategia del pilota: una priorita' ("mil", "com", "mat" o "cib") sale o scende di 1 (0-5). */
function economiaPilotaPeso(chi, segno)
{
	const unita = g_Selection.toList();
	if (Engine.GetPlayerID() > 0 && unita.length)
		Engine.PostNetworkCommand({ "type": "economia-pilota", "azione": "peso_" + chi, "delta": segno, "entities": unita });
}
