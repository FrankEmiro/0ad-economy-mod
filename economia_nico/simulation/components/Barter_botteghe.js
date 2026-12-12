// Mod economia, botteghe visibili: grembiule e gesto di lavoro agli artigiani, e accanto alle
// officine il banco, l'incudine e le merci che stanno in magazzino. Solo cose da vedere.

// Una cesta, cassa o rastrelliera in piu' ogni volta che la scorta raggiunge una di queste soglie.
const ECONOMIA_SCORTE_IN_VISTA = { "pane": [1, 5, 10], "attrezzi": [1, 5, 10], "armi": [1, 10] };
// Cosa si mette davanti a ciascun tipo di officina: modello e posto lungo la facciata.
const ECONOMIA_ARREDI = {
	"Farmstead": {
		"banco": ["economia_banco", -3.5],
		"merci": { "pane": ["economia_cesta", [0, 2.2, 4.4]] }
	},
	"House": { "banco": ["economia_banco", -3.5], "merci": {} },
	"Market": { "banco": ["economia_banco", -3.5], "merci": {} },
	"Forge": {
		"banco": ["economia_incudine", -2.5],
		"merci": {
			"attrezzi": ["economia_cassa", [0.5, 3, 5.5]],
			"armi": ["economia_rastrelliera", [-5.5, -8.5]]
		}
	}
};
const ECONOMIA_ARREDI_DISTANZA = 1.5;   // metri davanti alla facciata

/** Una volta al secondo, dopo il lavoro delle officine. */
Barter.prototype.EconomiaBotteghe = function(giocatore)
{
	if (!this.economiaUnita)
		return;
	for (const [ent, scheda] of this.economiaUnita)
		if (Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore)
			this.EconomiaGestoArtigiano(ent, scheda);
	this.EconomiaArredi(giocatore);
};

Barter.prototype.EconomiaGestoArtigiano = function(ent, scheda)
{
	const cmpVisual = Engine.QueryInterface(ent, IID_Visual);
	if (!cmpVisual)
		return;
	// Si ricorda l'unita' e non un si'/no: un'unita' sostituita va rivestita.
	if (!!scheda.officina !== (scheda.grembiule === ent))
	{
		if (scheda.officina)
			scheda.grembiule = ent;
		else
			delete scheda.grembiule;
		cmpVisual.SetVariant("economiaGrembiule", scheda.officina ? "economia_grembiule" : "economia_senzagrembiule");
		if (scheda.livello)
			this.EconomiaColora(ent, scheda.livello);
	}
	// Lavora davvero: e' al suo posto e non sta aspettando la materia prima.
	if (scheda.officina && scheda.alLavoro && scheda.lavoro < this.ECONOMIA_SECONDI_PER_PEZZO_VISTA)
	{
		const qui = Engine.QueryInterface(ent, IID_Position);
		const la = Engine.QueryInterface(scheda.officina, IID_Position);
		const verso = Vector2D.sub(la.GetPosition2D(), qui.GetPosition2D());
		if (scheda.gesto !== ent)
			qui.TurnTo(Math.atan2(verso.x, verso.y));
		scheda.gesto = ent;
		cmpVisual.SelectAnimation(this.EconomiaTipoOfficina(scheda.officina) === "Forge" ? "build" : "gather_fruit", false, 1.0);
	}
	else if (scheda.gesto !== undefined)
	{
		// Se ha avuto un ordine, il gesto e' gia' stato cambiato dal gioco.
		if (Engine.QueryInterface(ent, IID_UnitAI)?.IsIdle())
			cmpVisual.SelectAnimation("idle", false, 1.0);
		delete scheda.gesto;
	}
};

/** Dove va un oggetto: "lungo" metri di lato rispetto al centro della facciata. */
Barter.prototype.EconomiaPostoArredo = function(officina, lungo)
{
	const cmpPosition = Engine.QueryInterface(officina, IID_Position);
	const forma = Engine.QueryInterface(officina, IID_Footprint)?.GetShape();
	const fondo = !forma ? 8 : forma.type === "square" ? forma.depth / 2 : forma.radius;
	const angolo = cmpPosition.GetRotation().y;
	const centro = cmpPosition.GetPosition2D();
	const avanti = fondo + ECONOMIA_ARREDI_DISTANZA;
	return {
		"x": centro.x + Math.sin(angolo) * avanti + Math.cos(angolo) * lungo,
		"z": centro.y + Math.cos(angolo) * avanti - Math.sin(angolo) * lungo,
		"angolo": angolo
	};
};

/**
 * Gli oggetti stanno davanti alle officine con artigiani. La scorta e' unica per il giocatore:
 * se nessuno la sta producendo, si vede davanti alla prima officina adatta.
 */
Barter.prototype.EconomiaArredi = function(giocatore)
{
	if (!this.economiaArredi)
		this.economiaArredi = new Map();
	const officine = [];
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
		if (this.EconomiaTipoOfficina(ent) && Engine.QueryInterface(ent, IID_Position)?.IsInWorld())
		{
			officine.push([ent, this.EconomiaTipoOfficina(ent), this.EconomiaArtigiani(ent).length > 0]);
			// Il colore si perde cambiando proprietario o ricaricando: si ridà ogni secondo.
			if (this.ECONOMIA_BOTTEGHE_APRIBILI.includes(this.EconomiaTipoOfficina(ent)))
				this.EconomiaTingiBottega(ent, this.EconomiaTipoOfficina(ent));
		}
	const dati = this.economiaMerci && this.economiaMerci.get(giocatore);
	const voluti = new Map();
	for (const [ent, tipo, attiva] of officine)
	{
		const arredo = ECONOMIA_ARREDI[tipo];
		const elenco = {};
		if (attiva)
			elenco.banco = arredo.banco;
		for (const merce in arredo.merci)
		{
			const simili = officine.filter(o => o[1] === tipo);
			const mostra = simili.some(o => o[2]) ? attiva : simili[0][0] === ent;
			if (!mostra || !dati)
				continue;
			const [modello, posti] = arredo.merci[merce];
			ECONOMIA_SCORTE_IN_VISTA[merce].forEach((soglia, i) =>
			{
				const citta = this.EconomiaChiaveMagazzino(giocatore, ent);
				// La rastrelliera mostra tutte le armi in magazzino (spade, scudi e archi insieme).
				const pezzi = merce === "armi" ?
					Object.keys(this.ECONOMIA_MERCI).reduce((n, m) => n + (this.ECONOMIA_MERCI[m].tipo ? this.EconomiaScortaMerce(giocatore, citta, m) : 0), 0) :
					this.EconomiaScortaMerce(giocatore, citta, merce);
				if (pezzi >= soglia)
					elenco[merce + i] = [modello, posti[i]];
			});
		}
		voluti.set(ent, elenco);
	}
	for (const [officina, gruppo] of this.economiaArredi)
	{
		if (gruppo.padrone !== giocatore)
			continue;
		const elenco = voluti.get(officina) || {};
		for (const chiave in gruppo.oggetti)
			if (!elenco[chiave])
			{
				Engine.DestroyEntity(gruppo.oggetti[chiave]);
				delete gruppo.oggetti[chiave];
			}
		if (!voluti.has(officina))
			this.economiaArredi.delete(officina);
	}
	for (const [officina, elenco] of voluti)
	{
		let gruppo = this.economiaArredi.get(officina);
		if (gruppo && gruppo.padrone !== giocatore)
		{
			// L'officina e' passata di mano: gli oggetti di prima spariscono.
			for (const chiave in gruppo.oggetti)
				Engine.DestroyEntity(gruppo.oggetti[chiave]);
			gruppo = undefined;
		}
		if (!gruppo)
		{
			gruppo = { "padrone": giocatore, "oggetti": {} };
			this.economiaArredi.set(officina, gruppo);
		}
		for (const chiave in elenco)
		{
			if (gruppo.oggetti[chiave])
				continue;
			const [modello, lungo] = elenco[chiave];
			const posto = this.EconomiaPostoArredo(officina, lungo);
			const oggetto = Engine.AddEntity("special/" + modello);
			const cmpPosition = Engine.QueryInterface(oggetto, IID_Position);
			cmpPosition.JumpTo(posto.x, posto.z);
			cmpPosition.SetYRotation(posto.angolo);
			gruppo.oggetti[chiave] = oggetto;
		}
	}
};
