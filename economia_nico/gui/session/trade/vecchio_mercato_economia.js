// Mod economia: la vecchia finestra "Barter & Trade" di 0 A.D. e il pannello del mercato non servono piu':
// i mercanti sono automatici e le materie si vendono e si comprano nella schermata dell'economia (Alt+R).
TradeDialog.prototype.toggle = function()
{
	economiaMostraCitta();
};
TradeDialog.prototype.open = function()
{
	economiaMostraCitta();
};
TradeDialogButton.prototype.Tooltip = markForTranslation("Economy: cities, goods and merchants");
g_SelectionPanels.Barter.getItems = function()
{
	return [];
};
