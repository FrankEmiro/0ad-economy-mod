// Mod economia: si ricorda da quale campo viene il cibo trasportato e, alla consegna,
// paga cottimo, quote e rendite. Il computer avversario resta escluso.
const economia_PerformGather = ResourceGatherer.prototype.PerformGather;
ResourceGatherer.prototype.PerformGather = function(data, lateness)
{
	const bersaglio = this.target;
	const prima = this.carrying.food || 0;
	economia_PerformGather.call(this, data, lateness);
	// Protezione: un carico non numerico (NaN) farebbe abortire il gioco in rete al controllo di sincronia.
	for (const t in this.carrying)
		if (!Number.isFinite(this.carrying[t]))
			this.carrying[t] = 0;
	const raccolto = (this.carrying.food || 0) - prima;
	if (raccolto > 0 && Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaTipo(bersaglio) === "campo")
	{
		if (!this.economiaCampi)
			this.economiaCampi = new Map();
		this.economiaCampi.set(bersaglio, (this.economiaCampi.get(bersaglio) || 0) + raccolto);
	}
};

const economia_CommitResources = ResourceGatherer.prototype.CommitResources;
ResourceGatherer.prototype.CommitResources = function(target)
{
	const prima = Object.assign({}, this.carrying);
	economia_CommitResources.call(this, target);

	const consegnato = {};
	let totale = 0;
	for (const tipo in prima)
	{
		consegnato[tipo] = prima[tipo] - (this.carrying[tipo] || 0);
		totale += consegnato[tipo];
	}
	const cmpPlayer = QueryOwnerInterface(this.entity, IID_Player);
	if (!totale || !cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;

	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	cmpBarter.EconomiaCottimo(cmpPlayer, this.entity, totale);
	cmpBarter.EconomiaConsegnaSuddito(cmpPlayer, this.entity, consegnato);

	// Quello che arriva in un magazzino con quote rende di piu'.
	if (cmpBarter.EconomiaTipo(target) === "magazzino")
		for (const tipo in consegnato)
			if (consegnato[tipo] > 0)
				cmpBarter.EconomiaRaccolto(cmpPlayer, target, consegnato[tipo], tipo);

	if (!consegnato.food || !this.economiaCampi)
		return;
	let daCampi = 0;
	for (const quantita of this.economiaCampi.values())
		daCampi += quantita;
	// Se una parte del cibo annotato e' andata persa, i campi si dividono quello arrivato.
	const quota = Math.min(1, consegnato.food / daCampi);
	for (const [campo, quantita] of this.economiaCampi)
		cmpBarter.EconomiaRaccolto(cmpPlayer, campo, quantita * quota, "food");
	delete this.economiaCampi;
};

const economia_DropResources = ResourceGatherer.prototype.DropResources;
ResourceGatherer.prototype.DropResources = function()
{
	economia_DropResources.call(this);
	delete this.economiaCampi;
};

// Protezione: una capacita' non numerica produrrebbe NaN nel carico e nella riserva dell'albero (abort in rete).
const economia_GetCapacity = ResourceGatherer.prototype.GetCapacity;
ResourceGatherer.prototype.GetCapacity = function(resourceType)
{
	const c = economia_GetCapacity.call(this, resourceType);
	return Number.isFinite(c) ? c : 0;
};
