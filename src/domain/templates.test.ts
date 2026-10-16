import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MISSION_TEMPLATES,
  REWARD_TEMPLATES,
  ROUTINE_PACKS
} from './templates.ts';

test('premium mission templates have unique IDs and valid scheduled times', () => {
  const ids = MISSION_TEMPLATES.map((template) => template.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(MISSION_TEMPLATES.length >= 8);

  for (const template of MISSION_TEMPLATES) {
    assert.ok(template.title.trim().length >= 3);
    assert.ok(template.titleEn.trim().length >= 3);
    assert.ok(template.description.trim().length > 0);
    assert.ok(template.descriptionEn.trim().length > 0);
    assert.ok(template.starsReward >= 1 && template.starsReward <= 100);
    assert.ok(template.daysOfWeek.length > 0);
    if (template.scheduledTime) {
      assert.match(template.scheduledTime, /^(?:([01]\d|2[0-3])):([0-5]\d)$/);
    }
  }
});

test('premium reward templates have unique IDs and valid star costs', () => {
  const ids = REWARD_TEMPLATES.map((template) => template.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(REWARD_TEMPLATES.length >= 6);

  for (const template of REWARD_TEMPLATES) {
    assert.ok(template.title.trim().length >= 3);
    assert.ok(template.titleEn.trim().length >= 3);
    assert.ok(template.description.trim().length > 0);
    assert.ok(template.descriptionEn.trim().length > 0);
    assert.ok(Number.isInteger(template.costStars) && template.costStars > 0);
  }
});

test('every complete routine pack references valid mission templates without duplicates', () => {
  const templateIds = new Set(MISSION_TEMPLATES.map((template) => template.id));
  const packIds = ROUTINE_PACKS.map((pack) => pack.id);

  assert.equal(new Set(packIds).size, packIds.length);
  assert.ok(ROUTINE_PACKS.length >= 6);

  for (const pack of ROUTINE_PACKS) {
    assert.ok(pack.title.trim().length > 0);
    assert.ok(pack.titleEn.trim().length > 0);
    assert.ok(pack.description.trim().length > 0);
    assert.ok(pack.descriptionEn.trim().length > 0);
    assert.ok(pack.missionTemplateIds.length >= 3);
    assert.equal(new Set(pack.missionTemplateIds).size, pack.missionTemplateIds.length);

    for (const templateId of pack.missionTemplateIds) {
      assert.ok(templateIds.has(templateId), `Unknown mission template ${templateId} in pack ${pack.id}`);
    }
  }
});
