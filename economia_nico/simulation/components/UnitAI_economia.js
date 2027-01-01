// Mod economia: se un nobile e' attaccato, i suoi sudditi liberi accorrono.
const economia_OnAttacked = UnitAI.prototype.OnAttacked;
UnitAI.prototype.OnAttacked = function(msg)
{
	economia_OnAttacked.call(this, msg);
	if (!msg.fromStatusEffect)
		Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaSignoreAttaccato(this.entity, msg.attacker);
};

// Gli animali incantati (di un giocatore) non vagano a caso: restano vicino al prete.
const economia_MoveRandomly = UnitAI.prototype.MoveRandomly;
UnitAI.prototype.MoveRandomly = function(distance)
{
	if (this.IsAnimal() && Engine.QueryInterface(this.entity, IID_Ownership)?.GetOwner() > 0)
		return;
	economia_MoveRandomly.call(this, distance);
};

// Scorta in formazione (vedi Barter_schiera.js): la guardia con un posto assegnato sta li' invece
// che "vicino" al nobile. Si usa lo stesso movimento delle formazioni del gioco.
UnitAI.prototype.EconomiaPostoScorta = function(target)
{
	const posto = this.economiaPosto;
	return posto && posto.di === target && this.isGuardOf === target && this.order?.type === "Guard" ? posto : null;
};

/** Il punto della mappa dove sta il posto; null se uno dei due non e' sulla mappa. */
UnitAI.prototype.EconomiaPuntoScorta = function(posto)
{
	const nobile = Engine.QueryInterface(posto.di, IID_Position);
	if (!nobile || !nobile.IsInWorld())
		return null;
	const centro = nobile.GetPosition2D();
	const angolo = nobile.GetRotation().y;
	const sin = Math.sin(angolo);
	const cos = Math.cos(angolo);
	return { "x": centro.x + posto.x * cos + posto.z * sin, "z": centro.y + posto.z * cos - posto.x * sin, "sin": sin, "cos": cos };
};

UnitAI.prototype.EconomiaDistanzaDalPosto = function(posto)
{
	const punto = this.EconomiaPuntoScorta(posto);
	const qui = Engine.QueryInterface(this.entity, IID_Position);
	return punto && qui && qui.IsInWorld() ? Math.euclidDistance2D(punto.x, punto.z, qui.GetPosition2D().x, qui.GetPosition2D().y) : Infinity;
};

const economia_MoveToTargetRangeExplicit = UnitAI.prototype.MoveToTargetRangeExplicit;
UnitAI.prototype.MoveToTargetRangeExplicit = function(target, min, max)
{
	const posto = this.EconomiaPostoScorta(target);
	if (!posto)
		return economia_MoveToTargetRangeExplicit.call(this, target, min, max);
	const cmpUnitMotion = Engine.QueryInterface(this.entity, IID_UnitMotion);
	if (!this.CheckTargetVisible(target) || !this.AbleToMove(cmpUnitMotion))
		return false;
	cmpUnitMotion.MoveToFormationOffset(target, posto.x, posto.z);
	return true;
};

const economia_CheckTargetRangeExplicit = UnitAI.prototype.CheckTargetRangeExplicit;
UnitAI.prototype.CheckTargetRangeExplicit = function(target, min, max)
{
	const posto = this.EconomiaPostoScorta(target);
	if (!posto)
		return economia_CheckTargetRangeExplicit.call(this, target, min, max);
	// Finche' il nobile cammina la guardia continua a seguirlo.
	return !Engine.QueryInterface(target, IID_UnitMotion)?.GetCurrentSpeed() && this.EconomiaDistanzaDalPosto(posto) < 2;
};

const economia_TryMatchTargetSpeed = UnitAI.prototype.TryMatchTargetSpeed;
UnitAI.prototype.TryMatchTargetSpeed = function(target, mayRun = true)
{
	const posto = this.EconomiaPostoScorta(target);
	// Chi e' rimasto indietro corre per riprendere il posto.
	if (posto && this.EconomiaDistanzaDalPosto(posto) > 3)
		this.SetSpeedMultiplier(this.GetRunMultiplier());
	else
		economia_TryMatchTargetSpeed.call(this, target, mayRun);
};

const economia_FaceTowardsTarget = UnitAI.prototype.FaceTowardsTarget;
UnitAI.prototype.FaceTowardsTarget = function(target)
{
	const posto = this.EconomiaPostoScorta(target);
	const punto = posto && this.EconomiaPuntoScorta(posto);
	const qui = punto && Engine.QueryInterface(this.entity, IID_Position);
	const cmpUnitMotion = punto && Engine.QueryInterface(this.entity, IID_UnitMotion);
	if (!qui || !qui.IsInWorld() || !cmpUnitMotion)
		return economia_FaceTowardsTarget.call(this, target);
	// In formazione tutti guardano dove guarda il nobile.
	cmpUnitMotion.FaceTowardsPoint(qui.GetPosition2D().x + 10 * punto.sin, qui.GetPosition2D().y + 10 * punto.cos);
};

// Chi e' guidato con i tasti (vedi Barter_guida.js) non parte da solo verso i nemici che vede e non scappa:
// decide il giocatore. Se viene colpito si difende come sempre.
for (const nome of ["AttackEntitiesByPreference", "RespondToSightedEntities"])
{
	const originale = UnitAI.prototype[nome];
	UnitAI.prototype[nome] = function(ents)
	{
		if (ents && ents.length && Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaGuidaUbbidisce(this.entity))
			return false;
		return originale.call(this, ents);
	};
}

// Chi tiene la parata non risponde da solo ai colpi: decide il giocatore quando abbassarla.
const economia_RespondToTargetedEntities = UnitAI.prototype.RespondToTargetedEntities;
UnitAI.prototype.RespondToTargetedEntities = function(ents)
{
	if (ents && ents.length && Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaDuelloPara(this.entity))
		return false;
	return economia_RespondToTargetedEntities.call(this, ents);
};
