// Mod economia: una riserva di risorse non deve mai diventare NaN (farebbe abortire il gioco in rete).
const economia_SupplyChange = ResourceSupply.prototype.Change;
ResourceSupply.prototype.Change = function(change)
{
	if (!Number.isFinite(change))
		return 0;
	if (!Number.isFinite(this.maxAmount))
		this.maxAmount = +this.template.Max || 0;
	if (!Number.isFinite(this.amount))
		this.amount = 0;
	return economia_SupplyChange.call(this, change);
};
