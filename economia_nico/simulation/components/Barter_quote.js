// Mod economia, investimenti: quote di campi, magazzini e mercati, rendite e cottimo.
// Una quota fa rendere di piu' l'edificio; chi la possiede riceve meta' del valore
// di quel di piu'. Per ora decide solo il giocatore chi investe.

const ECONOMIA_TIPI_QUOTA = {
	// campo: cibo in piu'; magazzino: legna, pietra e metallo in piu';
	// mercato: denari in piu' sulle vendite del giocatore (sono denari nuovi, da fuori).
	"campo":     { "classe": "Field",      "prezzo": 15, "resa": 0.1,  "nome": "campo" },
	"magazzino": { "classe": "Storehouse", "prezzo": 30, "resa": 0.05, "nome": "magazzino" },
	"mercato":   { "classe": "Market",     "prezzo": 60, "resa": 0.05, "nome": "mercato" }
};
const ECONOMIA_QUOTE_PER_EDIFICIO = 5;
const ECONOMIA_QUOTA_PARTE = 0.5;         // parte del valore del di piu' che va al proprietario
const ECONOMIA_COTTIMO_OGNI = 20;         // risorse consegnate da un civile per 1 denaro di premio

/** Che tipo di quote vende un edificio finito; null se non ne vende. */
Barter.prototype.EconomiaTipo = function(ent)
{
	const cmpIdentity = Engine.QueryInterface(ent, IID_Identity);
	if (!cmpIdentity || Engine.QueryInterface(ent, IID_Foundation))
		return null;
	const funziona = {
		"campo": IID_ResourceSupply,
		"magazzino": IID_ResourceDropsite,
		"mercato": IID_Market
	};
	return Object.keys(ECONOMIA_TIPI_QUOTA).find(tipo =>
		cmpIdentity.HasClass(ECONOMIA_TIPI_QUOTA[tipo].classe) && !!Engine.QueryInterface(ent, funziona[tipo])) || null;
};

/** Quante quote possiede un'unita'. Solo lettura. */
Barter.prototype.EconomiaQuoteDi = function(unita)
{
	let totale = 0;
	if (this.economiaQuote)
		for (const edificio of this.economiaQuote.values())
			totale += edificio.unita.filter(u => u === unita).length;
	return totale;
};

/** Quanto sono costate le quote di un'unita'. Solo lettura. */
Barter.prototype.EconomiaValoreQuote = function(unita)
{
	let valore = 0;
	if (this.economiaQuote)
		for (const edificio of this.economiaQuote.values())
			valore += edificio.unita.filter(u => u === unita).length * ECONOMIA_TIPI_QUOTA[edificio.tipo].prezzo;
	return valore;
};

/** Prezzi delle quote, per i bottoni. */
Barter.prototype.EconomiaPrezziQuote = function()
{
	const prezzi = {};
	for (const tipo in ECONOMIA_TIPI_QUOTA)
		prezzi[tipo] = ECONOMIA_TIPI_QUOTA[tipo].prezzo;
	return prezzi;
};

/** Quante quote di un edificio sono vendute; null se non ne vende. Solo lettura. */
Barter.prototype.EconomiaStatoEdificio = function(ent)
{
	if (!this.EconomiaTipo(ent))
		return null;
	const edificio = this.economiaQuote && this.economiaQuote.get(ent);
	return { "vendute": edificio ? edificio.unita.length : 0, "massimo": ECONOMIA_QUOTE_PER_EDIFICIO };
};

/** L'edificio di quel tipo, con ancora una quota libera, piu' vicino all'unita'. */
Barter.prototype.EconomiaEdificioLibero = function(giocatore, unita, tipo)
{
	const cmpPosition = Engine.QueryInterface(unita, IID_Position);
	const qui = cmpPosition && cmpPosition.IsInWorld() && cmpPosition.GetPosition2D();
	let scelto = null;
	let distanza = Infinity;
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
	{
		if (this.EconomiaTipo(ent) !== tipo)
			continue;
		const stato = this.EconomiaStatoEdificio(ent);
		if (stato.vendute >= stato.massimo)
			continue;
		const la = Engine.QueryInterface(ent, IID_Position);
		const d = qui && la && la.IsInWorld() ? qui.distanceTo(la.GetPosition2D()) : Number.MAX_VALUE;
		if (scelto === null || d < distanza)
		{
			scelto = ent;
			distanza = d;
		}
	}
	return scelto;
};

/** Ordine del giocatore: ognuna di queste unita' compra una quota del tipo scelto. */
Barter.prototype.EconomiaInvesti = function(giocatore, unita, tipo)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !ECONOMIA_TIPI_QUOTA.hasOwnProperty(tipo))
		return;
	const regole = ECONOMIA_TIPI_QUOTA[tipo];
	if (!this.economiaQuote)
		this.economiaQuote = new Map();

	let comprate = 0;
	let senzaSoldi = 0;
	let senzaPosto = 0;
	for (const ent of unita)
	{
		const categoria = this.EconomiaCategoria(ent);
		const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
		if (!categoria || !this.ECONOMIA_CATEGORIE[categoria].paga || !cmpOwnership || cmpOwnership.GetOwner() !== giocatore)
			continue;
		const scheda = this.EconomiaScheda(cmpPlayer, ent, categoria);
		if (scheda.borsa < regole.prezzo)
		{
			++senzaSoldi;
			continue;
		}
		const edificio = this.EconomiaEdificioLibero(giocatore, ent, tipo);
		if (edificio === null)
		{
			++senzaPosto;
			continue;
		}
		scheda.borsa -= regole.prezzo;
		// Il Re paga con la cassa (la sua borsa): i denari non tornano in cassa.
		if (!scheda.re)
		{
			this.EconomiaSegna(cmpPlayer, "quote", regole.prezzo);
			cmpPlayer.AddResource("denari", regole.prezzo);
		}
		if (!this.economiaQuote.has(edificio))
			this.economiaQuote.set(edificio, { "tipo": tipo, "unita": [], "resti": {} });
		this.economiaQuote.get(edificio).unita.push(ent);
		++comprate;
		const cmpStatusBars = Engine.QueryInterface(ent, IID_StatusBars);
		if (cmpStatusBars && cmpStatusBars.enabled)
			cmpStatusBars.RegenerateSprites();
	}

	if (!comprate && !senzaSoldi && !senzaPosto)
		return;
	let testo = "Shares of " + regole.nome + " bought: " + comprate + ".";
	if (senzaSoldi)
		testo += " Not enough denarii (you need " + regole.prezzo + "): " + senzaSoldi + ".";
	if (senzaPosto)
		testo += " Without a " + regole.nome + " with free shares: " + senzaPosto + ".";
	this.EconomiaAvviso(giocatore, testo);
};

/** Toglie le quote di chi non esiste piu' o ha cambiato padrone. */
Barter.prototype.EconomiaPulisciQuote = function()
{
	if (!this.economiaQuote)
		return;
	for (const [ent, edificio] of this.economiaQuote)
	{
		const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
		if (this.EconomiaTipo(ent) !== edificio.tipo || !cmpOwnership)
		{
			this.economiaQuote.delete(ent);
			continue;
		}
		edificio.unita = edificio.unita.filter(u =>
		{
			const cmpAltro = Engine.QueryInterface(u, IID_Ownership);
			return !!cmpAltro && cmpAltro.GetOwner() === cmpOwnership.GetOwner();
		});
		if (!edificio.unita.length)
			this.economiaQuote.delete(ent);
	}
};

/** Parte intera di un importo; le frazioni si accumulano per la volta dopo. */
Barter.prototype.EconomiaInteri = function(dove, chiave, importo)
{
	const totale = (dove[chiave] || 0) + importo;
	const intero = Math.floor(totale + 1e-9);
	dove[chiave] = Math.max(0, totale - intero);
	return intero;
};

/** La cassa paga a chi ha la quota la sua rendita, tassata come gli acquisti. */
Barter.prototype.EconomiaPagaRendita = function(cmpPlayer, unita, importo, voce = "rendite")
{
	const scheda = this.EconomiaScheda(cmpPlayer, unita, this.EconomiaCategoria(unita));
	const rendita = Math.min(this.EconomiaInteri(scheda, "restoRendita", importo),
		Math.floor(cmpPlayer.GetResourceCounts().denari));
	if (rendita <= 0)
		return;
	this.EconomiaSegna(cmpPlayer, voce, rendita);
	cmpPlayer.AddResource("denari", -rendita);
	scheda.borsa += rendita;
	const prima = scheda.borsa;
	this.EconomiaTassa(cmpPlayer, scheda, rendita);
	const netta = rendita - (prima - scheda.borsa);
	scheda.rendite = (scheda.rendite || 0) + netta;
	scheda.renditaOggi = (scheda.renditaOggi || 0) + netta;
};

/**
 * Merce di un campo o consegnata a un magazzino: si aggiunge quella in piu'
 * delle quote e si pagano le rendite.
 */
Barter.prototype.EconomiaRaccolto = function(cmpPlayer, ent, quantita, risorsa)
{
	this.EconomiaPulisciQuote();
	const edificio = this.economiaQuote && this.economiaQuote.get(ent);
	const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
	if (!edificio || !cmpOwnership || cmpOwnership.GetOwner() !== cmpPlayer.GetPlayerID())
		return;

	// Cibo e legna hanno il prezzo del momento; pietra e metallo, che nessuno consuma, valgono 1.
	const id = cmpPlayer.GetPlayerID();
	const domanda = this.economiaDomanda && this.economiaDomanda[id];
	const prezzo = domanda && domanda[risorsa] !== undefined ? this.EconomiaPrezzo(cmpPlayer, risorsa, domanda) : 1;
	const resa = ECONOMIA_TIPI_QUOTA[edificio.tipo].resa;

	const extra = this.EconomiaInteri(edificio.resti, risorsa, quantita * resa * edificio.unita.length);
	this.EconomiaSegna(cmpPlayer, risorsa === "food" ? "ciboExtra" : "materialiExtra", extra);
	cmpPlayer.AddResource(risorsa, extra);

	for (const unita of edificio.unita)
		this.EconomiaPagaRendita(cmpPlayer, unita, quantita * resa * prezzo * ECONOMIA_QUOTA_PARTE);
};

/**
 * Il giocatore ha venduto al mercato: i banchi con quote portano denari in piu', da fuori.
 * Il guadagno viene diviso tra tutti i mercati con quote, cosi' averne tanti non moltiplica il premio.
 * Restituisce quanti denari nuovi sono stati creati (cassa e rendite).
 */
Barter.prototype.EconomiaBanco = function(cmpPlayer, guadagno)
{
	this.EconomiaPulisciQuote();
	if (!this.economiaQuote || !(guadagno > 0))
		return 0;
	const mercati = [...this.economiaQuote].filter(([ent, edificio]) => edificio.tipo === "mercato" &&
		Engine.QueryInterface(ent, IID_Ownership).GetOwner() === cmpPlayer.GetPlayerID() && edificio.unita.length);
	let creati = 0;
	for (const [, edificio] of mercati)
	{
		const parte = guadagno * ECONOMIA_TIPI_QUOTA.mercato.resa / mercati.length;
		const extra = this.EconomiaInteri(edificio.resti, "denari", parte * edificio.unita.length);
		this.EconomiaSegna(cmpPlayer, "banco", extra);
		cmpPlayer.AddResource("denari", extra);
		for (const unita of edificio.unita)
			this.EconomiaPagaRendita(cmpPlayer, unita, parte * ECONOMIA_QUOTA_PARTE);
		creati += parte * edificio.unita.length * (1 + ECONOMIA_QUOTA_PARTE);
	}
	return creati;
};

/** Premio del civile in proporzione a quello che consegna. */
Barter.prototype.EconomiaCottimo = function(cmpPlayer, ent, quantita)
{
	if (this.EconomiaCategoria(ent) !== "civile")
		return;
	const scheda = this.EconomiaScheda(cmpPlayer, ent, "civile");
	const totale = (scheda.restoCottimo || 0) + quantita;
	const dovuto = Math.floor(totale / ECONOMIA_COTTIMO_OGNI);
	scheda.restoCottimo = totale - dovuto * ECONOMIA_COTTIMO_OGNI;
	const premio = Math.min(dovuto, Math.floor(cmpPlayer.GetResourceCounts().denari));
	if (premio <= 0)
		return;
	this.EconomiaSegna(cmpPlayer, "cottimo", premio);
	cmpPlayer.AddResource("denari", -premio);
	scheda.borsa += premio;
	scheda.cottimo = (scheda.cottimo || 0) + premio;
	scheda.cottimoOggi = (scheda.cottimoOggi || 0) + premio;
};

/** A fine giornata i guadagni di oggi diventano quelli di ieri. */
Barter.prototype.EconomiaGuadagniNuovoGiorno = function(unita)
{
	for (const ent of unita)
	{
		const scheda = this.economiaUnita && this.economiaUnita.get(ent);
		if (!scheda)
			continue;
		scheda.renditaIeri = scheda.renditaOggi || 0;
		scheda.cottimoIeri = scheda.cottimoOggi || 0;
		scheda.renditaOggi = 0;
		scheda.cottimoOggi = 0;
		scheda.resaIeri = scheda.resaOggi || 0;
		scheda.resaOggi = 0;
		scheda.schiaviIeri = scheda.schiaviOggi || 0;
		scheda.schiaviOggi = 0;
	}
};

/** Tutti gli uomini con una borsa e cio' che possiedono e guadagnano. Solo lettura. */
Barter.prototype.EconomiaElenco = function(giocatore)
{
	const elenco = [];
	if (giocatore <= 0)
		return elenco;
	const cmpTemplateManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager);
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
	{
		const stato = this.EconomiaStato(ent);
		if (!stato)
			continue;
		const scheda = this.economiaUnita && this.economiaUnita.get(ent) || {};
		elenco.push({
			"ent": ent,
			"template": cmpTemplateManager.GetCurrentTemplateName(ent),
			"nome": stato.nome,
			"umore": stato.umore,
			"umoreChiave": stato.umoreChiave || "",
			"umoreNome": stato.umoreNome || "",
			"livello": stato.livello,
			"mestiere": stato.legame ? { "guardia": "Guard of ", "suddito": "Subject of ", "schiavo": "Of " }[stato.legame] + stato.signoreNome :
				stato.sudditi ? stato.mestiere + " (" + (stato.sudditi.guardie + stato.sudditi.liberi + stato.sudditi.schiavi) + " subjects)" : stato.mestiere,
			"avanza": stato.puoMercante || stato.puoNotabile,
			"categoria": this.EconomiaCategoria(ent),
			"borsa": stato.borsa,
			"quote": stato.quote,
			"paga": stato.paga,
			"renditaOggi": scheda.renditaOggi || 0,
			"renditaIeri": scheda.renditaIeri || 0,
			"cottimoOggi": scheda.cottimoOggi || 0,
			"cottimoIeri": scheda.cottimoIeri || 0,
			"rendite": stato.rendite,
			"cottimo": scheda.cottimo || 0,
			"bottino": scheda.bottino || 0
		});
	}
	return elenco.sort((a, b) => b.quote - a.quote || b.rendite - a.rendite || b.borsa - a.borsa || a.ent - b.ent);
};
