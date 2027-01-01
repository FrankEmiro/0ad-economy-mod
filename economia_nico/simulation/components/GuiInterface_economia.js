// Mod economia: se un'unita' viene sostituita (promozione, trasformazione) la borsa passa alla nuova.
// Si aggancia a GuiInterface perche' e' un componente del gioco che riceve gia' questo avviso.
const economia_OnGlobalEntityRenamed = GuiInterface.prototype.OnGlobalEntityRenamed;
GuiInterface.prototype.OnGlobalEntityRenamed = function(msg)
{
	economia_OnGlobalEntityRenamed.call(this, msg);
	Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaRinomina(msg.entity, msg.newentity);
};

// La borsa viene aggiunta alle informazioni che l'interfaccia chiede su un'unita'.
const economia_GetEntityState = GuiInterface.prototype.GetEntityState;
GuiInterface.prototype.GetEntityState = function(player, ent)
{
	const stato = economia_GetEntityState.call(this, player, ent);
	if (stato)
	{
		const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
		stato.economia = cmpBarter.EconomiaStato(ent);
		stato.economiaEdificio = cmpBarter.EconomiaStatoEdificio(ent);
		stato.economiaArruolo = cmpBarter.EconomiaStatoArruolo(player, ent);
		stato.economiaRecluta = cmpBarter.EconomiaPuoReclutare(player, ent);
		stato.economiaCorruzione = cmpBarter.EconomiaPrezzoCorruzione(player, ent);
		stato.economiaOfficina = cmpBarter.EconomiaStatoOfficina(ent);
		stato.economiaRotta = cmpBarter.EconomiaStatoRotta(ent);
		stato.economiaAmbasciatore = cmpBarter.EconomiaStatoAmbasciatore(ent);
		stato.economiaPilota = cmpBarter.EconomiaStatoPilota(player, ent);
		stato.economiaGuida = cmpBarter.EconomiaStatoGuida(ent);
		// Direzione in cui guarda: serve alla visuale ravvicinata.
		const cmpPosition = Engine.QueryInterface(ent, IID_Position);
		if (cmpPosition && cmpPosition.IsInWorld())
			stato.economiaAngolo = cmpPosition.GetRotation().y;
	}
	return stato;
};

// Il registro della cassa viaggia insieme alle informazioni sui giocatori.
const economia_GetSimulationState = GuiInterface.prototype.GetSimulationState;
GuiInterface.prototype.GetSimulationState = function()
{
	const stato = economia_GetSimulationState.call(this);
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	stato.players.forEach((giocatore, id) => { giocatore.economiaCassa = cmpBarter.EconomiaRegistro(id); });
	return stato;
};

// L'elenco degli uomini si chiede solo quando la sua finestra e' aperta.
const economia_ScriptCall = GuiInterface.prototype.ScriptCall;
GuiInterface.prototype.ScriptCall = function(player, name, args)
{
	if (name === "EconomiaRecluta")
		return Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaStatoRecluta(player, args.edificio);
	if (name === "EconomiaTrattative")
		return Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaTrattative(player);
	if (name === "EconomiaElenco")
		return Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaElenco(player);
	if (name === "EconomiaPopolo")
		return Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaPopolo(player);
	if (name === "EconomiaMerci")
		return Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaStatoMerci(player);
	if (name === "EconomiaCitta")
		return Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaStatoCitta(player);
	if (name === "EconomiaPolitica")
		return Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaStatoPolitica(player);
	if (name === "EconomiaMorale")
		return Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaMorale(player);
	if (name === "EconomiaFaccine")
	{
		// Solo disegno, come la scala: la partita non cambia.
		StatusBars.prototype.economiaModoFaccine = args.modo;
		StatusBars.prototype.economiaGruppoFaccine = args.gruppo;
		for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(player))
			Engine.QueryInterface(ent, IID_StatusBars)?.RegenerateSprites();
		return true;
	}
	if (name === "EconomiaScalaFaccine")
	{
		// Solo disegno, come le barre delle unita' selezionate: la partita non cambia.
		StatusBars.prototype.economiaScalaFaccina = args.scala;
		for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(player))
			Engine.QueryInterface(ent, IID_StatusBars)?.RegenerateSprites();
		return true;
	}
	return economia_ScriptCall.call(this, player, name, args);
};
