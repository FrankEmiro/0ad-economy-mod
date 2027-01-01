// Mod economia: il pilota automatico addestra i mercanti e ricerca la fase di citta' (senza la quale non esiste il mercato).

Barter.prototype.economiaPilotaMercantiDati = {
	"massimo": 12,            // mercanti in tutto il regno fatti dal pilota
	"ciboPerAbitante": 10,    // cibo che resta da parte per ogni abitante dopo aver pagato un mercante
	"metalloRiserva": 100,    // metallo che resta da parte
	"denariPerAbitante": 5,   // sotto questa cassa niente mercanti nuovi: anche loro vanno pagati
	"lavoratoriFase": 18,     // lavoratori (o il limite, se e' piu' basso) prima di pensare alla fase di citta'
	"legnoRiserva": 100
};

/** I mercati di terra finiti dove i mercanti del giocatore possono andare (suoi o di alleati), fuori dalle citta' in guerra. Solo lettura. */
Barter.prototype.EconomiaPilotaMercati = function(giocatore)
{
	const cmpDiplomacy = QueryPlayerIDInterface(giocatore, IID_Diplomacy);
	return this.EconomiaElencoMercati().filter(m =>
	{
		const padrone = Engine.QueryInterface(m, IID_Ownership)?.GetOwner();
		if (padrone !== giocatore && !(cmpDiplomacy && cmpDiplomacy.IsMutualAlly(padrone)) || !Engine.QueryInterface(m, IID_Market).HasType("land"))
			return false;
		const dati = this.economiaCitta && this.economiaCitta.get(this.EconomiaCittaDelMercato(m));
		return !(dati && dati.guerra);
	}).map(m => ({ "ent": m, "mio": Engine.QueryInterface(m, IID_Ownership).GetOwner() === giocatore, "citta": this.EconomiaCittaDelMercato(m) }));
};

/**
 * Un mercante per volta dal mercato di questa citta', tanti quanti dice la priorita' del commercio per ogni citta' con mercato.
 * Restituisce { "manca": [risorse] } se non puo' pagarlo, { "nota": testo } se non servirebbe a niente, oppure null.
 */
Barter.prototype.EconomiaPilotaMercanti = function(giocatore, cmpPlayer, centro, pesoCommercio, posti)
{
	const d = this.economiaPilotaMercantiDati;
	if (pesoCommercio <= 0)
		return null;
	const mercati = this.EconomiaPilotaMercati(giocatore);
	const qui = mercati.filter(m => m.mio && m.citta === centro);
	if (!qui.length)
		return null;
	if (!mercati.some(m => m.citta !== centro))
		return { "nota": "no merchants: a market is also needed in another city (yours or an ally's)" };

	const mie = new Set(mercati.filter(m => m.mio).map(m => m.citta));
	const voluti = Math.min(d.massimo, pesoCommercio * mie.size);
	let quanti = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore)
		.filter(e => Engine.QueryInterface(e, IID_Trader) && !Engine.QueryInterface(e, IID_Identity)?.HasClass("Ship")).length;
	for (const m of mercati)
		if (m.mio)
			for (const x of Engine.QueryInterface(m.ent, IID_ProductionQueue)?.GetQueue() || [])
				if (/support_trader$/.test(x.unitTemplate || ""))
					quanti += x.count || 1;
	if (quanti >= voluti || posti <= 0)
		return null;

	for (const m of qui)
	{
		const cmpTrainer = Engine.QueryInterface(m.ent, IID_Trainer);
		const cmpCoda = Engine.QueryInterface(m.ent, IID_ProductionQueue);
		if (!cmpTrainer || !cmpCoda || cmpCoda.HasQueuedProduction())
			continue;
		const modello = cmpTrainer.GetEntitiesList().find(n => /support_trader$/.test(n));
		if (!modello)
			continue;
		const scorte = cmpPlayer.GetResourceCounts();
		const pop = cmpPlayer.GetPopulationCount();
		const riserva = { "food": pop * d.ciboPerAbitante, "metal": d.metalloRiserva };
		const costo = this.EconomiaPilotaCosto(giocatore, modello);
		const manca = Object.keys(costo).filter(r => r !== "denari" && (scorte[r] || 0) - (riserva[r] || 0) < costo[r]);
		if ((scorte.denari || 0) - (costo.denari || 0) < pop * d.denariPerAbitante)
			manca.push("denari");
		if (manca.length)
			return { "manca": manca };
		cmpCoda.AddItem(modello, "unit", 1);
		return null;
	}
	return null;
};

/**
 * La fase di citta': il pilota la ricerca da solo appena i lavoratori bastano, perche' senza non si costruisce il mercato e la cassa si svuota.
 * Restituisce null se non c'e' niente da fare, altrimenti { "tech", "costo", "edifici" (true se non ci sono ancora gli edifici richiesti), "manca": [risorse] }. Solo lettura.
 */
Barter.prototype.EconomiaPilotaFase = function(cmpPlayer, cmpTech, centro, nLav, limiteLav)
{
	const d = this.economiaPilotaMercantiDati;
	const cmpResearcher = Engine.QueryInterface(centro, IID_Researcher);
	if (!cmpResearcher || !cmpTech || nLav < 1 || nLav < Math.min(limiteLav, d.lavoratoriFase))
		return null;
	const tech = cmpResearcher.GetTechnologiesList().find(t => typeof t === "string" && /^phase_town/.test(t));
	if (!tech || cmpTech.IsTechnologyResearched(tech) || cmpTech.IsInProgress(tech))
		return null;
	const costo = {}, base = TechnologyTemplates.Get(tech).cost || {}, sconto = cmpResearcher.GetTechCostMultiplier();
	for (const r in base)
		if (+base[r] > 0)
			costo[r] = Math.ceil(+base[r] * (sconto[r] || 1));
	const scorte = cmpPlayer.GetResourceCounts();
	const riserva = { "food": cmpPlayer.GetPopulationCount() * this.economiaPilotaDati.ciboPerAbitante, "wood": d.legnoRiserva };
	return { "tech": tech, "costo": costo, "edifici": !cmpTech.CanResearch(tech),
		"manca": Object.keys(costo).filter(r => (scorte[r] || 0) - (riserva[r] || 0) < costo[r]) };
};
