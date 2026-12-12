// Mod economia: al mercato si compra e si vende solo con i denari.
// Barter e' il componente del gioco che gestisce il baratto; qui ne cambiamo due funzioni.
const economia_GetPrices = Barter.prototype.GetPrices;
Barter.prototype.GetPrices = function(cmpPlayer)
{
	const prices = economia_GetPrices.call(this, cmpPlayer);
	// Il denaro ha valore fisso: si muovono solo i prezzi delle merci.
	prices.buy.denari = Resources.GetResource("denari").truePrice;
	prices.sell.denari = Resources.GetResource("denari").truePrice;
	return prices;
};

const economia_ExchangeResources = Barter.prototype.ExchangeResources;
Barter.prototype.ExchangeResources = function(playerID, resourceToSell, resourceToBuy, amount)
{
	// Niente scambi diretti tra merci. L'intelligenza artificiale e' esclusa fino alla fase 11.
	if (resourceToSell === resourceToBuy ||
		resourceToSell !== "denari" && resourceToBuy !== "denari" && !QueryPlayerIDInterface(playerID)?.IsAI())
		return;

	// Il registro della cassa annota quanto il mercato ha fatto entrare o uscire.
	const cmpPlayer = QueryPlayerIDInterface(playerID);
	const conRegistro = cmpPlayer && !cmpPlayer.IsAI();
	if (conRegistro)
		this.EconomiaCassa(cmpPlayer);
	const prima = conRegistro && cmpPlayer.GetResourceCounts().denari;

	economia_ExchangeResources.call(this, playerID, resourceToSell, resourceToBuy, amount);

	if (!conRegistro)
		return;
	const differenza = cmpPlayer.GetResourceCounts().denari - prima;
	if (differenza)
		this.EconomiaSegna(cmpPlayer, differenza > 0 ? "vendite" : "acquisti", Math.abs(differenza));
	if (differenza > 0)
	{
		// Sulla roba comprata da poco i banchi non danno premi.
		const comprato = this.EconomiaRipesca("comprato", this.EconomiaChiaveAffare(playerID, resourceToSell), amount);
		this.EconomiaBanco(cmpPlayer, differenza * (amount - comprato.quanti) / amount);
	}
};
