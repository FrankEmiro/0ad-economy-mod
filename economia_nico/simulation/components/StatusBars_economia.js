// Mod economia: barra dorata della borsa, subito sotto la barra della salute.
// Come le altre barre si vede sulle unita' selezionate.
// L'elenco delle barre va dal basso verso l'alto: inserita prima di HealthBar sta sotto.
StatusBars.prototype.Sprites.splice(StatusBars.prototype.Sprites.indexOf("HealthBar"), 0, "PurseBar");

StatusBars.prototype.AddPurseBar = function(cmpOverlayRenderer, yoffset)
{
	if (!this.enabled)
		return 0;

	const dati = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaStato(this.entity);
	if (!dati || dati.schiavo)
		return 0;

	return this.AddBar(cmpOverlayRenderer, yoffset, "purse", Math.min(1, dati.borsa / dati.piena));
};

// La faccina della contentezza sta sopra le barre e si vede sempre, anche senza selezionare.
StatusBars.prototype.Sprites.splice(StatusBars.prototype.Sprites.indexOf("HealthBar") + 1, 0, "EconomiaFaccina");

// Quali faccine mostrare: modo 0 = nessuna, 1 = solo i problemi (scontenti, in rivolta e i nobili), 2 = tutte.
// Il gruppo restringe la scelta a una categoria. Si cambia con "EconomiaFaccine" (solo disegno, per chi gioca).
StatusBars.prototype.economiaModoFaccine = 1;
StatusBars.prototype.economiaGruppoFaccine = "tutti";

StatusBars.prototype.AddEconomiaFaccina = function(cmpOverlayRenderer, yoffset)
{
	const modo = StatusBars.prototype.economiaModoFaccine;
	if (modo === 0)
		return 0;
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	const dati = cmpBarter.EconomiaStato(this.entity);
	if (!dati || dati.umore === null)
		return 0;
	const filtro = StatusBars.prototype.economiaGruppoFaccine;
	if (modo === 1 || filtro !== "tutti")
	{
		const gruppo = cmpBarter.EconomiaGruppoMorale(this.entity);
		if (filtro !== "tutti" && gruppo !== filtro)
			return 0;
		if (modo === 1 && dati.umoreChiave !== "scontento" && dati.umoreChiave !== "rivolta" && gruppo !== "nobili")
			return 0;
	}

	// Nelle visuali ravvicinate l'interfaccia rimpicciolisce la faccina.
	const lato = +this.template.BarWidth * 0.5 * (StatusBars.prototype.economiaScalaFaccina || 1);
	cmpOverlayRenderer.AddSprite(
		"art/textures/ui/session/icons/contentezza_" + dati.umoreChiave + ".png",
		{ "x": -lato / 2, "y": yoffset + 0.1 },
		{ "x": lato / 2, "y": yoffset + 0.1 + lato },
		{ "x": 0, "y": +this.template.HeightOffset, "z": 0 },
		"255 255 255 255");
	return lato + 0.2;
};

// La bandiera dell'ambasciatore, sempre visibile: bianca piena se e' neutrale, bianca trasparente se non lo e', rossa se ha tradito.
StatusBars.prototype.Sprites.splice(StatusBars.prototype.Sprites.indexOf("HealthBar") + 1, 0, "EconomiaBandiera");

StatusBars.prototype.AddEconomiaBandiera = function(cmpOverlayRenderer, yoffset)
{
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	const dati = cmpBarter.economiaAmbasciatori && cmpBarter.economiaAmbasciatori.get(this.entity);
	if (!dati)
		return 0;
	const lato = +this.template.BarWidth * 0.9;
	cmpOverlayRenderer.AddSprite(
		"art/textures/ui/session/icons/" + (dati.traditore ? "bandiera_rossa" : "bandiera_bianca") + ".png",
		{ "x": -lato / 2, "y": yoffset + 0.1 },
		{ "x": lato / 2, "y": yoffset + 0.1 + lato },
		{ "x": 0, "y": +this.template.HeightOffset, "z": 0 },
		dati.neutrale || dati.traditore ? "255 255 255 255" : "255 255 255 120");
	return lato + 0.2;
};
