import { expect, test } from '@playwright/test'

test('Interlude C6 separa a cadeia Noblesse da Subclass e de acesso', async ({ page }) => {
  await page.goto('/quests/350')
  await expect(page.getByRole('heading', { name: 'Enhance Your Weapon' })).toBeVisible()
  await page.getByRole('button', { name: 'Noblesse', exact: true }).click()
  const rows = page.locator('tr.quest-classic-row')
  await expect(rows).toHaveCount(4)
  await expect(rows).toContainText([
    'Possessor of a Precious Soul - 1',
    'Possessor of a Precious Soul - 2',
    'Possessor of a Precious Soul - 3',
    'Possessor of a Precious Soul - 4',
  ])
  await expect(page.getByRole('heading', { name: 'Possessor of a Precious Soul - 1' })).toBeVisible()
  await page.getByRole('button', { name: 'Subclass', exact: true }).click()
  await expect(rows).toHaveCount(2)
  await expect(rows).toContainText(["Fate's Whispers", "Mimir's Elixir"])
})
