import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { createDiaryServer } from '../server/http.js'

let server
test.beforeAll(async () => {
  server = createDiaryServer({ SCHOOL_DATABASE: ':memory:' })
  await new Promise((resolve, reject) => server.once('error', reject).listen(42639, '127.0.0.1', resolve))
})
test.afterAll(async () => {
  if (server?.listening) await new Promise((resolve) => server.close(resolve))
})

const button = (page, name) => page.getByRole('button', { name, exact: true }).first()
const canvas = (page) => page.locator('canvas')
const signature = (page) => canvas(page).evaluate((el) => el.toDataURL())

async function authenticate(page, username, create = false, remember = false) {
  const dialog = page.locator('.account-dialog')
  await dialog.getByLabel('Username', { exact: true }).fill(username)
  await dialog.getByLabel('Password', { exact: true }).fill('test-only ' + username + ' password')
  if (remember) await dialog.getByRole('checkbox').check()
  await dialog.getByRole('button', { name: create ? 'Create account' : 'Sign in', exact: true }).click()
  await expect(dialog).toHaveCount(0)
}

test('long Urdu profile renders on both templates and matches the downloaded PNG', async ({ page }) => {
  await page.goto('/')
  await expect(canvas(page)).toBeVisible()
  await button(page, 'School details').click()
  await page
    .getByLabel('School or college name')
    .fill('روشن مستقبل پبلک ہائی سکول اینڈ کالج برائے طلبہ و طالبات')
  await page.getByLabel('Campus or branch').fill('مرکزی کیمپس، لاہور')
  await page.getByLabel('Academic session').fill('2026–27')
  await page.getByLabel('School motto').fill('علم کی روشنی، سب کے لیے')
  await page.getByLabel('Full address').fill('مین روڈ، نزد مرکزی کتب خانہ، ماڈل ٹاؤن، لاہور، پاکستان')
  await page.getByLabel('Phone number').fill('0300 1234567')
  await page.getByLabel('Email').fill('information@example.edu')
  await page.getByLabel('Website').fill('www.example.edu')
  await button(page, 'Use once').click()
  await page
    .getByLabel('Homework', { exact: true })
    .fill('English: Read.\nاردو: سبق پڑھیں۔\nArt: Paint.\nMusic: Sing.\nSports: Run.')
  await expect(page.getByText('Page 1 of 2')).toBeVisible()
  await button(page, 'Next page').click()
  for (const template of ['campus', 'classic']) {
    await page.getByLabel('Template').selectOption(template)
    await expect(button(page, 'PNG 2')).toBeEnabled()
    await canvas(page).screenshot({ path: 'test-results/urdu-' + template + '.png' })
    const download = page.waitForEvent('download')
    await button(page, 'PNG 2').click()
    const png = await readFile(await (await download).path())
    const uri = await signature(page)
    expect(png.equals(Buffer.from(uri.split(',')[1], 'base64'))).toBe(true)
  }
  const download = page.waitForEvent('download')
  await button(page, 'Download PDF').click()
  const pdf = await readFile(await (await download).path())
  expect(pdf.toString('latin1')).toContain('/Count 2')
})

test('generator opens directly at desktop and mobile sizes', async ({ page, request }) => {
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  expect((await request.get('/api/session')).status()).toBe(404)
  await page.goto('/#dashboard')
  await expect(page.getByRole('heading', { name: 'School diary generator' })).toBeVisible()
  await expect(canvas(page)).toBeVisible()
  await expect(page.getByLabel('Homework', { exact: true })).toHaveValue(/English.*\nUrdu/)
  await expect(page.getByLabel('Template')).toHaveValue('campus')
  await expect(button(page, 'Generate diary')).toHaveCSS('background-color', 'rgb(18, 103, 93)')
  const form = await page.getByRole('region', { name: 'Diary settings' }).boundingBox()
  const preview = await page.getByRole('region', { name: 'Diary preview' }).boundingBox()
  expect(preview.y).toBeGreaterThanOrEqual(form.y + form.height)
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1440, 1280, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width < 550 ? 844 : width === 1280 ? 768 : 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({ path: 'test-results/diary-' + width + '.png', fullPage: true })
  }
  await button(page, 'School details').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.screenshot({ path: 'test-results/school-mobile.png' })
  expect(await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('saved school and logo follow the account across devices and never change Orbit', async ({
  page,
  browser,
}) => {
  await page.goto('/')
  await expect(canvas(page)).toBeVisible()
  const demo = await signature(page)
  await button(page, 'Generate diary').click()
  await expect(page.getByRole('status')).toContainText('Local')
  await expect(page.getByLabel('Subject', { exact: true })).toHaveCount(10)
  await button(page, 'Done editing').click()
  await page.getByLabel('Template').selectOption('orbit')
  await expect(canvas(page)).toHaveAttribute('width', '1730')
  await expect(page.getByLabel('Homework', { exact: true })).toHaveValue('')
  const orbit = await signature(page)
  await page.screenshot({ path: 'test-results/orbit.png', fullPage: true })
  await page.getByLabel('Template').selectOption('classic')
  await expect(canvas(page)).toHaveAttribute('width', '1800')
  const classic = await signature(page)
  await button(page, 'School details').click()
  const name = page.getByLabel('School or college name')
  await page.screenshot({ path: 'test-results/details.png' })
  await name.fill('Test College')
  await page.getByLabel('Campus or branch').fill('Downtown')
  await page.getByLabel('School motto').fill('Read, learn and grow')
  await page.getByLabel('Academic session').fill('2026–27')
  await page.getByLabel('Full address').fill('12 School Road, Lahore')
  await page.getByLabel('Phone number').fill('0300 1234567')
  await page.getByLabel('Email').fill('office@example.edu')
  await page.getByLabel('Website').fill('www.example.edu')
  await page.locator('input[type=file]').setInputFiles('public/template.png')
  await expect(page.getByRole('img', { name: 'School logo' })).toHaveAttribute('src', /^data:image/)
  await button(page, 'Teal').click()
  await button(page, 'Save details').click()
  await authenticate(page, 'principal', true, true)
  const savedState = await page.context().storageState()
  expect(savedState.cookies.find((c) => c.name === 'diary_session')?.expires).toBeGreaterThan(
    Date.now() / 1000,
  )
  expect(JSON.stringify(savedState.origins)).not.toContain('Test College')
  const restored = await browser.newPage({ storageState: savedState })
  await restored.goto('/')
  await expect(restored.getByText('Test College')).toBeVisible()
  await restored.close()
  await expect.poll(async () => (await signature(page)) !== classic).toBe(true)
  await page.screenshot({ path: 'test-results/classic.png', fullPage: true })
  await page.getByLabel('Template').selectOption('orbit')
  await expect(canvas(page)).toHaveAttribute('width', '1730')
  expect((await signature(page)) === orbit).toBe(true)
  await page.reload()
  await expect(canvas(page)).toBeVisible()
  expect((await signature(page)) === demo).toBe(false)
  await page.screenshot({ path: 'test-results/school-custom.png', fullPage: true })
  await button(page, 'School details').click()
  await expect(name).toHaveValue('Test College')
  await expect(page.getByLabel('Campus or branch')).toHaveValue('Downtown')
  await expect(page.getByLabel('School motto')).toHaveValue('Read, learn and grow')
  await expect(page.getByLabel('Academic session')).toHaveValue('2026–27')
  await expect(page.getByLabel('Full address')).toHaveValue('12 School Road, Lahore')
  await expect(page.getByLabel('Phone number')).toHaveValue('0300 1234567')
  await expect(page.getByLabel('Email')).toHaveValue('office@example.edu')
  await expect(page.getByLabel('Website')).toHaveValue('www.example.edu')
  const otherDevice = await browser.newPage()
  await otherDevice.goto('/')
  await expect(otherDevice.getByText('Test College')).toHaveCount(0)
  await button(otherDevice, 'Sign in').click()
  await authenticate(otherDevice, 'principal')
  await button(otherDevice, 'School details').click()
  await expect(otherDevice.getByLabel('School or college name')).toHaveValue('Test College')
  await expect(otherDevice.getByLabel('Phone number')).toHaveValue('0300 1234567')
  await expect(otherDevice.getByRole('img', { name: 'School logo' })).toHaveAttribute('src', /^data:image/)
  await otherDevice.close()
  await button(page, 'Restore demo').click()
  await button(page, 'Save details').click()
  await expect.poll(async () => (await signature(page)) === demo).toBe(true)
})

test('sign out clears all tabs and the next account cannot see the previous school', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'diary.school.v1',
      JSON.stringify({
        school: 'Old shared school',
        campus: '',
        signatures: true,
        logo: '',
        theme: 'teal',
      }),
    ),
  )
  await page.goto('/')
  await button(page, 'Sign in').click()
  await button(page, 'Create account').click()
  await page.screenshot({ path: 'test-results/register.png' })
  await authenticate(page, 'owner-a', true)
  const name = page.getByLabel('School or college name')
  await expect(name).toHaveValue('Greenwood Public School')
  await name.fill('A Private Academy')
  await button(page, 'Save details').click()
  await expect(page.getByText('A Private Academy')).toBeVisible()
  await page.getByLabel('Homework', { exact: true }).fill('Private assignment')
  const otherTab = await page.context().newPage()
  await otherTab.goto('/')
  await button(otherTab, 'School details').click()
  await expect(otherTab.getByLabel('School or college name')).toHaveValue('A Private Academy')
  await button(page, 'Sign out').click()
  await expect(button(page, 'Sign in')).toBeVisible()
  await expect(otherTab.getByRole('dialog')).toHaveCount(0)
  await expect(otherTab.getByText('A Private Academy')).toHaveCount(0)
  await otherTab.close()
  await expect(page.getByLabel('Homework', { exact: true })).not.toHaveValue('Private assignment')
  await page.setViewportSize({ width: 320, height: 680 })
  await button(page, 'Sign in').click()
  await button(page, 'Create account').click()
  expect(await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await authenticate(page, 'owner-b', true)
  await expect(name).toHaveValue('Greenwood Public School')
  await name.fill('B School')
  await button(page, 'Save details').click()
  await expect(page.getByText('B School')).toBeVisible()
  await button(page, 'Sign out').click()
  await button(page, 'Sign in').click()
  await authenticate(page, 'owner-a')
  await expect(page.getByText('A Private Academy')).toBeVisible()
  await expect(page.getByText('B School')).toHaveCount(0)
})

test('Orbit keeps the full artwork on empty, single-subject and overflow pages', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Template').selectOption('orbit')
  const sheet = canvas(page)
  const notes = page.getByLabel('Homework', { exact: true })
  await expect(sheet).toHaveAttribute('width', '1730')
  await expect(sheet).toHaveAttribute('height', '1208')
  const empty = await signature(page)
  await notes.fill('Maths: Finish page 4.')
  await expect(button(page, 'PNG')).toBeEnabled()
  await expect(sheet).toHaveAttribute('height', '1208')
  expect((await signature(page)) === empty).toBe(false)
  await sheet.screenshot({ path: 'test-results/orbit-single.png' })
  const download = page.waitForEvent('download')
  await button(page, 'PNG').click()
  const png = await readFile(await (await download).path())
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1730, 1208])

  await page.getByRole('switch').check()
  await notes.fill('Maths: ' + Array.from({ length: 20 }, (_, i) => 'Solve question ' + (i + 1)).join('\n'))
  await expect(page.getByText('Page 1 of 2')).toBeVisible()
  await expect(sheet).toHaveAttribute('height', '1208')
  await button(page, 'Next page').click()
  await expect(page.getByText('Page 2 of 2')).toBeVisible()
  await expect(sheet).toHaveAttribute('height', '1208')
  // The subject column has a white background. Check for text between its borders.
  const hasSubject = await sheet.evaluate((el) => {
    const pixels = el.getContext('2d').getImageData(54, 430, 164, 180).data
    return pixels.some((v, i) => i % 4 === 0 && v < 100)
  })
  expect(hasSubject).toBe(true)
  await sheet.screenshot({ path: 'test-results/orbit-continuation.png' })
  const saving = page.waitForEvent('download')
  await button(page, 'Download PDF').click()
  const pdf = await readFile(await (await saving).path())
  expect(pdf.toString('latin1')).toContain('/Count 2')
})

test('Orbit starts empty and shows only entered subjects with optional classwork', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Template').selectOption('orbit')
  const toggle = page.getByRole('switch', { name: 'Classwork column' })
  const subjects = page.getByLabel('Subject', { exact: true })
  const classwork = page.getByLabel('Classwork', { exact: true })
  await expect(toggle).toBeEnabled()
  await expect(toggle).not.toBeChecked()
  await expect(page.getByText(/Class subjects:/)).toHaveCount(0)
  await button(page, 'Edit diary').click()
  await expect(subjects).toHaveCount(0)
  await page.getByLabel('Homework notes').fill('Art: Paint a tree.\nMaths: Finish page 4.')
  await button(page, 'Generate diary').click()
  await expect(subjects).toHaveCount(2)
  await expect(subjects.first()).toHaveValue('Art')
  await expect(subjects.last()).toHaveValue('Maths')
  await expect(classwork).toHaveCount(0)
  await page.getByLabel('Class', { exact: true }).selectOption('9th')
  await expect(subjects).toHaveCount(2)
  await expect(button(page, 'PNG')).toBeEnabled()
  const homeworkOnly = await signature(page)
  await canvas(page).screenshot({ path: 'test-results/orbit-homework.png' })
  await toggle.check()
  await expect(classwork).toHaveCount(2)
  await expect(button(page, 'PNG')).toBeEnabled()
  expect((await signature(page)) === homeworkOnly).toBe(false)
  await classwork.last().fill('Fractions')
  await expect(button(page, 'PNG')).toBeEnabled()
  await canvas(page).screenshot({ path: 'test-results/orbit-classwork.png' })
  await toggle.uncheck()
  await expect(classwork).toHaveCount(0)
  await expect(button(page, 'PNG')).toBeEnabled()
  expect((await signature(page)) === homeworkOnly).toBe(true)
  const downloading = page.waitForEvent('download')
  await button(page, 'PNG').click()
  const png = await readFile(await (await downloading).path())
  expect(png.equals(Buffer.from(homeworkOnly.split(',')[1], 'base64'))).toBe(true)
  const saving = page.waitForEvent('download')
  await button(page, 'Download PDF').click()
  const pdf = await readFile(await (await saving).path())
  expect(pdf.toString('latin1')).toContain('/Count 1')
  await toggle.check()
  await expect(classwork.last()).toHaveValue('Fractions')
  await button(page, 'Clear').click()
  await button(page, 'Generate diary').click()
  await expect(subjects).toHaveCount(0)
})

test('Orbit skips class placeholders and respects the switch during generation', async ({ page }) => {
  await page.route('**/api/diary', (route) =>
    route.fulfill({
      json:
        route.request().method() === 'GET'
          ? { enabled: true }
          : { rows: [{ name: 'Maths', cw: 'Add', text: 'Page 4' }] },
    }),
  )
  await page.goto('/')
  await page.getByLabel('Homework', { exact: true }).fill('Maths: CW: Add | HW: Page 3')
  await button(page, 'Edit diary').click()
  await page.getByLabel('Homework', { exact: true }).nth(2).fill('Page 4')
  const subjects = page.getByLabel('Subject', { exact: true })
  await expect(subjects).toHaveCount(9)
  await page.getByLabel('Template').selectOption('orbit')
  await expect(subjects).toHaveCount(1)
  await expect(subjects.first()).toHaveValue('Maths')
  await expect(page.getByLabel('Homework notes')).toHaveValue('Maths: CW: Add | HW: Page 4')
  await page.getByRole('switch').uncheck()
  await button(page, 'Generate diary').click()
  await expect(page.getByRole('status')).toContainText('OpenAI')
  await expect(page.getByRole('switch')).not.toBeChecked()
  await expect(subjects).toHaveCount(1)
  await page.getByLabel('Template').selectOption('classic')
  await expect(subjects).toHaveCount(9)
})

test('class and homework editing, zoom, pages and downloads', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(canvas(page)).toBeVisible()
  await button(page, 'Clear').click()
  await page.getByLabel('Class', { exact: true }).selectOption('4th')
  await page.getByLabel('Section').fill('B')
  await page.getByLabel('Date', { exact: true }).fill('2026-09-01')
  await page.getByLabel('Urdu font').selectOption('naskh')
  await page.getByLabel('Text size').press('ArrowRight')
  await page
    .getByLabel('Homework', { exact: true })
    .fill('Maths: CW: Numbers | HW: Count to 50.\nاردو: اپنا کام کریں۔\nArt: Draw a duck.')
  await expect(page.getByRole('switch')).toBeChecked()
  await button(page, 'Generate diary').click()
  const subjects = page.getByLabel('Subject', { exact: true })
  await expect(subjects.last()).toHaveValue('Art')
  await expect(page.getByLabel('Classwork', { exact: true }).nth(2)).toHaveValue('Numbers')
  await button(page, 'Add row').click()
  await subjects.last().fill('Music')
  await page.getByLabel('Homework', { exact: true }).last().fill('Learn a song.')
  await expect(page.getByText('Page 1 of 2')).toBeVisible()
  await button(page, 'Next page').click()
  await expect(page.getByText('Page 2 of 2')).toBeVisible()
  await button(page, 'Expand preview').click()
  await button(page, 'Zoom in').click()
  await expect(button(page, '110%')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(canvas(page)).toBeVisible()
  await button(page, 'Done editing').click()
  await expect(page.getByLabel('Homework', { exact: true })).toHaveValue(/Music: Learn a song/)
  for (const [label, ext] of [
    ['PNG 2', 'png'],
    ['Download PDF', 'pdf'],
  ]) {
    const downloading = page.waitForEvent('download')
    await button(page, label).click()
    const file = await downloading
    expect(file.suggestedFilename()).toMatch(new RegExp('4th_01-09-2026.*' + ext + '$'))
    const bytes = await readFile(await file.path())
    if (ext === 'pdf') {
      expect(bytes.toString('ascii', 0, 4)).toBe('%PDF')
      expect(bytes.toString('latin1')).toContain('/Count 2')
    } else expect(bytes.toString('ascii', 1, 4)).toBe('PNG')
  }
  await page.getByLabel('Template').selectOption('orbit')
  await expect(page.getByLabel('Homework', { exact: true })).toHaveValue(/Music: Learn a song/)
  await expect(canvas(page)).toHaveAttribute('width', '1730')
  expect(errors).toEqual([])
})

test('only Generate sends homework and successful API rows appear in the editor', async ({ page }) => {
  const posts = []
  await page.route('**/api/diary', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } })
    posts.push(route.request().postDataJSON())
    return route.fulfill({
      json: {
        rows: [
          { name: 'Math', cw: 'Practise fractions', text: 'Finish page 6' },
          { name: 'Art', cw: '', text: 'Draw a tree' },
        ],
      },
    })
  })
  await page.goto('/')
  const text = 'Practise fractions in class. Finish page 6. Draw a tree for art.'
  await page.getByLabel('Homework', { exact: true }).fill(text)
  await expect(canvas(page)).toBeVisible()
  expect(posts).toEqual([])
  await button(page, 'Generate diary').click()
  await expect(page.getByRole('status')).toContainText('OpenAI')
  expect(posts).toEqual([{ cls: '3rd', text }])
  await expect(page.getByLabel('Subject', { exact: true }).last()).toHaveValue('Art')
  await expect(page.getByLabel('Classwork', { exact: true }).nth(2)).toHaveValue('Practise fractions')
  await expect(page.getByLabel('Homework', { exact: true }).nth(2)).toHaveValue('Finish page 6')
})

test('unavailable, invalid or offline API leaves the local diary editable', async ({ page }) => {
  let failure
  await page.route('**/api/diary', (route) => {
    if (failure === 'offline') return route.abort()
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } })
    return failure === 'quota' ? route.fulfill({ status: 429 }) : route.fulfill({ json: { rows: [{}] } })
  })
  await page.goto('/')
  await page
    .getByLabel('Homework', { exact: true })
    .fill('Maths: CW: Fractions | HW: Page 9\nاردو: سبق پڑھیں۔')
  for (failure of ['quota', 'malformed', 'offline']) {
    await button(page, 'Generate diary').click()
    await expect(page.getByRole('status')).toContainText('Local fallback')
    await expect(page.getByLabel('Classwork', { exact: true }).nth(2)).toHaveValue('Fractions')
    await expect(page.getByLabel('Homework', { exact: true }).nth(1)).toHaveValue('سبق پڑھیں۔')
    await expect(page.getByLabel('Homework', { exact: true }).nth(2)).toHaveValue('Page 9')
    await button(page, 'Done editing').click()
  }
})

test('typing during an API request cancels it without overwriting the new draft', async ({ page }) => {
  let finish
  const wait = new Promise((resolve) => {
    finish = resolve
  })
  await page.route('**/api/diary', async (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } })
    await wait
    await route.fulfill({ json: { rows: [{ name: 'Art', cw: '', text: 'Old' }] } })
  })
  await page.goto('/')
  const input = page.getByLabel('Homework', { exact: true })
  await input.fill('Art: Old')
  const posted = page.waitForRequest((r) => r.method() === 'POST' && r.url().endsWith('/api/diary'))
  await button(page, 'Generate diary').click()
  await posted
  await input.fill('English: Read the new chapter.')
  finish()
  await button(page, 'Edit diary').click()
  await expect(page.getByLabel('Homework', { exact: true }).first()).toHaveValue('Read the new chapter.')
})
