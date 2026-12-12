// Mod economia: il drago. Un prete lo crea pagando; vive finche' non muore, poi se ne puo' creare un altro (sempre pagando).
// Vola (come gli uccelli del mod), morde forte e quando combatte sputa fuoco (il fuoco del mod: Barter_fuoco.js).
// Dalla 0.0.57 il modello ha uno scheletro con animazioni (riposo, cammino, attacco, morte): niente piu' ali separate.

Barter.prototype.economiaDragoDati = {
	"costo": 400,         // denari dalla cassa
	"raggioFuoco": 25,    // metri: da qui il drago sputa fuoco sul bersaglio
	"bocca": 8,           // metri: la bocca sta davanti al centro del drago
	"attesaFuoco": 4,     // secondi tra due sputi
	"ala": 0.8,           // metri: distanza laterale della spalla dal centro (crea_drago.py)
	"alaAvanti": 0.72,    // metri: la spalla e' un po' davanti al centro
	"alaAlto": 2.36,      // metri: altezza della spalla sul corpo
	"battito": 0.55,      // radianti: apertura del battito d'ali
	"periodo": 6          // passi da 200 ms per un battito completo (1,2 s)
};

Barter.prototype.EconomiaDragoVivo = function(rec)
{
	const v = rec && Engine.QueryInterface(rec.ent, IID_Health);
	return !!(v && v.GetHitpoints() > 0);
};

Barter.prototype.EconomiaOrdineDrago = function(giocatore, unita, modelloGioco)
{
	if (giocatore < 1)
		return;
	if (!this.economiaDraghi) this.economiaDraghi = {};
	const d = this.economiaDragoDati;
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	let mago = null, inMondo = false;
	for (const ent of unita.slice(0, 40))
	{
		const id = Engine.QueryInterface(ent, IID_Identity);
		const cmpPos = Engine.QueryInterface(ent, IID_Position);
		const cmpOwn = Engine.QueryInterface(ent, IID_Ownership);
		if (!id || !id.HasClass("Healer") || !cmpPos || !cmpPos.IsInWorld() || !cmpOwn || cmpOwn.GetOwner() != giocatore)
			continue;
		inMondo = true;
		if (this.EconomiaDragoVivo(this.economiaDraghi[ent]))
			continue;
		mago = ent;
		break;
	}
	if (mago === null)
		return this.EconomiaAvviso(giocatore, inMondo ? "Every priest already has a living dragon." : "Only priests can create a dragon.");
	if (!cmpPlayer || cmpPlayer.GetResourceCounts().denari < d.costo)
		return this.EconomiaAvviso(giocatore, "Not enough denarii to create the dragon (" + d.costo + ").");
	const dove = Engine.QueryInterface(mago, IID_Position).GetPosition2D();
	const drago = Engine.AddEntity(modelloGioco ? "gaia/economia_drago_gioco" : "gaia/economia_drago");
	if (!drago)
		return;
	this.EconomiaSegna(cmpPlayer, "doni", d.costo);
	cmpPlayer.AddResource("denari", -d.costo);
	Engine.QueryInterface(drago, IID_Position).JumpTo(dove.x + 3, dove.y + 3);
	Engine.QueryInterface(drago, IID_Ownership).SetOwner(giocatore);
	Engine.QueryInterface(drago, IID_UnitAI)?.SwitchToStance("defensive");
	if (this.economiaUccelli === undefined)
		this.EconomiaCreaUccelli();
	this.economiaUccelli.push(drago);
	const ali = [];   // dalla 0.0.57 il drago ha le ali nel modello
	this.economiaDraghi[mago] = { "ent": drago, "ali": ali, "giocatore": giocatore, "fuoco": 0, "vola": true };
	if (!this.economiaDragoTimer)
	{
		this.economiaDragoTimer = true;
		this.economiaDragoFase = 0;
		Engine.QueryInterface(SYSTEM_ENTITY, IID_Timer).SetInterval(SYSTEM_ENTITY, IID_Barter, "EconomiaDragoAli", 200, 200, null);
	}
	this.EconomiaDragoAli();
	this.EconomiaAvviso(giocatore, (modelloGioco ? "The priest has created a destroyer dragon (800 health): it tears down walls and buildings." : "The priest has created a hunter dragon (800 health): strong against units."));
};

/** Se il drago vola (default) o cammina. Solo lettura. */
Barter.prototype.EconomiaDragoVola = function(ent)
{
	if (!this.economiaDraghi)
		return true;
	for (const k of Object.keys(this.economiaDraghi))
		if (this.economiaDraghi[k].ent === ent)
			return this.economiaDraghi[k].vola !== false;
	return true;
};

/** Bottoni Vola / Cammina: valgono per i draghi scelti e per quelli dei preti scelti. */
Barter.prototype.EconomiaOrdineDragoModo = function(giocatore, unita, vola)
{
	if (giocatore < 1 || !this.economiaDraghi)
		return;
	for (const ent of unita.slice(0, 40))
		for (const k of Object.keys(this.economiaDraghi))
		{
			const rec = this.economiaDraghi[k];
			if (rec.giocatore == giocatore && (rec.ent === ent || +k === ent))
				rec.vola = !!vola;
		}
	this.EconomiaDragoAli();
};

/** Ogni 200 ms: le ali seguono il drago e battono (la fase e' un contatore, uguale su tutti i computer). */
Barter.prototype.EconomiaDragoAli = function()
{
	if (!this.economiaDraghi)
		return;
	const dd = this.economiaDragoDati;
	this.economiaDragoFase = (this.economiaDragoFase || 0) + 1;
	const batti = dd.battito * Math.sin(2 * Math.PI * this.economiaDragoFase / dd.periodo);
	for (const k of Object.keys(this.economiaDraghi))
	{
		const rec = this.economiaDraghi[k];
		if (!this.EconomiaDragoVivo(rec))
		{
			for (const a of rec.ali)
				if (a !== INVALID_ENTITY && Engine.QueryInterface(a, IID_Position))
					Engine.DestroyEntity(a);
			delete this.economiaDraghi[k];
			continue;
		}
		Engine.QueryInterface(rec.ent, IID_Visual)?.SetVariant("economiaDragoModo", rec.vola === false ? "economia_dragoterra" : "economia_dragovola");
		const cmpPos = Engine.QueryInterface(rec.ent, IID_Position);
		if (!cmpPos || !cmpPos.IsInWorld())
			continue;
		const p = cmpPos.GetPosition2D(), rot = cmpPos.GetRotation().y, quota = cmpPos.GetHeightOffset();
		const s = Math.sin(rot), c = Math.cos(rot);
		rec.ali.forEach((a, i) =>
		{
			const cmpAla = Engine.QueryInterface(a, IID_Position);
			if (!cmpAla)
				return;
			const lx = (i == 0 ? -1 : 1) * dd.ala, lz = dd.alaAvanti;
			cmpAla.MoveTo(p.x + lx * c + lz * s, p.y - lx * s + lz * c);
			cmpAla.SetYRotation(rot);
			cmpAla.SetHeightOffset(quota + dd.alaAlto);
			cmpAla.SetXZRotation(0, i == 0 ? batti : -batti);
		});
	}
};

/** Ogni secondo: se il drago combatte e il bersaglio e' a tiro, sputa fuoco su di lui. */
Barter.prototype.EconomiaDragoSecondo = function()
{
	if (!this.economiaDraghi)
		return;
	const dd = this.economiaDragoDati;
	for (const k of Object.keys(this.economiaDraghi))
	{
		const rec = this.economiaDraghi[k];
		if (!this.EconomiaDragoVivo(rec))
			continue;
		const cmpAI = Engine.QueryInterface(rec.ent, IID_UnitAI);
		const cmpPos = Engine.QueryInterface(rec.ent, IID_Position);
		if (!cmpAI || !cmpPos || !cmpPos.IsInWorld() || cmpAI.GetCurrentState().indexOf("COMBAT") === -1)
			continue;
		const bersaglio = cmpAI.orderQueue && cmpAI.orderQueue[0] && cmpAI.orderQueue[0].data && cmpAI.orderQueue[0].data.target;
		const cmpBers = bersaglio && Engine.QueryInterface(bersaglio, IID_Position);
		if (!cmpBers || !cmpBers.IsInWorld() || this.economiaSecondo - rec.fuoco < dd.attesaFuoco)
			continue;
		const a = cmpPos.GetPosition2D(), b = cmpBers.GetPosition2D();
		const dx = b.x - a.x, dz = b.y - a.y, dist = Math.hypot(dx, dz);
		if (dist > dd.raggioFuoco)
			continue;
		// Il fuoco esce dalla bocca: parte davanti alla testa e arriva al bersaglio. Se il bersaglio e' di fianco o dietro, aspetta che il drago si giri.
		const rot = cmpPos.GetRotation().y;
		const fx = Math.sin(rot), fz = Math.cos(rot);
		if (dist > 1 && (dx * fx + dz * fz) / dist < 0.5)
			continue;
		rec.fuoco = this.economiaSecondo;
		const lungo = Math.min(dd.bocca, dist);
		this.EconomiaFuocoLinea(rec.giocatore, a.x + fx * lungo, a.y + fz * lungo, b.x, b.y);
	}
};

/** Se l'entita' e' uno dei draghi creati dai preti. Solo lettura. */
Barter.prototype.EconomiaEUnDrago = function(ent)
{
	return !!this.economiaDraghi && Object.keys(this.economiaDraghi).some(k => this.economiaDraghi[k].ent === ent);
};
