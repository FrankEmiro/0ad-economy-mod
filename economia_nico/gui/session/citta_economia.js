// Mod economia: schermata unica dell'economia (Alt+R): per ogni citta' scorte e prezzi, merci in viaggio, carichi dei mercanti.
const ECONOMIA_COLONNE = ["food", "wood", "stone", "metal", "pane", "attrezzi", "spada", "lancia", "scudo", "arco",
	"vino", "ceramiche", "medicine", "vestiti", "gioielli"];
const ECONOMIA_COLONNE_MATERIE = ["food", "wood", "stone", "metal"];

if (!Engine.ConfigDB_GetValue("user", "hotkey.economia.citta"))
{
	Engine.ConfigDB_CreateValue("user", "hotkey.economia.citta", "Alt+R");
	Engine.ReloadHotkeys();
}

var g_EconomiaCittaQuando = 0;
var g_EconomiaLavoroAuto = true;

/** Accende o spegne il lavoro automatico dei civili fermi. */
function economiaLavoroAutoCambia()
{
	if (Engine.GetPlayerID() > 0)
		Engine.PostNetworkCommand({ "type": "economia-lavoro-auto", "acceso": !g_EconomiaLavoroAuto });
}

function economiaDescriviCitta(citta)
{
	const c = citta.conta;
	return (citta.mio ? "Your city" : "City of " + g_Players[citta.padrone].name) + (citta.porto ? " (harbour)" : "") +
		(citta.guerra ? "\nAt war: enemies at the gates." : "") +
		"\nAround: people " + c.persone + " (soldiers " + c.soldati + "), buildings " + c.edifici + ", construction sites " + c.cantieri +
		"\nFields " + c.campi + ", game and fruit " + c.selvaggina + ", trees " + c.alberi +
		"\nQuarries " + c.cave + ", mines " + c.miniere +
		"\nArtisans: bread " + c.pane + ", tools " + c.attrezzi + ", weapons " + c.armi +
		(citta.mio && citta.scorte ? "\nIn storage: bread " + citta.scorte.pane + ", tools " + citta.scorte.attrezzi + ", weapons " + citta.scorte.armi : "") +
		"\nClick to go there with the camera.";
}

function economiaAggiornaCitta()
{
	if (Engine.GetGUIObjectByName("economiaPiazze").hidden || Date.now() - g_EconomiaCittaQuando < 500)
		return;
	g_EconomiaCittaQuando = Date.now();
	const stato = g_ViewedPlayer > 0 && Engine.GuiInterfaceCall("EconomiaCitta");
	const elenco = stato ? stato.citta : [];
	Engine.GetGUIObjectByName("economiaPiazzeSotto").caption = !elenco.length ?
		"No city: build a Civic Center, a market or a harbour." :
		"For each city: on top the pieces in storage, below the price in denarii (raw materials: price of 50 units). Orange: expensive, worth selling. Green: cheap, worth buying. To buy or sell click a cell." +
		(elenco.length > 6 ? " Showing 6 of " + elenco.length + "." : "");
	for (let i = 0; i < 6; ++i)
	{
		const riga = Engine.GetGUIObjectByName("economiaPiazza[" + i + "]");
		const citta = elenco[i];
		riga.hidden = !citta;
		if (!citta)
			continue;
		riga.size = { "left": 0, "top": i * 39, "right": 0, "bottom": i * 39 + 38, "rright": 100 };
		const nome = Engine.GetGUIObjectByName("economiaPiazza[" + i + "]_nome");
		nome.caption = citta.nome + (citta.mio ? "" : " (allied)") + (citta.guerra ? " - war" : "");
		nome.tooltip = economiaDescriviCitta(citta);
		nome.onPress = () => Engine.CameraMoveTo(citta.x, citta.z);
		for (const colonna of ECONOMIA_COLONNE)
		{
			economiaCollegaCella(Engine.GetGUIObjectByName("economiaPiazza[" + i + "]_b_" + colonna), citta, colonna, stato ? stato.articoli : []);
			const materia = ECONOMIA_COLONNE_MATERIE.indexOf(colonna) >= 0;
			const g = materia ? { "scorta": 0, "prezzo": citta.prezzi[colonna], "relativo": citta.relativo[colonna] } : citta.gruppi[colonna];
			const cella = Engine.GetGUIObjectByName("economiaPiazza[" + i + "]_" + colonna);
			if (!g)
			{
				cella.caption = "";
				continue;
			}
			const prezzo = "" + g.prezzo;
			const colorato = g.relativo >= 1.2 ? coloredText(prezzo, "255 160 60") : g.relativo <= 0.85 ? coloredText(prezzo, "120 220 120") : prezzo;
			const alto = materia ? " " : citta.mio ? "" + g.scorta : "-";
			cella.caption = alto + "\n" + colorato;
		}
	}
	economiaAggiornaVenditaMerci(stato, elenco);
	economiaAggiornaScambio(stato, elenco);
	const tot = stato ? stato.viaggioGruppi : {};
	for (const colonna of ECONOMIA_COLONNE)
		Engine.GetGUIObjectByName("economiaViaggioTot_" + colonna).caption = tot[colonna] ? "" + tot[colonna] : "";
	const viaggi = stato ? stato.viaggioElenco : [];
	const rotte = stato && stato.rotte;
	Engine.GetGUIObjectByName("economiaViaggi").caption =
		(viaggi.length ? viaggi.slice(0, 3).map(v => v.nome + ": " + v.quanti + " " + v.articolo + (v.verso ? " to " + v.verso : "") +
			(v.valore ? " (value " + v.valore + ")" : "")).join("\n") + (viaggi.length > 3 ? "\n... and " + (viaggi.length - 3) : "") :
			"No merchant is carrying a load now.") +
		(rotte && rotte.totale ? "\n\nAutomatic route: " + rotte.auto + " merchants out of " + rotte.totale + "." : "\n\nYou have no merchants yet.");
	const affari = stato ? stato.affari : [];
	Engine.GetGUIObjectByName("economiaAffariElenco").caption = affari.length ? affari.slice(0, 5).join("\n") : "Nobody yet.";
}


const ECONOMIA_SCAMBIO_QUANTI = [1, 5, 10, 25, 50, 100];
// Scelta fatta con un clic sulla tabella: citta' (ent), colonna, articolo (livello) e quantita'.
let g_EconomiaSel = { "ent": 0, "colonna": "", "articolo": "", "quanti": 10 };

/** Una casella della tabella e' un bottone: il clic sceglie citta' e merce per la compravendita sotto. */
function economiaCollegaCella(bottone, citta, colonna, articoli)
{
	const scelta = g_EconomiaSel.ent === citta.ent && g_EconomiaSel.colonna === colonna;
	bottone.enabled = citta.mio;
	bottone.sprite = scelta ? "color:255 220 80 90" : "color:0 0 0 0";
	bottone.tooltip = citta.mio ? "Click: choose this good in " + citta.nome + ", then Buy (spend denarii) or Sell (earn denarii)." : "";
	bottone.onPress = () => {
		const livelli = articoli.filter(a => a.gruppo === colonna || a.chiave === colonna);
		const resta = g_EconomiaSel.colonna === colonna && livelli.some(a => a.chiave === g_EconomiaSel.articolo);
		g_EconomiaSel.ent = citta.ent;
		g_EconomiaSel.colonna = colonna;
		g_EconomiaSel.articolo = resta ? g_EconomiaSel.articolo : (livelli.length ? livelli[0].chiave : colonna);
		g_EconomiaCittaQuando = 0;
		economiaAggiornaCitta();
	};
}

/** Compravendita manuale: citta', merce e livello vengono dalla tabella, la quantita' dai bottoni; i prezzi sono quelli di quella citta'. */
function economiaAggiornaScambio(stato, elenco)
{
	const compra = Engine.GetGUIObjectByName("economiaScambioCompra");
	const vendi = Engine.GetGUIObjectByName("economiaScambioVendi");
	const info = Engine.GetGUIObjectByName("economiaScambioInfo");
	const articoli = stato ? stato.articoli : [];
	const citta = elenco.find(c => c.mio && c.ent === g_EconomiaSel.ent);
	const articolo = citta ? articoli.find(a => a.chiave === g_EconomiaSel.articolo) : null;
	for (let q = 0; q < ECONOMIA_SCAMBIO_QUANTI.length; ++q)
	{
		const b = Engine.GetGUIObjectByName("economiaScambioQ" + q);
		const n = ECONOMIA_SCAMBIO_QUANTI[q];
		b.caption = "x" + n;
		economiaStileTasto(b, g_EconomiaSel.quanti === n);
		b.tooltip = "How many pieces (or units of raw material) you buy or sell.";
		b.onPress = () => { g_EconomiaSel.quanti = n; g_EconomiaCittaQuando = 0; economiaAggiornaCitta(); };
	}
	const livelli = articolo && articolo.merce ? articoli.filter(a => a.gruppo === g_EconomiaSel.colonna) : [];
	for (let l = 0; l < 4; ++l)
	{
		const b = Engine.GetGUIObjectByName("economiaScambioL" + l);
		const a = livelli.length > 1 ? livelli[l] : null;
		b.hidden = !a;
		if (!a)
			continue;
		b.caption = "Lvl " + (l + 1);
		economiaStileTasto(b, a.chiave === g_EconomiaSel.articolo);
		b.tooltip = a.nome.charAt(0).toUpperCase() + a.nome.slice(1);
		b.onPress = () => { g_EconomiaSel.articolo = a.chiave; g_EconomiaCittaQuando = 0; economiaAggiornaCitta(); };
	}
	const quanti = g_EconomiaSel.quanti;
	const pronto = !!citta && !!articolo && Engine.GetPlayerID() > 0 && g_ViewedPlayer == Engine.GetPlayerID();
	const quota = pronto ? citta.quote[articolo.chiave] : null;
	const qui = pronto ? citta.scorteArt[articolo.chiave] : 0;
	const costo = quota ? Math.ceil(quota.compra * quanti) : 0;
	const incasso = quota ? Math.floor(quota.vendi * quanti) : 0;
	compra.enabled = pronto && citta.conMercato;
	vendi.enabled = pronto && citta.conMercato && qui >= quanti;
	compra.tooltip = citta ? "Buy " + quanti + " at " + citta.nome + ": you pay about " + costo + " denarii (the price rises a little).\nEvery purchase raises that city's price, every sale lowers it." : "";
	vendi.tooltip = citta ? "Sell " + quanti + " at " + citta.nome + ": you earn about " + incasso + " denarii (the price drops a little). You have " + qui + " there." : "";
	info.caption = !elenco.some(c => c.mio) ? "You do not have a city of your own yet." :
		!citta || !articolo ? "Click a cell of the table (one of your cities and a good): then choose the quantity and press Buy or Sell." :
		!citta.conMercato ? citta.nome + ": to buy and sell here you need a market (or a harbour) inside the city." :
		citta.nome + " - " + articolo.nome + ": you buy at " + (Math.round(quota.compra * 100) / 100) + " each, you sell at " + (Math.round(quota.vendi * 100) / 100) +
		" each. You have " + qui + (ECONOMIA_COLONNE_MATERIE.indexOf(articolo.chiave) >= 0 ? " in stock" : " in the city's storage") +
		". " + quanti + " pieces: you spend about " + costo + " or earn about " + incasso + " denarii.";
	const comando = azione => () => Engine.PostNetworkCommand({ "type": "economia-scambio", "citta": citta.ent,
		"azione": azione, "articolo": articolo.chiave, "quanti": g_EconomiaSel.quanti });
	compra.onPress = comando("compra");
	vendi.onPress = comando("vendi");
}

// Vendita automatica delle merci: una casella per merce (1 = si vende per prima, 2, 3, no = mai).
const ECONOMIA_AUTO_RISERVE_VISTA = [0, 3, 5, 10, 20];
const ECONOMIA_AUTO_SPIEGA = ["Never: it stays in storage.", "Priority 1: sold first.", "Priority 2: sold after goods marked 1.", "Priority 3: sold last."];

function economiaOrdineVenditaMerci(azione, gruppo, valore)
{
	if (Engine.GetPlayerID() > 0)
		Engine.PostNetworkCommand({ "type": "economia-vendita-merci", "azione": azione, "gruppo": gruppo, "valore": valore });
	g_EconomiaCittaQuando = 0;
}

function economiaAggiornaVenditaMerci(stato, elenco)
{
	const auto = stato ? stato.venditaMerci : null;
	const mio = !!auto && Engine.GetPlayerID() > 0 && g_ViewedPlayer == Engine.GetPlayerID();
	const acceso = Engine.GetGUIObjectByName("economiaAutoMerci");
	acceso.caption = "Auto-sell: " + (auto && auto.attiva ? "yes" : "no");
	economiaStileTasto(acceso, !!auto && auto.attiva);
	acceso.enabled = mio;
	acceso.tooltip = "If yes, every 10 seconds each of your cities with a market sells up to 3 surplus items from its storage.\n" +
		"The numbers on the right say what to sell first. If the price has dropped too far, it waits for it to recover.\nIt never resells what you bought in the last 3 days. Click to change.";
	acceso.onPress = () => economiaOrdineVenditaMerci("attiva", "", !auto.attiva);
	for (const colonna of ECONOMIA_COLONNE)
	{
		const b = Engine.GetGUIObjectByName("economiaAutoP_" + colonna);
		const p = auto ? auto.priorita[colonna] : 0;
		b.caption = p ? "" + p : "no";
		economiaStileTasto(b, !!auto && auto.attiva && p > 0);
		b.enabled = mio && auto.attiva;
		b.tooltip = ECONOMIA_AUTO_SPIEGA[p] +
			(ECONOMIA_COLONNE_MATERIE.indexOf(colonna) >= 0 ? "\nRaw material: sold in lots of 50, always keeping at least 500." : "") +
			"\nClick to change: 1, 2, 3, no.";
		b.onPress = () => economiaOrdineVenditaMerci("priorita", colonna, (p + 1) % 4);
	}
	const riserva = Engine.GetGUIObjectByName("economiaAutoRiserva");
	const tiene = auto ? auto.riserva : 0;
	riserva.caption = "Keep for my men: " + tiene;
	riserva.enabled = mio && auto.attiva;
	riserva.tooltip = "How many items of each good stay in every city for your men and merchants (all levels count together).\nClick to change: 0, 3, 5, 10, 20.";
	riserva.onPress = () => economiaOrdineVenditaMerci("riserva", "",
		ECONOMIA_AUTO_RISERVE_VISTA[(ECONOMIA_AUTO_RISERVE_VISTA.indexOf(tiene) + 1) % ECONOMIA_AUTO_RISERVE_VISTA.length]);
	Engine.GetGUIObjectByName("economiaAutoInfo").caption = !auto ? "" :
		!auto.attiva ? "Off: goods stay in storage until you or the merchants sell them." :
		!elenco.some(c => c.conMercato) ? "Automatic selling needs your own market (or dock) in one of your cities." :
		"Sold automatically: today " + auto.oggi.pezzi + " items for " + auto.oggi.denari + " denarii, yesterday " + auto.ieri.pezzi + " for " + auto.ieri.denari + ".";
}
