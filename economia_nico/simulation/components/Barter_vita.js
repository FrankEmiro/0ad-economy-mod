// Mod economia, fase 2: borsa, paga, consumo di cibo e legna, prezzo del momento, fame e freddo.
// Il gestore e' uno solo per tutta la partita (appoggiato al componente Barter del gioco):
// ogni secondo serve un sessantesimo delle unita', cosi' il lavoro e' distribuito.

const ECONOMIA_SECONDI_AL_GIORNO = 60;
const ECONOMIA_GIORNI_DI_SCORTA = 5;      // scorta desiderata, in giorni di consumo
const ECONOMIA_PREZZO_MIN = 0.5;
const ECONOMIA_PREZZO_MAX = 2;
const ECONOMIA_PREZZO_FUORI = 2.2;        // scorte finite: prezzo massimo piu' 10%
const ECONOMIA_BORSA_INIZIALE_GIORNI = 2; // giorni di paga che un'unita' ha quando nasce
const ECONOMIA_BORSA_PIENA_GIORNI = 5;    // giorni di paga per riempire la barra

// Fame e freddo (giorni di fila senza il necessario).
const ECONOMIA_FAME_DEBOLE = 2;           // lavora, cammina e combatte al 75%
const ECONOMIA_FAME_DANNO = 4;            // perde salute ogni giorno
const ECONOMIA_FAME_DISERZIONE = 5;       // i soldati possono andarsene
const ECONOMIA_FREDDO = 3;                // non recupera salute e ne perde
const ECONOMIA_RESA_AFFAMATO = 0.75;
const ECONOMIA_DANNO_FAME = 0.05;         // quota della salute massima al giorno
const ECONOMIA_DANNO_FREDDO = 0.02;
const ECONOMIA_PROBABILITA_DISERZIONE = 0.3;
const ECONOMIA_SOLDATI = ["fante", "cavaliere", "campione"];

// Tassa sugli acquisti delle unita' (si aggiunge al prezzo e va in cassa).
const ECONOMIA_ALIQUOTE = [0, 0.1, 0.25, 0.4];
const ECONOMIA_ALIQUOTA_INIZIALE = 0.1;
// La tassa si sceglie per gruppo: chi lavora, chi commercia, chi combatte.
const ECONOMIA_GRUPPI_TASSA = ["lavoratori", "mercanti", "guerrieri"];
const ECONOMIA_GUERRIERI = ["fante", "cavaliere", "campione", "eroe", "assedio", "nave", "elefante"];

// Vendita automatica: se la cassa scende sotto la soglia, il mercato vende le eccedenze.
// Senza, la cassa si svuota perche' gli uomini mettono da parte una parte della paga.
const ECONOMIA_VENDITA_OGNI = 10;            // secondi tra un controllo e l'altro
const ECONOMIA_VENDITA_SOGLIA = 300;         // denari
const ECONOMIA_VENDITA_RISERVA = 500;        // di ogni risorsa non si scende sotto
const ECONOMIA_VENDITA_LOTTI = 3;            // lotti al massimo per controllo
const ECONOMIA_VENDITA_RISORSE = ["food", "wood", "stone", "metal"];

// Consumo al giorno e paga. paga 0 = niente borsa, mantiene il proprietario.
const ECONOMIA_CATEGORIE = {
	"civile":    { "cibo": 3,  "legna": 1, "paga": 5 },
	"fante":     { "cibo": 4,  "legna": 1, "paga": 7 },
	"cavaliere": { "cibo": 6,  "legna": 1, "paga": 10 },
	"campione":  { "cibo": 6,  "legna": 1, "paga": 14 },
	"eroe":      { "cibo": 8,  "legna": 2, "paga": 25 },
	"assedio":   { "cibo": 4,  "legna": 4, "paga": 10 },
	"nave":      { "cibo": 8,  "legna": 3, "paga": 14 },
	"elefante":  { "cibo": 15, "legna": 1, "paga": 16 },
	"mantenuto": { "cibo": 2,  "legna": 0, "paga": 0 },
	"schiavo":   { "cibo": 3,  "legna": 1, "paga": 0 }    // senza borsa: lo mantiene il padrone
};

// Serve anche al file delle quote (ogni file dei componenti ha i suoi nomi).
Barter.prototype.ECONOMIA_CATEGORIE = ECONOMIA_CATEGORIE;

Barter.prototype.EconomiaCategoria = function(ent)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	if (!cmpIdentity)
		return null;
	const classi = cmpIdentity.GetClassesList();
	const e = nome => classi.indexOf(nome) !== -1;
	// L'ambasciatore e' mantenuto dalla corona: niente paga, borsa, consumi o umore.
	if (!e("Unit") || e("Animal") || e("EconomiaAmbasciatore"))
		return null;
	if (e("Ship"))
		return "nave";
	if (e("Siege"))
		return "assedio";
	// Gli schiavi comprati da un nobile; quelli normali del gioco restano mantenuti dalle scorte.
	if (e("EconomiaSchiavo"))
		return "schiavo";
	if (e("Dog") || e("Slave"))
		return "mantenuto";
	if (!e("Human"))
		return null;
	if (e("Elephant"))
		return "elefante";
	if (e("Hero"))
		return "eroe";
	if (e("Champion"))
		return "campione";
	if (e("Soldier"))
		return e("Cavalry") ? "cavaliere" : "fante";
	return "civile";
};

/**
 * La scheda economica di un'unita' (borsa e giorni senza cibo o legna).
 * Si crea la prima volta che serve.
 */
Barter.prototype.EconomiaScheda = function(cmpPlayer, ent, categoria)
{
	if (!this.economiaUnita)
		this.economiaUnita = new Map();
	let scheda = this.economiaUnita.get(ent);
	if (!scheda)
	{
		// I soldi iniziali escono dalla cassa; se non bastano l'unita' parte con meno.
		const borsa = Math.max(0, Math.min(ECONOMIA_CATEGORIE[categoria].paga * ECONOMIA_BORSA_INIZIALE_GIORNI,
			Math.floor(cmpPlayer.GetResourceCounts().denari)));
		this.EconomiaSegna(cmpPlayer, "nuove", borsa);
		cmpPlayer.AddResource("denari", -borsa);
		scheda = { "gruppoTassa": this.EconomiaGruppoTassa(ent, categoria), "borsa": borsa, "borsaFine": borsa, "senzaCibo": 0, "senzaLegna": 0, "nome": this.EconomiaNome(ent, categoria) };
		this.economiaUnita.set(ent, scheda);
	}
	return scheda;
};

/**
 * I dati della borsa da mostrare a schermo; null se l'unita' non ha una borsa.
 * Solo lettura: lo chiamano barre e pannelli, che non devono cambiare la partita.
 */
Barter.prototype.EconomiaStato = function(ent)
{
	const categoria = this.EconomiaCategoria(ent);
	if (!categoria || !ECONOMIA_CATEGORIE[categoria].paga && categoria !== "schiavo")
		return null;
	const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
	if (!cmpOwnership || cmpOwnership.GetOwner() <= 0 || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(QueryPlayerIDInterface(cmpOwnership.GetOwner())))
		return null;
	const regole = ECONOMIA_CATEGORIE[categoria];
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	return {
		"borsa": scheda ? scheda.borsa : 0,
		"nome": scheda && scheda.nome || "",
		"livello": this.EconomiaNomeLivello(scheda && scheda.livello),
		"piena": regole.paga * ECONOMIA_BORSA_PIENA_GIORNI || 1,
		"schiavo": categoria === "schiavo",
		"paga": Math.round(regole.paga * this.EconomiaMoltiplicatorePaga(scheda)),
		"mercenario": !!(scheda && scheda.mercenario),
		"senzaPaga": scheda && scheda.senzaPaga || 0,
		"bottino": scheda && scheda.bottino || 0,
		"cibo": this.EconomiaRazione(scheda, regole.cibo),
		"legna": regole.legna,
		"fame": scheda ? scheda.senzaCibo : 0,
		"freddo": scheda ? scheda.senzaLegna : 0,
		"affamato": !!scheda && scheda.senzaCibo >= ECONOMIA_FAME_DEBOLE,
		"infreddolito": !!scheda && scheda.senzaLegna >= ECONOMIA_FREDDO,
		"quote": this.EconomiaQuoteDi(ent),
		"rendite": scheda && scheda.rendite || 0,
		"prezziQuote": this.EconomiaPrezziQuote(),
		...this.EconomiaCarriera(ent),
		...this.EconomiaUmore(ent),
		...this.EconomiaTitolo(ent),
		...this.EconomiaDatiCasata(ent),
		...this.EconomiaLegame(ent),
		...this.EconomiaReDati(ent),
		...this.EconomiaPersonale(ent),
		...this.EconomiaArtigiano(ent),
		...this.EconomiaCaricoDati(ent),
		"puoPiantare": this.EconomiaPuoPiantare(ent),
		...this.EconomiaSpadaDati(ent)
	};
};

Barter.prototype.EconomiaPrezzo = function(cmpPlayer, risorsa, domanda)
{
	const scorta = cmpPlayer.GetResourceCounts()[risorsa];
	if (scorta <= 0)
		return ECONOMIA_PREZZO_MAX;
	const prezzo = ECONOMIA_GIORNI_DI_SCORTA * domanda[risorsa] / scorta;
	return Math.max(ECONOMIA_PREZZO_MIN, Math.min(ECONOMIA_PREZZO_MAX, prezzo));
};

/**
 * Il registro della cassa di un giocatore: aliquota scelta, conti di oggi e di ieri.
 * Va aperto prima di muovere i denari, perche' ricorda il saldo di partenza.
 */
Barter.prototype.EconomiaCassa = function(cmpPlayer)
{
	if (!this.economiaCasse)
		this.economiaCasse = new Map();
	const id = cmpPlayer.GetPlayerID();
	let cassa = this.economiaCasse.get(id);
	if (!cassa)
	{
		cassa = { "aliquote": { "lavoratori": ECONOMIA_ALIQUOTA_INIZIALE, "mercanti": ECONOMIA_ALIQUOTA_INIZIALE, "guerrieri": ECONOMIA_ALIQUOTA_INIZIALE }, "oggi": this.EconomiaGiornata(cmpPlayer), "ieri": null };
		this.economiaCasse.set(id, cassa);
	}
	return cassa;
};

Barter.prototype.EconomiaGiornata = function(cmpPlayer)
{
	return {
		"inizio": cmpPlayer.GetResourceCounts().denari,
		"scorte": 0, "tasse": 0, "vendite": 0, "quote": 0, "banco": 0, "notabili": 0, "bottino": 0, "titoli": 0, "merci": 0, "commercio": 0,   // entrate
		"paghe": 0, "nuove": 0, "acquisti": 0, "rendite": 0, "cottimo": 0, "mercenari": 0, "reclute": 0, "corruzione": 0, "doni": 0, "sudditi": 0, "carico": 0,   // uscite
		"prelievi": 0,                          // denari tolti agli uomini
		"cariche": 0, "ruberie": 0,              // politica: tasse in piu' del tesoriere, soldi spariti
		"bottinoNemico": 0, "bottinoMio": 0,     // denari presi uccidendo (anche finiti nelle borse)
		"ciboExtra": 0, "materialiExtra": 0,    // merce in piu' da campi e magazzini con quote
		"fuori": 0                               // speso dalle unita' fuori citta': non passa dalla cassa
	};
};

Barter.prototype.EconomiaSegna = function(cmpPlayer, voce, importo)
{
	const oggi = this.EconomiaCassa(cmpPlayer).oggi;
	// Nei salvataggi di versioni precedenti una voce nuova puo' mancare.
	oggi[voce] = (oggi[voce] || 0) + importo;
};

/**
 * Chiude i conti di una giornata. "altro" e' tutto cio' che ha mosso i denari
 * senza passare dalle voci del registro (per esempio i tributi tra giocatori).
 */
Barter.prototype.EconomiaConti = function(cmpPlayer, giornata)
{
	const saldo = cmpPlayer.GetResourceCounts().denari;
	const altro = saldo - giornata.inizio -
		(giornata.scorte + giornata.tasse + giornata.vendite + giornata.quote + giornata.banco + giornata.notabili + giornata.bottino + giornata.titoli + giornata.merci + giornata.commercio + giornata.prelievi + (giornata.cariche || 0) - (giornata.ruberie || 0) -
		 giornata.paghe - giornata.nuove - giornata.acquisti - giornata.rendite - giornata.cottimo -
		 giornata.mercenari - giornata.corruzione - giornata.doni - giornata.sudditi - giornata.carico);
	return Object.assign({}, giornata, { "altro": Math.round(altro), "fine": saldo });
};

/** Dati per l'interfaccia. Solo lettura. */
Barter.prototype.EconomiaRegistro = function(giocatore)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	const cassa = this.economiaCasse && this.economiaCasse.get(giocatore);
	if (!cmpPlayer || !cassa)
		return null;
	return { "aliquote": cassa.aliquote, "vendita": !cassa.senzaVendita, "oggi": this.EconomiaConti(cmpPlayer, cassa.oggi), "ieri": cassa.ieri };
};

/** La vendita automatica e' attiva finche' il giocatore non la spegne dal registro. */
Barter.prototype.EconomiaImpostaVendita = function(giocatore, attiva)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (cmpPlayer)
		this.EconomiaCassa(cmpPlayer).senzaVendita = !attiva;
};

Barter.prototype.EconomiaVenditaAutomatica = function(cmpPlayer)
{
	const cassa = this.EconomiaCassa(cmpPlayer);
	if (cassa.senzaVendita)
		return;
	let vendutoQualcosa = false;
	for (let i = 0; i < ECONOMIA_VENDITA_LOTTI && cmpPlayer.GetResourceCounts().denari < ECONOMIA_VENDITA_SOGLIA && cmpPlayer.CanBarter(); ++i)
	{
		const scorte = cmpPlayer.GetResourceCounts();
		const risorsa = ECONOMIA_VENDITA_RISORSE.reduce((a, b) => scorte[b] > scorte[a] ? b : a);
		if (scorte[risorsa] < ECONOMIA_VENDITA_RISERVA + this.DEAL_AMOUNT)
			break;
		this.ExchangeResources(cmpPlayer.GetPlayerID(), risorsa, "denari", this.DEAL_AMOUNT);
		vendutoQualcosa = true;
	}
	// Se la cassa e' quasi vuota e non si puo' vendere, lo si dice una volta al giorno.
	const giorno = Math.floor(this.economiaSecondo / ECONOMIA_SECONDI_AL_GIORNO);
	if (vendutoQualcosa || cmpPlayer.GetResourceCounts().denari >= ECONOMIA_VENDITA_SOGLIA / 3 || cassa.avvisoVendita === giorno)
		return;
	cassa.avvisoVendita = giorno;
	this.EconomiaAvviso(cmpPlayer.GetPlayerID(), cmpPlayer.CanBarter() ?
		"Treasury almost empty and nothing to sell: you need more than " + (ECONOMIA_VENDITA_RISERVA + this.DEAL_AMOUNT) + " of a resource." :
		"Treasury almost empty: build a market to sell resources.");
};

Barter.prototype.EconomiaImpostaTassa = function(giocatore, gruppo, aliquota)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (cmpPlayer && ECONOMIA_GRUPPI_TASSA.indexOf(gruppo) !== -1 && ECONOMIA_ALIQUOTE.indexOf(aliquota) !== -1)
		this.EconomiaCassa(cmpPlayer).aliquote[gruppo] = aliquota;
};

/** A quale gruppo di tassa appartiene un'unita': mercanti (hanno il commercio), guerrieri, altrimenti lavoratori. */
Barter.prototype.EconomiaGruppoTassa = function(ent, categoria)
{
	if (ECONOMIA_GUERRIERI.indexOf(categoria) !== -1)
		return "guerrieri";
	if (Engine.QueryInterface(ent, IID_Trader))
		return "mercanti";
	return "lavoratori";
};

/** L'aliquota che paga questa unita' (il gruppo e' scritto nella sua scheda). */
Barter.prototype.EconomiaAliquotaScheda = function(cmpPlayer, scheda)
{
	return this.EconomiaCassa(cmpPlayer).aliquote[scheda.gruppoTassa || "lavoratori"];
};

/**
 * La tassa su un acquisto o su una rendita. Le frazioni di denaro si accumulano sull'unita'
 * fino a fare un denaro intero, altrimenti sui piccoli acquisti non si pagherebbe mai.
 */
Barter.prototype.EconomiaTassa = function(cmpPlayer, scheda, spesa)
{
	const dovuta = (scheda.restoTassa || 0) + spesa * this.EconomiaAliquotaScheda(cmpPlayer, scheda);
	const tassa = Math.min(Math.floor(dovuta + 1e-9), scheda.borsa);
	scheda.restoTassa = Math.max(0, Math.min(1, dovuta - tassa));
	scheda.borsa -= tassa;
	this.EconomiaSegna(cmpPlayer, "tasse", tassa);
	cmpPlayer.AddResource("denari", tassa);
	this.EconomiaBonusNotabili(cmpPlayer, tassa);
	this.EconomiaBonusTesoriere(cmpPlayer, tassa);
};

/**
 * L'unita' compra dalle scorte del proprietario (i denari tornano in cassa);
 * se le scorte sono finite compra da fuori (i denari escono dal gioco).
 * Restituisce la quantita' ottenuta.
 */
Barter.prototype.EconomiaCompra = function(cmpPlayer, scheda, risorsa, quantita, domanda)
{
	const conTassa = 1 + this.EconomiaAliquotaScheda(cmpPlayer, scheda);
	const prezzo = this.EconomiaPrezzo(cmpPlayer, risorsa, domanda);
	const scorta = Math.floor(cmpPlayer.GetResourceCounts()[risorsa]);
	const daScorte = Math.max(0, Math.min(quantita, scorta, Math.floor(scheda.borsa / (prezzo * conTassa))));
	const costo = Math.round(daScorte * prezzo);
	scheda.borsa -= costo;
	cmpPlayer.AddResource(risorsa, -daScorte);
	this.EconomiaSegna(cmpPlayer, "scorte", costo);
	cmpPlayer.AddResource("denari", costo);
	this.EconomiaTassa(cmpPlayer, scheda, costo);

	if (daScorte === quantita || cmpPlayer.GetResourceCounts()[risorsa] >= 1)
		return daScorte;

	const daFuori = Math.max(0, Math.min(quantita - daScorte, Math.floor(scheda.borsa / (ECONOMIA_PREZZO_FUORI * conTassa))));
	const costoFuori = Math.round(daFuori * ECONOMIA_PREZZO_FUORI);
	scheda.borsa -= costoFuori;
	this.EconomiaSegna(cmpPlayer, "fuori", costoFuori);
	this.EconomiaTassa(cmpPlayer, scheda, costoFuori);
	return daScorte + daFuori;
};

Barter.prototype.EconomiaGiornoUnita = function(cmpPlayer, ent, categoria, domanda)
{
	const regole = ECONOMIA_CATEGORIE[categoria];
	const scheda = this.EconomiaScheda(cmpPlayer, ent, categoria);
	scheda.gruppoTassa = this.EconomiaGruppoTassa(ent, categoria);   // puo' cambiare (carriera, nuovo mestiere)
	// Il Re non paga ne' mangia a spese suo: la sua borsa e' la cassa (Barter_re.js).
	if (scheda.re)
		return;
	let cibo;
	let legna;
	const schiavo = categoria === "schiavo";
	const voluto = regole.paga || schiavo ? this.EconomiaRazione(scheda, regole.cibo) : regole.cibo;
	if (regole.paga)
	{
		const inizio = scheda.borsa;
		const dovuta = Math.round(regole.paga * this.EconomiaMoltiplicatorePaga(scheda));
		// La paga di una guardia e' divisa tra signore e cassa; gli altri li paga la cassa.
		let paga = this.EconomiaPagaGuardia(cmpPlayer, ent, scheda, dovuta);
		if (paga === null)
		{
			paga = Math.min(dovuta, Math.floor(cmpPlayer.GetResourceCounts().denari));
			this.EconomiaSegna(cmpPlayer, "paghe", paga);
			cmpPlayer.AddResource("denari", -paga);
			scheda.borsa += paga;
		}
		scheda.pagaMancata = paga < dovuta;
		if (this.EconomiaPagaMercenario(cmpPlayer, ent, scheda, paga >= dovuta))
			return;
		const prima = scheda.borsa;
		cibo = !scheda.nobile && this.EconomiaLegge(cmpPlayer.GetPlayerID(), "pane") ?
			this.EconomiaPaneGratis(cmpPlayer, voluto) : 0;
		// Se il pane gratis non basta (scorte finite) il resto lo compra con la sua borsa.
		if (cibo < voluto)
			cibo += this.EconomiaCompra(cmpPlayer, scheda, "food", voluto - cibo, domanda);
		legna = this.EconomiaCompra(cmpPlayer, scheda, "wood", regole.legna, domanda);
		this.EconomiaAnnota(scheda, inizio, prima - scheda.borsa);
	}
	else if (schiavo)
	{
		// Cibo e legna li compra il padrone con la sua borsa, ma tiene qualcosa per se':
		// altrimenti per mantenere gli schiavi resterebbe senza niente e perderebbe il titolo.
		const padrone = this.EconomiaSignore(cmpPlayer.GetPlayerID(), scheda.signore);
		cibo = 0;
		legna = 0;
		if (padrone)
		{
			const riserva = Math.min(padrone.borsa, this.ECONOMIA_SIGNORE_RISERVA);
			padrone.borsa -= riserva;
			cibo = this.EconomiaCompra(cmpPlayer, padrone, "food", voluto, domanda);
			legna = this.EconomiaCompra(cmpPlayer, padrone, "wood", regole.legna, domanda);
			padrone.borsa += riserva;
		}
	}
	else
	{
		cibo = Math.min(regole.cibo, Math.floor(cmpPlayer.GetResourceCounts().food));
		cmpPlayer.AddResource("food", -cibo);
		legna = regole.legna;
	}
	scheda.senzaCibo = cibo >= voluto ? 0 : scheda.senzaCibo + 1;
	scheda.senzaLegna = legna >= regole.legna ? 0 : scheda.senzaLegna + 1;
	// Chi ha comprato con la propria borsa una razione almeno normale e tutta la legna si mantiene da se'.
	scheda.siMantiene = !!regole.paga && voluto >= regole.cibo && cibo >= voluto && legna >= regole.legna;

	this.EconomiaEffetti(ent, scheda);
	if (this.EconomiaConseguenze(cmpPlayer, ent, categoria, scheda))
		return;

	this.EconomiaGiornoMerci(cmpPlayer, ent, categoria, scheda);
	this.EconomiaGiornoSpada(cmpPlayer, ent, scheda);
	this.EconomiaEffettiCarriera(ent, scheda);
	this.EconomiaGiornoSuddito(cmpPlayer.GetPlayerID(), ent, scheda);
	this.EconomiaUmoreGiorno(cmpPlayer.GetPlayerID(), ent, scheda);
	if (this.EconomiaHaUmore(ent) && this.EconomiaRivolta(cmpPlayer.GetPlayerID(), ent, scheda))
		return;
	if (schiavo && this.EconomiaGiornoSchiavo(cmpPlayer.GetPlayerID(), ent, scheda))
		return;

	// Si ridisegna anche se l'unita' non e' selezionata: la faccina si vede sempre
	// (e cosi' torna entro un giorno dopo aver ricaricato una partita).
	const cmpStatusBars = Engine.QueryInterface(ent, IID_StatusBars);
	if (cmpStatusBars)
		cmpStatusBars.RegenerateSprites();
};

/**
 * Rallentamento per fame e blocco del recupero per freddo: si mettono e si tolgono
 * secondo i contatori dell'unita'. Un giorno nutrita o scaldata basta a tornare normale.
 */
Barter.prototype.EconomiaEffetti = function(ent, scheda)
{
	const cmpModifiersManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_ModifiersManager);
	const applica = (nome, attivo, percorsi, fattore) =>
	{
		const presente = cmpModifiersManager.HasAnyModifier(nome, ent);
		if (attivo && !presente)
		{
			const modifiche = {};
			for (const percorso of percorsi)
				// Il gioco non accetta "multiply: 0": per azzerare si usa "replace".
				modifiche[percorso] = [{ "affects": ["Unit"], ...(fattore ? { "multiply": fattore } : { "replace": 0 }) }];
			cmpModifiersManager.AddModifiers(nome, modifiche, ent);
		}
		else if (!attivo && presente)
			cmpModifiersManager.RemoveAllModifiers(nome, ent);
	};

	const combattimento = ["Attack/Capture/Capture"];
	for (const tipo of ["Melee", "Ranged"])
		for (const danno of ["Hack", "Pierce", "Crush"])
			combattimento.push("Attack/" + tipo + "/Damage/" + danno);

	applica("EconomiaFame", scheda.senzaCibo >= ECONOMIA_FAME_DEBOLE,
		["UnitMotion/WalkSpeed", "ResourceGatherer/BaseSpeed", "Builder/Rate", ...combattimento],
		ECONOMIA_RESA_AFFAMATO);
	applica("EconomiaFreddo", scheda.senzaLegna >= ECONOMIA_FREDDO,
		["Health/RegenRate", "Health/IdleRegenRate"], 0);
};

/**
 * Salute persa e diserzioni di un giorno. Restituisce true se l'unita' non c'e' piu'.
 */
Barter.prototype.EconomiaConseguenze = function(cmpPlayer, ent, categoria, scheda)
{
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (scheda.senzaCibo >= ECONOMIA_FAME_DISERZIONE && ECONOMIA_SOLDATI.indexOf(categoria) !== -1 &&
		cmpPosition && cmpPosition.IsInWorld() && randBool(ECONOMIA_PROBABILITA_DISERZIONE))
	{
		this.EconomiaAvviso(cmpPlayer.GetPlayerID(), "A starving soldier has deserted.");
		this.economiaUnita.delete(ent);
		Engine.DestroyEntity(ent);
		return true;
	}

	let quota = 0;
	if (scheda.senzaCibo >= ECONOMIA_FAME_DANNO)
		quota += ECONOMIA_DANNO_FAME;
	if (scheda.senzaLegna >= ECONOMIA_FREDDO)
		quota += ECONOMIA_DANNO_FREDDO;
	const cmpHealth = Engine.QueryInterface(ent, IID_Health);
	if (!quota || !cmpHealth)
		return false;
	cmpHealth.Reduce(Math.ceil(quota * cmpHealth.GetMaxHitpoints()));
	return !cmpHealth.GetHitpoints();
};

Barter.prototype.EconomiaAvviso = function(giocatore, testo)
{
	Engine.QueryInterface(SYSTEM_ENTITY, IID_GuiInterface).PushNotification({
		// Tipo del mod: "aichat" verrebbe mostrato anche agli altri giocatori.
		"type": "economia",
		"players": [giocatore],
		"message": testo
	});
};

/**
 * Una volta al giorno dice al giocatore quante persone hanno fame o freddo.
 */
Barter.prototype.EconomiaRiepilogo = function(giocatore, unita)
{
	let affamati = 0;
	let infreddoliti = 0;
	let scontenti = 0;
	let ribelli = 0;
	for (const ent of unita)
	{
		const scheda = this.economiaUnita && this.economiaUnita.get(ent);
		if (!scheda)
			continue;
		if (scheda.senzaCibo >= ECONOMIA_FAME_DEBOLE)
			++affamati;
		if (scheda.senzaLegna >= ECONOMIA_FREDDO)
			++infreddoliti;
		if (this.EconomiaHaUmore(ent))
		{
			const umore = this.EconomiaUmoreValore(scheda);
			if (umore < 20)
				++ribelli;
			else if (umore < 40)
				++scontenti;
		}
	}
	if (affamati || infreddoliti)
		this.EconomiaAvviso(giocatore, "Starving: " + affamati + ". Cold: " + infreddoliti + ".");
	if (scontenti || ribelli)
		this.EconomiaAvviso(giocatore, "Unhappy: " + scontenti + ". In revolt: " + ribelli + ". Alt+U to see who.");
};

Barter.prototype.EconomiaAvvia = function()
{
	if (this.economiaTimer)
		return;
	this.economiaSecondo = 0;
	this.economiaDomanda = {};
	const cmpTimer = Engine.QueryInterface(SYSTEM_ENTITY, IID_Timer);
	this.economiaTimer = cmpTimer.SetInterval(SYSTEM_ENTITY, IID_Barter, "EconomiaSecondo", 1000, 1000, null);
};

Barter.prototype.EconomiaSecondo = function()
{
	const turno = this.economiaSecondo % ECONOMIA_SECONDI_AL_GIORNO;
	const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const numeroGiocatori = Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers();

	if (turno === 0 && this.economiaSecondo)
		this.EconomiaCittaNuovoGiorno();
	if (this.economiaSecondo % 10 === 0)
		this.EconomiaAggiornaCitta();

	// Il giocatore 0 e' la natura; il computer avversario resta escluso fino alla fase 11.
	for (let id = 1; id < numeroGiocatori; ++id)
	{
		const cmpPlayer = QueryPlayerIDInterface(id);
		if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || cmpPlayer.GetState() !== "active")
			continue;

		const unita = cmpRangeManager.GetEntitiesByPlayer(id);
		this.EconomiaRotteSecondo(unita);

		// A inizio giornata si chiudono i conti di ieri e si apre un foglio nuovo.
		const cassa = this.EconomiaCassa(cmpPlayer);
		if (turno === 0 && this.economiaSecondo)
		{
			this.EconomiaGuadagniNuovoGiorno(unita);
			cassa.ieri = this.EconomiaConti(cmpPlayer, cassa.oggi);
			cassa.oggi = this.EconomiaGiornata(cmpPlayer);
			this.EconomiaVenditaMerciGiorno(cassa);
			this.EconomiaPoliticaGiorno(cmpPlayer);
		}

		// La domanda (consumo di un giorno di tutta la popolazione) si ricalcola ogni 10 secondi.
		if (!this.economiaDomanda[id] || this.economiaSecondo % 10 === 0)
		{
			const totale = { "food": 0, "wood": 0 };
			for (const ent of unita)
			{
				const categoria = this.EconomiaCategoria(ent);
				if (!categoria)
					continue;
				totale.food += ECONOMIA_CATEGORIE[categoria].cibo;
				totale.wood += ECONOMIA_CATEGORIE[categoria].legna;
			}
			this.economiaDomanda[id] = totale;
		}

		for (const ent of unita)
		{
			const nuova = !this.economiaUnita || !this.economiaUnita.has(ent);
			const diTurno = ent % ECONOMIA_SECONDI_AL_GIORNO === turno;
			if (!nuova && !diTurno)
				continue;
			const categoria = this.EconomiaCategoria(ent);
			if (!categoria)
				continue;
			// La scheda (con i soldi iniziali) si apre appena l'unita' compare.
			if (nuova && (ECONOMIA_CATEGORIE[categoria].paga || categoria === "schiavo"))
				this.EconomiaScheda(cmpPlayer, ent, categoria);
			if (diTurno)
				this.EconomiaGiornoUnita(cmpPlayer, ent, categoria, this.economiaDomanda[id]);
		}

		if (this.economiaSecondo % ECONOMIA_VENDITA_OGNI === 0)
			this.EconomiaVenditaAutomatica(cmpPlayer);
		this.EconomiaVenditaMerci(cmpPlayer);

		this.EconomiaLavoraOfficine(id);
		this.EconomiaBotteghe(id);
		this.EconomiaContaNotabili(id, unita);
		this.EconomiaControllaSudditi(id, unita);
		this.EconomiaSchieraSecondo(id);
		this.EconomiaPoliticaSecondo(id, unita);
		this.EconomiaForzaSecondo(id, unita);
		this.EconomiaColpoSecondo(id, unita);
		this.EconomiaLeggiSecondo(id);
		if (!this.economiaCentri)
			this.economiaCentri = new Map();
		this.economiaCentri.set(id, this.EconomiaContaCentri(unita));
		for (const ent of unita)
		{
			this.EconomiaAspetto(ent);
			this.EconomiaUmoreMostra(ent);
			this.EconomiaControllaCarriera(id, ent);
		}

		if (turno === 0 && this.economiaSecondo)
			this.EconomiaRiepilogo(id, unita);
	}

	// Una volta al giorno si buttano le schede delle unita' che non esistono piu'.
	if (turno === 0 && this.economiaUnita)
		for (const ent of this.economiaUnita.keys())
			if (!Engine.QueryInterface(ent, IID_Identity))
				this.economiaUnita.delete(ent);

	if (turno === 0)
		this.EconomiaPulisciQuote();

	this.EconomiaControllaFeudi();
	this.EconomiaReSecondo();
	this.EconomiaFortezzeSoldati();
	this.EconomiaFedeliSecondo();
	this.EconomiaVilleSecondo();
	this.EconomiaTogliSacchi();
	this.EconomiaOrdiniFuocoSecondo();
	this.EconomiaFuocoSecondo();
	this.EconomiaBombeSecondo();
	this.EconomiaAmbasciatoriSecondo();
	this.EconomiaAlberiSecondo();
	this.EconomiaIncantiSecondo();
	this.EconomiaDragoSecondo();
	this.EconomiaPilotaSecondo();
	this.EconomiaLavoroAutoSecondo();
	this.EconomiaAggiornaStendardi();
	this.EconomiaAggiornaSpade();
	this.EconomiaVestiCariche();
	++this.economiaSecondo;
};

/**
 * Quando un'unita' viene sostituita (per esempio una promozione) la borsa la segue.
 */
Barter.prototype.EconomiaRinomina = function(vecchia, nuova)
{
	this.EconomiaRinominaFeudo(vecchia, nuova);
	this.EconomiaRinominaOfficina(vecchia, nuova);
	if (this.economiaCariche)
		for (const cariche of this.economiaCariche.values())
			for (const carica in cariche)
				if (cariche[carica] === vecchia)
					cariche[carica] = nuova;
	const scheda = this.economiaUnita && this.economiaUnita.get(vecchia);
	if (!scheda)
		return;
	if (this.economiaQuote)
		for (const campo of this.economiaQuote.values())
			campo.unita = campo.unita.map(u => u === vecchia ? nuova : u);
	this.economiaUnita.delete(vecchia);
	this.economiaUnita.set(nuova, scheda);
	for (const altra of this.economiaUnita.values())
		if (altra.signore === vecchia)
			altra.signore = nuova;
	delete scheda.forzaChiave;
	delete scheda.colpoChiave;
	this.EconomiaEffetti(nuova, scheda);
	this.EconomiaEffettiCarriera(nuova, scheda);
	this.EconomiaEffettiPaga(nuova, scheda);
	this.EconomiaEffettiMerci(nuova, scheda);
	this.EconomiaEffettiSpada(nuova, scheda);
	delete scheda.spadaVista;
	delete scheda.faccia;
	this.EconomiaUmoreMostra(nuova);
	if (scheda.livello)
		this.EconomiaColora(nuova, scheda.livello);
	// La nuova unita' ha un modello nuovo: va rivestita.
	delete scheda.veste;
	this.EconomiaVesti(nuova, scheda);
};
