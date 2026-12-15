// Mod economia: nell'elenco delle costruzioni i centri cittadini e le fortezze compaiono solo a chi li puo' fondare
// (un nobile); la villa del nobile compare solo ai nobili.
const economia_GetEntitiesList = Builder.prototype.GetEntitiesList;
Builder.prototype.GetEntitiesList = function()
{
	const elenco = economia_GetEntitiesList.call(this);
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	const cmpOwnership = Engine.QueryInterface(this.entity, IID_Ownership);
	if (!cmpBarter || !cmpOwnership)
		return elenco;
	const giocatore = cmpOwnership.GetOwner();
	const cmpPlayer = giocatore > 0 && QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return elenco;
	// Il conto dei centri si aggiorna una volta al secondo: qui la domanda arriva molto spesso.
	const centri = cmpBarter.economiaCentri && cmpBarter.economiaCentri.get(giocatore);
	const nobile = !!cmpBarter.EconomiaSignore(giocatore, this.entity);
	const senzaCentri = cmpBarter.EconomiaPuoFondare(giocatore, [this.entity], centri) ? elenco :
		elenco.filter(modello => !cmpBarter.EconomiaEModelloCentro(modello));
	const risultato = nobile ? senzaCentri : senzaCentri.filter(modello => !cmpBarter.EconomiaEModelloFortezza(modello));
	const conVilla = nobile && risultato.indexOf(ECONOMIA_MODELLO_VILLA) === -1 ? [...risultato, ECONOMIA_MODELLO_VILLA] : risultato;
	// Le miniere con magazzino le costruisce chiunque possa costruire magazzini (si pagano solo con denari).
	if (risultato.some(modello => modello.indexOf("storehouse") !== -1))
		for (const miniera of ECONOMIA_MODELLI_MINIERA)
			if (conVilla.indexOf(miniera) === -1)
				return [...conVilla, ...ECONOMIA_MODELLI_MINIERA.filter(m => conVilla.indexOf(m) === -1)];
	return conVilla;
};
const ECONOMIA_MODELLI_MINIERA = ["structures/economia_miniera_pietra", "structures/economia_miniera_metallo"];
const ECONOMIA_MODELLO_VILLA = "structures/economia_villa";
