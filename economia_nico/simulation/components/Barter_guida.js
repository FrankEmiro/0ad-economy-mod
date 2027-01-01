// Mod economia, guida dal basso: il giocatore muove un proprio uomo con i tasti (vedi gui/session/visuale_economia.js).
// Qui sta tutto quello che cambia la partita: il passo, la corsa con il fiato, e il fatto che nessun automatismo
// (pilota, lavoro automatico, rotte, scorte) dia ordini all'uomo mentre e' guidato. Un solo uomo guidato per giocatore.
const ECONOMIA_GUIDA_FIATO = 8000;        // millisecondi di corsa a fiato pieno
const ECONOMIA_GUIDA_RIPRESA = 0.5;       // camminando o da fermo il fiato torna a meta' della velocita' con cui si spende
const ECONOMIA_GUIDA_RIPARTE = 2000;      // chi ha finito il fiato torna a correre solo sopra questa soglia
const ECONOMIA_GUIDA_SCADENZA = 60000;    // senza notizie dal giocatore l'uomo torna libero (es. connessione caduta)
const ECONOMIA_GUIDA_PASSO_MASSIMO = 40;  // metri: un ordine dei tasti non manda mai piu' lontano

Barter.prototype.EconomiaGuidaOra = function()
{
	return Engine.QueryInterface(SYSTEM_ENTITY, IID_Timer).GetTime();
};

/** Quanto fiato ha adesso. Solo lettura: la usa anche l'interfaccia. */
Barter.prototype.EconomiaGuidaFiato = function(dati)
{
	const passati = this.EconomiaGuidaOra() - dati.quando;
	return Math.max(0, Math.min(ECONOMIA_GUIDA_FIATO, dati.fiato + (dati.corre ? -passati : passati * ECONOMIA_GUIDA_RIPRESA)));
};

/** I dati della guida se l'uomo e' guidato in questo momento, altrimenti null. Solo lettura. */
Barter.prototype.EconomiaGuidaDati = function(ent)
{
	if (this.economiaGuida)
		for (const dati of this.economiaGuida.values())
			if (dati.ent === ent)
				return dati.scade > this.EconomiaGuidaOra() ? dati : null;
	return null;
};

Barter.prototype.EconomiaGuidato = function(ent)
{
	return !!this.EconomiaGuidaDati(ent);
};

/** Vero se il giocatore lo sta muovendo con i tasti: non sceglie da solo chi attaccare o da chi fuggire. Solo lettura. */
Barter.prototype.EconomiaGuidaUbbidisce = function(ent)
{
	const dati = this.EconomiaGuidaDati(ent);
	return !!dati && !!dati.tasti;
};

/** Per l'interfaccia: fiato da 0 a 1. */
Barter.prototype.EconomiaStatoGuida = function(ent)
{
	const dati = this.EconomiaGuidaDati(ent);
	return dati && { "fiato": this.EconomiaGuidaFiato(dati) / ECONOMIA_GUIDA_FIATO, "corre": dati.corre, "stanco": dati.stanco };
};

/**
 * Ordine del giocatore. azione: "prendi" (anche per restare collegati), "lascia", "cammina" (x, z, corre), "ferma".
 * L'uomo e' gia' stato controllato dal gioco: appartiene al giocatore.
 */
Barter.prototype.EconomiaGuidaOrdine = function(giocatore, ent, azione, x, z, corre)
{
	const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	if (!this.economiaGuida)
		this.economiaGuida = new Map();
	let dati = this.economiaGuida.get(giocatore);

	if (azione === "lascia")
	{
		if (dati && dati.ent === ent)
		{
			this.economiaGuida.delete(giocatore);
			this.EconomiaGuidaFerma(ent, dati, cmpUnitAI);
			// Torna a badare a se stesso: da fermo si guarda di nuovo attorno.
			if (dati.tasti && cmpUnitAI && cmpUnitAI.GetCurrentState() === "INDIVIDUAL.IDLE")
				cmpUnitAI.Stop(false);
		}
		return;
	}
	if (!cmpUnitAI || cmpUnitAI.IsFormationController() || !cmpPosition || !cmpPosition.IsInWorld())
		return;

	const ora = this.EconomiaGuidaOra();
	if (!dati || dati.ent !== ent)
	{
		dati = { "ent": ent, "fiato": ECONOMIA_GUIDA_FIATO, "corre": false, "stanco": false, "quando": ora };
		this.economiaGuida.set(giocatore, dati);
	}
	dati.scade = ora + ECONOMIA_GUIDA_SCADENZA;
	dati.fiato = this.EconomiaGuidaFiato(dati);
	dati.quando = ora;
	if (!dati.fiato)
		dati.stanco = true;
	else if (dati.fiato >= ECONOMIA_GUIDA_RIPARTE)
		dati.stanco = false;

	if (azione === "ferma")
		this.EconomiaGuidaFerma(ent, dati, cmpUnitAI);
	if (azione !== "cammina" || !Number.isFinite(x) || !Number.isFinite(z))
	{
		// Se nel frattempo ha avuto un altro ordine non sta piu' correndo per noi.
		if (!this.EconomiaGuidaCammina(cmpUnitAI))
			dati.corre = false;
		return;
	}

	dati.tasti = true;
	const qui = cmpPosition.GetPosition2D();
	const distanza = Math.euclidDistance2D(qui.x, qui.y, x, z);
	if (distanza > ECONOMIA_GUIDA_PASSO_MASSIMO)
	{
		x = qui.x + (x - qui.x) * ECONOMIA_GUIDA_PASSO_MASSIMO / distanza;
		z = qui.y + (z - qui.y) * ECONOMIA_GUIDA_PASSO_MASSIMO / distanza;
	}
	if (this.EconomiaGuidaCammina(cmpUnitAI))
	{
		// Sta gia' camminando con i tasti: si sposta solo la meta, cosi' non si ferma a ogni curva.
		cmpUnitAI.order.data.x = x;
		cmpUnitAI.order.data.z = z;
		cmpUnitAI.MoveTo(cmpUnitAI.order.data);
	}
	else
	{
		// Chi e' in formazione ne esce, come con un ordine dato a lui solo.
		Engine.QueryInterface(cmpUnitAI.GetFormationController(), IID_Formation)?.RemoveMembers([ent]);
		cmpUnitAI.Walk(x, z, false, false);
		if (cmpUnitAI.order?.type === "Walk")
			cmpUnitAI.order.data.economiaGuida = true;
	}
	dati.corre = !!corre && !dati.stanco && this.EconomiaGuidaCammina(cmpUnitAI);
	if (this.EconomiaGuidaCammina(cmpUnitAI))
		cmpUnitAI.SetSpeedMultiplier(dati.corre ? cmpUnitAI.GetRunMultiplier() : 1);
};

/** Vero se l'uomo sta camminando per un ordine dato con i tasti. */
Barter.prototype.EconomiaGuidaCammina = function(cmpUnitAI)
{
	return !!cmpUnitAI && cmpUnitAI.order?.type === "Walk" && !!cmpUnitAI.order.data.economiaGuida &&
		cmpUnitAI.GetCurrentState() === "INDIVIDUAL.WALKING";
};

Barter.prototype.EconomiaGuidaFerma = function(ent, dati, cmpUnitAI)
{
	if (this.EconomiaGuidaCammina(cmpUnitAI))
		cmpUnitAI.Stop(false);
	dati.corre = false;
};
