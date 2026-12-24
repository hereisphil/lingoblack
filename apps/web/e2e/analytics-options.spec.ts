import {
  EVENT_PATHS,
  KEY,
  leave,
  OWN_EVENTS,
  eventNames,
  recordAnalytics,
  sees,
} from "./analytics"
import { expect, test } from "./api"

/**
 * #397: `src/lib/analytics.ts` decides what analytics sends, whatever PostHog's project
 * settings say. The stand-in below answers `/api/pulse/*`, so nothing reaches PostHog.
 */

const INVITE = "DUMMYINVITE397"

test.use({ api: { signedOut: true } })
test.skip(
  ({ isMobile }) => isMobile,
  "The SDK's options don't change by width."
)

test("with every project feature on, only the app's own events go out, and no extra script", async ({
  page,
}) => {
  const sent = await recordAnalytics(page)
  const outside: string[] = []
  page.on("request", (request) => {
    if (/posthog/i.test(new URL(request.url()).hostname)) {
      outside.push(request.url())
    }
  })

  await page.goto("/?utm_source=e2e", { waitUntil: "networkidle" })
  await sees(sent, "$pageview")

  // What the features above would capture: a click on plain text, a burst of
  // clicks, a console line, an error nothing catches.
  const heading = page.getByRole("heading", { level: 1 })
  await heading.click()
  for (let click = 0; click < 4; click += 1) await heading.click()
  await page.evaluate(() => {
    console.error("e2e console line")
    window.setTimeout(() => {
      throw new Error("e2e uncaught error")
    }, 0)
  })

  await page
    .getByRole("link", { name: "Pick your first course" })
    .first()
    .click()
  await expect(page).toHaveURL(/\/courses$/)
  // Longer than the SDK waits before it reports a dead click or web vitals.
  await page.waitForTimeout(4_000)

  const onPage = await page.evaluate(() => ({
    scripts: [...document.scripts].map((script) => script.src),
    ran: "__extraScriptRan" in window,
    kept: [
      ...Object.keys(window.localStorage),
      ...Object.keys(window.sessionStorage),
    ],
    cookies: document.cookie,
  }))
  await leave(page, sent)

  const names = eventNames(sent)
  expect(names).toContain("cta_clicked")
  expect(names.filter((name) => !OWN_EVENTS.includes(name))).toEqual([])

  // Events only: no settings, flags, recording or script request.
  expect(sent.filter(({ path }) => !EVENT_PATHS.includes(path))).toEqual([])
  // The proxy reads each body the SDK sent, the beacon's too, as this project's.
  expect(sent.filter(({ forwarded }) => !forwarded)).toEqual([])
  expect(sent.some(({ url }) => url.includes("compression=base64"))).toBe(true)
  expect(onPage.scripts.filter((src) => /pulse|posthog/i.test(src))).toEqual([])
  expect(onPage.ran).toBe(false)
  expect(outside).toEqual([])

  // Privacy rule 1: nothing on the device.
  expect(onPage.kept.filter((key) => /posthog|^ph_/i.test(key))).toEqual([])
  expect(onPage.cookies).toBe("")
})

test("the toolbar loads no script, and its entry in storage is deleted", async ({
  page,
}) => {
  const sent = await recordAnalytics(page)
  // What the SDK keeps for its toolbar, as an earlier visit could have left it.
  await page.addInitScript((key) => {
    window.localStorage.setItem(
      "_postHogToolbarParams",
      JSON.stringify({ token: key })
    )
  }, KEY)

  await page.goto("/", { waitUntil: "networkidle" })
  await sees(sent, "$pageview")

  expect(sent.filter(({ path }) => !EVENT_PATHS.includes(path))).toEqual([])
  expect(
    await page.evaluate(() => ({
      ran: "__extraScriptRan" in window,
      kept: Object.keys(window.localStorage).filter((key) =>
        /posthog/i.test(key)
      ),
    }))
  ).toEqual({ ran: false, kept: [] })
})

for (const path of ["/signup", "/courses/spanish-starter", "/"]) {
  test(`no request holds the invite code of a link to ${path}`, async ({
    page,
  }) => {
    const sent = await recordAnalytics(page)

    await page.goto(`${path}?invite=${INVITE}&utm_source=e2e`, {
      waitUntil: "networkidle",
    })
    await sees(sent, "invite_link_opened")
    await sees(sent, "$pageview")
    await page.waitForTimeout(1_000)
    await leave(page, sent)

    // The address and the body. The proxy's own test covers the headers
    // (`apps/api/src/routes/pulse.test.ts`).
    for (const { url, body } of sent) {
      expect(url).not.toContain(INVITE)
      expect(body).not.toContain(INVITE)
    }
    // The campaign tag is kept, so the scrubber ran on a real address.
    // `/signup` sends a visitor on to the catalog, and that address has no tag.
    expect(sent.some(({ body }) => body.includes("utm_source=e2e"))).toBe(
      path !== "/signup"
    )
  })
}
