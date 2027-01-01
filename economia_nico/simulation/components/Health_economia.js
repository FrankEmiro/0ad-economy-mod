// Mod economia: fuoco e bombe tolgono salute senza passare dalle regole d'attacco: l'ambasciatore neutrale resta illeso.
const economia_Reduce = Health.prototype.Reduce;
Health.prototype.Reduce = function(amount)
{
	const cmpBarter = Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter);
	if (cmpBarter && cmpBarter.EconomiaNeutrale(this.entity))
		return { "healthChange": 0 };
	return economia_Reduce.call(this, amount);
};

// Chi e' guidato e tiene la parata riceve meno danno dai colpi che arrivano davanti (Barter_duello.js).
const economia_TakeDamage = Health.prototype.TakeDamage;
Health.prototype.TakeDamage = function(amount, attacker, attackerOwner)
{
	const quota = amount && this.hitpoints ? Engine.QueryInterface(SYSTEM_ENTITY, IID_Barter).EconomiaDuelloParato(this.entity, attacker) : 1;
	return economia_TakeDamage.call(this, amount * quota, attacker, attackerOwner);
};
