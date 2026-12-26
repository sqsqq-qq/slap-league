const { chromium } = require('playwright-core')
module.exports = async function run(fn, args = []) {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
    args,
  })
  try {
    await fn(browser)
  } finally {
    await browser.close()
  }
}
