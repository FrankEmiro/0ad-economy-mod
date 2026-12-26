// Mod economia: chi si addestra in una fortezza o in una villa di un nobile gli giura fedelta' (Barter_fortezze.js).
const economia_Spawn = Trainer.prototype.Item.prototype.Spawn;
Trainer.prototype.Item.prototype.Spawn = function()
{
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	const nobile = cmpBarter && cmpBarter.economiaFeudi && cmpBarter.economiaFeudi.get(this.trainer);
	if (this.templateName.endsWith("/economia_ambasciatore"))
		return this.EconomiaSpawnAmbasciatore(cmpBarter);
	if (nobile === undefined)
		return economia_Spawn.call(this);
	const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const prima = new Set(cmpRangeManager.GetEntitiesByPlayer(this.player));
	const risultato = economia_Spawn.call(this);
	for (const ent of cmpRangeManager.GetEntitiesByPlayer(this.player))
		if (!prima.has(ent) && Engine.QueryInterface(ent, IID_UnitAI))
			cmpBarter.EconomiaFedele(ent, nobile);
	return risultato;
};

// L'ambasciatore si registra appena nasce (Barter_ambasciatore.js).
Trainer.prototype.Item.prototype.EconomiaSpawnAmbasciatore = function(cmpBarter)
{
	const cmpRangeManager = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const risultato = economia_Spawn.call(this);
	for (const ent of cmpRangeManager.GetEntitiesByPlayer(this.player))
		if (cmpBarter.EconomiaEUnAmbasciatore(ent))
			cmpBarter.EconomiaAmbasciatoreNuovo(ent);
	return risultato;
};

// Ogni centro civico offre l'ambasciatore della sua civilta', gia' nella prima epoca.
const economia_CalculateEntitiesMap = Trainer.prototype.CalculateEntitiesMap;
Trainer.prototype.CalculateEntitiesMap = function()
{
	economia_CalculateEntitiesMap.call(this);
	const cmpIdentity = Engine.QueryInterface(this.entity, IID_Identity);
	if (!cmpIdentity || !cmpIdentity.HasClass("CivCentre"))
		return;
	const modello = "units/" + cmpIdentity.GetCiv() + "/economia_ambasciatore";
	if (Engine.QueryInterface(SYSTEM_ENTITY, IID_TemplateManager).TemplateExists(modello))
		this.entitiesMap.set("economia_ambasciatore", modello);
};

const economia_Queue = Trainer.prototype.Item.prototype.Queue;
Trainer.prototype.Item.prototype.Queue = function(trainCostMultiplier, batchTimeMultiplier)
{
	if (this.templateName.endsWith("/economia_ambasciatore"))
	{
		const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
		const giocatore = Engine.QueryInterface(this.trainer, IID_Ownership).GetOwner();
		const rifiuto = cmpBarter.EconomiaAmbasciatoreRifiuto(giocatore, this.count);
		if (rifiuto)
		{
			cmpBarter.EconomiaAvviso(giocatore, rifiuto);
			return false;
		}
	}
	return economia_Queue.call(this, trainCostMultiplier, batchTimeMultiplier);
};
