// Mod economia, ordini sul campo: il Re, il generale e gli altri nobili guidati dal basso comandano i soldati vicini.
// "seguimi" raduna i soldati liberi attorno e li fa scortare; "fermi", "assalto" e "ritirata" valgono per chi e' stato
// radunato (se non c'e' ancora nessuno radunano prima chi e' vicino). Chi raccoglie, costruisce o lavora resta al suo posto.
// Finche' il capo e' guidato gli automatismi non toccano i suoi soldati; poi tornano liberi, ma finiscono l'ordine avuto.
const ECONOMIA_CAMPO_GRADI = {
	"re": { "raggio": 60, "massimo": 50 },
	"generale": { "raggio": 80, "massimo": 50 },
	"nobile": { "raggio": 40, "massimo": 20 }
};
const ECONOMIA_CAMPO_SOLDATI = ["fante", "cavaliere", "campione"];
const ECONOMIA_CAMPO_LAVORI = ["Gather", "GatherNearPosition", "ReturnResource", "DropAtNearestDropSite", "Repair", "Trade", "Garrison"];
const ECONOMIA_CAMPO_LONTANO = 150;   // metri: fin dove si puo' ordinare l'assalto
const ECONOMIA_CAMPO_LARGO = 12;      // metri: il gruppo arriva sparso, non tutto sullo stesso punto

/** Il grado di chi puo' comandare, altrimenti null. Solo lettura. */
Barter.prototype.EconomiaCampoGrado = function(ent)
{
	const scheda = this.economiaUnita && this.economiaUnita.get(ent);
	const cmpOwnership = Engine.QueryInterface(ent, IID_Ownership);
	if (!scheda || !cmpOwnership || scheda.ribelle)
		return null;
	return scheda.re ? "re" : !scheda.nobile ? null :
		this.EconomiaTitolare(cmpOwnership.GetOwner(), "generale") === ent ? "generale" : "nobile";
};

/** I soldati radunati da un capo che sono ancora vivi e dello stesso giocatore. Solo lettura. */
Barter.prototype.EconomiaCampoSeguito = function(capo)
{
	const giocatore = Engine.QueryInterface(capo, IID_Ownership)?.GetOwner();
	return (this.economiaCampo && this.economiaCampo.get(capo) || []).filter(ent =>
		Engine.QueryInterface(ent, IID_Ownership)?.GetOwner() === giocatore &&
		Engine.QueryInterface(ent, IID_Health)?.GetHitpoints() > 0);
};

/** Vero se e' agli ordini di un capo che in questo momento e' guidato. Solo lettura. */
Barter.prototype.EconomiaInCampo = function(ent)
{
	if (this.economiaCampo)
		for (const [capo, soldati] of this.economiaCampo)
			if (soldati.indexOf(ent) !== -1 && this.EconomiaGuidaDati(capo))
				return true;
	return false;
};

/** Aggiunge al seguito i soldati liberi piu' vicini, fino al massimo del grado. */
Barter.prototype.EconomiaCampoRaduna = function(giocatore, capo, grado)
{
	const { raggio, massimo } = ECONOMIA_CAMPO_GRADI[grado];
	const seguito = this.EconomiaCampoSeguito(capo);
	const qui = Engine.QueryInterface(capo, IID_Position).GetPosition2D();
	const liberi = [];
	for (const ent of Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetEntitiesByPlayer(giocatore))
	{
		const scheda = this.economiaUnita.get(ent);
		const posto = Engine.QueryInterface(ent, IID_Position);
		const cmpUnitAI = Engine.QueryInterface(ent, IID_UnitAI);
		if (ent === capo || !scheda || scheda.nobile || scheda.re || scheda.officina || !posto || !posto.IsInWorld() || !cmpUnitAI ||
			seguito.indexOf(ent) !== -1 || ECONOMIA_CAMPO_SOLDATI.indexOf(this.EconomiaCategoria(ent)) === -1 ||
			// Le guardie di un altro nobile restano con lui.
			scheda.legame === "guardia" && scheda.signore !== capo ||
			cmpUnitAI.order && ECONOMIA_CAMPO_LAVORI.indexOf(cmpUnitAI.order.type) !== -1 || this.EconomiaGuidato(ent))
			continue;
		const distanza = qui.distanceTo(posto.GetPosition2D());
		if (distanza <= raggio && Engine.QueryInterface(ent, IID_Health)?.GetHitpoints() > 0)
			liberi.push([ent, distanza]);
	}
	liberi.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
	for (const [ent] of liberi.slice(0, Math.max(0, massimo - seguito.length)))
		seguito.push(ent);
	this.economiaCampo.set(capo, seguito);
	return seguito;
};

/** Ordini: "seguimi", "fermi", "assalto" (x, z oppure bersaglio), "ritirata". Vero se l'azione era una di queste. */
Barter.prototype.EconomiaCampoOrdine = function(giocatore, capo, ordine, x, z, bersaglio)
{
	if (["seguimi", "fermi", "assalto", "ritirata"].indexOf(ordine) === -1)
		return false;
	const grado = this.EconomiaCampoGrado(capo);
	if (!grado)
		return true;
	if (!this.economiaCampo)
		this.economiaCampo = new Map();
	// Via i capi che non ci sono piu'.
	for (const altro of Array.from(this.economiaCampo.keys()))
		if (!Engine.QueryInterface(altro, IID_Ownership))
			this.economiaCampo.delete(altro);

	const prima = this.EconomiaCampoSeguito(capo);
	const seguito = ordine === "seguimi" || !prima.length ? this.EconomiaCampoRaduna(giocatore, capo, grado) : prima;
	if (!seguito.length)
	{
		this.EconomiaAvviso(giocatore, "No free soldiers nearby: those gathering or working do not leave their place.");
		return true;
	}

	const qui = Engine.QueryInterface(capo, IID_Position).GetPosition2D();
	const nemico = ordine === "assalto" && bersaglio && Engine.QueryInterface(bersaglio, IID_Position);
	const mira = !!nemico && nemico.IsInWorld() &&
		Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager).GetLosVisibility(bersaglio, giocatore) === "visible";
	if (mira)
	{
		x = nemico.GetPosition2D().x;
		z = nemico.GetPosition2D().y;
	}
	if (ordine === "assalto")
	{
		if (!Number.isFinite(x) || !Number.isFinite(z))
			return true;
		const distanza = Math.euclidDistance2D(qui.x, qui.y, x, z);
		if (distanza > ECONOMIA_CAMPO_LONTANO)
		{
			x = qui.x + (x - qui.x) * ECONOMIA_CAMPO_LONTANO / distanza;
			z = qui.y + (z - qui.y) * ECONOMIA_CAMPO_LONTANO / distanza;
		}
	}
	let casa = null;
	if (ordine === "ritirata")
	{
		for (const centro of this.EconomiaCentri(giocatore))
		{
			const la = Engine.QueryInterface(centro, IID_Position)?.GetPosition2D();
			if (la && (!casa || qui.distanceTo(la) < qui.distanceTo(casa)))
				casa = la;
		}
		if (!casa)
		{
			this.EconomiaAvviso(giocatore, "There is no civic centre to retreat to.");
			return true;
		}
	}

	const posti = seguito.map(ent => Engine.QueryInterface(ent, IID_Position));
	const dentro = posti.filter(posto => posto && posto.IsInWorld()).map(posto => posto.GetPosition2D());
	const mezzoX = dentro.reduce((somma, p) => somma + p.x, 0) / (dentro.length || 1);
	const mezzoZ = dentro.reduce((somma, p) => somma + p.y, 0) / (dentro.length || 1);
	for (let i = 0; i < seguito.length; ++i)
	{
		const cmpUnitAI = Engine.QueryInterface(seguito[i], IID_UnitAI);
		// Chi nel frattempo e' entrato in un edificio o e' guidato da solo non si muove.
		if (!cmpUnitAI || !posti[i] || !posti[i].IsInWorld() || this.EconomiaGuidaDati(seguito[i]))
			continue;
		Engine.QueryInterface(cmpUnitAI.GetFormationController(), IID_Formation)?.RemoveMembers([seguito[i]]);
		if (ordine === "seguimi")
		{
			cmpUnitAI.Guard(capo, false);
			continue;
		}
		cmpUnitAI.RemoveGuard();
		if (ordine === "fermi")
			cmpUnitAI.Stop(false);
		else if (ordine === "ritirata")
			cmpUnitAI.WalkToPointRange(casa.x, casa.y, 20, 35, false);
		else if (mira && cmpUnitAI.CanAttack(bersaglio))
			cmpUnitAI.Attack(bersaglio, false);
		else
		{
			const largo = v => Math.max(-ECONOMIA_CAMPO_LARGO, Math.min(ECONOMIA_CAMPO_LARGO, v));
			const p = posti[i].GetPosition2D();
			cmpUnitAI.WalkAndFight(x + largo(p.x - mezzoX), z + largo(p.y - mezzoZ), { "attack": ["Unit", "Structure"] }, false);
		}
	}
	return true;
};
