// Mod economia: chi si addestra in una fortezza o in una villa di un nobile gli giura fedelta' (Barter_fortezze.js).
const economia_Spawn = Trainer.prototype.Item.prototype.Spawn;
Trainer.prototype.Item.prototype.Spawn = function()
{
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	const nobile = cmpBarter && cmpBarter.economiaFeudi && cmpBarter.economiaFeudi.get(this.trainer);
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
