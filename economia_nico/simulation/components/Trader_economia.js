// Mod economia: premio a chi porta a termine un viaggio commerciale.
const economia_GenerateResources = Trader.prototype.GenerateResources;
Trader.prototype.GenerateResources = function(previousMarket, nextMarket)
{
	const guadagno = this.goods.amount && this.goods.amount.traderGain;
	economia_GenerateResources.call(this, previousMarket, nextMarket);
	const cmpPlayer = QueryOwnerInterface(this.entity, IID_Player);
	if (guadagno && cmpPlayer && Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaPremioViaggio(cmpPlayer, this.entity, guadagno);
};

// A ogni arrivo il mercante vende il suo carico e ne prende uno per la meta seguente.
const economia_PerformTrade = Trader.prototype.PerformTrade;
Trader.prototype.PerformTrade = function(currentMarket)
{
	const nextMarket = economia_PerformTrade.call(this, currentMarket);
	if (nextMarket !== INVALID_ENTITY)
		Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaMercanteArriva(this.entity, currentMarket, nextMarket);
	return nextMarket;
};
