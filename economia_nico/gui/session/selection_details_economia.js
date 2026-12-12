// Mod economia: nel pannello dell'unita' selezionata mostra la borsa sotto la salute.
const ECONOMIA_BOTTONI = [
	["campo", "Field", "the nearest field yields 10% more food.", "Alt+Q"],
	["magazzino", "Storeh.", "the nearest storehouse yields 5% more wood, stone and metal.", "Alt+Z"],
	["mercato", "Market", "your market sales yield 5% more denarii.", "Alt+M"]
];

var g_EconomiaNobiltaVista = "";
var g_EconomiaAzioneSuddito = "giura";
var g_EconomiaAzioneArtigiano = "lavora";
const ECONOMIA_SPIEGA_ARTIGIANO = "Goes to the nearest shop with a free place: farmstead, forge, or a house and market opened as a shop.\n" +
	"Produces one piece every 30 seconds while standing there, and receives 3 denarii per piece.\n" +
	"If you give another order they stop producing until they are standing next to the workshop again.\n" +
	"Alt+O: goods storage.";

function economiaArtigianoBottone()
{
	economiaArtigiano(g_EconomiaAzioneArtigiano);
}

function economiaSudditoBottone()
{
	economiaSuddito(g_EconomiaAzioneSuddito);
}

var economia_displaySingle = displaySingle;
displaySingle = function(entState)
{
	economia_displaySingle(entState);

	const sezione = Engine.GetGUIObjectByName("purseSection");
	const dati = entState.economia;
	sezione.hidden = !dati;
	Engine.GetGUIObjectByName("economiaCaricoInfo").hidden = true;

	const edificio = Engine.GetGUIObjectByName("economiaQuoteCampo");
	edificio.hidden = !entState.economiaEdificio;
	if (entState.economiaEdificio)
		edificio.caption = "Shares sold: " + entState.economiaEdificio.vendute + " of " + entState.economiaEdificio.massimo;

	ECONOMIA_BOTTONI.forEach(([tipo, scritta, spiegazione, tasto]) =>
	{
		const bottone = Engine.GetGUIObjectByName("economiaInvesti_" + tipo);
		bottone.hidden = !dati || dati.schiavo || entState.player !== Engine.GetPlayerID();
		if (!dati)
			return;
		const prezzo = dati.prezziQuote[tipo];
		bottone.caption = scritta + " " + prezzo;
		bottone.enabled = dati.borsa >= prezzo;
		bottone.tooltip = "Invest " + prezzo + " denarii: " + spiegazione + "\n" +
			"This unit receives half the value of the surplus.\n" +
			"Hotkey " + tasto + ": all selected units.";
	});
	const mio = entState.player === Engine.GetPlayerID();
	for (const [tipo, scritta] of [["piedi", "Mercenary on foot"], ["cavallo", "Mounted"]])
	{
		const bottone = Engine.GetGUIObjectByName("economiaArruola_" + tipo);
		bottone.hidden = !mio || !entState.economiaArruolo || entState.economiaRecluta;
		if (bottone.hidden)
			continue;
		bottone.caption = (tipo === "piedi" ? "Merc. " : "Horse ") + entState.economiaArruolo[tipo];
		bottone.tooltip = scritta + ": hired at once for " + entState.economiaArruolo[tipo] + " denarii.\n" +
			"Asks double pay; without pay they do not obey and after three days they leave.";
	}
	Engine.GetGUIObjectByName("economiaReclutaApri").hidden = !mio || !entState.economiaRecluta;
	const corrompi = Engine.GetGUIObjectByName("economiaCorrompi");
	corrompi.hidden = !entState.economiaCorruzione;
	if (entState.economiaCorruzione)
	{
		corrompi.caption = "Bribe (" + entState.economiaCorruzione + " denarii)";
		corrompi.tooltip = "Succeeds 3 times out of 4: the soldier switches to your side.\n" +
			"If it fails you lose a quarter of the sum. One attempt per minute.\nA wounded soldier costs less.";
	}

	const miei = !!dati && entState.player === Engine.GetPlayerID();
	const mostra = (nome, visibile, scritta, spiegazione) =>
	{
		const bottone = Engine.GetGUIObjectByName("economiaMestiere_" + nome);
		bottone.hidden = !visibile;
		bottone.caption = scritta;
		bottone.tooltip = spiegazione;
	};
	mostra("mercante", miei && dati.puoMercante, "Become a merchant",
		"Authorise: becomes a trading unit, with its own purse and shares.\n" +
		"Receives 10% of what it earns on every trip.");
	mostra("torna", miei && !!dati.carriera, "Go back",
		dati && dati.nobile ? "Goes back to their previous trade and loses the noble title, with no refund." : "Goes back to their previous trade.");
	mostra("notabile", miei && dati.puoNotabile, "Appoint notable",
		"Authorise: stops working the fields but can always fight, and each notable brings 20% more tax into the treasury (at most 5 count).");

	const faccia = Engine.GetGUIObjectByName("economiaFaccia");
	faccia.hidden = !dati || dati.umore === null;
	if (!faccia.hidden)
	{
		faccia.sprite = "stretched:session/icons/contentezza_" + dati.umoreChiave + ".png";
		faccia.tooltip = economiaTestoUmore(dati);
	}

	// Se la persona diventa o smette di essere nobile, l'elenco delle costruzioni va rifatto.
	const nobilta = entState.id + (dati && dati.nobile ? " noble" : "");
	if (nobilta !== g_EconomiaNobiltaVista)
	{
		g_EconomiaNobiltaVista = nobilta;
		g_allBuildableEntities = undefined;
	}
	const titolo = Engine.GetGUIObjectByName("economiaTitolo");
	titolo.hidden = !miei || !dati.aspiraTitolo;
	if (!titolo.hidden)
	{
		titolo.caption = "Title " + dati.titoloPrezzo;
		titolo.enabled = dati.puoTitolo;
		titolo.tooltip = "Buy the noble title: " + dati.titoloPrezzo + " denarii from their purse to the treasury.\n" +
			"Needs a fortune of " + dati.titoloPatrimonio + " (ora " + dati.patrimonio + ", in purse " + dati.borsa + ").\n" +
			"A noble can found new city centres.";
	}
	// Il Re: nomina i notabili (gratis), convoca i nobili, chiede il tributo.
	const nomina = Engine.GetGUIObjectByName("economiaNomina");
	nomina.hidden = !miei || !dati.aspiraTitolo || !dati.reVivo || dati.re;
	if (!nomina.hidden)
		nomina.tooltip = "The King makes them a noble, at no price: they can found centres, fortresses and villas.";
	const convoca = Engine.GetGUIObjectByName("economiaRe_convoca");
	const tributo = Engine.GetGUIObjectByName("economiaRe_tributo");
	convoca.hidden = tributo.hidden = !miei || !dati.re;
	if (!convoca.hidden)
	{
		convoca.tooltip = "Summon: all other nobles come to the King (their guards follow them).";
		tributo.enabled = !dati.reTributo;
		tributo.tooltip = "Tribute: each noble pays a quarter of their purse into the treasury and loses 10 happiness points.\n" +
			(dati.reTributo ? "Can be demanded in " + dati.reTributo + " days." : "Can be demanded every 2 days.") +
			"\nThe King's purse is the treasury. If he falls he returns after 3 days for " + dati.reCosto + " denarii.";
	}
	const dono = Engine.GetGUIObjectByName("economiaDono");
	dono.hidden = !miei || dati.umore === null || dati.schiavo || dati.re;
	if (!dono.hidden)
	{
		dono.caption = "Give " + dati.dono + " denarii";
		dono.tooltip = "From the treasury to their purse. Happiness rises by 10, once a day.\n" +
			"Hotkey Alt+N: gives to all selected people.";
	}

	const suddito = Engine.GetGUIObjectByName("economiaSuddito");
	suddito.hidden = !miei || !dati.legame && !dati.puoLegame;
	if (!suddito.hidden)
	{
		g_EconomiaAzioneSuddito = dati.legame ? "lascia" : "giura";
		const guardia = (dati.legame || dati.puoLegame) === "guardia";
		suddito.caption = dati.schiavo ? "Free the slave" : dati.legame ? "Leave " + dati.signoreNome : guardia ? "Stand guard" : "Ask for protection";
		suddito.tooltip = dati.schiavo ? "Becomes a free civilian, paid by the treasury. Happiness +20." : (dati.legame ? "Now " + (guardia ? "guard of " : "subject of ") + dati.signoreNome + ". Press to break the bond." :
			guardia ? "Swears loyalty to the nearest noble: escorts and defends them.\nPay comes from the noble's purse, not the treasury." :
			"The nearest noble becomes their lord.\nDelivers 20% more goods; their value goes to the lord.\nIf the lord has no guards for 3 days, they leave.") +
			"\nHotkey Alt+J: all selected people.";
	}
	const compra = Engine.GetGUIObjectByName("economiaSchiavo");
	compra.hidden = !miei || !dati.nobile;
	if (!compra.hidden)
	{
		compra.caption = "Slave " + dati.schiavoPrezzo;
		compra.enabled = dati.puoSchiavo;
		compra.tooltip = "Buy a slave: " + dati.schiavoPrezzo + " denarii from the noble's purse to the treasury.\n" +
			"The noble buys their own food and wood (keeping 20 denarii for themselves) and gets half the value of what they deliver.\n" +
			"Needs a free place among the subjects. If hungry they run away; two hungry ones rebel together.";
	}
	const sudditi = Engine.GetGUIObjectByName("economiaSudditi");
	sudditi.hidden = !miei || !dati.sudditi;
	if (!sudditi.hidden)
	{
		sudditi.caption = "Guards " + dati.sudditi.guardie + ", free " + dati.sudditi.liberi + ", slaves " + dati.sudditi.schiavi;
		sudditi.tooltip = "Select soldiers or civilians and press Alt+J to give them to a noble.\n" +
			"Pays half the guards' salary (keeps 20 denarii for themselves).\n" +
			"If left unhappy they rebel with the guards.\n" +
			"Subjects at most " + dati.sudditi.massimo + ". Estates: " + dati.feudi + " (fortresses " + dati.fortezze + ", villas " + dati.ville + ").";
	}

	// Scheda sempre a portata di clic, e i comandi del nobile sui suoi uomini.
	Engine.GetGUIObjectByName("economiaSchedaBottone").hidden = !dati || dati.umore === null;
	const preleva = Engine.GetGUIObjectByName("economiaPrelevaBottone");
	const prelevaTutto = Engine.GetGUIObjectByName("economiaPrelevaTutto");
	preleva.hidden = prelevaTutto.hidden = !miei || !dati.borsa || dati.re;
	if (miei && dati.borsa)
	{
		const perdita = n => "From their pouch to the treasury. Loses 1 happiness point per 2 denarii (now " + n + " denarii: -" + Math.ceil(n / 2) + ").";
		const passo = Math.min(dati.passaggio, dati.borsa);
		preleva.caption = "Withdraw";
		preleva.tooltip = "Withdraw " + passo + " denarii. " + perdita(passo);
		prelevaTutto.caption = "All " + dati.borsa;
		prelevaTutto.tooltip = "Withdraw all. " + perdita(dati.borsa);
	}
	const fuoco = Engine.GetGUIObjectByName("economiaFuocoBottone");
	fuoco.hidden = !mio || !entState.unitAI;
	fuoco.caption = g_EconomiaFuocoPronto ? "Click the spot" : "Fire";
	fuoco.tooltip = "Set fire (Alt+H): then click on the ground. The unit goes there and lights it (the dragon spits fire from 15 metres). Fire damages everything, burns people too and never goes out.";
	Engine.GetGUIObjectByName("economiaSchedaBottone").caption = "Card";
	Engine.GetGUIObjectByName("economiaSchedaBottone").tooltip = "Opens this person's card (Alt+P): pay, ration, trade, purse.";
	const capo = miei && dati.nobile && !!dati.sudditi;
	for (const nome of ["richiama", "soldati", "schiavi"])
		Engine.GetGUIObjectByName("economiaNobile_" + nome).hidden = !capo;
	const rendita = Engine.GetGUIObjectByName("economiaRenditaSchiavi");
	rendita.hidden = !capo;
	if (capo)
	{
		const s = dati.sudditi;
		const resa = s.resaSchiavi;
		const bottoni = {
			"richiama": ["Recall", "All their men (" + (s.guardie + s.liberi + s.schiavi) + ") return to them: the guards to the escort, the others on foot.\n" +
				"Interrupts what they are doing."],
			"soldati": ["Soldiers " + s.guardie, "Selects their guards (" + s.guardie + ")."],
			"schiavi": ["Slaves " + s.schiavi, "Selects their slaves (" + s.schiavi + ")."]
		};
		for (const nome in bottoni)
		{
			const bottone = Engine.GetGUIObjectByName("economiaNobile_" + nome);
			bottone.caption = bottoni[nome][0];
			bottone.tooltip = bottoni[nome][1];
			bottone.enabled = nome === "richiama" ? s.guardie + s.liberi + s.schiavi > 0 : (nome === "soldati" ? s.guardie : s.schiavi) > 0;
		}
		rendita.caption = "Slaves: yesterday +" + resa.ieri + ", today +" + resa.oggi;
		rendita.tooltip = "How much entered the noble's purse thanks to their slaves (half of what they deliver, minus taxes).\n" +
			"Yesterday " + resa.ieri + ", today " + resa.oggi + ", in total " + resa.totale + " denarii.\n" +
			(resa.elenco.length ? resa.elenco.map(([nome, ieri, totale]) => nome + ": yesterday " + ieri + ", in total " + totale).join("\n") : "Has no slaves.") + "\n" +
			"Spends food and wood on their slaves: see each one's card.";
	}

	const bottega = Engine.GetGUIObjectByName("economiaArtigiano");
	bottega.hidden = !miei || !dati.artigiano && !dati.puoArtigiano;
	if (!bottega.hidden)
	{
		g_EconomiaAzioneArtigiano = dati.artigiano ? "smetti" : "lavora";
		bottega.caption = dati.artigiano ? "Leave the shop" : "Become an artisan";
		bottega.tooltip = ECONOMIA_SPIEGA_ARTIGIANO;
	}
	const officina = mio && entState.economiaOfficina;
	const prodotto = Engine.GetGUIObjectByName("economiaProdotto");
	const testoOfficina = Engine.GetGUIObjectByName("economiaOfficinaTesto");
	prodotto.hidden = testoOfficina.hidden = !officina;
	if (officina && officina.apribile)
	{
		// Casa o mercato non ancora aperti come bottega.
		testoOfficina.hidden = true;
		prodotto.caption = "Open shop";
		prodotto.enabled = true;
		prodotto.tooltip = (officina.apribile === "House" ?
			"Turns this house into a shop: clothes and pottery. It takes a green colour." :
			"Turns this market into a shop: jewellery. It takes a bright blue colour.") +
			"\nThen the people you choose as artisans go to the nearest open shop (up to 3 per shop).";
	}
	else if (officina)
	{
		testoOfficina.caption = "Produces " + officina.nomeGruppo + " - artisans " + officina.artigiani + "/" + officina.massimo + ", working " + officina.alLavoro;
		prodotto.caption = "Produces: " + officina.nomeMerce;
		prodotto.enabled = officina.puoCambiare;
		prodotto.tooltip = "Recipe for one piece: " + economiaRicetta(officina.ricetta) + " (" + officina.secondi + " seconds of work).\n" +
			(officina.puoCambiare ? "Press to change production." + (officina.chiudibile ? " After the last product the shop closes and the building goes back to normal." : "") + "\n" : "") + "Alt+O: goods storage.";
	}

	// Il bottone della bottega sta nel pannello di sinistra (zcomandi_economia.js).
	prodotto.hidden = true;

	if (!dati)
		return;

	// Il nome proprio va in alto, il tipo di unita' sotto.
	if (dati.nome)
	{
		const primo = Engine.GetGUIObjectByName("primary");
		const secondo = Engine.GetGUIObjectByName("secondary");
		const tipo = GetTemplateData(entState.template).name;
		primo.caption = dati.nome;
		primo.size.rbottom = 50;
		secondo.caption = "(" + (dati.carriera === "notabile" ? dati.mestiere : tipo.specific || tipo.generic) + ")";
		secondo.hidden = false;
	}

	if (dati.schiavo)
	{
		Engine.GetGUIObjectByName("purseLabel").caption = dati.inFuga ? "About to flee" : dati.affamato ? "Slave (hunger)" : "Slave";
		Engine.GetGUIObjectByName("purseStats").caption = dati.signoreNome;
		Engine.GetGUIObjectByName("purseBar").size.rright = 0;
		Engine.GetGUIObjectByName("purse").tooltip =
			"Slave of " + dati.signoreNome + ": has no purse or pay.\n" +
			"Daily consumption, paid by the owner: " + dati.cibo + " food, " + dati.legna + " wood\n" +
			"Days without food: " + dati.fame + ", without wood: " + dati.freddo + "\n" +
			"Happiness: " + dati.umore + " (" + dati.umoreNome + ")\n" +
			(dati.benNutrito ? "Well fed: defends the owner." : "Not well fed: does not defend the owner.") + "\n" +
			"Click here or Alt+P: card";
		return;
	}

	const stato = [dati.affamato && "hunger", dati.infreddolito && "cold"].filter(Boolean).join(", ");
	const carico = dati.carico ? dati.carico.quanti + " " + dati.carico.nome + (dati.carico.verso ? " > " + dati.carico.verso : "") : "";
	if (dati.carico)
	{
		// L'icona di cio' che il mercante porta, nel posto che il gioco riserva a "cosa trasporta" (a destra, sotto le barre).
		const icona = Engine.GetGUIObjectByName("resourceCarryingIcon");
		const testoIcona = Engine.GetGUIObjectByName("resourceCarryingText");
		const gruppo = dati.carico.gruppo;
		const cartellaMerci = { "spada": "spade", "lancia": "lance", "scudo": "scudi", "arco": "archi" };
		icona.sprite = ["food", "wood", "stone", "metal"].indexOf(gruppo) >= 0 ?
			"stretched:session/icons/resources/" + gruppo + ".png" :
			"stretched:session/icons/merci/" + (cartellaMerci[gruppo] || gruppo) + ".png";
		icona.hidden = testoIcona.hidden = false;
		// Il testo del carico sta nella riga sotto le barre (a sinistra dell'icona), non sulla barra della borsa.
		const info = Engine.GetGUIObjectByName("economiaCaricoInfo");
		info.hidden = false;
		info.caption = dati.carico.nome + (dati.carico.verso ? "\n> " + dati.carico.verso : "") +
			(dati.carico.rifornimento ? "\n(supply)" : "");
		info.tooltip = "Load: " + dati.carico.quanti + " " + dati.carico.nome + (dati.carico.verso ? " to " + dati.carico.verso : "") +
			", value " + dati.carico.valore + (dati.carico.speso ? " (paid " + dati.carico.speso + ")" : " (from storage)");
		testoIcona.caption = dati.carico.quanti;
		icona.tooltip = "Load: " + dati.carico.quanti + " " + dati.carico.nome + (dati.carico.verso ? " to " + dati.carico.verso : "");
	}
	Engine.GetGUIObjectByName("purseLabel").caption = stato ? "Purse (" + stato + ")" : dati.quote ? "Shares: " + dati.quote : "Purse";
	Engine.GetGUIObjectByName("purseStats").caption = dati.borsa + " denarii";
	Engine.GetGUIObjectByName("purseBar").size.rright = 100 * Math.max(0, Math.min(1, dati.borsa / dati.piena));
	Engine.GetGUIObjectByName("purse").tooltip =
		"Trade: " + dati.mestiere + " - " + dati.livello + "\n" +
		"Fortune: " + dati.patrimonio + " (merchant for " + dati.sogliaMercante + ", notable for " + dati.sogliaNotabile + ")\n" +
		"Purse: " + dati.borsa + " denarii (full bar at " + dati.piena + ")\n" +
		(dati.carico ? "Load on the cart: " + dati.carico.quanti + " " + dati.carico.nome + (dati.carico.verso ? " to " + dati.carico.verso : "") +
			", value " + dati.carico.valore + (dati.carico.speso ? " (paid " + dati.carico.speso + ")" : " (from storage)") +
			(dati.carico.rifornimento ? ", to supply the city" : "") + "\n" : "") +
		"Pay per day: " + dati.paga + " denarii" + (dati.mercenario ? " (mercenary)" : "") +
		(dati.legame === "guardia" ? " (from lord " + dati.signoreNome + ")" : "") +
		(dati.senzaPaga ? " - not paid for " + dati.senzaPaga + " days" : "") + "\n" +
		"Loot taken: " + dati.bottino + " denarii\n" +
		"Consumption per day: " + dati.cibo + " food, " + dati.legna + " wood\n" +
		"Days without food: " + dati.fame + ", without wood: " + dati.freddo + "\n" +
		"Shares owned: " + dati.quote + ", income collected: " + dati.rendite + " denarii\n" +
		(dati.umore === null ? "" : "Happiness: " + dati.umore + " (" + dati.umoreNome + ")\n") +
		"Click here or Alt+P: this person's card\n" +
		"Alt+U: list of all your men\n" +
		"Key I: look at this unit up close (arrows or Q/E to look around)";
};

function economiaTestoUmore(dati)
{
	const resa = dati.umoreResa > 1 ? "Works and builds 10% faster." :
		dati.umoreResa < 1 ? "Works and builds 15% slower." : "Works normally.";
	return "Happiness: " + dati.umore + " out of 100 (" + dati.umoreNome + ")\n" + resa + "\n" +
		(dati.inFuga ? "Has had enough: if you do not fix it they run away or rebel.\n" : "") +
		(dati.inRivolta ? "In revolt: if you do not fix it they leave in " + dati.inRivolta + " days.\n" : "") +
		"Heading to " + dati.umoreMeta + " (per day: +8 or -12 at most).\n" +
		(dati.umoreMotivi.length ? "Weighing: " + dati.umoreMotivi.map(m => m[0] + " " + (m[1] > 0 ? "+" : "") + m[1]).join(", ") : "Nothing weighs more or less.");
}
