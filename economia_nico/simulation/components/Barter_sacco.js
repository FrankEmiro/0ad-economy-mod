// Mod economia: il sacco di monete che resta per terra dove cade il bottino.
// E' solo un segno da vedere: i denari sono gia' passati a chi ha ucciso.

const ECONOMIA_SACCO_DURATA = 45;     // secondi prima che il sacco sparisca
const ECONOMIA_SACCHI_MASSIMO = 30;

Barter.prototype.EconomiaPosaSacco = function(vittima)
{
	const dove = Engine.QueryInterface(vittima, IID_Position);
	if (!dove || !dove.IsInWorld())
		return;
	const punto = dove.GetPosition2D();
	const ent = Engine.AddEntity("special/economia_sacco");
	const cmpPosition = Engine.QueryInterface(ent, IID_Position);
	// Un passo di lato, per non finire sotto il corpo.
	cmpPosition.JumpTo(punto.x + 1.5, punto.y);
	cmpPosition.SetYRotation(randFloat(0, 2 * Math.PI));
	if (!this.economiaSacchi)
		this.economiaSacchi = [];
	this.economiaSacchi.push({ "ent": ent, "scade": (this.economiaSecondo || 0) + ECONOMIA_SACCO_DURATA });
	if (this.economiaSacchi.length > ECONOMIA_SACCHI_MASSIMO)
		Engine.DestroyEntity(this.economiaSacchi.shift().ent);
};

/** Una volta al secondo: toglie i sacchi scaduti. */
Barter.prototype.EconomiaTogliSacchi = function()
{
	if (!this.economiaSacchi)
		return;
	this.economiaSacchi = this.economiaSacchi.filter(sacco =>
	{
		if (this.economiaSecondo < sacco.scade)
			return true;
		Engine.DestroyEntity(sacco.ent);
		return false;
	});
};
