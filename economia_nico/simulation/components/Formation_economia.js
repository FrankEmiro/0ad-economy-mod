// Mod economia: i draghi in formazione.
// Le ali sono molto piu' larghe dell'ingombro del drago, quindi in formazione gli si riserva piu' spazio
// (senza ingrandire l'anello di selezione). Solo i calcoli della formazione cambiano.

// Metri riservati a ogni drago, di lato e in profondita'.
var ECONOMIA_POSTO_DRAGO = 18;

function economiaDragoInFormazione(ent)
{
	return !!Engine.QueryInterface(ent, IID_Identity)?.HasClass("Dragon");
}

{
	const mediaOriginale = Formation.prototype.GetAvgFootprint;
	Formation.prototype.GetAvgFootprint = function(active)
	{
		const draghi = active.filter(economiaDragoInFormazione).length;
		if (!draghi)
			return mediaOriginale.call(this, active);
		// Con dei draghi nel gruppo tutti i posti diventano larghi come quello di un drago,
		// altrimenti la media con i soldati li farebbe accavallare di nuovo.
		return { "width": ECONOMIA_POSTO_DRAGO, "depth": ECONOMIA_POSTO_DRAGO };
	};

	const movimentoOriginale = Formation.prototype.ComputeMotionParameters;
	Formation.prototype.ComputeMotionParameters = function()
	{
		movimentoOriginale.call(this);
		// Una formazione di soli draghi vola dove volano loro (anche sopra acqua, boschi e mura).
		if (this.members.length && this.members.every(economiaDragoInFormazione))
			Engine.QueryInterface(this.entity, IID_UnitMotion).SetPassabilityClassName("unrestricted");
	};
}
