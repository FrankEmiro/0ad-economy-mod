// Mod economia: fuoco e bombe tolgono salute senza passare dalle regole d'attacco: l'ambasciatore neutrale resta illeso.
const economia_Reduce = Health.prototype.Reduce;
Health.prototype.Reduce = function(amount)
{
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	if (cmpBarter && cmpBarter.EconomiaNeutrale(this.entity))
		return { "healthChange": 0 };
	return economia_Reduce.call(this, amount);
};
