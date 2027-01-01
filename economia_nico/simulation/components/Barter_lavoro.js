// Mod economia: i civili che non fanno niente vanno da soli a lavorare come artigiani nelle botteghe con un posto libero.
// Acceso di default; il giocatore lo spegne con il bottone nella schermata dell'economia (Alt+R). Solo simulazione, niente Math.random.

Barter.prototype.economiaLavoroDati = {
	"ogniSecondi": 10,     // ogni quanto guarda chi e' fermo
	"massimoPerGiro": 2,   // quanti ne manda per giocatore a ogni giro
	"distanzaMassima": 220 // metri: non manda nessuno in una bottega troppo lontana
};

Barter.prototype.EconomiaLavoroAutoAcceso = function(giocatore)
{
	return !this.economiaLavoroSpento || !this.economiaLavoroSpento.has(giocatore);
};

/** Ordine del giocatore: acceso true o false. */
Barter.prototype.EconomiaLavoroAutoCambia = function(giocatore, acceso)
{
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer))
		return;
	if (!this.economiaLavoroSpento)
		this.economiaLavoroSpento = new Set();
	if (acceso)
		this.economiaLavoroSpento.delete(giocatore);
	else
		this.economiaLavoroSpento.add(giocatore);
	this.EconomiaAvviso(giocatore, acceso ? "Automatic work on: idle people go to work in free shops." :
		"Automatic work off: idle civilians stay idle until you give an order.");
};

Barter.prototype.EconomiaLavoroAutoSecondo = function()
{
	const d = this.economiaLavoroDati;
	if (!this.economiaUnita || this.economiaSecondo % d.ogniSecondi !== 3)
		return;
	const cmpRange = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const numero = Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers();
	for (let giocatore = 1; giocatore < numero; ++giocatore)
	{
		const cmpPlayer = QueryPlayerIDInterface(giocatore);
		if (!cmpPlayer || !Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaAttivo(cmpPlayer) || !this.EconomiaLavoroAutoAcceso(giocatore))
			continue;
		let mandati = 0;
		for (const ent of cmpRange.GetEntitiesByPlayer(giocatore))
		{
			if (mandati >= d.massimoPerGiro)
				break;
			const scheda = this.economiaUnita.get(ent);
			if (!scheda || scheda.nobile || this.EconomiaGuidato(ent) || !this.EconomiaPuoArtigiano(ent))
				continue;
			const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
			const cmpPos = Engine.QueryInterface(ent, IID_Position);
			if (!cmpUnitAI || !cmpPos || !cmpPos.IsInWorld() || cmpUnitAI.GetCurrentState().indexOf("IDLE") === -1)
				continue;
			// Dove comanda il pilota automatico ci pensa lui: altrimenti finirebbero tutti in bottega e nessuno costruirebbe.
			if (this.EconomiaPilotaComanda(giocatore, cmpPos.GetPosition2D()))
				continue;
			const officina = this.EconomiaOfficinaVicina(giocatore, ent);
			const dove = officina !== null && Engine.QueryInterface(officina, IID_Position);
			if (!dove || !dove.IsInWorld() || cmpPos.GetPosition2D().distanceTo(dove.GetPosition2D()) > d.distanzaMassima)
				continue;
			this.EconomiaOrdineArtigiano(giocatore, [ent], "lavora");
			++mandati;
		}
	}
};
