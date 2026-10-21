import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTINE_TEMPLATE_PACKS, REWARD_TEMPLATES } from './templates.ts';

describe('Ready-Made Routine and Reward Templates', () => {
  it('should have both essential and premium routine packs', () => {
    const freePacks = ROUTINE_TEMPLATE_PACKS.filter((p) => !p.isPremiumOnly);
    const premiumPacks = ROUTINE_TEMPLATE_PACKS.filter((p) => p.isPremiumOnly);

    assert.ok(freePacks.length >= 2, 'Should offer at least 2 free routine packs');
    assert.ok(premiumPacks.length >= 2, 'Should offer at least 2 premium packs');
  });

  it('each routine pack should have well-formed missions with valid days and stars', () => {
    for (const pack of ROUTINE_TEMPLATE_PACKS) {
      assert.ok(pack.title.length > 3);
      assert.ok(pack.missions.length >= 3, `Pack ${pack.id} should have at least 3 missions`);

      for (const mission of pack.missions) {
        assert.ok(mission.title.length >= 3);
        assert.equal(mission.requiresApproval, true, `Mission ${mission.title} must require guardian approval`);
        assert.ok(mission.starsReward >= 1 && mission.starsReward <= 50);
        assert.ok(Array.isArray(mission.daysOfWeek) && mission.daysOfWeek.length > 0);
      }
    }
  });

  it('should have both essential and premium reward templates', () => {
    const freeRewards = REWARD_TEMPLATES.filter((r) => !r.isPremiumOnly);
    const premiumRewards = REWARD_TEMPLATES.filter((r) => r.isPremiumOnly);

    assert.ok(freeRewards.length >= 2);
    assert.ok(premiumRewards.length >= 2);

    for (const r of REWARD_TEMPLATES) {
      assert.ok(r.suggestedCostStars >= 5);
      assert.ok(r.title.length > 3);
    }
  });
});
