// Mod economia: il pilota automatico fa crescere la citta' anche dopo i primi minuti. Sceglie cosa producono le botteghe,
// compra con la cassa piena le materie che mancano, studia le migliorie e la fase successiva. Nessun caso: uguale su tutti i computer.

Barter.prototype.economiaSviluppoDati = {
	"senzaNobile": 3,          // senza un nobile in citta' il pilota lavora una volta ogni 3 giri (15 secondi invece di 5)
	"ogniProdotti": 30,        // secondi fra due controlli su cio' che producono le botteghe
	"cambioMinimo": 60,        // una bottega non cambia prodotto prima di questi secondi
	"vantaggio": 1.25,         // cambia solo se il prodotto nuovo conviene almeno di un quarto
	"scortaTipo": 5,           // pezzi per tipo sotto cui la citta' "ne ha bisogno" (gli stessi che la vendita automatica lascia)
	"riservaMaterie": { "food": 300, "wood": 200, "stone": 150, "metal": 150 }, // le botteghe del pilota non scendono sotto: servono per costruire
	"acquistoSotto": { "wood": 400, "stone": 300, "metal": 300 },               // sotto, la cassa piena compra
	"acquistoCiboAbitante": 15, "acquistoCibo": 300,
	"cassaAbitante": 8, "cassaBase": 300,  // denari che restano sempre in cassa
	"lotto": 100, "lotti": 4,  // unita' per acquisto e acquisti per giro
	"rincaro": 1.35            // se i prezzi sono saliti oltre, aspetta
};

/** Il giocatore ha scelto a mano cosa fa questa bottega ("chiudi" = la vuole chiusa): il pilota la lascia stare. */
Barter.prototype.EconomiaBottegaAMano = function(ent, scelta)
{
	if (!this.economiaProduzioneMano)
		this.economiaProduzioneMano = new Map();
	if (scelta)
		this.economiaProduzioneMano.set(ent, scelta);
	else
		this.economiaProduzioneMano.delete(ent);
};

Barter.prototype.EconomiaBottegaScelta = function(ent)
{
	return this.economiaProduzioneMano && this.economiaProduzioneMano.get(ent) || null;
};

/** Riaccendere il pilota gli rida' tutte le botteghe della citta'. */
Barter.prototype.EconomiaBottegheAlPilota = function(giocatore, centro)
{
	if (this.economiaProduzioneMano)
		for (const ent of [...this.economiaProduzioneMano.keys()])
			if (Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore && this.EconomiaChiaveMagazzino(giocatore, ent) === centro)
				this.economiaProduzioneMano.delete(ent);
};

/** Le scorte che questa bottega deve lasciare: null se non la governa il pilota. Solo lettura. */
Barter.prototype.EconomiaRiservaBottega = function(giocatore, officina)
{
	if (!this.economiaPiloti || !this.economiaPiloti.size || this.EconomiaBottegaScelta(officina) ||
		!this.economiaPiloti.has(this.EconomiaChiaveMagazzino(giocatore, officina)))
		return null;
	return this.EconomiaPilotaRiserva(giocatore);
};

/** Le scorte che le botteghe del pilota non toccano: per costruire e, per il cibo, per sfamare chi c'e'. Solo lettura. */
Barter.prototype.EconomiaPilotaRiserva = function(giocatore)
{
	const r = Object.assign({}, this.economiaSviluppoDati.riservaMaterie);
	r.food = Math.max(r.food, (QueryPlayerIDInterface(giocatore)?.GetPopulationCount() || 0) * 10);
	return r;
};

/** I livelli che una bottega fa secondo la materia prima disponibile: con poca solo i semplici, con tanta anche i migliori. Solo lettura. */
Barter.prototype.EconomiaPilotaLivelli = function(livelli, scorte)
{
	const avanzo = Math.min(...Object.keys(livelli[livelli.length - 1].ricetta).map(r => scorte[r] || 0));
	return avanzo < 500 ? [1, 0, 0, 0] : avanzo < 1000 ? [2, 1, 0, 0] : avanzo < 2000 ? [2, 2, 1, 0] : [1, 2, 2, 1];
};

/**
 * Quanto conviene produrre un gruppo di merci in questa citta': guadagno per secondo di lavoro al prezzo di oggi,
 * di piu' se ne mancano nel magazzino, di meno se se ne stanno gia' accumulando o se manca la materia prima. Solo lettura.
 */
Barter.prototype.EconomiaPilotaConvenienza = function(giocatore, centro, gruppo, scorte, pesi, uguali)
{
	const d = this.economiaSviluppoDati, merci = this.ECONOMIA_MERCI;
	const arma = this.ECONOMIA_EQUIP[gruppo], serie = arma || this.ECONOMIA_ABITI[gruppo];
	const riserva = this.EconomiaPilotaRiserva(giocatore);
	const livelli = serie ? this.EconomiaPilotaLivelli(serie.livelli, scorte) : [1];
	let valore = 0, somma = 0, scorta = 0, materia = true;
	livelli.forEach((peso, i) =>
	{
		const merce = serie ? gruppo + (i + 1) : gruppo;
		scorta += this.EconomiaScortaMerce(giocatore, centro, merce);
		if (!peso)
			return;
		const regole = merci[merce];
		let costo = 0;
		for (const r in regole.ricetta)
		{
			costo += regole.ricetta[r];
			materia = materia && scorte[r] - regole.ricetta[r] * 5 >= riserva[r];
		}
		valore += peso * Math.max(1, this.EconomiaPrezzoCitta(centro, merce) - costo) / (regole.secondi || this.ECONOMIA_SECONDI_PER_PEZZO_VISTA);
		somma += peso;
	});
	valore /= somma;
	if (scorta < d.scortaTipo)
		valore *= 2;
	else
		valore /= 1 + (scorta - d.scortaTipo) / 10;
	if (arma)
		valore *= 0.8 + 0.15 * pesi.mil;
	if (!materia)
		valore *= 0.1;
	return valore / (1 + uguali);
};

/** Ogni mezzo minuto ogni bottega del pilota controlla se le conviene fare altro; per giro ne cambia una per tipo di edificio. */
Barter.prototype.EconomiaPilotaProdotti = function(giocatore, cmpPlayer, centro, botteghe, pesi)
{
	const d = this.economiaSviluppoDati, ora = this.economiaSecondo;
	if (ora % d.ogniProdotti !== 0)
		return;
	if (!this.economiaProduzione)
		this.economiaProduzione = new Map();
	if (!this.economiaProdottoDa)
		this.economiaProdottoDa = new Map();
	const scorte = cmpPlayer.GetResourceCounts();
	const fanno = {};
	for (const ent of botteghe)
	{
		const gruppo = this.EconomiaGruppoBottega(ent);
		fanno[gruppo] = (fanno[gruppo] || 0) + 1;
	}
	const cambiati = new Set();
	for (const ent of botteghe)
	{
		if (this.EconomiaBottegaScelta(ent))
			continue;
		const tipo = this.EconomiaTipoOfficina(ent), attuale = this.EconomiaGruppoBottega(ent);
		let scelto = attuale;
		if (!cambiati.has(tipo) && ora - (this.economiaProdottoDa.get(ent) || 0) >= d.cambioMinimo)
		{
			let migliore = this.EconomiaPilotaConvenienza(giocatore, centro, attuale, scorte, pesi, fanno[attuale] - 1) * d.vantaggio;
			for (const { "gruppo": gruppo } of this.EconomiaScelteBottega(tipo))
			{
				if (gruppo === attuale)
					continue;
				const valore = this.EconomiaPilotaConvenienza(giocatore, centro, gruppo, scorte, pesi, fanno[gruppo] || 0);
				if (valore > migliore)
				{
					migliore = valore;
					scelto = gruppo;
				}
			}
		}
		if (scelto !== attuale)
		{
			cambiati.add(tipo);
			--fanno[attuale];
			fanno[scelto] = (fanno[scelto] || 0) + 1;
			this.economiaProduzione.set(ent, scelto);
			this.economiaProdottoDa.set(ent, ora);
			this.EconomiaRidisegnaBottega(ent);
		}
		const serie = this.ECONOMIA_EQUIP[scelto] || this.ECONOMIA_ABITI[scelto];
		if (serie)
			this.EconomiaImpostaPesi(ent, scelto, this.EconomiaPilotaLivelli(serie.livelli, scorte));
	}
};

/**
 * Con la cassa piena e un mercato in citta' compra cio' che manca per crescere, prima la scorta piu' bassa. Stessi prezzi e stesso
 * margine degli acquisti a mano. Con il commercio a 0 non compra niente.
 */
Barter.prototype.EconomiaPilotaAcquisti = function(giocatore, cmpPlayer, centro, pesi, servono)
{
	const d = this.economiaSviluppoDati;
	if (pesi.com <= 0 || this.economiaSecondo % 30 !== 0 || !this.economiaCitta || !this.economiaCitta.get(centro) || !this.EconomiaMercatoInCitta(giocatore, centro))
		return;
	const pop = cmpPlayer.GetPopulationCount();
	const soglie = Object.assign({ "food": d.acquistoCibo + pop * d.acquistoCiboAbitante }, d.acquistoSotto);
	const resta = d.cassaBase + pop * d.cassaAbitante;
	const comprato = {};
	let spesa = 0;
	for (let i = 0; i < d.lotti; ++i)
	{
		const scorte = cmpPlayer.GetResourceCounts();
		const manca = Object.keys(soglie).filter(r => scorte[r] < soglie[r] &&
			(this.economiaCitta.get(centro).pressione[r] === undefined || this.economiaCitta.get(centro).pressione[r] < d.rincaro))
			.sort((a, b) => scorte[a] / soglie[a] / (servono.has(a) ? 2 : 1) - scorte[b] / soglie[b] / (servono.has(b) ? 2 : 1))[0];
		if (!manca)
			break;
		const costo = this.EconomiaCostoAcquisto(giocatore, manca, centro, d.lotto, this.EconomiaQuotaScambio(centro, manca, d.lotto, 1));
		if (!(costo > 0) || scorte.denari - costo < resta)
			break;
		this.EconomiaCassa(cmpPlayer);
		cmpPlayer.AddResource("denari", -costo);
		this.EconomiaSegna(cmpPlayer, "acquisti", costo);
		this.EconomiaMuoviScorta(cmpPlayer, manca, d.lotto, centro);
		this.EconomiaMuoviPrezzo(centro, manca, d.lotto, 1);
		this.EconomiaSegnaAcquisto(giocatore, manca, centro, d.lotto, costo);
		comprato[manca] = (comprato[manca] || 0) + d.lotto;
		spesa += costo;
	}
	if (spesa)
		this.EconomiaAffare(giocatore, "The autopilot buys in " + this.economiaCitta.get(centro).nome + ": " +
			Object.keys(comprato).map(r => comprato[r] + " " + this.economiaSviluppoNomi[r]).join(", ") + " for " + spesa + ".");
};
Barter.prototype.economiaSviluppoNomi = { "food": "food", "wood": "wood", "stone": "stone", "metal": "metal" };

/** Solo con un nobile in citta': migliorie di magazzini e fattorie, poi la fase successiva. Restano sempre le scorte per vivere. */
Barter.prototype.EconomiaPilotaStudia = function(giocatore, cmpPlayer, cmpTech, centro, c, nLav)
{
	if (this.economiaSecondo % 30 !== 0 || nLav < 20 || !c.mercato)
		return null;
	for (const ent of c.studi)
		if (this.EconomiaPilotaMigliora(cmpPlayer, ent))
			break;
	const cmpResearcher = Engine.QueryInterface(centro, IID_Researcher);
	const cmpCoda = Engine.QueryInterface(centro, IID_ProductionQueue);
	const tech = nLav >= 30 && cmpResearcher && cmpTech ? cmpResearcher.GetTechnologiesList().find(t => typeof t === "string" && /^phase_city/.test(t)) : null;
	if (!tech || !cmpCoda || cmpCoda.HasQueuedProduction() || cmpTech.IsTechnologyResearched(tech) || cmpTech.IsInProgress(tech) || !cmpTech.CanResearch(tech))
		return null;
	const costo = TechnologyTemplates.Get(tech).cost || {}, sconto = cmpResearcher.GetTechCostMultiplier();
	const scorte = cmpPlayer.GetResourceCounts();
	if (Object.keys(costo).some(r => (scorte[r] || 0) < Math.ceil(+costo[r] * (sconto[r] || 1)) + 100))
		return null;
	if (cmpCoda.AddItem(tech, "technology", 1))
		this.EconomiaAvviso(giocatore, "The autopilot is researching the City Phase: then you can have champions.");
	return null;
};
