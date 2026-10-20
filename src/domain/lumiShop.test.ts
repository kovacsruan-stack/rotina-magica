import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LUMI_SHOP_ITEMS,
  DEFAULT_LUMI_CUSTOMIZATION,
  isItemUnlocked,
  isItemEquipped
} from './lumiShop.ts';
import type { LumiCustomization } from './types.ts';

describe('Lumi Shop Domain Rules', () => {
  it('should have initial default cozy_room unlocked with 0 star cost', () => {
    assert.equal(DEFAULT_LUMI_CUSTOMIZATION.equippedScenery, 'cozy_room');
    assert.ok(isItemUnlocked(DEFAULT_LUMI_CUSTOMIZATION, 'cozy_room'));
    const cozyItem = LUMI_SHOP_ITEMS.find((i) => i.id === 'cozy_room');
    assert.ok(cozyItem);
    assert.equal(cozyItem.costStars, 0);
  });

  it('should correctly identify locked and unlocked items', () => {
    const custom: LumiCustomization = {
      equippedScenery: 'cozy_room',
      equippedHead: 'wizard_hat',
      unlockedItems: ['cozy_room', 'wizard_hat']
    };

    assert.ok(isItemUnlocked(custom, 'wizard_hat'));
    assert.ok(!isItemUnlocked(custom, 'star_crown'));
    assert.ok(isItemEquipped(custom, 'wizard_hat'));
    assert.ok(!isItemEquipped(custom, 'star_crown'));
  });

  it('should contain accessories for all designated categories', () => {
    const categories = new Set(LUMI_SHOP_ITEMS.map((i) => i.category));
    assert.ok(categories.has('scenery'));
    assert.ok(categories.has('head'));
    assert.ok(categories.has('face'));
    assert.ok(categories.has('neck'));
    assert.ok(categories.has('hand'));
  });
});
