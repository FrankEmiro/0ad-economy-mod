// Mod economia: al mercato si compra e si vende solo con i denari.
// Barter e' il componente del gioco che gestisce il baratto; qui ne cambiamo due funzioni.
// Chi gioca l'economia: ogni giocatore umano, e i computer che si presentano con il comando "economia-bot".
// Il computer normale (Petra) non si presenta, quindi resta escluso e gioca come nel gioco classico.
Barter.prototype.EconomiaAttivo = function(cmpPlayer)
{
	if (!cmpPlayer)
		return false;
	if (!cmpPlayer.IsAI())
		return true;
	return !!(this.economiaBot && this.economiaBot[cmpPlayer.GetPlayerID()]);
};

// Un computer dichiara di conoscere l'economia: da ora e' trattato come un giocatore umano.
Barter.prototype.EconomiaBotAnnuncia = function(giocatore)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !cmpPlayer.IsAI() || giocatore <= 0)
		return;
	if (!this.economiaBot)
		this.economiaBot = {};
	this.economiaBot[giocatore] = true;
};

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
	// Niente scambi diretti tra merci. Vale anche per i computer che si sono presentati.
	if (resourceToSell === resourceToBuy ||
		resourceToSell !== "denari" && resourceToBuy !== "denari" && Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(QueryPlayerIDInterface(playerID)))
		return;

	// Il registro della cassa annota quanto il mercato ha fatto entrare o uscire.
	const cmpPlayer = QueryPlayerIDInterface(playerID);
	const conRegistro = cmpPlayer && Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer);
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
