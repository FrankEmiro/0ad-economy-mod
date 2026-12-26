// Mod economia: la bomba nascosta. Un'unita' la porta in un punto e la piazza (costa denari dalla cassa).
// La vede solo chi l'ha piazzata (template special/economia_bomba: Visibility Preview). Esplode quando un'unita' nemica
// le si avvicina, oppure quando il proprietario la fa esplodere. Nel raggio muoiono TUTTE le unita' (anche amiche) e
// gli edifici subiscono un danno fisso. Il mod non ha salvataggio: le bombe non si salvano.

Barter.prototype.economiaBombaDati = {
	"costo": 150,         // denari dalla cassa, pagati quando la bomba e' piazzata
	"raggio": 12,         // metri dell'esplosione
	"scatto": 3,          // metri: un nemico (unita' di un giocatore in guerra) a questa distanza la fa esplodere
	"dannoEdifici": 400,  // punti vita tolti a ogni edificio nel raggio (le unita' muoiono sempre)
	"massimo": 10         // bombe contemporanee per giocatore
};

Barter.prototype.EconomiaBombeDi = function(giocatore)
{
	return (this.economiaBombe || []).filter(b => b.giocatore == giocatore);
};

/** Ordine del giocatore: l'unita' scelta piu' vicina al punto ci va e piazza la bomba. */
Barter.prototype.EconomiaOrdineBomba = function(giocatore, unita, x, z)
{
	if (giocatore < 1 || !isFinite(x) || !isFinite(z))
		return;
	const d = this.economiaBombaDati;
	if (this.EconomiaBombeDi(giocatore).length >= d.massimo)
		return this.EconomiaAvviso(giocatore, "You already have " + d.massimo + " bombs placed.");
	let meglio = null, distMeglio = Infinity;
	for (const ent of unita.slice(0, 40))
	{
		const cmpAI = Engine.QueryInterface(ent, IID_UnitAI);
		const cmpPos = Engine.QueryInterface(ent, IID_Position);
		const cmpOwn = Engine.QueryInterface(ent, IID_Ownership);
		if (!cmpAI || !cmpPos || !cmpPos.IsInWorld() || !cmpOwn || cmpOwn.GetOwner() != giocatore || this.EconomiaEUnDrago(ent) || this.EconomiaAmbasciatoreInPace(ent))
			continue;
		const p = cmpPos.GetPosition2D(), dist = Math.hypot(p.x - x, p.y - z);
		if (dist < distMeglio) { meglio = ent; distMeglio = dist; }
	}
	if (meglio === null)
		return this.EconomiaAvviso(giocatore, "You need a foot or mounted unit to place the bomb.");
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || cmpPlayer.GetResourceCounts().denari < d.costo)
		return this.EconomiaAvviso(giocatore, "Not enough denarii for the bomb (" + d.costo + ").");
	if (!this.economiaOrdiniBomba) this.economiaOrdiniBomba = new Map();
	Engine.QueryInterface(meglio, IID_UnitAI).WalkToPointRange(x, z, 0, 2, false);
	this.economiaOrdiniBomba.set(meglio, { "giocatore": giocatore, "x": x, "z": z, "inizio": this.economiaSecondo, "scade": this.economiaSecondo + 120 });
	this.EconomiaAvviso(giocatore, "A unit goes to place the bomb.");
};

Barter.prototype.EconomiaPiazzaBomba = function(giocatore, x, z)
{
	const d = this.economiaBombaDati;
	const cmpPlayer = QueryPlayerIDInterface(giocatore);
	if (!cmpPlayer || cmpPlayer.GetResourceCounts().denari < d.costo || this.EconomiaBombeDi(giocatore).length >= d.massimo)
		return this.EconomiaAvviso(giocatore, "The bomb was not placed (denarii or limit).");
	const bomba = Engine.AddEntity("special/economia_bomba");
	if (!bomba)
		return;
	this.EconomiaSegna(cmpPlayer, "doni", d.costo);
	cmpPlayer.AddResource("denari", -d.costo);
	Engine.QueryInterface(bomba, IID_Position).JumpTo(x, z);
	Engine.QueryInterface(bomba, IID_Ownership).SetOwner(giocatore);
	if (!this.economiaBombe) this.economiaBombe = [];
	this.economiaBombe.push({ "ent": bomba, "giocatore": giocatore, "x": x, "z": z });
	this.EconomiaAvviso(giocatore, "Bomb placed (only you can see it). It explodes if an enemy gets close, or with the Detonate button.");
};

/** Esplosione: tutte le unita' nel raggio muoiono, gli edifici perdono vita, resta un po' di fuoco. */
Barter.prototype.EconomiaEsplodiBomba = function(rec)
{
	const d = this.economiaBombaDati;
	const cmpRange = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const tutti = [];
	for (let i = 0; i <= Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers(); ++i)
		tutti.push(i);
	let morti = 0;
	for (const ent of cmpRange.ExecuteQueryAroundPos(new Vector2D(rec.x, rec.z), 0, d.raggio, tutti, IID_Health, true))
	{
		const cmpHealth = Engine.QueryInterface(ent, IID_Health);
		if (!cmpHealth || cmpHealth.GetHitpoints() <= 0)
			continue;
		if (Engine.QueryInterface(ent, IID_UnitAI))
		{
			cmpHealth.Reduce(cmpHealth.GetMaxHitpoints() + 100000);
			++morti;
		}
		else
			cmpHealth.Reduce(d.dannoEdifici);
	}
	if (Engine.QueryInterface(rec.ent, IID_Position))
		Engine.DestroyEntity(rec.ent);
	const fumo = Engine.AddEntity("special/economia_esplosione");
	if (fumo)
	{
		Engine.QueryInterface(fumo, IID_Position)?.JumpTo(rec.x, rec.z);
		if (!this.economiaFumi) this.economiaFumi = [];
		this.economiaFumi.push({ "ent": fumo, "scade": this.economiaSecondo + 8 });
	}
	this.EconomiaAppiccaFuoco(rec.giocatore, rec.x, rec.z, true);
	this.EconomiaAvviso(rec.giocatore, "One of your bombs has exploded: " + morti + " units killed.");
};

/** Il proprietario fa esplodere tutte le sue bombe. */
Barter.prototype.EconomiaOrdineEsplodiBombe = function(giocatore)
{
	const mie = this.EconomiaBombeDi(giocatore);
	if (!mie.length)
		return this.EconomiaAvviso(giocatore, "You have no bombs placed.");
	this.economiaBombe = this.economiaBombe.filter(b => b.giocatore != giocatore);
	for (const b of mie)
		this.EconomiaEsplodiBomba(b);
};

/** Ogni secondo: chi e' arrivato piazza la bomba; un nemico vicino fa scattare quelle piazzate; il fumo si dissolve. */
Barter.prototype.EconomiaBombeSecondo = function()
{
	if (this.economiaOrdiniBomba && this.economiaOrdiniBomba.size)
		for (const [ent, o] of Array.from(this.economiaOrdiniBomba))
		{
			const cmpPos = Engine.QueryInterface(ent, IID_Position);
			if (!cmpPos || !cmpPos.IsInWorld() || this.economiaSecondo > o.scade)
			{
				this.economiaOrdiniBomba.delete(ent);
				continue;
			}
			const p = cmpPos.GetPosition2D(), dist = Math.hypot(p.x - o.x, p.y - o.z);
			if (dist <= 4 || dist <= 14 && this.economiaSecondo - o.inizio >= 3 && Engine.QueryInterface(ent, IID_UnitAI)?.IsIdle())
			{
				this.economiaOrdiniBomba.delete(ent);
				this.EconomiaPiazzaBomba(o.giocatore, o.x, o.z);
			}
		}
	if (this.economiaFumi && this.economiaFumi.length)
		this.economiaFumi = this.economiaFumi.filter(f =>
		{
			if (this.economiaSecondo < f.scade)
				return true;
			if (Engine.QueryInterface(f.ent, IID_Position))
				Engine.DestroyEntity(f.ent);
			return false;
		});
	if (!this.economiaBombe || !this.economiaBombe.length)
		return;
	const cmpRange = Engine.QueryInterface(SYSTEM_ENTITY, IID_RangeManager);
	const numero = Engine.QueryInterface(SYSTEM_ENTITY, IID_PlayerManager).GetNumPlayers();
	const restano = [], scattano = [];
	for (const b of this.economiaBombe)
	{
		if (!Engine.QueryInterface(b.ent, IID_Position))
			continue;
		const cmpDipl = QueryPlayerIDInterface(b.giocatore, IID_Diplomacy);
		const nemici = [];
		for (let i = 1; i <= numero; ++i)
			if (i != b.giocatore && cmpDipl && cmpDipl.IsEnemy(i))
				nemici.push(i);
		const vicini = nemici.length ? cmpRange.ExecuteQueryAroundPos(new Vector2D(b.x, b.z), 0, this.economiaBombaDati.scatto, nemici, IID_UnitAI, true) : [];
		(vicini.some(e => Engine.QueryInterface(e, IID_Health)?.GetHitpoints() > 0) ? scattano : restano).push(b);
	}
	this.economiaBombe = restano;
	for (const b of scattano)
		this.EconomiaEsplodiBomba(b);
};
