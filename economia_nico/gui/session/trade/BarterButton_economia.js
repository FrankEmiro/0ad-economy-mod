// Mod economia: se vendi una merce, l'unico acquisto possibile sono i denari.
const economia_BarterButtonUpdate = BarterButton.prototype.update;
BarterButton.prototype.update = function(viewedPlayer)
{
	economia_BarterButtonUpdate.call(this, viewedPlayer);

	if (this.barterButtonManager.selectedResource !== "denari" && this.resourceCode !== "denari")
		this.buyButton.hidden = true;
};
