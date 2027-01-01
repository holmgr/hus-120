// Follow the same disclosure path as a visitor before choosing a room option.
export async function revealOption(page, selector) {
  const section = page
    .locator('#panel details[data-section]:not([open])')
    .filter({ has: page.locator(selector) });
  if (await section.count()) await section.locator('summary').click();
}
